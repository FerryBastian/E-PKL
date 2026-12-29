#!/usr/bin/env bash
# Pembaruan DIIP yang sudah terpasang. Dijalankan sebagai root dari folder paket rilis (app/, nginx-diip.conf).
# Hanya untuk rilis tanpa migration dan tanpa perubahan dependency; selain itu berhenti sebelum mengubah apa pun.
# Bila versi baru tidak sehat, versi lama dipasang kembali.
set -Eeuo pipefail
trap 'echo "GAGAL di baris $LINENO."' ERR
[ "$(id -u)" = 0 ] || { echo "Jalankan dengan sudo."; exit 1; }

SRC=$(cd "$(dirname "$0")" && pwd)
ROOT=/www/wwwroot/diip
DOMAIN=diip.dtech-engineering.com
VHOST=/www/server/panel/vhost/nginx/$DOMAIN.conf
HEALTH=http://127.0.0.1:3010/api/v1/health
# nginx-diip.conf dari pemasangan pertama (commit 7cea28a). Konfigurasi yang sudah diubah orang tidak ditimpa.
VHOST_LAMA=d167399f00689c3c08494318063db56a7a548910b0041442c42fbf032d7f115c
pg() { (cd / && sudo -u postgres "$@"); }
isi() { tr -d '\r' < "$1" | sha256sum | cut -d' ' -f1; }
sehat() {
  for _ in $(seq 1 30); do curl -fs -m 2 "$HEALTH" 2>/dev/null | grep -q '"database":"ok"' && return 0; sleep 1; done
  return 1
}
tuju() { ln -sfn "$1" "$ROOT/current.baru" && mv -Tf "$ROOT/current.baru" "$ROOT/current"; }

echo "== Pemeriksaan"
for f in backend/src/server.js backend/prisma/schema.prisma backend/assets backend/package.json frontend/dist/index.html; do
  [ -e "$SRC/app/$f" ] || { echo "Berkas rilis kurang: $f"; exit 1; }
done
[ -L "$ROOT/current" ] || { echo "DIIP belum terpasang di $ROOT. Dihentikan."; exit 1; }
OLD=$(readlink -f "$ROOT/current")
for f in backend/package.json backend/prisma/schema.prisma; do
  [ "$(isi "$SRC/app/$f")" = "$(isi "$OLD/$f")" ] || { echo "$f berbeda dari yang terpasang. Dihentikan."; exit 1; }
done
[ "$(ls "$SRC/app/backend/prisma/migrations")" = "$(ls "$OLD/backend/prisma/migrations")" ] \
  || { echo "Daftar migration berbeda dari yang terpasang. Dihentikan."; exit 1; }
sehat || { echo "DIIP yang sekarang tidak sehat. Periksa dulu: journalctl -u diip -n 50. Dihentikan."; exit 1; }

echo "== Cadangan database"
STAMP=$(date +%Y%m%d%H%M%S)
install -d -m 700 "$ROOT/cadangan"
( umask 077; pg pg_dump -Fc diip > "$ROOT/cadangan/diip-$STAMP.dump" )
[ -s "$ROOT/cadangan/diip-$STAMP.dump" ]

echo "== Berkas aplikasi"
NEW=$ROOT/releases/$STAMP
# node_modules dan tautan .env diambil dari versi yang terpasang.
cp -a "$OLD" "$NEW"
rm -rf "$NEW/backend/src" "$NEW/backend/assets" "$NEW/frontend/dist"
cp -r "$SRC/app/backend/src" "$SRC/app/backend/assets" "$NEW/backend/"
cp -r "$SRC/app/frontend/dist" "$NEW/frontend/"
for d in "$NEW/backend/src" "$NEW/backend/assets" "$NEW/frontend/dist"; do
  chown -R root:root "$d"; chmod -R u=rwX,go=rX "$d"
done
[ -e "$NEW/backend/.env" ]

echo "== Ganti versi"
kembali() {
  trap - ERR
  echo "Versi baru gagal. Kembali ke $OLD."
  journalctl -u diip -n 30 --no-pager || true
  tuju "$OLD"; systemctl restart diip
  if sehat; then echo "Versi lama aktif lagi."; else echo "Versi lama juga tidak menjawab. Periksa: journalctl -u diip -n 50"; fi
  exit 1
}
trap kembali ERR
tuju "$NEW"
systemctl restart diip
sehat || kembali
trap 'echo "GAGAL di baris $LINENO. Versi baru tetap aktif."' ERR

echo "== Nginx"
if [ "$(isi "$VHOST")" = "$(isi "$SRC/nginx-diip.conf")" ]; then
  echo "Sudah sesuai."
elif [ "$(isi "$VHOST")" = "$VHOST_LAMA" ]; then
  cp -p "$VHOST" "$ROOT/cadangan/nginx-$STAMP.conf"
  install -m 644 "$SRC/nginx-diip.conf" "$VHOST"
  if nginx -t; then systemctl reload nginx; else
    cp -p "$ROOT/cadangan/nginx-$STAMP.conf" "$VHOST"; echo "Konfigurasi nginx baru ditolak; yang lama dipakai lagi."
  fi
else
  echo "Konfigurasi nginx di server sudah pernah diubah, jadi tidak disentuh. Bandingkan sendiri dengan nginx-diip.conf."
fi

echo "SELESAI: https://$DOMAIN"
echo "Versi sebelumnya: $OLD"
echo "Cadangan database: $ROOT/cadangan/diip-$STAMP.dump"
