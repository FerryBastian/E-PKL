#!/usr/bin/env bash
# Uji rilis-jauh.mjs terhadap repo git sementara dan server status tiruan. bash deploy/uji-rilis-jauh.sh
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
TMP=$(mktemp -d); SERVER=
trap '[ -z "$SERVER" ] || kill "$SERVER" 2>/dev/null; rm -rf "$TMP"' EXIT
FAILED=0
g() { git -C "$TMP/kerja" -c user.name=uji -c user.email=uji@uji.test -c core.autocrlf=false "$@"; }
simpan() { g add -A; g commit -qm "$1"; g push -q origin HEAD:main; }

git init -q --bare "$TMP/asal.git"
git init -q "$TMP/kerja"; g remote add origin "$TMP/asal.git"
mkdir -p "$TMP/kerja"/{deploy,backend/prisma/migrations/a,frontend}
cp "$HERE/rilis-jauh.mjs" "$TMP/kerja/deploy/"
echo '{}' > "$TMP/kerja/backend/package.json"; echo skema > "$TMP/kerja/backend/prisma/schema.prisma"
echo sql > "$TMP/kerja/backend/prisma/migrations/a/m.sql"; echo satu > "$TMP/kerja/frontend/isi"
simpan satu; SATU=$(g rev-parse HEAD)

# Server status tiruan: menjawab isi status.json.
cat > "$TMP/server.cjs" <<'EOF'
const http = require('node:http'), fs = require('node:fs'), [, , status, port] = process.argv;
const s = http.createServer((q, r) => { try { r.end(fs.readFileSync(status)); } catch { r.statusCode = 404; r.end(); } });
s.listen(0, '127.0.0.1', () => fs.writeFileSync(port, String(s.address().port)));
EOF
node "$TMP/server.cjs" "$TMP/status.json" "$TMP/port" & SERVER=$!
for _ in $(seq 1 50); do [ -s "$TMP/port" ] && break; sleep 0.1; done
export DIIP_URL="http://127.0.0.1:$(cat "$TMP/port")" DIIP_JEDA_MS=100 DIIP_BATAS_MS=2000

jawab() { printf '{"commit":"%s","keadaan":"%s","tahap":"%s","waktu":"w"}' "${1:0:7}" "$2" "$3" > "$TMP/status.json"; }
produksi() { git -C "$TMP/asal.git" rev-parse --verify -q produksi || echo belum; }
# uji <nama> <kode> <commit produksi sesudahnya> <teks yang harus muncul> [argumen...]
uji() {
  local nama=$1 kode=$2 ref=$3 teks=$4 out code=0; shift 4
  out=$(cd "$TMP/kerja" && node deploy/rilis-jauh.mjs "$@" 2>&1) || code=$?
  if [ "$code" = "$kode" ] && [ "$(produksi)" = "$ref" ] && grep -qF -- "$teks" <<<"$out"; then echo "LULUS: $nama"
  else echo "GAGAL: $nama (kode $code, produksi $(produksi))"; echo "$out"; FAILED=1; fi
}

jawab "$SATU" BERHASIL selesai
uji "rilis pertama membuat cabang produksi" 0 "$SATU" "RILIS BERHASIL"
uji "status saja" 0 "$SATU" "BERHASIL" --status

echo dua > "$TMP/kerja/frontend/isi"; g commit -qam dua
uji "commit yang belum di GitHub ditolak" 1 "$SATU" "belum ada di GitHub"
g push -q origin HEAD:main; DUA=$(g rev-parse HEAD)
jawab "$DUA" GAGAL build
uji "rilis gagal di server memberi kode 1" 1 "$DUA" "RILIS GAGAL"

uji "mundur tanpa --paksa ditolak" 1 "$DUA" "--paksa" "$SATU"
jawab "$SATU" BERHASIL selesai
uji "mundur dengan --paksa" 0 "$SATU" "RILIS BERHASIL" "$SATU" --paksa

mkdir "$TMP/kerja/backend/prisma/migrations/b"; echo sql > "$TMP/kerja/backend/prisma/migrations/b/m.sql"; simpan migration
uji "migration baru tidak dikirim" 1 "$SATU" "perlu rilis manual"

rm -rf "$TMP/kerja/backend/prisma/migrations/b"; echo '{"x":1}' > "$TMP/kerja/backend/package.json"; simpan dependency
uji "dependency backend berubah tidak dikirim" 1 "$SATU" "backend/package.json"

echo '{}' > "$TMP/kerja/backend/package.json"; echo tiga > "$TMP/kerja/frontend/isi"; simpan tiga; TIGA=$(g rev-parse HEAD)
jawab "$DUA" BERHASIL selesai
uji "server belum merilis: menyerah setelah batas waktu" 2 "$TIGA" "Belum selesai"
exit "$FAILED"
