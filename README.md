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

**Setelah `git pull`** (termasuk di server): cukup jalankan server seperti biasa (`npm run dev`, `npm run online`, atau `npm start --workspace=backend`). Sebelum backend menyala, `prisma generate` dan `prisma migrate deploy` berjalan otomatis (`predev`/`prestart`), sehingga skema dan data bawaan yang dikirim lewat migration, seperti daftar kompetensi sertifikat per divisi dari klien, langsung terpasang. Bila `package.json` berubah, jalankan `npm install` lebih dulu.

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

Tunnel membuka server pengembangan ke internet, termasuk akun seed dan tombol Ganti akun. Bagikan alamatnya hanya ke orang yang perlu, dan matikan tunnel setelah selesai.

`/` adalah beranda publik (lowongan, divisi, alur, ketentuan) tanpa login, dan `/lowongan/:id` detail satu lowongan. Setelah masuk, beranda aplikasi ada di `/beranda`. Deskripsi divisi dan kegiatan workshop yang tampil di beranda publik berasal dari seed, karena menu Referensi sudah dihapus; kelak divisi dan workshop diisi dari data karyawan DBIS.

Akun hasil seed: `admin@epkl.test` (kata sandi dari `SEED_ADMIN_PASSWORD`). Di luar produksi juga `hrd@epkl.test` dan `divisi@epkl.test` (DTECH), `hrd-bmi@epkl.test` dan `divisi-bmi@epkl.test` (BMI), `sekolah@epkl.test`, dan `superadmin@epkl.test` (kata sandi dari `SEED_DEV_PASSWORD`). Akun Divisi BMI memakai divisi PRODUKSI BMI (nama di sheet PKL BMI; dibuat tanpa deskripsi bila belum diimpor) dan memegang WORKSHOP MUHASA. Satu penempatan (divisi dan workshop) hanya punya satu PIC Divisi aktif, jadi `divisi@epkl.test` memegang ASSEMBLY PART, WORKSHOP BENER dan akun Divisi lain di bawah memegang workshopnya masing-masing. Seed butuh tabel `companies` dari migration, jadi jalankan `prisma migrate deploy` lebih dulu. Data demo (`SEED_DEMO_DATA=true`) diisi untuk DTECH dan BMI; data demo BMI berisi lima lowongan dibuka dan satu pengajuan menunggu review di divisi PRODUKSI, CDI, AV Moto, dan Marketing, dengan akun PIC contoh `cdi-bmi@epkl.test`, `avmoto-bmi@epkl.test`, dan `marketing-bmi@epkl.test`. Bagian DTECH dan BMI masing-masing dilewati bila perusahaannya sudah punya pengajuan kebutuhan.

Akun `superadmin@epkl.test` untuk demo dan uji manual. Dengan `ROLE_SWITCH_ENABLED=true` di `backend/.env`, setelah masuk muncul tombol **Ganti akun** di bilah atas, di sebelah menu pengguna. Tombol itu membuka daftar nama akun Admin, HRD, Divisi, dan Sekolah yang aktif, dikelompokkan per peran, dengan label DTECH atau BMI di akun HRD dan Divisi; memilih salah satunya memindahkan sesi tanpa keluar dan masuk lagi. Nama paling atas mengembalikan ke akun superadmin, dan selama memakai akun lain tombolnya berwarna biru info. Data yang tampil mengikuti akun yang dipakai, termasuk divisi atau sekolahnya, dan tindakan selama memakai akun lain tercatat atas nama akun tersebut. Setiap peralihan tercatat di audit log. Server menolak menyala bila flag ini aktif di production.

### Data demo

Untuk melihat setiap halaman dalam keadaan berisi, jalankan seed dengan `SEED_DEMO_DATA=true` (di `backend/.env` atau langsung di perintah) pada database yang belum punya pengajuan kebutuhan:

```bash
SEED_DEMO_DATA=true npm run prisma:seed --workspace=backend
```

Isinya dibuat lewat service aplikasi, jadi nomor dokumen, PDF surat, audit log, dan antrean email terbentuk seperti pemakaian biasa. Semua tanggal dihitung dari hari seed dijalankan:

- 7 sekolah dengan MOU aktif, hampir habis, kedaluwarsa, arsip, dan draft; 4 proposal MOU di tahap berbeda; satu akun sekolah menunggu persetujuan HRD.
- 11 pengajuan kebutuhan di semua status (draft sampai terpenuhi), termasuk penolakan "melebihi kuota bulanan".
- 22 pelamar dari jalur sekolah dan siswa mandiri: pengajuan masuk, interview terjadwal, tidak hadir lalu ditolak, ditolak tanpa interview, dan diterima.
- 15 peserta di semua status: Menunggu Data (satu dengan KK ditolak), Data Lengkap, Siap Mulai, Aktif (termasuk peserta di bawah umur dan yang selesai 10 hari lagi), Selesai, Mengundurkan Diri, dan Dikembalikan.
- 6 sesi pembekalan (lewat dan mendatang), 4 perpanjangan (menunggu Divisi, menunggu HRD, disetujui, ditolak), surat semua jenis, pengingat H-14 dan MOU, serta 3 notifikasi gagal.

Akun tambahan (kata sandi `SEED_DEV_PASSWORD`): Divisi `maintenance@epkl.test` (Integrator Electrical, WORKSHOP NOBOREJO), `qc@epkl.test` (OP CNC, WORKSHOP NOBOREJO), `logistik@epkl.test` (INVENTORY PF, WORKSHOP BENER), `pengecatan@epkl.test` (ASSEMBLY PART, WORKSHOP NOBOREJO), dan di data demo BMI `produksi-noborejo-bmi@epkl.test`, `produksi-bener-bmi@epkl.test`, `cdi-bmi@epkl.test`, `avmoto-bmi@epkl.test`, `marketing-bmi@epkl.test`; Sekolah `hubin@smkn2sukamaju.test`, `kerjasama@polmancendana.test`. Di akhir, seed mencetak tautan form data diri dan tautan cek status untuk dicoba tanpa login. Seed yang dijalankan ulang melewati data demo bila pengajuan kebutuhan sudah ada.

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
  prisma/              schema.prisma, migrations/, seed.js, seed-demo.js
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
