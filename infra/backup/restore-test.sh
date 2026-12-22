#!/usr/bin/env bash
# Checks that a dump can be restored, in a throwaway Postgres container. Run it from time to time:
#   ./infra/backup/restore-test.sh        # latest dump of the backups/ folder
#   … | ./infra/backup/restore-test.sh -  # dump (.sql.gz) read from the standard input
set -euo pipefail
cd "$(dirname "$0")/../.."

if [ "${1:-}" = "-" ]; then
  DUMP=/dev/stdin
  LABEL="copie reçue"
else
  DUMP="$(ls -1t backups/spinema-*.sql.gz | head -n 1)"
  LABEL="$DUMP"
fi
NAME="spinema-restore-test-$$"
trap 'docker rm -f "$NAME" >/dev/null 2>&1 || true' EXIT

docker run -d --name "$NAME" -e POSTGRES_PASSWORD=restore -e POSTGRES_DB=spinema postgres:17-alpine@sha256:a77aa70e641402a21411b92b721c58d10f23b50ae5fdd2333efd22d166e1e5f7 >/dev/null
# Over TCP: during its first start, Postgres runs a temporary socket-only server.
until docker exec "$NAME" pg_isready -h 127.0.0.1 -U postgres -d spinema >/dev/null 2>&1; do sleep 1; done
gunzip -c < "$DUMP" | docker exec -i "$NAME" psql -q -v ON_ERROR_STOP=1 -U postgres -d spinema >/dev/null
count() { docker exec "$NAME" psql -tA -U postgres -d spinema -c "SELECT count(*) FROM $1"; }
TABLES="$(count "information_schema.tables WHERE table_schema IN ('public', 'drizzle')")"
[ "$TABLES" -gt 0 ] || { echo "Restauration vide : $LABEL" >&2; exit 1; }
echo "$(date -Is) restauration OK : $LABEL ($TABLES tables, $(count '"user"') comptes)"
