# Web de homologação (ADR-024). Contexto: a raiz do repositório.
FROM node:22-bookworm-slim AS build
WORKDIR /repo
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile --filter '@missa/web...'
# O endereço da API é fixado no build, como o modo (ver next.config.mjs).
ARG API_PROXY_TARGET
# Opcional: client ID Web do Google; não é segredo (ADR-012) e vira parte do bundle.
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID
# `off` tira o afinador da web (rota, entradas e service worker); vazio mantém ligado.
ARG NEXT_PUBLIC_TUNER
ARG NEXT_PUBLIC_GOOGLE_PLAY_URL
# Enquanto não há ficha na Google Play: APK numa release do GitHub (docs/production/GOOGLE_PLAY.md).
ARG NEXT_PUBLIC_ANDROID_APK_URL
ARG NEXT_PUBLIC_APP_STORE_URL
ENV NEXT_PUBLIC_API_MODE=real NEXT_OUTPUT=standalone
RUN pnpm --filter @missa/web build

FROM node:22-bookworm-slim
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /repo/apps/web/public ./apps/web/public
# Só o cache das consultas públicas é gravável; o resto do app fica com o root.
RUN install -d -o node -g node apps/web/.next/cache
USER node
CMD ["node", "apps/web/server.js"]
