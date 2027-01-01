# Rilis otomatis DIIP

Rilis dari mana saja, tanpa SSH, jaringan kantor, atau sandi sudo:

```bash
node deploy/rilis-jauh.mjs            # rilis commit yang sedang di-checkout
node deploy/rilis-jauh.mjs <commit>   # rilis commit atau cabang tertentu
node deploy/rilis-jauh.mjs --status   # status rilis terakhir
```

Skrip memindahkan cabang `produksi` di GitHub. Server memeriksanya tiap 2 menit, membangun frontend, lalu menjalankan `perbarui.sh` (cadangan database, ganti versi, kembali ke versi lama bila tidak sehat). Statusnya ada di `https://diip.dtech-engineering.com/autorilis.json`.

Commit harus sudah ada di GitHub. Test, lint, dan build tetap dijalankan di komputer pengembang sebelum rilis; server tidak menjalankan test.

## Yang perlu diketahui

- **Siapa pun yang bisa push ke `produksi` bisa merilis ke produksi.** Saat ini itu berarti semua kolaborator repo `FerryBastian/E-PKL`. Kode backend dari cabang itu berjalan di server sebagai pengguna `diip` dan bisa membaca database DIIP.
- Server tidak memeriksa tanda tangan commit. Untuk mempersempit siapa yang bisa merilis, pemilik repo bisa membatasi push ke `produksi` lewat branch ruleset GitHub.
- **Build frontend berjalan di server**, sebagai pengguna `diip-bangun` tanpa hak. `npm ci` mengunduh dependency dari registry npm.
- **Rilis yang mengubah migration, `schema.prisma`, atau `backend/package.json` ditolak** dan dikerjakan manual.
- Dependency backend yang hanya berubah di `package-lock.json` tidak ikut terpasang, karena `node_modules` disalin dari versi lama (sama seperti rilis manual).
- **Commit yang gagal tidak dicoba ulang.** Perbaiki, push commit baru, lalu rilis lagi. Bila gagalnya sementara (jaringan), hapus `/www/diip-autorilis/terakhir` sebagai root.
- Setiap rilis menambah satu folder di `/www/wwwroot/diip/releases` dan satu dump di `cadangan`. Keduanya tidak dihapus otomatis.

## Pemasangan di server (sekali)

Syarat: perubahan ini sudah ada di cabang `main` di GitHub.

1. Di server, sebagai pengguna biasa:

   ```bash
   git clone --depth 1 https://github.com/FerryBastian/E-PKL.git ~/diip-pasang
   sudo bash ~/diip-pasang/deploy/pasang-autorilis.sh
   ```

   Pemasang membuat pengguna `diip-bangun`, folder `/www/diip-autorilis`, cron `/etc/cron.d/diip-autorilis`, dan menambah `/autorilis.json` ke konfigurasi nginx DIIP. Repo publik, jadi tidak perlu deploy key.

2. Hapus folder clone: `rm -rf ~/diip-pasang`.
3. Dari komputer pengembang, rilis pertama: `node deploy/rilis-jauh.mjs origin/main`.

Rilis pertama membuat cabang `produksi`. `perbarui.sh` dan `autorilis.sh` dipakai dari salinan di `/www/diip-autorilis`, bukan dari commit yang dirilis. Bila salah satunya berubah, ulangi langkah 1 dan 2.

## Bila rilis gagal

| Tahap | Artinya | Produksi |
|---|---|---|
| `build` | `npm ci` atau `vite build` gagal | tidak tersentuh |
| `paket` | penyusunan paket gagal atau hasil build memuat tautan simbolik | tidak tersentuh |
| `rilis` | `perbarui.sh` berhenti | lihat log: ditolak sebelum diubah, atau kembali ke versi lama |

Log: `/www/diip-autorilis/log/` (hanya root).

Kembali ke versi sebelumnya: `node deploy/rilis-jauh.mjs <commit lama> --paksa`. Untuk migration tidak berlaku, karena rilis bermigration selalu manual.

## Mematikan

Sebagai root: `rm /etc/cron.d/diip-autorilis`.
