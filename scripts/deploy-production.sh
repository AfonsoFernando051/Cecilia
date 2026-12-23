#!/usr/bin/env bash
# Publica a produção a partir de uma tag anotada vX.Y.Z da main, com a CI verde: primeiro a API
# (com as migrações), depois a web. Preparação única: docs/development/DEPLOY.md.
set -euo pipefail
cd "$(dirname "$0")/.."

block() {
  echo "Publicação recusada: $1" >&2
  exit 1
}

command -v node >/dev/null
git fetch --quiet origin main --tags
tag=$(git describe --exact-match --tags HEAD 2>/dev/null) || block "o commit atual não tem tag."
[[ "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || block "a tag deve ser vX.Y.Z."
[[ "$(git cat-file -t "refs/tags/$tag")" == tag ]] || block "a tag deve ser anotada."
[[ -z "$(git status --porcelain --untracked-files=all)" ]] || block "há mudanças fora do commit."
git merge-base --is-ancestor HEAD origin/main || block "a tag não está na main."
revision=$(git rev-parse HEAD)
gh run list --workflow CI --branch main --event push --commit "$revision" --limit 1 \
  --json status,conclusion |
  jq -e '.[0] | .status == "completed" and .conclusion == "success"' >/dev/null ||
  block "a CI da main não está verde neste commit."

echo "Publicando $tag em https://appcecilia.com.br"
fly deploy . --app appcecilia-api --config backend/fly.production.toml --dockerfile backend/Dockerfile --ha=false --no-public-ips
fly checks list --app appcecilia-api --json | node tooling/release/ready.mjs
fly deploy . --app appcecilia --config apps/web/fly.production.toml --dockerfile apps/web/Dockerfile --ha=false
node tooling/release/smoke.mjs https://appcecilia.com.br
