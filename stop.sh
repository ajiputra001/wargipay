#!/usr/bin/env bash
# Hentikan aplikasi Wargipay di port 3000 (PostgreSQL tetap berjalan).
set -euo pipefail
PORT="${PORT:-3000}"

PID="$(ss -ltnp 2>/dev/null | grep ":${PORT} " | sed -n 's/.*pid=\([0-9]*\).*/\1/p' | head -1)"
if [ -z "$PID" ]; then
  echo "ℹ️  Tidak ada aplikasi yang berjalan di port ${PORT}."
  exit 0
fi

echo "⏳ Menghentikan aplikasi (PID ${PID}) di port ${PORT}…"
kill "$PID" 2>/dev/null || true
sleep 2

if ss -ltn 2>/dev/null | grep -q ":${PORT} "; then
  echo "⚠️  Masih berjalan, mencoba force stop…"
  kill -9 "$PID" 2>/dev/null || true
  sleep 1
fi

if ss -ltn 2>/dev/null | grep -q ":${PORT} "; then
  echo "❌ Gagal menghentikan proses di port ${PORT}."
  exit 1
fi

echo "✅ Aplikasi dihentikan. Jalankan lagi dengan: ./start.sh"
