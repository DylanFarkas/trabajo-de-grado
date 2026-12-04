# API de Rutas Univalle v2. Contexto de build: la carpeta v2/.
#   docker build -f apps/api/Dockerfile -t rutas-api .

FROM node:24-alpine AS base
RUN npm install -g pnpm@12.26.0
WORKDIR /repo

FROM base AS build
# Primero los manifiestos: la capa de dependencias se reutiliza mientras no cambien.
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/contracts/package.json packages/contracts/
COPY apps/api/package.json apps/api/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter "@rutas/api..."
COPY tsconfig.base.json ./
COPY packages/contracts packages/contracts
COPY apps/api apps/api
RUN pnpm --filter @rutas/contracts build && pnpm --filter @rutas/api build
RUN pnpm --filter @rutas/api --prod deploy /prod/api

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /prod/api/package.json ./package.json
COPY --from=build /prod/api/node_modules ./node_modules
COPY --from=build /repo/apps/api/dist ./dist
COPY --from=build /repo/apps/api/drizzle ./drizzle
COPY --from=build /repo/apps/api/seeds ./seeds
USER node
EXPOSE 4000
CMD ["node", "dist/src/main.js"]
