#!/usr/bin/env bash
# Pemasangan pertama DIIP di server aaPanel. Dijalankan sebagai root dari folder rilis yang sudah disiapkan (app/, storage/,
# db.dump, kunci-enkripsi). Berhenti bila DIIP sudah ada, jadi tidak pernah menimpa data.
set -Eeuo pipefail
trap 'echo "GAGAL di baris $LINENO. Aplikasi lain di server tidak diubah."' ERR
[ "$(id -u)" = 0 ] || { echo "Jalankan dengan sudo."; exit 1; }

SRC=$(cd "$(dirname "$0")" && pwd)
# Kunci enkripsi dan dump dihapus di setiap akhir, juga saat gagal atau dihentikan. Untuk mencoba lagi, unggah ulang keduanya.
trap 'rm -f "$SRC/kunci-enkripsi" "$SRC/db.dump"' EXIT
ROOT=/www/wwwroot/diip
DOMAIN=diip.dtech-engineering.com
VHOSTS=/www/server/panel/vhost/nginx
VHOST=$VHOSTS/$DOMAIN.conf
NODE_BIN=/www/server/nodejs/v24.21.0/bin
pg() { (cd / && sudo -u postgres "$@"); }

echo "== Pemeriksaan"
for f in app/backend/src/server.js app/frontend/dist/index.html app/node_modules db.dump kunci-enkripsi; do
  [ -e "$SRC/$f" ] || { echo "Berkas rilis kurang: $f"; exit 1; }
done
[ ! -e "$ROOT" ] || { echo "$ROOT sudah ada. Dihentikan."; exit 1; }
if grep -rlF "$DOMAIN" "$VHOSTS"; then echo "Situs $DOMAIN sudah ada di aaPanel (berkas di atas). Dihentikan."; exit 1; fi
[ -z "$(ss -ltnH 'sport = :3010')" ] || { echo "Port 3010 sudah dipakai. Dihentikan."; exit 1; }
[ -z "$(pg psql -tAc "SELECT 1 FROM pg_database WHERE datname='diip' UNION SELECT 1 FROM pg_roles WHERE rolname='diip'")" ] \
  || { echo "Database atau pengguna database diip sudah ada. Dihentikan."; exit 1; }

# Akun contoh memakai alamat .test dan kata sandinya diketahui banyak orang. Daftarnya dibaca langsung dari dump, sebelum
# ada yang dipasang. Bila tabel users tidak terbaca, pemasangan juga berhenti.
SAMPLE=$(pg_restore --data-only --table=users --file=- "$SRC/db.dump" | awk -F '\t' '
  /^COPY [^ ]*users \(/ {
    found = 1; rows = 1; list = $0; sub(/^[^(]*\(/, "", list); sub(/\).*/, "", list)
    n = split(list, col, /, */); for (i = 1; i <= n; i++) { gsub(/"/, "", col[i]); at[col[i]] = i }
    if (!at["email"] || !at["is_active"]) exit 3
    next
  }
  rows && $0 == "\\." { rows = 0 }
  rows && tolower($at["email"]) ~ /\.test$/ && $at["is_active"] == "t" { print "  " $at["email"] }
  END { if (!found) exit 3 }')
if [ -n "$SAMPLE" ]; then
  echo "Akun contoh ini masih aktif:"; echo "$SAMPLE"
  echo "Nonaktifkan di database asal, buat dump baru, lalu jalankan lagi. Dihentikan."; exit 1
fi

echo "== Berkas aplikasi"
id diip >/dev/null 2>&1 || useradd --system --user-group --home-dir "$ROOT" --no-create-home --shell /usr/sbin/nologin diip
RELEASE=$ROOT/releases/$(date +%Y%m%d%H%M%S)
install -d -m 755 "$ROOT" "$ROOT/releases"
cp -a "$SRC/app" "$RELEASE"
chown -R root:root "$RELEASE"
chmod -R u=rwX,go=rX "$RELEASE"
cp -a "$SRC/storage" "$ROOT/storage"
chown -R diip:diip "$ROOT/storage"
chmod -R u=rwX,go= "$ROOT/storage"

echo "== Database"
DB_PASS=$(openssl rand -hex 24)
pg psql -q -v ON_ERROR_STOP=1 <<SQL
CREATE ROLE diip LOGIN PASSWORD '$DB_PASS';
CREATE DATABASE diip OWNER diip ENCODING 'UTF8' TEMPLATE template0;
REVOKE CONNECT ON DATABASE diip FROM PUBLIC;
SQL
pg pg_restore --no-owner --no-privileges --role=diip --exit-on-error --single-transaction -d diip < "$SRC/db.dump"

echo "== Pengaturan"
( umask 077; cat > "$ROOT/.env" <<ENV
NODE_ENV=production
PORT=3010
DATABASE_URL="postgresql://diip:$DB_PASS@localhost:5432/diip?schema=public"
FRONTEND_ORIGIN=https://$DOMAIN
APP_BASE_URL=https://$DOMAIN
APP_TIMEZONE=Asia/Jakarta
TRUST_PROXY=loopback
JWT_SECRET=$(openssl rand -hex 48)
ACCESS_TOKEN_TTL=15m
# Jangan diganti: data rekening yang tersimpan menjadi tidak terbaca.
DATA_ENCRYPTION_KEY=$(tr -d '\r\n' < "$SRC/kunci-enkripsi")
REFRESH_TOKEN_DAYS=7
STORAGE_PATH=$ROOT/storage
# Isi SMTP yang sebenarnya, lalu ubah MESSAGING_PAUSED menjadi false dan jalankan: systemctl restart diip
SMTP_HOST=localhost
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM="DIIP <no-reply@dtech-engineering.com>"
MESSAGING_PAUSED=true
DBIS_MODE=mock
JOBS_ENABLED=true
LOG_LEVEL=info
ROLE_SWITCH_ENABLED=false
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
APIINDONESIA_API_KEY=
INSTITUTION_FREE_LOOKUP=true
GOWA_BASE_URL=
ENV
)
chown root:diip "$ROOT/.env"; chmod 640 "$ROOT/.env"
ln -s "$ROOT/.env" "$RELEASE/backend/.env"
ln -s "$RELEASE" "$ROOT/current"
(cd "$ROOT/current/backend" && sudo -u diip env PATH="$NODE_BIN:$PATH" HOME=/tmp CHECKPOINT_DISABLE=1 ../node_modules/.bin/prisma migrate deploy | tail -3)

echo "== Service"
install -m 644 "$SRC/diip.service" /etc/systemd/system/diip.service
systemctl daemon-reload
systemctl enable --now diip
for _ in $(seq 1 30); do curl -fs -m 2 http://127.0.0.1:3010/api/v1/health >/dev/null && break; sleep 1; done
curl -fsS -m 3 http://127.0.0.1:3010/api/v1/health || { journalctl -u diip -n 30 --no-pager; exit 1; }
echo

echo "== Nginx"
install -m 644 "$SRC/nginx-diip.conf" "$VHOST"
if ! nginx -t; then rm -f "$VHOST"; echo "Konfigurasi nginx ditolak dan sudah dicabut."; exit 1; fi
systemctl reload nginx

echo "SELESAI: https://$DOMAIN"
