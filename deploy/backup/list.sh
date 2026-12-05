#!/usr/bin/env bash
# Lists the backups, newest first, with their sizes (contracts/services.md "Commands").
set -Eeuo pipefail
source /usr/local/bin/env.sh

echo "Backups in ${BACKUP_PREFIX}/ (newest first):"
rclone lsl "${BACKUP_PREFIX}/" | sort -k2,3 -r | awk '{ printf "%10.1f MB  %s %s  %s\n", $1/1048576, $2, substr($3,1,8), $4 }'
