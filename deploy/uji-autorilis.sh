#!/usr/bin/env bash
# Uji autorilis.sh dan pasang-autorilis.sh di folder sementara. Git dipakai sungguhan; npm, nginx, dan perintah root tiruan.
# perbarui.sh juga tiruan (diuji sendiri oleh uji-perbarui.sh). bash deploy/uji-autorilis.sh
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/bin"
tiruan() { printf '#!/usr/bin/env bash\n%s\n' "$2" > "$TMP/bin/$1"; chmod +x "$TMP/bin/$1"; }
tiruan id 'echo 0'
tiruan flock 'exit 0'
tiruan chown "echo chown \"\$*\" >> $TMP/hak.log"
tiruan pkill "echo pkill >> $TMP/hak.log"
tiruan useradd 'exit 0'
tiruan systemctl 'exit 0'
tiruan runuser 'shift 3; exec "$@"'
tiruan nginx "[ ! -e $TMP/nginx-tolak ]"
# "npm run build" menghasilkan dist; berkas frontend/RUSAK menggagalkannya, frontend/TAUTAN menyelipkan tautan simbolik.
tiruan npm '[ "$1" = run ] || exit 0
[ ! -e frontend/RUSAK ] || exit 1
mkdir -p frontend/dist && cat frontend/isi > frontend/dist/index.html
[ ! -e frontend/TAUTAN ] || ln -s /etc/hostname frontend/dist/bocor'
PATH_UJI="$TMP/bin:$PATH"

FAILED=0
lulus() { echo "LULUS: $1"; }
gagal() { echo "GAGAL: $1"; FAILED=1; }
g() { git -C "$TMP/kerja" -c user.name=uji -c user.email=uji@uji.test -c core.autocrlf=false "$@"; }
rilis() { g add -A; g commit -qm "$1"; g push -q origin HEAD:refs/heads/produksi; }

git init -q --bare "$TMP/asal.git"
git init -q "$TMP/kerja"; g remote add origin "$TMP/asal.git"
mkdir -p "$TMP/kerja"/{backend/src,backend/assets,backend/prisma/migrations/a,frontend,deploy}
echo lama > "$TMP/kerja/backend/src/server.js"; echo aset > "$TMP/kerja/backend/assets/logo"
echo skema > "$TMP/kerja/backend/prisma/schema.prisma"; echo sql > "$TMP/kerja/backend/prisma/migrations/a/m.sql"
echo '{}' > "$TMP/kerja/backend/package.json"; echo '{}' > "$TMP/kerja/package.json"; echo '{}' > "$TMP/kerja/package-lock.json"
echo lama > "$TMP/kerja/frontend/isi"; echo "nginx baru" > "$TMP/kerja/deploy/nginx-diip.conf"

D=$TMP/auto
mkdir -p "$D/log" "$D/publik"
git init -q "$D/repo"; git -C "$D/repo" config core.autocrlf false; git -C "$D/repo" remote add origin "$TMP/asal.git"
sed -e "s#^D=.*#D=$D#" -e "s#^export PATH=.*#:#" -e "s#^NODE_BIN=.*#NODE_BIN=$TMP/bin#" "$HERE/autorilis.sh" > "$D/autorilis.sh"
cat > "$D/perbarui.sh" <<EOF
S=\$(cd "\$(dirname "\$0")" && pwd)
echo jalan >> $TMP/perbarui.log
rm -rf $TMP/paket; cp -r "\$S" $TMP/paket
[ ! -e $TMP/perbarui-gagal ]
EOF
jalankan() { KODE=0; PATH="$PATH_UJI" bash "$D/autorilis.sh" > /dev/null 2>&1 || KODE=$?; }
status() { cat "$D/publik/status.json" 2>/dev/null || true; }
kali() { grep -c . "$TMP/perbarui.log" 2>/dev/null || true; }

jalankan
[ "$KODE" = 0 ] && [ ! -e "$D/publik/status.json" ] && lulus "cabang produksi belum ada: diam" || gagal "cabang produksi belum ada (kode $KODE)"

rilis satu; jalankan
REV=$(g rev-parse --short=7 HEAD); P=$TMP/paket
if [ "$KODE" = 0 ] && status | grep -q "\"commit\":\"$REV\",\"keadaan\":\"BERHASIL\"" \
  && [ "$(cat $P/app/backend/src/server.js)" = lama ] && [ "$(cat $P/app/frontend/dist/index.html)" = lama ] \
  && [ -f $P/app/backend/assets/logo ] && [ -f $P/app/backend/prisma/migrations/a/m.sql ] && [ -f $P/app/backend/package.json ] \
  && [ "$(cat $P/nginx-diip.conf)" = "nginx baru" ]; then lulus "commit baru dirilis dengan paket lengkap"
