# Build multi-stage da API. O contexto do build é a raiz do monorepo.
FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @loja/api...
COPY apps/api apps/api
RUN pnpm --filter @loja/api exec prisma generate \
 && pnpm --filter @loja/api build \
 && pnpm deploy --filter @loja/api --legacy /out \
 && cp -r apps/api/dist apps/api/prisma /out/ \
 && cd /out && npx prisma generate

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out .
COPY apps/api/docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x docker-entrypoint.sh
USER node
EXPOSE 3333
ENTRYPOINT ["./docker-entrypoint.sh"]
