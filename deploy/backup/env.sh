#!/usr/bin/env bash
# Shared settings for the backup scripts. The rclone remote "store" is the S3-compatible bucket
# (Cloudflare R2) described in contracts/settings.md, configured from the environment.
export RCLONE_CONFIG_STORE_TYPE=s3
export RCLONE_CONFIG_STORE_PROVIDER="${S3_PROVIDER:-Cloudflare}"
export RCLONE_CONFIG_STORE_ACCESS_KEY_ID="${S3_ACCESS_KEY_ID:-}"
export RCLONE_CONFIG_STORE_SECRET_ACCESS_KEY="${S3_SECRET_ACCESS_KEY:-}"
export RCLONE_CONFIG_STORE_ENDPOINT="${S3_ENDPOINT:-}"
export RCLONE_CONFIG_STORE_REGION="${S3_REGION:-auto}"
export RCLONE_CONFIG_STORE_NO_CHECK_BUCKET=true

BACKUP_PREFIX="store:${S3_BACKUP_BUCKET:?S3_BACKUP_BUCKET is not set}/postgres"
STATUS_FILE=/var/lib/backup/status
export BACKUP_PREFIX STATUS_FILE
