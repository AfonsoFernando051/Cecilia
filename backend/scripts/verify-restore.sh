#!/usr/bin/env bash
# Teste de restauração (DEM-012): copia o banco de origem, restaura num banco vazio e compara
# as linhas de cada tabela e o estado das sequências. Não escreve na origem. O destino precisa estar vazio.
#
#   SOURCE_DATABASE_URL=... RESTORE_DATABASE_URL=... bash scripts/verify-restore.sh
#
# O pg_dump precisa ser da mesma versão do servidor de origem ou mais novo. A cópia tem dados
# pessoais e conteúdo musical: fica num arquivo temporário só seu, apagado no fim.
set -euo pipefail
umask 077

: "${SOURCE_DATABASE_URL:?defina SOURCE_DATABASE_URL}"
: "${RESTORE_DATABASE_URL:?defina RESTORE_DATABASE_URL}"

query() { psql -X -v ON_ERROR_STOP=1 -qtA "$1" -c "$2"; }
# Comparar o conteúdo em ordem estável, sem imprimir linhas ou resumos nos logs.
fingerprint() {
  PGDATESTYLE=ISO PGTZ=UTC PGCLIENTENCODING=UTF8 query "$1" \
    "COPY (SELECT row_to_json(r)::text COLLATE \"C\" FROM $2 AS r ORDER BY 1) TO STDOUT" |
    sha256sum
}

tables="SELECT format('%I.%I', schemaname, tablename) FROM pg_tables
        WHERE schemaname NOT IN ('pg_catalog', 'information_schema') ORDER BY 1"
sequences="SELECT format('%I.%I', schemaname, sequencename) FROM pg_sequences
           WHERE schemaname NOT IN ('pg_catalog', 'information_schema') ORDER BY 1"

existing=$(query "$RESTORE_DATABASE_URL" "($tables) UNION ALL ($sequences) LIMIT 1")
if [ -n "$existing" ]; then
  echo "O destino já tem tabelas ou sequências. Use um banco vazio." >&2
  exit 1
fi

dump=$(mktemp)
contents=$(mktemp)
trap 'rm -f "$dump" "$contents"' EXIT
pg_dump --format=custom --no-owner --no-privileges --file="$dump" "$SOURCE_DATABASE_URL"
# O banco gerenciado já traz extensões do provedor, que só ele pode criar ou comentar.
managed=$(query "$RESTORE_DATABASE_URL" "SELECT string_agg(extname, '|') FROM pg_extension")
pg_restore --list "$dump" | grep -vE " EXTENSION (- )?($managed) " >"$contents"
pg_restore --single-transaction --no-owner --no-privileges --exit-on-error --use-list="$contents" --dbname="$RESTORE_DATABASE_URL" "$dump"

# Gravações na origem depois da cópia aparecem como diferença: rode com o ambiente parado.
divergent=0
source_tables=$(query "$SOURCE_DATABASE_URL" "$tables")
while read -r table; do
  expected=$(query "$SOURCE_DATABASE_URL" "SELECT count(*) FROM $table")
  restored=$(query "$RESTORE_DATABASE_URL" "SELECT count(*) FROM $table")
  if [ "$expected" = "$restored" ]; then
    source_digest=$(fingerprint "$SOURCE_DATABASE_URL" "$table")
    restored_digest=$(fingerprint "$RESTORE_DATABASE_URL" "$table")
    if [ "$source_digest" != "$restored_digest" ]; then
      echo "DIVERGE: $table tem conteúdo diferente" >&2
      divergent=1
    else
      echo "$table $restored"
    fi
  else
    echo "DIVERGE: $table tem $expected na origem e $restored no destino" >&2
    divergent=1
  fi
done <<<"$source_tables"

# Uma sequência pode repetir uma chave mesmo com todas as linhas preservadas.
# Ler o estado sem chamar nextval, que alteraria os dois bancos.
source_sequences=$(query "$SOURCE_DATABASE_URL" "$sequences")
while IFS= read -r sequence; do
  [ -n "$sequence" ] || continue
  state="SELECT last_value, is_called FROM $sequence"
  expected=$(query "$SOURCE_DATABASE_URL" "$state")
  restored=$(query "$RESTORE_DATABASE_URL" "$state")
  if [ "$expected" != "$restored" ]; then
    echo "DIVERGE: $sequence tem estado diferente" >&2
    divergent=1
  fi
done <<<"$source_sequences"

if [ "$divergent" -ne 0 ]; then exit 1; fi
echo "Restauração conferida."
