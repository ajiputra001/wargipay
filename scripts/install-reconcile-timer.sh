#!/usr/bin/env bash
# Pasang timer rekonsiliasi transaksi untuk user yang sedang menjalankan Wargipay.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
PORT_VALUE="${PORT:-3000}"
UNIT_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
RUNNER_DIR="${XDG_STATE_HOME:-$HOME/.local/state}/wargipay"
RUNNER="$RUNNER_DIR/reconcile-transactions"

if ! command -v systemctl >/dev/null 2>&1 || ! systemctl --user show-environment >/dev/null 2>&1; then
  echo "systemd user session tidak tersedia; pasang timer ini pada host deployment." >&2
  exit 1
fi

if [[ ! -f "$ROOT/.env" ]]; then
  echo "File .env tidak ditemukan di $ROOT." >&2
  exit 1
fi

mkdir -p "$UNIT_DIR"
mkdir -p "$RUNNER_DIR"

# systemd cannot reliably execute a path containing spaces as ExecStart. Keep
# the unit's executable in a space-free user directory, then call the project
# script through a quoted path from this wrapper.
cat > "$RUNNER" <<EOF
#!/usr/bin/env bash
set -euo pipefail
exec "$ROOT/scripts/reconcile-transactions.sh"
EOF
chmod 700 "$RUNNER"

cat > "$UNIT_DIR/wargipay-reconcile.service" <<EOF
[Unit]
Description=Wargipay transaction reconciliation
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
Environment="WGP_APP_URL=http://127.0.0.1:${PORT_VALUE}"
ExecStart=$RUNNER
EOF

cat > "$UNIT_DIR/wargipay-reconcile.timer" <<'EOF'
[Unit]
Description=Reconcile Wargipay pending transactions every 3 minutes

[Timer]
OnBootSec=2min
OnUnitActiveSec=3min
AccuracySec=30s
Persistent=true
Unit=wargipay-reconcile.service

[Install]
WantedBy=timers.target
EOF

chmod 600 "$UNIT_DIR/wargipay-reconcile.service"
systemctl --user daemon-reload
systemctl --user enable --now wargipay-reconcile.timer

echo "Timer aktif: wargipay-reconcile.timer"
systemctl --user status wargipay-reconcile.timer --no-pager --full
