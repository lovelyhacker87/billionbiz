#!/usr/bin/env bash
# Encrypted hourly PostgreSQL 17 backup to Cloudflare R2 (protects against OCI Free Tier reclamation)
#
# Required env vars:
#   DATABASE_URL          postgresql://user:pass@host:5432/billionbiz
#   BACKUP_ENC_KEY        32+ char passphrase for AES-256-CBC PBKDF2 encryption
#   R2_BUCKET             e.g. billionbiz-backups
#   R2_ENDPOINT           https://<account_id>.r2.cloudflarestorage.com
#   AWS_ACCESS_KEY_ID     Cloudflare R2 Access Key ID
#   AWS_SECRET_ACCESS_KEY Cloudflare R2 Secret Access Key
# Optional:
#   RETENTION_DAYS        Default: 14

set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
: "${BACKUP_ENC_KEY:?BACKUP_ENC_KEY is required}"
: "${R2_BUCKET:?R2_BUCKET is required}"
: "${R2_ENDPOINT:?R2_ENDPOINT is required}"

RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILENAME="billionbiz-${TIMESTAMP}.dump.gz.enc"
TMP_FILE="/tmp/${FILENAME}"

trap 'rm -f "${TMP_FILE}"' EXIT

echo "[backup] Dumping & encrypting PostgreSQL database -> ${FILENAME}"
pg_dump --format=custom --no-owner --no-privileges "${DATABASE_URL}" \
  | gzip -9 \
  | openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:BACKUP_ENC_KEY -out "${TMP_FILE}"

SIZE_BYTES="$(wc -c < "${TMP_FILE}" | tr -d ' ')"
echo "[backup] Encrypted archive size: ${SIZE_BYTES} bytes"

if command -v aws >/dev/null 2>&1; then
  aws s3 cp "${TMP_FILE}" "s3://${R2_BUCKET}/postgres/${FILENAME}" \
    --endpoint-url "${R2_ENDPOINT}" \
    --only-show-errors
  echo "[backup] Uploaded to r2://${R2_BUCKET}/postgres/${FILENAME}"

  # Rotate backups older than RETENTION_DAYS
  CUTOFF="$(date -u -d "${RETENTION_DAYS} days ago" +%Y-%m-%d 2>/dev/null || true)"
  if [[ -n "${CUTOFF}" ]]; then
    aws s3api list-objects-v2 \
      --bucket "${R2_BUCKET}" \
      --prefix "postgres/" \
      --endpoint-url "${R2_ENDPOINT}" \
      --query "Contents[?LastModified<='${CUTOFF}'].Key" \
      --output text | tr '\t' '\n' | while read -r old_key; do
        if [[ -n "${old_key}" && "${old_key}" != "None" ]]; then
          echo "[backup] Pruning expired backup: ${old_key}"
          aws s3 rm "s3://${R2_BUCKET}/${old_key}" --endpoint-url "${R2_ENDPOINT}" --only-show-errors
        fi
      done
  fi
else
  echo "[backup] ERROR: aws CLI not found. Install awscli to upload to Cloudflare R2." >&2
  exit 1
fi

echo "[backup] Completed successfully at $(date -u +%Y-%m-%dT%H:%M:%SZ)"
