# Contexto de la v2 — Rutas Univalle con backend propio

Documento para personas y agentes de IA. Léelo antes de cambiar código, esquema o datos de `v2/`. El contexto del producto (mapa, rutas, GeoJSON, UI) es el mismo de la v1 y está en `../app/docs/CONTEXT.md`; aquí solo está lo que cambia.

## Regla principal

La app móvil y el panel de la v2 son **copias** de la v1: misma interfaz, misma lógica de mapa y rutas. Solo cambió la capa de datos y auth. Para que los cambios de la v1 se puedan traer barato (ver `PORTING.md`):

- No renombres ni muevas archivos copiados de la v1 sin necesidad.
- Las funciones exportadas de `apps/mobile/src/{auth.tsx,catalog.ts,contributions.ts,closures.ts,useClosures.ts}` conservan sus firmas de la v1. Los parámetros `userId` siguen ahí aunque el API tome la identidad del token.
- El API devuelve las mismas formas de fila que devolvía PostgREST (snake_case, `place:{name}`, `closure_segments:[{segment_key}]`…). Así los mapeos de la app y del panel no cambian.

## Stack

| Pieza | Elección |
| --- | --- |
| Monorepo | pnpm 12 workspaces; raíz en `v2/` (no hay `package.json` en la raíz del repo) |
| API | NestJS 12 (ESM) sobre Fastify, `@nestjs/platform-ws`, `@nestjs/schedule`, `@nestjs/throttler` |
| Base | PostgreSQL 17, Drizzle ORM, migraciones con drizzle-kit en `apps/api/drizzle/` |
| Validación | Zod 4 en `packages/contracts` (compartido por API, admin y tipos de la app) |
| Auth | JWT HS256 de 15 min (`jose`) + refresh token opaco rotativo; contraseñas argon2id (`@node-rs/argon2`) |
| Tests | Vitest + SWC; e2e con `app.inject` contra la base `rutas_test` |
| Imágenes | Cloudinary, solo desde el API, carpeta `campus/v2/routes` |

## API (`apps/api/src`)

| Módulo | Rutas |
| --- | --- |
| `health` | `GET /health` (hace ping a la base) |
| `auth` | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `GET /auth/me` |
| `catalog` | `GET /catalog` (lugares, categorías activas, asignaciones, rutas publicadas y paradas; con ETag) |
| `campus` | `GET /campus/segments` (tramos reportables para el mapa del panel) |
| `contributions` | `GET /places/:id/contributions`, `POST /contributions`, `GET/PATCH/DELETE /me/contributions[/:id]` |
| `closures` | `GET /closures/active`, `POST /closures`, `PUT /closures/:id/vote`, `GET /me/closure-votes`, `GET /me/closures` |
| `realtime` | WebSocket `/ws`: solo envía `{"event":"closures_changed"}` |
| `directions` | `POST /directions/street`: tramo de calle con ORS (`api.heigit.org/openrouteservice`) y respaldo OSRM |
| `assistant` | `POST /assistant/intent`: prompt del asistente + DeepSeek; devuelve el JSON del modelo |
| `admin` | `/admin/stats`, `/admin/places`, `/admin/categories`, `/admin/routes` (+ `/image`), `/admin/contributions`, `/admin/closures` |

- **Errores:** siempre `{ statusCode, code, message, details? }` (`common/to-api-error.ts`). Los clientes deciden por `code`; `message` va en español y se muestra tal cual. Los códigos de cierres son los mismos que lanzaban los triggers de la v1 (`closure_overlap` trae `details.closure_id`).
- **Permisos:** `AuthGuard` exige token. `OptionalAuthGuard` deja pasar sin token, pero un token inválido responde 401 para que el cliente lo renueve. `AdminGuard` relee el rol de la base en cada petición.
- **Hora:** cada transacción toma `now()` de Postgres (`database/transaction.ts`) y se la pasa a las reglas.

### Reglas de negocio

- **Vías cerradas:** funciones puras en `closures/domain/rules.ts`, traducidas de los triggers de la v1. Cubren estado inicial, límites (3 abiertos y 5 por día), umbrales de votos, ventanas de 2 h, 4 h y 12 h, cierres del admin hasta 90 días y reputación. Los tests están en `rules.spec.ts`, incluido el escenario E19 → P9 de `vias_cerradas.md`.
  - Dos reportes simultáneos sobre el mismo tramo no pueden entrar los dos: se toman advisory locks por tramo, en orden, antes de buscar choques.
  - El job `ClosureExpiryService` corre cada 5 minutos y al arrancar.
