#!/bin/sh
set -eu
DUMP=${1:-}
MEDIA=${2:-}
if [ -z "$DUMP" ] || [ -z "$MEDIA" ]; then
  echo "Usage: restore.sh <db.dump> <media.tar.gz>"
  exit 1
fi
docker exec -i mebelcalc-postgres pg_restore -U mebelcalc_owner -d mebelcalc --clean --if-exists < "$DUMP"
docker run --rm -v mebelcalc_mebelcalc_media:/data -v "$(dirname "$MEDIA")":/backup alpine sh -c "rm -rf /data/* && tar xzf /backup/$(basename "$MEDIA") -C /data"
echo "Restore complete"
