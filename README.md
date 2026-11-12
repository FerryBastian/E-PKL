# E-PKL

Sistem digitalisasi PKL. Stack: Vue 3 + Vite + Tailwind CSS 4 (frontend), Express 5 + Prisma + PostgreSQL (backend), dalam satu npm workspace.

Dokumen acuan ada di `docs/`: ruang lingkup dan fase di `instruksi-alur-pengeerjaan.md`, tampilan di `DESIGN.md` dan `warna.md`, endpoint di `api.md` dan `openapi.json`, hasil review keamanan dan uji beban di `keamanan.md`, riwayat perubahan di `riwayat-pengerjaan.md`.

## Setup

1. Buat database, misalnya `createdb pkl_db`. Pengguna database perlu hak `CREATEDB`, karena `prisma migrate dev` dan test membuat database bantu.
2. Salin `backend/.env.example` ke `backend/.env`, lalu isi minimal `DATABASE_URL`, `JWT_SECRET` dan `DATA_ENCRYPTION_KEY` (masing-masing 32 karakter acak atau lebih; kunci enkripsi jangan diganti setelah ada data karena nomor rekening tersimpan terenkripsi), dan `SEED_ADMIN_PASSWORD` (12 karakter atau lebih).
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

### Akses dari luar lewat ngrok

Jalankan satu perintah ini sebagai pengganti `npm run dev`. Perintah ini menyalakan backend, frontend, dan tunnel sekaligus, dan menghentikan ketiganya bila salah satu berhenti atau saat menekan `Ctrl+C`:

```bash
npm run online
```

Alamatnya tetap, yaitu domain ngrok yang tertulis di skrip `online` pada `package.json`. Ganti di sana bila memakai akun ngrok lain. Satu tunnel ke port frontend sudah cukup, karena API ikut lewat proxy Vite. Pastikan `npm run dev` tidak sedang berjalan, karena port-nya sama.

`APP_BASE_URL` dipakai untuk tautan di email dan alamat kembali Masuk dengan Google. Masuk dengan Google lewat ngrok hanya berjalan bila `<APP_BASE_URL>/api/v1/auth/google/callback` sudah didaftarkan di Authorized redirect URI pada Google Cloud Console. Selama `npm run online` berjalan, Masuk dengan Google dari localhost ikut kembali ke alamat ngrok.

Tunnel membuka server pengembangan ke internet, termasuk tombol Ganti akun bila aktif. Bagikan alamatnya hanya ke orang yang perlu, dan matikan tunnel setelah selesai.

`/` adalah beranda publik (lowongan, divisi, alur, ketentuan) tanpa login, dan `/lowongan/:id` detail satu lowongan. Setelah masuk, beranda aplikasi ada di `/beranda`. Divisi dan workshop berasal dari impor sheet PKL atau diisi HRD; kelak diisi dari data karyawan DBIS.

Seed hanya mengisi data awal: pengaturan dan akun admin (`SEED_ADMIN_EMAIL`, bawaan `admin@epkl.test`, kata sandi dari `SEED_ADMIN_PASSWORD`). Perusahaan DTECH dan BMI dibuat oleh migration, jadi jalankan `prisma migrate deploy` lebih dulu. Akun HRD, Divisi, dan instansi dibuat lewat aplikasi; peserta PKL berjalan bisa diimpor dari sheet dengan `backend/scripts/impor-sheet-pkl.js`. Sejak 2026-11-12 seeder tidak lagi membuat akun, divisi, sekolah, atau data demo contoh, karena sistem mulai memakai data asli.

Dengan `ROLE_SWITCH_ENABLED=true` di `backend/.env`, akun yang ditandai `can_switch_role` mendapat tombol **Ganti akun** di bilah atas untuk berpindah ke akun Admin, HRD, Divisi, dan Sekolah yang aktif tanpa keluar dan masuk lagi. Setiap peralihan tercatat di audit log. Server menolak menyala bila flag ini aktif di production.

`DBIS_MODE` bawaan `mock`: semua panggilan DBIS hanya dicatat di `dbis_sync_logs` dan akun dianggap langsung aktif.

Tanpa `SMTP_HOST`, email tidak dikirim ke mana pun: worker outbox mencetaknya di log backend. Di mode development isi email ikut dicetak, termasuk tautan atur ulang kata sandi.

## Skill Claude Code

Skill proyek ada di `.claude/skills/` dan terbaca di sesi Claude Code berikutnya. `docs/DESIGN.md` dan `docs/warna.md` tetap menjadi acuan tampilan E-PKL.

| Skill | Cara pakai | Sumber |
| --- | --- | --- |
| `web-design-guidelines` | Otomatis saat meninjau UI. Aturannya diambil dari repo Vercel setiap dijalankan | `vercel-labs/agent-skills` |
| `playwright-cli` | Otomatis untuk mencoba aplikasi di browser. Butuh `npm install -g --prefix ~/.local @playwright/cli@0.1.23` dan `playwright-cli install-browser chromium` | `microsoft/playwright-cli` |
| `design-taste-frontend` | Hanya bila dipanggil `/design-taste-frontend`, karena skill ini memilih arah desain baru. Untuk E-PKL pakai `--keep palette,type`. Inspektornya butuh `CHROME_PATH` berisi lokasi Chromium dari Playwright, misalnya `~/.cache/ms-playwright/chromium-1252/chrome-linux64/chrome` | `Leonxlnx/taste-skill` |
| `image-to-code` | Hanya bila dipanggil `/image-to-code`. Butuh alat pembuat gambar | `Leonxlnx/imagegen-skills` |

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
