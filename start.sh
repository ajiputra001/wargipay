#!/usr/bin/env bash
# Wargipay — one-command local runner
# Pemakaian: ./start.sh        (production, cepat)
#            ./start.sh dev    (development, hot reload)
set -euo pipefail

cd "$(dirname "$0")"
PORT="${PORT:-3000}"
PGPORT="${PGPORT:-55432}"
# Data PostgreSQL disimpan di direktori permanen (bukan /tmp) supaya tidak
# hilang saat sistem membersihkan temporary files atau mesin restart.
PGDATA="${WGP_PGDATA:-$HOME/.local/share/wargipay/pgdata}"
PGBIN="${PGBIN:-/usr/lib/postgresql/18/bin}"
PGSOCK="/tmp/opencode"
IP="$(hostname -I 2>/dev/null | awk '{print $1}')"

mkdir -p "$PGSOCK" 2>/dev/null || true

echo "=============================================="
echo " Wargipay Launcher"
echo "=============================================="

if ss -ltn 2>/dev/null | grep -q ":${PORT} "; then
  if curl -s --max-time 3 "http://localhost:${PORT}/login" | grep -q "Wargipay"; then
    echo "✅ Aplikasi SUDAH BERJALAN."
    echo "   Buka: http://localhost:${PORT}"
    [ -n "$IP" ] && echo "   Dari HP/komputer lain (WiFi sama): http://${IP}:${PORT}"
    echo ""
    echo "Jika browser tidak bisa membuka, coba:"
    echo "  - pastikan memakai http:// (bukan https://)"
    echo "  - buka mode Incognito / hard refresh (Ctrl+Shift+R)"
    echo "  - jika VS Code Remote: buka tab Ports lalu Forward port ${PORT}"
    exit 0
  else
    echo "❌ Port ${PORT} dipakai aplikasi lain, bukan Wargipay."
    echo "   Hentikan aplikasi tersebut atau jalankan: PORT=3001 ./start.sh"
    exit 1
  fi
fi

# ── 1. Database ─────────────────────────────────────────────────────────────
if "$PGBIN/pg_isready" -h 127.0.0.1 -p "$PGPORT" >/dev/null 2>&1 || pg_isready -h 127.0.0.1 -p "$PGPORT" >/dev/null 2>&1; then
  echo "✅ PostgreSQL sudah berjalan di port ${PGPORT}."
elif [ -f "$PGDATA/PG_VERSION" ] && [ -x "$PGBIN/pg_ctl" ]; then
  echo "⏳ Menjalankan PostgreSQL lokal (${PGDATA})…"
  "$PGBIN/pg_ctl" -D "$PGDATA" -o "-p ${PGPORT} -k ${PGSOCK} -c listen_addresses=127.0.0.1" -l "${PGSOCK}/wargipay-pg.log" start
  sleep 2
elif [ -x "$PGBIN/initdb" ]; then
  echo "⏳ Membuat database PostgreSQL baru (${PGDATA})…"
  mkdir -p "$PGDATA"
  printf 'postgres' > "${PGSOCK}/.pgpass-tmp"
  "$PGBIN/initdb" -D "$PGDATA" -U postgres --auth-local=trust --auth-host=md5 --pwfile="${PGSOCK}/.pgpass-tmp" >/dev/null
  rm -f "${PGSOCK}/.pgpass-tmp"
  "$PGBIN/pg_ctl" -D "$PGDATA" -o "-p ${PGPORT} -k ${PGSOCK} -c listen_addresses=127.0.0.1" -l "${PGSOCK}/wargipay-pg.log" start
  sleep 2
  PGPASSWORD=postgres "$PGBIN/psql" -h 127.0.0.1 -p "$PGPORT" -U postgres -tAc "SELECT 1 FROM pg_database WHERE datname='wargipay';" | grep -q 1 \
    || PGPASSWORD=postgres "$PGBIN/psql" -h 127.0.0.1 -p "$PGPORT" -U postgres -c "CREATE DATABASE wargipay;"
elif command -v docker >/dev/null 2>&1; then
  echo "⏳ Menjalankan PostgreSQL via Docker…"
  docker compose up -d
  sleep 5
else
  echo "❌ PostgreSQL tidak ditemukan di port ${PGPORT}."
  echo ""
  echo "Pilihan:"
  echo "  1) Jalankan PostgreSQL via Docker:  docker compose up -d"
  echo "  2) Atau pakai PostgreSQL lokal dan sesuaikan DATABASE_URL di .env"
  exit 1
fi

# ── 2. Dependency & schema ──────────────────────────────────────────────────
if [ ! -d node_modules/next ]; then
  echo "⏳ Install dependency…"
  npm install
fi

DB_URL="$(grep '^DATABASE_URL=' .env | cut -d= -f2- | tr -d '"')"
DB_URL_PSQL="${DB_URL%%\?*}"
USER_COUNT="$(psql "$DB_URL_PSQL" -tAc 'SELECT count(*) FROM "User";' 2>/dev/null || echo "")"
if [ -z "$USER_COUNT" ] || [ "$USER_COUNT" = "0" ]; then
  echo "⏳ Menyiapkan schema & akun admin awal…"
  npx prisma db push --skip-generate
  npx tsx prisma/seed.ts
else
  echo "✅ Database siap (${USER_COUNT} user)."
fi

# ── 3. Aplikasi ─────────────────────────────────────────────────────────────
[ -n "$IP" ] && echo "🌐 Akses jaringan: http://${IP}:${PORT}"
echo "🌐 Akses lokal   : http://localhost:${PORT}"
echo "   Tekan Ctrl+C untuk menghentikan aplikasi."
echo ""

if [ "${1:-prod}" = "dev" ]; then
  echo "Mode: DEVELOPMENT (folder build .next-dev, aman untuk production build)"
  exec npm run dev -- -H 0.0.0.0 -p "$PORT"
else
  echo "Mode: PRODUCTION (folder build .next)"
  if [ ! -f .next/BUILD_ID ]; then
    npm run build
  fi
  exec npm start -- -p "$PORT"
fi
