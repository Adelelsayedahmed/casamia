#!/usr/bin/env bash
# Healthy when the scheduler runs and the last backup, if any, succeeded within 26 hours.
# No status yet (a fresh start, before the first night) counts as healthy.
set -euo pipefail

pgrep -x supercronic >/dev/null || { echo "supercronic is not running"; exit 1; }

status=/var/lib/backup/status
[ -f "$status" ] || exit 0

read -r result when _ <"$status"
age=$(( $(date -u +%s) - when ))
if [ "$result" != "ok" ]; then
  echo "last backup failed"
  exit 1
fi
if [ "$age" -gt $(( 26 * 3600 )) ]; then
  echo "last backup is ${age}s old"
  exit 1
fi
