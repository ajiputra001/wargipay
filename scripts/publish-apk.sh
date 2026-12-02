#!/usr/bin/env bash
# Publikasikan APK rilis: hitung SHA-256 & ukuran, perbarui metadata versi,
# unggah ke server, lalu verifikasi lewat domain.
#
# Pakai:
#   scripts/publish-apk.sh [path-apk]
# Default: mobile/build/app/outputs/flutter-apk/app-release.apk
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APK="${1:-$ROOT/mobile/build/app/outputs/flutter-apk/app-release.apk}"
META="$ROOT/public/app-version.json"
KEY="${SSH_KEY:-$HOME/.ssh/wargipay_vps}"
HOST="${VPS_HOST:-root@43.156.231.4}"
BASE="${APP_BASE:-https://wargipay.ajiputra.my.id}"
VPS_APP_DIR="${VPS_APP_DIR:-/root/wargipay}"

[ -f "$APK" ] || { echo "APK tidak ditemukan: $APK"; exit 1; }

VERSION="$(grep -m1 '^version:' "$ROOT/mobile/pubspec.yaml" | sed 's/version: *//')"
NAME="${VERSION%%+*}"
CODE="${VERSION##*+}"
SHA="$(sha256sum "$APK" | cut -d' ' -f1)"
SIZE="$(stat -c%s "$APK")"

echo "versi   : $NAME ($CODE)"
echo "sha256  : $SHA"
echo "ukuran  : $SIZE byte"

python3 - "$META" "$NAME" "$CODE" "$SHA" "$SIZE" <<'PY'
import json, sys
path, version, code, sha, size = sys.argv[1:6]
data = json.load(open(path))
data["version"] = version
data["versionCode"] = int(code)
data["sha256"] = sha
data["size"] = int(size)
data.setdefault("minVersionCode", 0)
json.dump(data, open(path, "w"), ensure_ascii=False, indent=2)
open(path, "a").write("\n")
print("metadata diperbarui:", path)
PY

scp -q -i "$KEY" "$APK" "$HOST:$VPS_APP_DIR/public/wargipay.apk.new"
scp -q -i "$KEY" "$META" "$HOST:$VPS_APP_DIR/public/app-version.json"

ssh -i "$KEY" "$HOST" "cd '$VPS_APP_DIR/public' && chmod 644 wargipay.apk.new && mv -f wargipay.apk.new wargipay.apk"

echo "── verifikasi ──"
curl -fsS "$BASE/api/app/version" | python3 -c "
import sys, json
d = json.load(sys.stdin)['data']
print('endpoint :', d['version'], d['versionCode'])
print('sha256   :', d.get('sha256', '-'))
print('size     :', d.get('size', '-'))
"
curl -fsS -o /tmp/wargipay-published.apk "$BASE/wargipay.apk"
echo "unduh    : $(stat -c%s /tmp/wargipay-published.apk) byte"
echo "sha lokal: $(sha256sum /tmp/wargipay-published.apk | cut -d' ' -f1)"
echo "selesai."
