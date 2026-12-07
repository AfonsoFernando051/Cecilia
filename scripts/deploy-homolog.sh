#!/usr/bin/env bash
# Publica a homologação: primeiro a API (com as migrações), depois a web.
# Preparação única e conferências: docs/development/DEPLOY.md.
set -euo pipefail
cd "$(dirname "$0")/.."
fly deploy . --config backend/fly.toml --dockerfile backend/Dockerfile --ha=false --no-public-ips
fly deploy . --config apps/web/fly.toml --dockerfile apps/web/Dockerfile --ha=false
