#!/usr/bin/env bash
# Jalankan rekonsiliasi transaksi tanpa membuat order baru.
# Bisa dipanggil manual atau oleh systemd timer.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
ENV_FILE="${WGP_ENV_FILE:-$ROOT/.env}"

if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

: "${CRON_SECRET:?CRON_SECRET belum tersedia di $ENV_FILE atau environment.}"

APP_URL="${WGP_APP_URL:-${NEXT_PUBLIC_APP_URL:-http://127.0.0.1:${PORT:-3000}}}"
APP_URL="${APP_URL%/}"
RECONCILE_URL="${WGP_RECONCILE_URL:-$APP_URL/api/cron/reconcile-transactions}"
TIMEOUT="${WGP_RECONCILE_TIMEOUT:-240}"

exec curl --fail --silent --show-error --max-time "$TIMEOUT" \
  -X POST \
  -H "Authorization: Bearer $CRON_SECRET" \
  "$RECONCILE_URL"
