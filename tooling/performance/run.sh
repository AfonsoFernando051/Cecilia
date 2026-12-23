#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../backend"
export PATH="${PG_BINDIR:-$(pg_config --bindir)}:$PATH"
work=$(mktemp -d)
trap 'pg_ctl -D "$work/db" -m fast stop >/dev/null 2>&1 || true; rm -rf -- "$work"' EXIT
openssl rand -hex 24 > "$work/password"
initdb -D "$work/db" -U postgres --auth=scram-sha-256 --pwfile="$work/password" >/dev/null
pg_ctl -D "$work/db" -l "$work/log" -o "-h 127.0.0.1 -p 55489 -k $work" -w start >/dev/null
export PGPASSWORD="$(cat "$work/password")"
createdb -h 127.0.0.1 -p 55489 -U postgres cecilia_perf
export TEST_DATABASE_URL="postgresql://postgres:$PGPASSWORD@127.0.0.1:55489/cecilia_perf"
node --import tsx ../tooling/performance/scenarios.ts
