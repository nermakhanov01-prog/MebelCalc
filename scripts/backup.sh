#!/bin/sh
set -eu
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
OUT=${BACKUP_DIR:-./backups}/$STAMP
mkdir -p "$OUT"
docker exec mebelcalc-postgres pg_dump -U mebelcalc_owner -d mebelcalc -Fc > "$OUT/db.dump"
docker run --rm -v mebelcalc_mebelcalc_media:/data -v "$(pwd)/$OUT":/backup alpine tar czf /backup/media.tar.gz -C /data .
echo "Backup written to $OUT"
