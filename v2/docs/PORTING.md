# Traer cambios de la v1 a la v2

La v1 (`app/`, `admin/`) sigue evolucionando. La app y el panel de la v2 son copias, así que casi todo cambio de UI, mapa o rutas se puede aplicar tal cual con `git apply`.

## Último commit sincronizado

| Origen | Destino | Commit de la v1 sincronizado |
| --- | --- | --- |
| `app/` | `v2/apps/mobile/` | `75d674c` |
| `admin/` | `v2/apps/admin/` | `75d674c` |

Actualiza esta tabla cada vez que portes cambios.

Commits de la v1 revisados que no se aplicaron (la v2 ya los resuelve de otra forma):

| Commit | Por qué no se aplicó |
| --- | --- |
| `75d674c` fix: nueva URL de openrouteservice | En la v2 las calles las resuelve el API (`apps/api/src/directions/street-route.ts`), que ya usa `api.heigit.org/openrouteservice` |

## Cómo portar

Desde la raíz del repo, con `A` = último commit sincronizado y `B` = commit de la v1 hasta el que quieres llegar:

```bash
# App móvil
git diff A B -- app/ ':(exclude)app/package-lock.json' \
  | git apply -p2 --directory=v2/apps/mobile --3way

# Panel admin (sin las migraciones de Supabase)
git diff A B -- admin/ ':(exclude)admin/supabase' ':(exclude)admin/package-lock.json' \
  | git apply -p2 --directory=v2/apps/admin --3way
```

`--3way` deja marcas de conflicto en lugar de fallar cuando un archivo ya cambió en la v2. Revísalos con `git status` y resuélvelos a mano.

Después:

```bash
cd v2
pnpm install                       # si cambió un package.json
pnpm --filter @rutas/mobile typecheck
pnpm --filter @rutas/admin typecheck
```

Commitea con el mismo tipo del cambio original (`feat:`, `fix:`…) y menciona en el cuerpo el commit de la v1 que portaste.

## Qué se aplica solo y qué no

| Cambio en la v1 | Cómo traerlo |
| --- | --- |
| Pantallas, componentes, estilos, iconos, mapa (`CampusMap`), rutas (`src/routing/*`) | Se aplica tal cual |
| GeoJSON (`app/assets/geojson/*`) | Se aplica tal cual. Después corre `pnpm --filter @rutas/api segments:sync` y `pnpm db:seed` para actualizar los tramos del API |
| Dependencias de la app | Corre `npx expo install <paquete>` en `v2/apps/mobile`; no copies `package-lock.json` |
| Capa de datos de la app (`supabase.ts`, `auth.tsx`, `catalog.ts`, `contributions.ts`, `closures.ts`, `useClosures.ts`) | Va a dar conflicto: reescribe el cambio con `src/api.ts` |
| Páginas del admin que leen Supabase y `app/actions.ts` | Igual: traduce la consulta a una llamada `api(...)` y, si hace falta, agrega el endpoint en `apps/api/src/admin/` |
| Login del admin (Google) | No aplica: la v2 entra con correo y contraseña |
| Migración nueva de esquema (`admin/supabase/migrations/*.sql`) | Tradúcela al esquema de Drizzle (`apps/api/src/database/schema`) y genera la migración con `pnpm --filter @rutas/api db:generate --name <cambio>` |
| Migración que cambia reglas (triggers, RLS, funciones) | Pasa la regla a los servicios del API (`closures/domain/rules.ts`, `contributions/…`) con su test; los permisos van en los guards |
| Semilla nueva (`*seed*.sql`) | Cópiala a `v2/apps/api/seeds/sql/` con su mismo nombre; si trae `alter table`, quítalo |
