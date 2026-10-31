# E-PKL

Sistem digitalisasi PKL. Stack: Vue 3 + Vite + Tailwind CSS 4 (frontend), Express 5 + Prisma + PostgreSQL (backend), dalam satu npm workspace.

Dokumen acuan ada di `docs/`: ruang lingkup dan fase di `instruksi-alur-pengeerjaan.md`, tampilan di `DESIGN.md` dan `warna.md`, endpoint di `api.md` dan `openapi.json`, hasil review keamanan dan uji beban di `keamanan.md`, riwayat perubahan di `riwayat-pengerjaan.md`.

## Setup

1. Buat database, misalnya `createdb pkl_db`. Pengguna database perlu hak `CREATEDB`, karena `prisma migrate dev` dan test membuat database bantu.
2. Salin `backend/.env.example` ke `backend/.env`, lalu isi minimal `DATABASE_URL`, `JWT_SECRET` dan `DATA_ENCRYPTION_KEY` (masing-masing 32 karakter acak atau lebih; kunci enkripsi jangan diganti setelah ada data karena nomor rekening tersimpan terenkripsi), dan `SEED_ADMIN_PASSWORD` (12 karakter atau lebih). Isi `SEED_DEV_PASSWORD` jika ingin akun contoh hrd, divisi, dan sekolah.
3. Salin `frontend/.env.example` ke `frontend/.env`.
4. Pasang dependency, jalankan migration, dan isi data awal:
   ```bash
   npm install
   npm run prisma:migrate --workspace=backend
   npm run prisma:seed --workspace=backend
   ```
5. Jalankan keduanya: `npm run dev`.

| Bagian | Alamat |
| --- | --- |
| Frontend | http://localhost:5190 |
| API | http://localhost:3010/api/v1 |
| Cek API dan database | http://localhost:3010/api/v1/health |

Server Vite meneruskan `/api/v1` ke backend, jadi frontend memanggil `/api/v1/...` langsung.

Akun hasil seed: `admin@epkl.test` (kata sandi dari `SEED_ADMIN_PASSWORD`). Di luar produksi juga `hrd@epkl.test`, `divisi@epkl.test`, `sekolah@epkl.test`, dan `superadmin@epkl.test` (kata sandi dari `SEED_DEV_PASSWORD`).

Akun `superadmin@epkl.test` untuk demo dan uji manual. Dengan `ROLE_SWITCH_ENABLED=true` di `backend/.env`, setelah masuk muncul strip **Mode demo** di bawah judul halaman. Dropdown di strip itu memindahkan sesi ke akun Admin, HRD, Divisi, atau Sekolah mana pun yang aktif, tanpa keluar dan masuk lagi. Pilihan pertama di dropdown mengembalikan ke akun superadmin. Data yang tampil mengikuti akun yang dipakai, termasuk divisi atau sekolahnya, dan tindakan selama memakai akun lain tercatat atas nama akun tersebut. Setiap peralihan tercatat di audit log. Server menolak menyala bila flag ini aktif di production.

`DBIS_MODE` bawaan `mock`: semua panggilan DBIS hanya dicatat di `dbis_sync_logs` dan akun dianggap langsung aktif.

Tanpa `SMTP_HOST`, email tidak dikirim ke mana pun: worker outbox mencetaknya di log backend. Di mode development isi email ikut dicetak, termasuk tautan atur ulang kata sandi.

## Test dan lint

```bash
npm test --workspace=backend    # memakai database <nama>_test, dibuat otomatis
npm test --workspace=frontend
npm run lint
```

Test backend menerapkan migration ke database `_test` lalu mengosongkan tabel di setiap test. Database yang namanya tidak berakhiran `_test` tidak akan disentuh.

Setelah menambah atau mengubah route atau skema validasi, bangkitkan ulang dokumentasi OpenAPI:

```bash
npm run docs:openapi --workspace=backend    # menulis docs/openapi.json
```

## Struktur

```
backend/
  prisma/              schema.prisma, migrations/, seed.js
  src/
    app.js, server.js, routes.js
    config/            env, prisma, logger, mail, zod, definisi settings
    middleware/        request id, log, auth, validate, upload, rate limit, error handler
    modules/<modul>/   <modul>.routes, .controller, .service, .repository, .schema
    jobs/              cron (worker outbox)
    utils/
  tests/
frontend/
  src/
    api/               client.js (token dan refresh otomatis) + satu file per modul
    assets/main.css    token warna dan tema
    components/        komponen dasar (DESIGN.md bagian 6)
    layouts/           AppLayout (sidebar), PublicLayout
    lib/               label status, format tanggal/angka, menu
    router/ stores/ views/
```

Aturan bisnis hanya ada di `service`. Perubahan skema selalu lewat `npm run prisma:migrate --workspace=backend -- --name <nama>`.
