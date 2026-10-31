# Riwayat Pengerjaan

Catatan kronologis setiap perubahan pada repo ini. Entri terbaru selalu di atas.

Sumber utama untuk menyusun dokumentasi rilis dan changelog di akhir pekerjaan. Aturan pengisian ada di `CLAUDE.md`.

## Format entri

```md
## YYYY-MM-DD: Judul singkat perubahan

**Ruang lingkup:** backend | frontend | docs | infra (boleh lebih dari satu)

**Alasan:** kenapa perubahan ini dikerjakan, yaitu masalah atau permintaan yang mendasarinya.

**Perubahan:**

- `path/ke/file.js`: apa yang berubah di file ini.
- `path/ke/file-lain.vue`: dst.

**Verifikasi:** perintah yang dijalankan dan hasilnya (mis. `npm test`: 42 lulus, 0 gagal),
atau "belum diverifikasi" beserta alasannya.

**Catatan:** hal yang perlu diingat, misalnya utang teknis, langkah manual, atau dampak ke bagian lain.
```

Bagian Catatan opsional. Bagian lainnya wajib diisi.

---

# Entri

## 2026-10-31: Fase 0 backend: auth, files, settings, audit, outbox

**Ruang lingkup:** backend | docs

**Alasan:** memulai Fase 0 sesuai instruksi bagian 10: merapikan kerangka ke struktur per modul dan membangun fondasi yang dipakai semua fase berikutnya.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261031034932_fondasi/`: tabel `users`, `refresh_tokens`, `divisions`, `workshops`, `majors`, `schools`, `settings`, `files`, `secure_tokens`, `audit_logs`, `notification_outbox` beserta enum peran, jenis sekolah, tujuan token, channel, dan status notifikasi.
- `backend/prisma/seed.js`: nilai awal `settings`, akun admin (`SEED_ADMIN_PASSWORD`), dan di luar produksi data contoh divisi/workshop/jurusan/sekolah serta akun hrd, divisi, sekolah (`SEED_DEV_PASSWORD`).
- `backend/src/modules/`: struktur per modul menggantikan folder per lapisan. Modul `auth` (login, refresh berotasi, logout, me, lupa/atur ulang kata sandi), `users` (repository), `files` (unggah dan unduh), `references/settings`, `audit`, `notifications` (template file, outbox, worker, monitoring), `health`.
- `backend/src/middleware/`: `auth.js` (`authenticate`, `authorize`), `validate.js`, `upload.js`, `rate-limit.js`, `request-log.js`. `error-handler.js` menangani error multer dan memakai logger.
- `backend/src/config/`: `env.js` mewajibkan `JWT_SECRET` dan `APP_BASE_URL` (plus `SMTP_HOST`/`SMTP_FROM` di produksi), `logger.js`, `mail.js`, `zod.js` (pesan validasi bahasa Indonesia), `settings-definitions.js` (daftar tunggal kunci settings beserta validasinya).
- `backend/src/routes.js`, `app.js`: prefix diubah dari `/api` ke `/api/v1`. `server.js` menjalankan cron worker outbox (`src/jobs/`).
- `backend/src/utils/`: `successList` untuk respons daftar dengan `meta`, `pagination.js`, `tokens.js`.
- `backend/tests/`, `backend/vitest.config.js`: test integrasi dengan database terpisah `<nama>_test`.
- `backend/package.json`, `package-lock.json`: dependency `argon2`, `jsonwebtoken`, `multer`, `nodemailer`, `node-cron`, `express-rate-limit`, `file-type`, dev `vitest`, `supertest`; script `test`, `prisma:seed`, `prisma:reset`. Dependency frontend (`@fontsource/ibm-plex-*`, `@carbon/icons`, dev `vitest`, `jsdom`, `@vue/test-utils`) ikut terpasang di lockfile yang sama.
- `backend/.env.example`: variabel baru (JWT, SMTP, storage, jobs, log, seed).
- `.gitignore`: `backend/storage/`.
- `docs/api.md`: baru, daftar endpoint Fase 0 dan kode error.
- `CLAUDE.md`: aturan ke-4, tanpa atribusi Claude di commit dan PR.

**Verifikasi:** `npm test --workspace=backend`: 36 lulus, 0 gagal (4 file: auth, files, notifications, settings-audit). `npm run lint --workspace=backend`: bersih. `prisma migrate dev` dan `prisma db seed` berhasil di `pkl_db`; `GET /api/v1/health` dan login admin dicoba manual lewat curl.

**Catatan:**

- Refresh token berupa token acak yang di-hash, bukan JWT, supaya bisa dicabut. Karena itu `JWT_REFRESH_SECRET` dari instruksi bagian 3 tidak dipakai.
- Prisma menolak `migrate reset` yang dijalankan agen AI. Test memakai `prisma migrate deploy` ke database `_test` lalu mengosongkan tabel per test; pengosongan menolak berjalan di database yang namanya tidak berakhiran `_test`.
- Channel `dbis` di outbox selalu gagal dengan pesan "Channel DBIS belum tersedia" sampai adapter dibangun di Fase 6.
- Konfigurasi seed masih di `package.json#prisma`; Prisma memberi peringatan bahwa ini dihapus di Prisma 7.
- `.env` lokal ditambah `APP_BASE_URL`, `JWT_SECRET`, `STORAGE_PATH`, dan kata sandi seed acak. File ini tidak di-commit.

