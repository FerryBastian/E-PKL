#!/usr/bin/env bash
# Rilis otomatis DIIP. Dijalankan cron tiap 2 menit sebagai root (salinan di /www/diip-autorilis).
# Bila cabang produksi di GitHub menunjuk commit yang belum pernah dicoba: frontend dibangun sebagai pengguna tanpa hak,
# paket disusun, lalu perbarui.sh yang terpasang merilisnya. Commit yang gagal tidak dicoba ulang.
set -u
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
D=/www/diip-autorilis
NODE_BIN=/www/server/nodejs/v24.21.0/bin
BANGUN=diip-bangun
REPO=$D/repo

exec 9>"$D/kunci"
flock -n 9 || exit 0

status() { # keadaan commit tahap
  printf '{"commit":"%s","keadaan":"%s","tahap":"%s","waktu":"%s"}\n' "$2" "$1" "$3" "$(date -u +%FT%TZ)" > "$D/publik/status.tmp"
  chmod 644 "$D/publik/status.tmp"
  mv "$D/publik/status.tmp" "$D/publik/status.json"
}

cd "$REPO" || exit 1
# Gagal bila cabang belum ada atau GitHub tidak terjangkau: coba lagi di putaran berikutnya.
git fetch --quiet --depth 1 origin +refs/heads/produksi:refs/remotes/origin/produksi 2>"$D/fetch-terakhir.log" || exit 0
TARGET=$(git rev-parse origin/produksi)
[ "$TARGET" = "$(cat "$D/terakhir" 2>/dev/null)" ] && exit 0
echo "$TARGET" > "$D/terakhir"

REV=${TARGET:0:7}
LOG=$D/log/$(date +%Y%m%d-%H%M%S)-$REV.log
exec >>"$LOG" 2>&1
echo "== autorilis $REV mulai $(date -Is)"
gagal() { echo "== GAGAL: $1"; status GAGAL "$REV" "$1"; exit 1; }

B= S=
trap 'rm -rf "$B" "$S"' EXIT

status MEMBANGUN "$REV" "build"
B=$(mktemp -d "$D/bangun.XXXXXX") || gagal "build"
git archive "$TARGET" package.json package-lock.json backend/package.json frontend | tar -x -C "$B" || gagal "build"
chown -R "$BANGUN:" "$B" || gagal "build"
# npm menjalankan skrip milik dependency, jadi tidak dijalankan sebagai root dan tidak mewarisi lingkungan root.
bangun() { (cd "$B" && timeout 15m runuser -u "$BANGUN" -- env -i HOME="$B" PATH="$NODE_BIN:$PATH" npm "$@") 9>&-; }
bangun ci --workspace frontend --no-audit --no-fund && bangun run build --workspace frontend
HASIL=$?
# Folder diambil alih dulu: proses build yang muncul lagi tidak boleh menukar berkas saat root menyalinnya.
chown root: "$B" && chmod 700 "$B" || gagal "build"
pkill -KILL -u "$BANGUN"
chown -R root: "$B" || gagal "build"
[ "$HASIL" = 0 ] || gagal "build"
[ ! -L "$B/frontend" ] && [ ! -L "$B/frontend/dist" ] && [ -f "$B/frontend/dist/index.html" ] || gagal "build"

status MEMBANGUN "$REV" "paket"
S=$(mktemp -d "$D/paket.XXXXXX") || gagal "paket"
mkdir -p "$S/app/frontend"
git archive "$TARGET" backend/src backend/assets backend/prisma backend/package.json | tar -x -C "$S/app" || gagal "paket"
git show "$TARGET:deploy/nginx-diip.conf" > "$S/nginx-diip.conf" || gagal "paket"
cp -R "$B/frontend/dist" "$S/app/frontend/" || gagal "paket"
# Tautan simbolik bisa membuat berkas milik root ikut terbit lewat situs.
[ -z "$(find "$S" ! -type f ! -type d)" ] || gagal "paket"
cp "$D/perbarui.sh" "$S/perbarui.sh" || gagal "paket"

status MERILIS "$REV" "rilis"
bash "$S/perbarui.sh" 9>&- || gagal "rilis"

status BERHASIL "$REV" "selesai"
echo "== BERHASIL $(date -Is)"
find "$D/log" -name '*.log' -mtime +90 -delete
