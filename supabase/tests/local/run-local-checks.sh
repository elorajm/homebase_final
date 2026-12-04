#!/usr/bin/env bash
# Runs every migration and the SQL tests on a throwaway local PostgreSQL cluster.
#
# Requirements: PostgreSQL 15 or later (server and client tools). Set PG_BIN to the folder that
# contains initdb, pg_ctl, and psql. Example on Windows Git Bash:
#   PG_BIN="/c/Program Files/PostgreSQL/17/bin" supabase/tests/local/run-local-checks.sh
#
# The cluster is created in a temporary folder, listens only on 127.0.0.1, and is deleted on exit.
# Never point this script at a hosted database. The auth stub creates the `auth` schema.
set -euo pipefail

PG_BIN="${PG_BIN:-/usr/lib/postgresql/17/bin}"
PORT="${PORT:-54329}"
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
WORK="$(mktemp -d)"
DATA="$WORK/pgdata"

# Windows binaries need Windows paths.
if command -v cygpath > /dev/null 2>&1; then
	DATA_NATIVE="$(cygpath -m "$DATA")"
	LOG_NATIVE="$(cygpath -m "$WORK/server.log")"
else
	DATA_NATIVE="$DATA"
	LOG_NATIVE="$WORK/server.log"
fi

cleanup() {
	"$PG_BIN/pg_ctl" -D "$DATA_NATIVE" -m fast stop > /dev/null 2>&1 || true
	rm -rf "$WORK"
}
trap cleanup EXIT

"$PG_BIN/initdb" -D "$DATA_NATIVE" -U postgres --auth=trust -E UTF8 --locale=C > "$WORK/initdb.log" 2>&1
"$PG_BIN/pg_ctl" -D "$DATA_NATIVE" -o "-p $PORT -h 127.0.0.1" -l "$LOG_NATIVE" -w start > /dev/null

export PGHOST=127.0.0.1 PGPORT="$PORT" PGUSER=postgres
"$PG_BIN/psql" -d postgres -q -c "create database homebase_verify"

run_sql() {
	"$PG_BIN/psql" -d homebase_verify -v ON_ERROR_STOP=1 -q -f "$1" > /dev/null
}

run_sql "$ROOT/supabase/tests/local/auth-stub.sql"
# Every migration, in timestamp order, exactly as `supabase db push` applies them.
for migration in "$ROOT"/supabase/migrations/*.sql; do
	run_sql "$migration"
done
run_sql "$ROOT/supabase/tests/local/foundation.test.sql"
run_sql "$ROOT/supabase/tests/local/points.test.sql"
run_sql "$ROOT/supabase/tests/local/calendar.test.sql"

echo "Migration checks passed on a throwaway local cluster."