## 2026-10-31: Penunjuk dokumen acuan di CLAUDE.md

**Ruang lingkup:** docs

**Alasan:** sesi berikutnya perlu langsung membaca instruksi, DESIGN.md, dan warna.md tanpa diingatkan.

**Perubahan:**

- `CLAUDE.md`: aturan ketiga ditambahkan, yaitu daftar dokumen di `docs/` yang wajib dibaca dan kapan masing-masing dipakai. Kalimat pembuka diubah dari "Dua aturan" menjadi "Tiga aturan".

**Verifikasi:** belum diverifikasi. Aturan baru baru berlaku setelah sesi baru dibuka.

## 2026-10-31: Dokumen desain, warna, dan penyesuaian instruksi

**Ruang lingkup:** docs

**Alasan:** warna.md disalin dari proyek lain sehingga ada token ganda, path yang salah, dan pasangan warna yang belum diuji. Proyek belum punya arah tipografi, jarak, dan tata letak. Instruksi pengerjaan perlu disesuaikan dengan kerangka kode yang sudah ada (Prisma, struktur per modul, prefix API, format error).

**Perubahan:**

- `docs/warna.md`: ditulis ulang. Nilai palet tetap. Token `aksen` yang punya dua nilai dipecah menjadi `primer` dan `aksen-nav`, ditambah token `garis`, `primer-hover`, `primer-lembut`, pemetaan warna status, aturan pemakaian, daftar pasangan yang gagal, dan path CSS diganti ke `frontend/src/assets/main.css`.
- `docs/DESIGN.md`: baru. Kesan visual dan dial, motif Jejak Tahap, tipografi IBM Plex, skala jarak, tata letak per lebar layar, komponen, keadaan layar, gerak, tema, dan alasan setiap keputusan.
- `docs/instruksi-alur-pengeerjaan.md`: Prisma menggantikan knex, struktur per modul ditetapkan beserta isi file per modul, format respons dan error disamakan dengan helper yang ada, `APP_TIMEZONE` menggantikan `TZ`, langkah Fase 0 disesuaikan dengan kerangka awal, rujukan ke DESIGN.md dan warna.md.
- `docs/riwayat-pengerjaan.md`: template entri dibungkus blok kode, tanda pisah panjang diganti titik dua, ruang lingkup memakai `backend`/`frontend`.

**Verifikasi:** seluruh pasangan di warna.md bagian 5 (56 pasangan, kedua mode) dihitung ulang dengan formula WCAG 2.x. Semua pasangan teks lolos 4.5:1, semua batas komponen lolos 3:1, dan 4 pasangan yang gagal dicatat sebagai larangan. Tidak ada perubahan kode, jadi tidak ada test yang dijalankan.

**Catatan:** DESIGN.md masih berstatus usulan dan belum disetujui. Pustaka ikon, logo, dan nama perusahaan belum diputuskan.
