#!/bin/sh
# Migrações no deploy, antes de a versão nova receber tráfego. Uma falha interrompe o deploy.
# A conexão direta (sem pooler) é usada quando informada.
set -eu
export DATABASE_URL="${DIRECT_DATABASE_URL:-$DATABASE_URL}"
exec node node_modules/node-pg-migrate/bin/node-pg-migrate.js up "$@"
