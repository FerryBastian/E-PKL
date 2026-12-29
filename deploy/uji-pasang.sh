#!/usr/bin/env bash
# Uji pasang.sh tanpa memasang apa pun: perintah sistem diganti tiruan, dan useradd tiruan menggagalkan skrip tepat sebelum
# berkas pertama dibuat. Jalankan di komputer pengembang: bash deploy/uji-pasang.sh
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
[ ! -e /www/wwwroot/diip ] || { echo "Jangan dijalankan di server."; exit 1; }
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/bin"
tiruan() { printf '#!/usr/bin/env bash\n%s\n' "$2" > "$TMP/bin/$1"; chmod +x "$TMP/bin/$1"; }
tiruan id '[ "$1" = -u ] && echo 0'
tiruan ss 'exit 0'
tiruan sudo 'exit 0'
tiruan useradd 'exit 9'
tiruan pg_restore 'cat "${@: -1}"'

FAILED=0
# uji <nama> <isi dump> <teks yang harus muncul> <teks yang tidak boleh muncul>
uji() {
  local src="$TMP/src" out code=0
  rm -rf "$src"; mkdir -p "$src/app/backend/src" "$src/app/frontend/dist" "$src/app/node_modules"
  touch "$src/app/backend/src/server.js" "$src/app/frontend/dist/index.html"
  cp "$HERE/pasang.sh" "$src/"; echo rahasia > "$src/kunci-enkripsi"; printf '%b' "$2" > "$src/db.dump"
  out=$(PATH="$TMP/bin:$PATH" bash "$src/pasang.sh" 2>&1) || code=$?
  if [ "$code" != 0 ] && grep -qF "$3" <<<"$out" && ! grep -qF "$4" <<<"$out" && [ ! -e "$src/kunci-enkripsi" ] && [ ! -e "$src/db.dump" ]; then
    echo "LULUS: $1"
  else
    echo "GAGAL: $1 (kode $code)"; echo "$out"; ls "$src"; FAILED=1
  fi
}
HEAD='COPY public.users (id, name, email, is_active) FROM stdin;\n'
uji "akun .test aktif menghentikan pemasangan" "${HEAD}1\tA\tadmin@contoh.TEST\tt\n2\tB\tb@dtech.co.id\tt\n\\\\\\\\.\n" "admin@contoh.TEST" "== Berkas aplikasi"
uji "akun .test nonaktif dan alamat biasa boleh lewat" "${HEAD}1\tA\tadmin@contoh.test\tf\n2\tB\tb@test.co.id\tt\n3\tC\t\\\\\\\\N\tt\n\\\\\\\\.\n" "== Berkas aplikasi" "Akun contoh"
uji "dump tanpa tabel users menghentikan pemasangan" "-- kosong\n" "GAGAL di baris" "== Berkas aplikasi"
exit "$FAILED"
