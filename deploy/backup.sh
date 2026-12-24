#!/usr/bin/env bash
# Nightly backup of everything Rachel creates: the CMS database and her uploaded photos.
# Run by the rachel-backup systemd timer (see systemd/), or by hand:  sudo ./backup.sh
#
# Keeps the newest 14 of each in /srv/rachel/backups (readable by root only).
# This protects against mistakes and broken updates. It does NOT protect against the nucbox's
# disk dying: copying these files somewhere else is the next step (see README.md).
set -euo pipefail

DEST="${BACKUP_DIR:-/srv/rachel/backups}"
KEEP=14
STAMP="$(date +%Y-%m-%d_%H%M)"

cd "$(dirname "$0")" # this folder, where compose.yaml is
umask 077            # new files: owner (root) only
mkdir -p "$DEST"

# Database: pg_dump's own compressed format, restored with pg_restore.
# Written to a temporary name first, so a failed run never leaves a half-written "backup".
docker compose exec -T db pg_dump -U payload -d payload --format=custom > "$DEST/db-$STAMP.dump.part"
mv "$DEST/db-$STAMP.dump.part" "$DEST/db-$STAMP.dump"

# Photos: the CMS's media folder as a .tar.gz.
docker compose exec -T cms tar -czf - -C /app/media . > "$DEST/media-$STAMP.tar.gz.part"
mv "$DEST/media-$STAMP.tar.gz.part" "$DEST/media-$STAMP.tar.gz"

# Remove all but the newest $KEEP of each.
# (The names start with the date, so sorting them by name sorts them by age.)
for prefix in db- media-; do
  ls -1 "$DEST" | grep "^$prefix" | grep -v '\.part$' | sort -r | tail -n +$((KEEP + 1)) | while read -r old; do
    rm -- "$DEST/$old"
  done
done

echo "Backup done: $(du -sh "$DEST/db-$STAMP.dump" | cut -f1) database, $(du -sh "$DEST/media-$STAMP.tar.gz" | cut -f1) photos"