else gagal "commit baru (kode $KODE, status $(status))"; cat "$D"/log/*.log || true; fi
[ -z "$(ls -d "$D"/bangun.* "$D"/paket.* 2>/dev/null)" ] && lulus "folder sementara dibersihkan" || gagal "folder sementara tertinggal"

# Folder build diambil alih root, baru prosesnya dimatikan, sebelum isinya diperiksa dan disalin.
URUT=$(sed -e 's#^chown -R diip-bangun:.*#beri#' -e 's#^chown -R root:.*#ambil-isi#' -e 's#^chown root:.*#ambil-folder#' "$TMP/hak.log" | tr '\n' ' ')
[ "$URUT" = "beri ambil-folder pkill ambil-isi " ] && lulus "folder build diambil alih sebelum disalin" || gagal "urutan hak folder build: $URUT"

jalankan
[ "$KODE" = 0 ] && [ "$(kali)" = 1 ] && lulus "commit yang sama tidak dirilis ulang" || gagal "commit sama dirilis ulang"

sleep 1; touch "$TMP/kerja/frontend/RUSAK"; rilis rusak; jalankan
status | grep -q '"keadaan":"GAGAL","tahap":"build"' && [ "$(kali)" = 1 ] && lulus "build gagal tidak menyentuh produksi" || gagal "build gagal ($(status))"
jalankan
[ "$KODE" = 0 ] && status | grep -q GAGAL && lulus "commit gagal tidak dicoba ulang" || gagal "commit gagal dicoba ulang"

sleep 1; rm "$TMP/kerja/frontend/RUSAK"; touch "$TMP/perbarui-gagal"; rilis tolak; jalankan
status | grep -q '"keadaan":"GAGAL","tahap":"rilis"' && [ "$(kali)" = 2 ] && lulus "perbarui.sh gagal dilaporkan" || gagal "perbarui gagal ($(status))"
rm "$TMP/perbarui-gagal"

# Git Bash menyalin berkas alih-alih membuat tautan, jadi kasus ini hanya berlaku di Linux.
if [[ $(uname) != MINGW* ]]; then
  sleep 1; touch "$TMP/kerja/frontend/TAUTAN"; rilis tautan; jalankan
  status | grep -q '"tahap":"paket"' && [ "$(kali)" = 2 ] && lulus "tautan simbolik di hasil build ditolak" || gagal "tautan simbolik ($(status))"
fi

# Pemasang: nginx hanya diganti bila konfigurasinya persis versi sebelumnya.
W=$TMP/www; mkdir -p "$W/diip/current" "$TMP/vhost" "$TMP/cron" "$TMP/pasang"
cp "$HERE/autorilis.sh" "$HERE/perbarui.sh" "$TMP/pasang/"; echo "nginx baru autorilis.json" > "$TMP/pasang/nginx-diip.conf"
sed -e "s#^D=.*#D=$W/auto#" -e "s#^ROOT=.*#ROOT=$W/diip#" -e "s#^VHOST=.*#VHOST=$TMP/vhost/diip.conf#" \
  -e "s#^CRON=.*#CRON=$TMP/cron/diip-autorilis#" -e "s#^URL=.*#URL=$TMP/asal.git#" -e "s#^NODE_BIN=.*#NODE_BIN=$TMP/bin#" \
  -e "s#^VHOST_SEBELUM=.*#VHOST_SEBELUM=$(echo "nginx lama" | sha256sum | cut -d' ' -f1)#" \
  "$HERE/pasang-autorilis.sh" > "$TMP/pasang/pasang-autorilis.sh"
pasang() { KODE=0; OUT=$(PATH="$PATH_UJI" bash "$TMP/pasang/pasang-autorilis.sh" 2>&1) || KODE=$?; }

echo "nginx lama" > "$TMP/vhost/diip.conf"; pasang
ATAS=$(git -C "$TMP/asal.git" rev-parse produksi)
if [ "$KODE" = 0 ] && grep -q autorilis.json "$TMP/vhost/diip.conf" && grep -q autorilis.sh "$TMP/cron/diip-autorilis" \
  && [ "$(cat "$W/auto/terakhir")" = "$ATAS" ]; then lulus "pemasangan: cron, nginx, dan commit awal"
else gagal "pemasangan (kode $KODE)"; echo "$OUT"; fi
pasang
[ "$KODE" = 0 ] && grep -q autorilis.json "$TMP/vhost/diip.conf" && lulus "pemasangan boleh diulang" || { gagal "pemasangan ulang"; echo "$OUT"; }

echo "diubah orang" > "$TMP/vhost/diip.conf"; pasang
[ "$(cat "$TMP/vhost/diip.conf")" = "diubah orang" ] && grep -qF "tidak disentuh" <<<"$OUT" && lulus "nginx yang sudah diubah tidak disentuh" || gagal "nginx diubah"

echo "nginx lama" > "$TMP/vhost/diip.conf"; touch "$TMP/nginx-tolak"; pasang
[ "$KODE" != 0 ] && [ "$(cat "$TMP/vhost/diip.conf")" = "nginx lama" ] && lulus "nginx ditolak memakai yang lama" || gagal "nginx ditolak (kode $KODE)"
exit "$FAILED"
