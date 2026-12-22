#!/usr/bin/env bash
# Publica a homologação: primeiro a API (com as migrações), depois a web.
# Preparação única e conferências: docs/development/DEPLOY.md.
set -euo pipefail
cd "$(dirname "$0")/.."
command -v node >/dev/null
fly deploy . --app cecilia-api-homolog --config backend/fly.toml --dockerfile backend/Dockerfile --ha=false --no-public-ips
fly checks list --app cecilia-api-homolog --json | node tooling/release/ready.mjs
fly deploy . --app cecilia-homolog --config apps/web/fly.toml --dockerfile apps/web/Dockerfile --ha=false
node tooling/release/smoke.mjs https://cecilia-homolog.fly.dev
