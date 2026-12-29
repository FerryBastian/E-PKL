#!/usr/bin/env bash
# Uji perbarui.sh di folder sementara dengan perintah sistem tiruan. Di Git Bash tautan folder
# diganti junction, jadi pergantian tautan yang sebenarnya hanya teruji di Linux. bash deploy/uji-perbarui.sh
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/bin"
tiruan() { printf '#!/usr/bin/env bash\n%s\n' "$2" > "$TMP/bin/$1"; chmod +x "$TMP/bin/$1"; }
tiruan id 'echo 0'
tiruan sudo 'shift 2; exec "$@"'
tiruan pg_dump 'echo dump'
tiruan chown 'exit 0'
tiruan sleep 'exit 0'
tiruan journalctl 'exit 0'
tiruan systemctl "echo \"\$*\" >> $TMP/systemctl.log"
tiruan nginx "[ ! -e $TMP/nginx-tolak ]"
tiruan curl "grep -q RUSAK $TMP/www/diip/current/backend/src/server.js && exit 22; echo '{\"database\":\"ok\"}'"

if [[ $(uname) == MINGW* ]]; then
  LN='to="${@: -1}"; from="${@: -2:1}"; [ ! -L "$to" ] || cmd //c rmdir "$(cygpath -w "$to")"
if [ -d "$from" ]; then cmd //c mklink //J "$(cygpath -w "$to")" "$(cygpath -w "$from")" > /dev/null; else cp "$from" "$to"; fi'
  tiruan ln "$LN"
  tiruan mv 'from="${@: -2:1}"; to="${@: -1}"; cmd //c rmdir "$(cygpath -w "$to")"; exec /usr/bin/mv "$from" "$to"'
  tiruan install 'if [ "$1" = -d ]; then mkdir -p "${@: -1}"; else cp "${@: -2:1}" "${@: -1}"; fi'
  PATH="$TMP/bin:$PATH"
fi

FAILED=0
siapkan() {
  rm -rf "$TMP/www" "$TMP/src" "$TMP/vhost" "$TMP/systemctl.log" "$TMP/nginx-tolak"
  local old=$TMP/www/diip/releases/1
  mkdir -p "$old"/backend/{src,assets,prisma/migrations/a} "$old"/frontend/dist "$old/node_modules" "$TMP/vhost"
  echo lama > "$old/backend/src/server.js"; echo lama > "$old/frontend/dist/index.html"
  echo paket > "$old/backend/package.json"; echo skema > "$old/backend/prisma/schema.prisma"
  touch "$TMP/www/diip/.env" "$old/node_modules/isi"; ln -s "$TMP/www/diip/.env" "$old/backend/.env"
  ln -s "$old" "$TMP/www/diip/current"
  mkdir -p "$TMP/src/app"; cp -r "$old/backend" "$old/frontend" "$TMP/src/app/"; rm "$TMP/src/app/backend/.env"
  echo baru > "$TMP/src/app/backend/src/server.js"; echo baru > "$TMP/src/app/frontend/dist/index.html"
  echo "nginx lama" > "$TMP/vhost/diip.dtech-engineering.com.conf"; echo "nginx baru" > "$TMP/src/nginx-diip.conf"
  sed -e "s#^ROOT=.*#ROOT=$TMP/www/diip#" -e "s#^VHOST=.*#VHOST=$TMP/vhost/\$DOMAIN.conf#" \
    -e "s#^VHOST_LAMA=.*#VHOST_LAMA=$(echo "nginx lama" | sha256sum | cut -d' ' -f1)#" "$HERE/perbarui.sh" > "$TMP/src/perbarui.sh"
}
# uji <nama> <kode> <isi server.js yang aktif> <isi nginx> <teks yang harus muncul>
uji() {
  local out code=0 aktif vhost
  out=$(PATH="$TMP/bin:$PATH" bash "$TMP/src/perbarui.sh" 2>&1) || code=$?
  aktif=$(cat "$TMP/www/diip/current/backend/src/server.js"); vhost=$(cat "$TMP/vhost/"*.conf)
  if [ "$code" = "$2" ] && [ "$aktif" = "$3" ] && [ "$vhost" = "$4" ] && grep -qF "$5" <<<"$out" \
    && [ -e "$TMP/www/diip/current/backend/.env" ] && [ -e "$TMP/www/diip/current/node_modules/isi" ]; then echo "LULUS: $1"
  else echo "GAGAL: $1 (kode $code, aktif $aktif, nginx $vhost)"; echo "$out"; FAILED=1; fi
}
siapkan; uji "pembaruan biasa" 0 baru "nginx baru" "SELESAI"
[ -s "$(ls "$TMP"/www/diip/cadangan/*.dump)" ] || { echo "GAGAL: cadangan database tidak ada"; FAILED=1; }
siapkan; echo RUSAK > "$TMP/src/app/backend/src/server.js"; uji "versi baru rusak kembali ke versi lama" 1 lama "nginx lama" "Versi lama aktif lagi."
siapkan; mkdir "$TMP/src/app/backend/prisma/migrations/b"; uji "migration baru dihentikan" 1 lama "nginx lama" "Daftar migration berbeda"
siapkan; echo lain > "$TMP/src/app/backend/package.json"; uji "dependency berubah dihentikan" 1 lama "nginx lama" "package.json berbeda"
siapkan; touch "$TMP/nginx-tolak"; uji "nginx ditolak memakai konfigurasi lama" 0 baru "nginx lama" "yang lama dipakai lagi"
siapkan; echo "diubah orang" > "$TMP/vhost/diip.dtech-engineering.com.conf"; uji "nginx yang sudah diubah tidak disentuh" 0 baru "diubah orang" "tidak disentuh"
exit "$FAILED"
