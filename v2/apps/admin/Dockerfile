# Panel admin de Rutas Univalle v2. Contexto de build: la carpeta v2/.
#   docker build -f apps/admin/Dockerfile -t rutas-admin .

FROM node:24-alpine AS base
RUN npm install -g pnpm@12.26.0
WORKDIR /repo

FROM base AS build
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/contracts/package.json packages/contracts/
COPY apps/admin/package.json apps/admin/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter "@rutas/admin..."
COPY tsconfig.base.json ./
COPY packages/contracts packages/contracts
COPY apps/admin apps/admin
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @rutas/contracts build && pnpm --filter @rutas/admin build

FROM node:24-alpine AS runtime
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3100 \
    HOSTNAME=0.0.0.0
WORKDIR /app
# El standalone conserva la estructura del workspace: el servidor queda en apps/admin/server.js.
COPY --from=build /repo/apps/admin/.next/standalone ./
COPY --from=build /repo/apps/admin/.next/static ./apps/admin/.next/static
COPY --from=build /repo/apps/admin/public ./apps/admin/public
USER node
EXPOSE 3100
# API_URL se lee en tiempo de ejecución (por ejemplo http://api:4000 dentro de compose).
CMD ["node", "apps/admin/server.js"]
