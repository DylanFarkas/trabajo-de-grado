# Rutas Univalle v2

Segunda versión del trabajo de grado: la misma app móvil y el mismo panel admin de la v1, pero con **backend propio** en lugar de Supabase. La v1 (`../app`, `../admin`) sigue viva y no depende de nada de esta carpeta.

```
v2/
  apps/api/            NestJS 12 + Fastify · PostgreSQL 17 · Drizzle · :4000
  apps/admin/          Next.js 16 (copia del panel v1) · :3100
  apps/mobile/         Expo 58 (copia de la app v1) · Metro :8082
  packages/contracts/  Esquemas Zod, constantes y códigos de error compartidos
  compose.yaml         Postgres; con --profile app, también migrate + api + admin
  docs/                CONTEXT.md (arquitectura) y PORTING.md (traer cambios de la v1)
```

| | v1 | v2 |
| --- | --- | --- |
| Datos | Supabase (PostgREST) | API REST propio |
| Auth | Supabase Auth; Google en el admin | JWT + refresh tokens rotativos; correo y contraseña en app y admin |
| Permisos | RLS en Postgres | Guards del API (`AuthGuard`, `AdminGuard`) |
| Reglas de cierres y aportes | Triggers en SQL | Servicios del API con funciones puras testeadas |
| Tiempo real | Supabase Broadcast | WebSocket `/ws` del API |
| Vencimiento de cierres | `pg_cron` | `@nestjs/schedule` |
| Miniaturas | Cloudinary desde el admin | Cloudinary desde el API (el secreto ya no está en el panel) |
| Calles (ORS/OSRM) y asistente (DeepSeek) | Desde la app, con claves `EXPO_PUBLIC_*` en el bundle | `POST /directions/street` y `POST /assistant/intent`; las claves solo en el API |

## Requisitos

- Node 22.12 o superior (probado con 24 y 26)
- pnpm 12 (`npm i -g pnpm`)
- Docker

## Arranque en desarrollo

```bash
cd v2
pnpm install
cp .env.example .env                      # variables de compose
cp apps/api/.env.example apps/api/.env    # pon un JWT_SECRET: openssl rand -base64 48
cp apps/admin/.env.example apps/admin/.env.local
cp apps/mobile/.env.example apps/mobile/.env   # EXPO_PUBLIC_API_URL con la IP de tu computador

pnpm db:up          # Postgres en el puerto 5433
pnpm build          # compila packages/contracts (lo necesitan el API y el admin)
pnpm db:migrate
pnpm db:seed        # catálogo de la v1 y los 408 tramos del campus

# Primera cuenta admin (la contraseña se pide sin mostrarla)
pnpm --filter @rutas/api user:create --email tu@correo.com --name "Tu nombre" --role admin

pnpm dev:api        # http://localhost:4000
pnpm dev:admin      # http://localhost:3100
pnpm dev:mobile     # Expo en el puerto 8082
```

En el teléfono, `EXPO_PUBLIC_API_URL` debe ser `http://<IP de tu computador>:4000`; en el emulador de Android, `http://10.0.2.2:4000`. Reinicia Expo después de cambiar el `.env`.

La app v2 tiene su propio nombre y bundle id (`co.edu.univalle.rutas.v2`), así que se puede instalar junto a la v1.

## Todo en Docker

```bash
cd v2
echo "JWT_SECRET=$(openssl rand -base64 48)" >> .env
docker compose --profile app up -d --build
docker compose --profile app run --rm migrate node dist/scripts/users.js create --email tu@correo.com --role admin
```

Levanta Postgres, corre migraciones y semillas una vez (`migrate`) y deja el API en `:4000` y el admin en `:3100`.

## Scripts

| Comando (desde `v2/`) | Qué hace |
| --- | --- |
| `pnpm build` | Compila todos los paquetes (contracts primero) |
| `pnpm typecheck` / `pnpm lint` | Revisión de tipos y lint de todo el workspace |
| `pnpm test` | Tests del API (unitarios y e2e contra `rutas_test`; necesita `pnpm db:up`) |
| `pnpm db:migrate` / `pnpm db:seed` | Migraciones de Drizzle y semillas idempotentes |
| `pnpm --filter @rutas/api db:generate --name <nombre>` | Nueva migración desde el esquema de Drizzle |
| `pnpm --filter @rutas/api user:create\|user:role\|user:reset-password` | CLI de cuentas |
| `pnpm --filter @rutas/api segments:sync` | Regenera `seeds/segments.geojson` tras cambiar el GeoJSON de la app |

## Puertos

| Servicio | v1 | v2 |
| --- | --- | --- |
| Admin | 3000 | 3100 |
| Metro (Expo) | 8081 | 8082 |
| API | — | 4000 |
| Postgres | Supabase | 5433 (host) |

Más detalle en [`docs/CONTEXT.md`](docs/CONTEXT.md).
