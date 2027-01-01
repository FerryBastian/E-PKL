#!/usr/bin/env bash
# Memasang atau memperbarui rilis otomatis DIIP. Dijalankan sebagai root dari folder deploy/ hasil clone repo.
# Boleh diulang; jalankan lagi setiap kali autorilis.sh atau perbarui.sh berubah.
set -Eeuo pipefail
trap 'echo "GAGAL di baris $LINENO."' ERR
[ "$(id -u)" = 0 ] || { echo "Jalankan dengan sudo."; exit 1; }

SRC=$(cd "$(dirname "$0")" && pwd)
D=/www/diip-autorilis
ROOT=/www/wwwroot/diip
VHOST=/www/server/panel/vhost/nginx/diip.dtech-engineering.com.conf
CRON=/etc/cron.d/diip-autorilis
URL=https://github.com/FerryBastian/E-PKL.git
NODE_BIN=/www/server/nodejs/v24.21.0/bin
# nginx-diip.conf sebelum ditambah /autorilis.json (commit f1a3349). Konfigurasi selain itu tidak ditimpa.
VHOST_SEBELUM=991bb26b8ebfe0b39ddeb96eb7cdb3ef6433ecaaedcd54912d7719a5e35f0744
isi() { tr -d '\r' < "$1" | sha256sum | cut -d' ' -f1; }

for f in autorilis.sh perbarui.sh nginx-diip.conf; do
  [ -f "$SRC/$f" ] || { echo "Berkas kurang: $f"; exit 1; }
done
[ -e "$ROOT/current" ] || { echo "DIIP belum terpasang di $ROOT. Dihentikan."; exit 1; }
for c in git flock runuser pkill timeout "$NODE_BIN/npm"; do
  command -v "$c" >/dev/null || { echo "Perintah tidak ditemukan: $c"; exit 1; }
done

id diip-bangun >/dev/null 2>&1 && [ "$(id -u diip-bangun)" != 0 ] \
  || useradd --system --user-group --no-create-home --shell /usr/sbin/nologin diip-bangun
mkdir -p "$D/log" "$D/publik"
# 711: nginx dan pengguna build hanya perlu melewati folder ini.
chmod 711 "$D"; chmod 700 "$D/log"; chmod 755 "$D/publik"
for f in autorilis.sh perbarui.sh; do
  tr -d '\r' < "$SRC/$f" > "$D/$f"; chmod 700 "$D/$f"
done

# Repo publik, jadi server cukup membaca lewat https tanpa kunci apa pun.
[ -d "$D/repo/.git" ] || git init -q "$D/repo"
git -C "$D/repo" remote remove origin 2>/dev/null || true
git -C "$D/repo" remote add origin "$URL"
chmod 700 "$D/repo"

# Isi produksi saat pemasangan dianggap sudah dirilis, supaya memasang tidak memicu rilis.
if [ ! -s "$D/terakhir" ] \
  && git -C "$D/repo" fetch --quiet --depth 1 origin +refs/heads/produksi:refs/remotes/origin/produksi 2>/dev/null; then
  git -C "$D/repo" rev-parse origin/produksi > "$D/terakhir"
  printf '{"commit":"%s","keadaan":"BERHASIL","tahap":"terpasang","waktu":"%s"}\n' \
    "$(cut -c1-7 "$D/terakhir")" "$(date -u +%FT%TZ)" > "$D/publik/status.json"
  chmod 644 "$D/publik/status.json"
fi

echo "*/2 * * * * root $D/autorilis.sh" > "$CRON"
chmod 644 "$CRON"
echo "Cron terpasang."

if [ "$(isi "$VHOST")" = "$(isi "$SRC/nginx-diip.conf")" ]; then
  echo "Nginx sudah sesuai."
elif [ "$(isi "$VHOST")" = "$VHOST_SEBELUM" ]; then
  cp -p "$VHOST" "$D/nginx-sebelum.conf"
  tr -d '\r' < "$SRC/nginx-diip.conf" > "$VHOST"
  if ! nginx -t; then
    cp -p "$D/nginx-sebelum.conf" "$VHOST"; echo "Konfigurasi nginx baru ditolak; yang lama dipakai lagi."; exit 1
  fi
  systemctl reload nginx
  echo "Nginx diperbarui."
else
  echo "Konfigurasi nginx sudah pernah diubah, jadi tidak disentuh. Tambahkan blok /autorilis.json dari nginx-diip.conf."
fi
echo "SELESAI."