- **Aportes:** `contributions.service.ts` cubre lo que hace el usuario. Lo del admin está en `admin/admin-contributions.controller.ts`, y la revisión en `contributions/review.ts`. `author_name` se copia al crear el aporte.
- **Catálogo:** guardar un lugar actualiza la ficha y sus categorías en una transacción. Las asignaciones a categorías inactivas se conservan. Un espacio no cambia de `kind`.

### Base de datos

- El esquema está en `database/schema/*.ts`, y los nombres de los CHECK son los de la v1.
- Cambios de esquema:
  1. Edita el esquema.
  2. `pnpm --filter @rutas/api db:generate --name <cambio>`.
  3. Revisa el SQL generado.
  4. `pnpm db:migrate`.
- Semillas en `apps/api/seeds/`:
  - `sql/` son las migraciones `*seed*.sql` de la v1, copiadas tal cual y con `on conflict do nothing`.
  - `segments.geojson` lo genera `pnpm --filter @rutas/api segments:sync` a partir de `apps/mobile/assets/geojson`.
- No hay RLS ni roles de Postgres: la autorización vive en el API.

## App móvil (`apps/mobile`)

- `src/api.ts` y `src/session.ts` manejan las peticiones y la sesión:
  - Los tokens se guardan en SecureStore.
  - La renovación del token es una sola promesa compartida.
  - Si el API responde 401, se renueva una vez y se reintenta.
- `src/realtime.ts`: WebSocket con reconexión exponencial. Al reconectar se refrescan los cierres.
- `EXPO_PUBLIC_API_URL` apunta al API. Los tramos de calle (`routing/openRouteService.ts`) y el asistente (`routing/deepseekIntent.ts`) también pasan por el API: la app no lleva claves de terceros.
- No hay `ios/` ni `android/`: se generan. Usa `npx expo install` dentro de `apps/mobile`.

## Panel (`apps/admin`)

- Patrón BFF: las páginas y server actions llaman al API desde el servidor (`lib/api.ts`) con el token de la cookie.
- Las cookies son `rutas_v2_access` y `rutas_v2_refresh`, httpOnly. Sus nombres son distintos a las `sb-*` de la v1, porque en localhost se comparten entre puertos.
- `proxy.ts` renueva el access token cuando le quedan menos de 60 s. Es la convención de Next 16: no crees `middleware.ts`.
- Login con correo y contraseña. El rol admin solo se asigna con el CLI del API.
- `/campus/segments.geojson` es un route handler que reenvía `GET /campus/segments`.
- Lee `apps/admin/AGENTS.md`: es Next 16 y su documentación viene en `node_modules/next/dist/docs/`.

## Variables de entorno

| Archivo | Variables |
| --- | --- |
| `v2/.env` (compose) | `POSTGRES_*`, `JWT_SECRET`, `API_PORT`, `ADMIN_PORT`, `CLOUDINARY_*` |
| `apps/api/.env` | `DATABASE_URL`, `JWT_SECRET` (32+ caracteres), `JWT_ACCESS_TTL_SECONDS`, `REFRESH_TOKEN_TTL_DAYS`, `REFRESH_REUSE_GRACE_SECONDS`, `AUTH_RATE_LIMIT_PER_MINUTE`, `AUTH_ACCOUNT_LIMIT_PER_15_MINUTES`, `TRUST_PROXY`, `CLOUDINARY_*`, `ORS_API_KEY`, `DEEPSEEK_API_KEY`, `DEEPSEEK_MODEL` |
| `apps/admin/.env.local` | `API_URL` (solo servidor) |
| `apps/mobile/.env` | `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_POSITION_MODE` |

Nunca subas `.env` ni secretos. Los `.env.example` documentan los nombres.

## Qué no romper

- Los ids de `places` son los códigos del GeoJSON. Las semillas no pisan lo que el admin edita.
- El canal `/ws` es de solo lectura y no lleva datos de cierres.
- Los clientes deciden por `code` del error, nunca por el status HTTP.
- Las miniaturas de la v2 van a `campus/v2/routes`. Si compartieran la carpeta de la v1, los ids de recorrido chocarían.
- Supuesto de instancia única: el WebSocket, el throttler en memoria y el cron (protegido con advisory lock) asumen un solo proceso del API. Para escalar a varios: `LISTEN/NOTIFY` y un store compartido para el throttler.

## Checks antes de commitear

```bash
cd v2
pnpm build && pnpm typecheck
pnpm --filter @rutas/api lint
pnpm test                     # necesita pnpm db:up
pnpm --filter @rutas/api segments:check
```

`pnpm lint` en todo el workspace falla hoy por errores que vienen copiados de la v1: 15 del React Compiler en la app y 1 en el sidebar del admin. Antes de corregirlos en la v2, corrígelos en la v1, para que el código siga siendo portable. El typecheck de la app necesita `apps/mobile/expo-env.d.ts`, que Expo genera al correr `expo start` (está en `.gitignore`).
