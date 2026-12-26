#!/usr/bin/env bash
# Only use a newly created cluster. Never read an application database URL.
set -euo pipefail
cd "$(dirname "$0")/.."
pg_tools=$(command -v pg_config >/dev/null && pg_config --bindir || true)
if [[ -x "$pg_tools/initdb" && -x "$pg_tools/pg_ctl" ]] && "$pg_tools/postgres" --version | grep -q ' 17\.'; then
  cluster=$(mktemp -d)
  trap '"$pg_tools/pg_ctl" -D "$cluster/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf -- "$cluster"' EXIT
  "$pg_tools/initdb" -A trust -U postgres -D "$cluster/data" >/dev/null
  "$pg_tools/pg_ctl" -D "$cluster/data" -o "-k $cluster -c listen_addresses=''" -l "$cluster/log" -w start >/dev/null
  sql() { "$pg_tools/psql" -X -h "$cluster" -U postgres -v ON_ERROR_STOP=1 "$@"; }
else
  container=$(docker run --rm --detach --network none --tmpfs /var/lib/postgresql/data \
    -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine)
  trap 'docker stop "$container" >/dev/null' EXIT
  for ((i=0; i<60; i++)); do
    if docker exec "$container" pg_isready -U postgres >/dev/null; then break; fi
    sleep 1
  done
  sql() { docker exec -i "$container" psql -X -U postgres -v ON_ERROR_STOP=1 "$@"; }
fi

run_sql() { sql -q --single-transaction < "$1"; }
run_sql supabase/tests/bootstrap.sql
for migration in supabase/migrations/*.sql; do
  if [[ ${migration##*/} == 20261212000100_auth_profiles.sql ]]; then
    run_sql supabase/tests/before_auth_profiles.sql
  fi
  run_sql "$migration"
  echo "Applied $migration"
done
sql -qAt -c "select json_agg(row_to_json(r) order by l.sort_order) from (
  select l.code as level_code,l.label,l.system_code,array_agg(a.year order by a.year) as years
  from academic_levels l join level_availability a on l.code=a.level_code group by l.code
) r join academic_levels l on l.code=r.level_code" |
  node -e "const assert=require('node:assert/strict'); assert.deepEqual(JSON.parse(require('node:fs').readFileSync(0)),require('./server/rollout-preview.json'));"
run_sql supabase/tests/foundation.sql
run_sql supabase/tests/progress.sql
run_sql supabase/tests/attempts.sql
owner=00000000-0000-4000-8000-000000000041
jobs=()
for last in 43 44 43 44; do
  sql -q -c "select public.finish_learning_attempt('$owner','00000000-0000-4000-8000-0000000000$last',30)" >/dev/null &
  jobs+=("$!")
done
for job in "${jobs[@]}"; do wait "$job"; done
sql -qAt -c "select count(*),sum(amount) from public.xp_transactions where learner_id='$owner'" | grep -Fx '2|70'
echo 'Passed curriculum, ownership, history, achievement, streak, concurrent reward and account deletion checks.'
