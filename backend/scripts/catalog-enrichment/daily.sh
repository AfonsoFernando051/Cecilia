#!/usr/bin/env bash
# Retoma o preenchimento de um lote até onde as cotas do dia deixam: canais, propostas e
# gravação. Repetir é seguro: o diário não refaz buscas e o apply só preenche campo vazio.
set -euo pipefail

lote=${1:-geral}
: "${CATALOG_MODERATOR_EMAIL:?Defina o e-mail da conta de moderação.}"
cd "$(dirname "$0")/../.."

pnpm -s catalog:enrich channels "$lote"
# Não use `tee /dev/stderr`: ele reabre o log, apaga o que já foi escrito e falha no systemd.
saida=$(pnpm -s catalog:enrich propose "$lote")
printf '%s\n' "$saida" >&2
propostas=$(tail -n 1 <<<"$saida")
aprovado="$(dirname "$propostas")/aprovado.csv"
cp "$propostas" "$aprovado"
pnpm -s catalog:enrich apply "$lote" "$aprovado"
