#!/usr/bin/env bash
# Testa o verify-restore.sh num PostgreSQL descartável, criado e apagado aqui.
# Uso: pnpm --filter @missa/backend test:restore
set -euo pipefail

cd "$(dirname "$0")/.."
bindir=${PG_BINDIR:-$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)}
export PATH="$bindir:$PATH"

work=$(mktemp -d)
port=${RESTORE_TEST_PORT:-54329}
trap 'pg_ctl -D "$work/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$work"' EXIT

initdb -D "$work/data" -U postgres --auth=trust >/dev/null
pg_ctl -D "$work/data" -l "$work/server.log" -w \
  -o "-p $port -k $work -c listen_addresses=127.0.0.1" start >/dev/null

url() { echo "postgresql://postgres@127.0.0.1:$port/$1"; }
sql() { psql -X -v ON_ERROR_STOP=1 -qtA "$(url "$1")" -c "$2"; }
for name in source managed empty used short changed sequence; do createdb -h 127.0.0.1 -p "$port" -U postgres "$name"; done

DATABASE_URL=$(url source) node node_modules/node-pg-migrate/bin/node-pg-migrate.js up >/dev/null
sql source "INSERT INTO users (auth_issuer, auth_subject, email, display_name)
            VALUES ('test', 'um', 'um@example.test', 'Pessoa um'),
                   ('test', 'dois', 'dois@example.test', 'Pessoa dois')"

fail() { echo "FALHOU: $1" >&2; exit 1; }
verify() { SOURCE_DATABASE_URL=$(url source) RESTORE_DATABASE_URL=$(url "$1") bash scripts/verify-restore.sh; }

output=$(verify empty) || fail "restauração em banco vazio deveria passar"
grep -q 'public.users 2' <<<"$output" || fail "deveria contar as linhas de public.users"
[ "$(sql empty 'SELECT count(*) FROM users')" = 2 ] || fail "os dados deveriam estar no destino"
echo "ok: restaura num banco vazio e confere as contagens"

# No banco gerenciado, o provedor cria extensões que o dono do banco não pode alterar.
sql managed "CREATE EXTENSION pg_trgm; CREATE ROLE dono LOGIN; ALTER DATABASE managed OWNER TO dono; ALTER SCHEMA public OWNER TO dono"
SOURCE_DATABASE_URL=$(url source) RESTORE_DATABASE_URL=$(url managed | sed 's/postgres@/dono@/') \
  bash scripts/verify-restore.sh >/dev/null || fail "deveria aceitar extensões que o destino já tem"
echo "ok: aceita as extensões que o provedor já criou no destino"

sql used 'CREATE SEQUENCE ja_existia_seq'
if verify used >/dev/null 2>&1; then fail "deveria recusar um destino com sequências"; fi
[ "$(sql used "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'")" = 0 ] ||
  fail "não deveria restaurar tabelas no destino com sequência"
sql used 'DROP SEQUENCE ja_existia_seq'
echo "ok: recusa um destino que já tem sequências"

sql used 'CREATE TABLE ja_existia (id int)'
if verify used >/dev/null 2>&1; then fail "deveria recusar um destino com tabelas"; fi
[ "$(sql used "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'")" = 1 ] ||
  fail "não deveria escrever num destino recusado"
echo "ok: recusa um destino que já tem tabelas"

# Um pg_restore que perde uma linha depois de restaurar.
mkdir "$work/bin"
cat >"$work/bin/pg_restore" <<LOSSY
#!/usr/bin/env bash
[ "\$1" != --list ] || exec "$bindir/pg_restore" "\$@"
"$bindir/pg_restore" "\$@"
psql -X -qtA "$(url short)" -c "DELETE FROM users WHERE auth_subject = 'dois'"
LOSSY
chmod +x "$work/bin/pg_restore"
if PATH="$work/bin:$PATH" verify short >"$work/short.log" 2>&1; then
  fail "deveria falhar quando faltam linhas"
fi
grep -q 'public.users' "$work/short.log" || fail "deveria dizer qual tabela diverge"
echo "ok: falha quando uma tabela diverge"

# A mesma quantidade de linhas não garante que os dados foram preservados.
cat >"$work/bin/pg_restore" <<CHANGED
#!/usr/bin/env bash
set -e
[ "\$1" != --list ] || exec "$bindir/pg_restore" "\$@"
"$bindir/pg_restore" "\$@"
psql -X -v ON_ERROR_STOP=1 -qtA "$(url changed)" -c "UPDATE users SET display_name='Valor alterado' WHERE auth_subject='dois'"
CHANGED
if PATH="$work/bin:$PATH" verify changed >"$work/changed.log" 2>&1; then
  fail "deveria detectar alterações sem perda de linhas"
fi
grep -q 'DIVERGE: public.users' "$work/changed.log" || fail "deveria apontar a tabela alterada"
if grep -q 'Valor alterado' "$work/changed.log"; then fail "não deveria expor dados"; fi
echo "ok: detecta alteração sem perda de linhas e preserva o sigilo"

# Mesmas tabelas e mesmos dados, mas a próxima gravação reutilizaria um ID.
sql source "CREATE SEQUENCE recovery_test; SELECT nextval('recovery_test')" >/dev/null
cat >"$work/bin/pg_restore" <<SEQUENCE
#!/usr/bin/env bash
set -e
[ "\$1" != --list ] || exec "$bindir/pg_restore" "\$@"
"$bindir/pg_restore" "\$@"
psql -X -v ON_ERROR_STOP=1 -qtA "$(url sequence)" -c "SELECT setval('recovery_test',1,false)" >/dev/null
SEQUENCE
if PATH="$work/bin:$PATH" verify sequence >"$work/sequence.log" 2>&1; then
  fail "deveria detectar uma sequência reiniciada sem alterar a contagem de linhas"
fi
grep -q 'DIVERGE: public.recovery_test' "$work/sequence.log" || fail "deveria identificar a sequência divergente"
echo "ok: detecta sequência com mesmo valor mas próxima chamada diferente"
