#!/usr/bin/env bash
# Restore an encrypted Cloudflare R2 PostgreSQL backup into a target database (restore drill safe!)
#
# Usage:
#   DATABASE_URL="postgresql://..." BACKUP_ENC_KEY="..." R2_BUCKET="..." R2_ENDPOINT="..." \
#     ./infra/backup/restore-pg-from-r2.sh billionbiz-20261224T120000Z.dump.gz.enc

set -euo pipefail

FILENAME="${1:?Pass backup filename as first argument}"
: "${DATABASE_URL:?DATABASE_URL is required (point to a fresh/target database!)}"
: "${BACKUP_ENC_KEY:?BACKUP_ENC_KEY is required}"
: "${R2_BUCKET:?R2_BUCKET is required}"
: "${R2_ENDPOINT:?R2_ENDPOINT is required}"

TMP_FILE="/tmp/restore-${FILENAME}"
trap 'rm -f "${TMP_FILE}"' EXIT

echo "[restore] Downloading s3://${R2_BUCKET}/postgres/${FILENAME}"
aws s3 cp "s3://${R2_BUCKET}/postgres/${FILENAME}" "${TMP_FILE}" \
  --endpoint-url "${R2_ENDPOINT}" \
  --only-show-errors

echo "[restore] Decrypting and restoring into target DATABASE_URL..."
openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_ENC_KEY -in "${TMP_FILE}" \
  | gunzip \
  | pg_restore --clean --if-exists --no-owner --no-privileges -d "${DATABASE_URL}"

echo "[restore] Done. Re-run packages/db/sql/rls-policies.sql if restoring into a blank schema."
