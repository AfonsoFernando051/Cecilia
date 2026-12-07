# API de homologação (ADR-024). Contexto: a raiz do repositório.
FROM node:22-bookworm-slim AS build
WORKDIR /repo
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile --filter '@missa/backend...'
RUN pnpm --filter @missa/backend build
RUN pnpm --filter @missa/backend deploy --prod /out

FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out/package.json ./
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /repo/backend/dist ./dist
COPY --from=build /repo/backend/migrations ./migrations
COPY --from=build /repo/backend/scripts/release.sh ./release.sh
USER node
CMD ["node", "dist/main.cjs"]
