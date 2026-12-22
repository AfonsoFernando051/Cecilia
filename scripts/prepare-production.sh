#!/usr/bin/env bash
# Prepara a simulação da tag local sem alterar Git, registro ou infraestrutura.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
tag=${1:-}
run_id=${2:-}
block() {
  echo "Preparação bloqueada. Confira tag anotada, origem, checkout limpo, ficha e CI." >&2
  exit 1
}
[[ "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ && "$run_id" =~ ^[0-9]+$ ]] || block
ref="refs/tags/$tag"
[[ "$(git cat-file -t "$ref")" == tag ]] || block
revision=$(git rev-parse --verify "$ref^{commit}")
[[ "$(git rev-parse HEAD)" == "$revision" ]] || block
changes=$(git status --porcelain --untracked-files=all)
[[ -z "$changes" ]] || block
git merge-base --is-ancestor "$revision" refs/remotes/origin/main || block
run=$(gh run view "$run_id" --repo AfonsoFernando051/Cecilia --json name,event,headBranch,headSha,status,conclusion,jobs)
jq -es --arg revision "$revision" --argjson run "$run" '
  select(length == 1 and .[0].revision == $revision) |
  {input: .[0], run: $run}
' 2>/dev/null | node "$root/tooling/release/prepare.mjs"
