# Review Keamanan dan Pengerasan

Hasil review Fase 8 terhadap instruksi bagian 12 (Keamanan dan Data Pribadi) dan checklist bagian 13. Tanggal review: 31 Oktober 2026, branch `fondasi`.

## Ringkasan

- Delapan butir bagian 12 sudah dipenuhi. Butir 7 dan 8 terpenuhi sebagian; sisanya menunggu kebijakan HRD dan Legal.
- Lima temuan diperbaiki di Fase 8: token tercatat di log, satu endpoint token tanpa rate limit, zod versi rentan, belum ada pernyataan persetujuan wali, dan kebijakan referrer di halaman bertoken.
- Dua temuan `npm audit` diterima sebagai risiko karena tidak terjangkau input pengguna. Alasannya ada di bagian "Dependency".

## Butir bagian 12

| No | Ketentuan | Status | Bukti di kode |
|---|---|---|---|
| 1 | Hash password, batasi login, rate limit endpoint publik dan token | Terpenuhi | `argon2` di `modules/auth`. `middleware/rate-limit.js`: login 10 percobaan gagal/15 menit (login berhasil tidak dihitung), Masuk dengan Google 30 permintaan/15 menit (jatah sendiri; saat habis dialihkan ke halaman Masuk dengan `alasan=google-terlalu-sering`), reset/daftar/verifikasi 5/15 menit, portal publik 60/menit, pengajuan dan kiriman form 10/15 menit. Daftar endpoint tanpa login dikunci oleh `tests/openapi.test.js` |
| 2 | Token tautan acak ≥32 byte, disimpan sebagai hash, punya masa berlaku, satu tujuan | Terpenuhi | `utils/tokens.js` (32 byte, SHA-256). `secure_tokens.purpose` dicek di setiap pemakaian. Masa berlaku dari `settings` (`*_ttl_*`). Token form data diri sekali pakai |
| 3 | File di luar folder publik, nama acak, tipe dari isi, ukuran dibatasi, akses lewat endpoint berperan | Terpenuhi | `modules/files`: `STORAGE_PATH` di luar `public` dan di luar git, nama acak 16 byte heksadesimal, `file-type` membaca isi, batas `settings.upload_max_size_mb`. `GET /files/:id` memeriksa `canAccess`. Dokumen peserta diunggah tanpa login, jadi hanya HRD/admin yang bisa membukanya. Antivirus belum ada (opsional di instruksi) |
| 4 | Tidak ada data sensitif di portal publik; samarkan rekening dan NIK di log dan daftar | Terpenuhi | Portal hanya memakai field aman (`public.service.js`). Rekening terenkripsi AES-256-GCM dan disamarkan (`•••• 1234`) di daftar dan audit log. NIK peserta hasil impor sheet disimpan terenkripsi dengan cara yang sama di `participants.nik`, hanya dibuka untuk HRD dan admin, dan disamarkan di layar sampai HRD memilih Tampilkan. Divisi dan daftar peserta tidak menerima NIK. Unduhan Excel Master Data (`GET /participants/export`, HRD dan admin) memuat NIK dan rekening lengkap sebagai pengganti sheet data diri HRD; setiap unduhan tercatat di audit log beserta filter dan jumlah barisnya, dan responsnya `Cache-Control: no-store`. Log request hanya mencatat metode, path, status, dan durasi, dengan token di path disamarkan |
| 5 | Dokumen pribadi hanya HRD/admin; Divisi hanya data kerja divisinya | Terpenuhi | `participants.service.js` `present()` memotong data pribadi untuk Divisi. Scoping divisi diuji di `participants.test.js` dan `monitoring.test.js` |
| 6 | Helmet, CORS whitelist, HTTPS di produksi, query berparameter | Terpenuhi | `app.js`: `helmet()`, CORS satu origin (`FRONTEND_ORIGIN`), `trust proxy`, cookie `Secure` di produksi. Semua `$queryRaw` memakai tagged template, tanpa `Unsafe`. Satu `Prisma.raw` di `messages.service.js` hanya berisi nama kolom tetap, bukan input pengguna (dicatat 2026-11-13). HTTPS dipasang di reverse proxy saat deploy |
| 7 | Masa simpan data di `settings`; job hapus/anonimisasi setelah kebijakan HRD | Sebagian (sesuai instruksi) | `settings.data_retention_days` tersedia. Job penghapusan belum dibuat karena kebijakannya belum ditetapkan HRD **[ASUMSI]** |
| 8 | Persetujuan orang tua/wali untuk rekening dan dokumen peserta di bawah umur | Sebagian | Ditambahkan di Fase 8: centang persetujuan wajib di form data diri bila umur di bawah 18 tahun, waktunya disimpan di `participants.persetujuan_wali_at`, dan ditampilkan di detail peserta. Bentuk persetujuan (tanda tangan, dokumen) menunggu keputusan Legal |

## Temuan yang diperbaiki di Fase 8

1. **Token tautan tercatat di log server.** `request-log` mencatat `req.originalUrl`, sehingga `/public/status/<token>` dan `/public/participant-form/<token>` menulis token mentah ke log. Siapa pun yang bisa membaca log bisa memakai tautan itu. Perbaikan: `redactPath()` mengganti segmen path sepanjang ≥32 karakter dengan `[token]`.
2. **`GET /public/participant-form/:token` tanpa rate limit.** Endpoint ini menerima token, jadi bisa dipakai untuk menebak token. Perbaikan: dipasang `publicLimiter` (60/menit).
3. **zod 3.25 rentan (GHSA-mrhx-c7xc-m3w5, high).** Validasi koleksi berukuran besar bisa menghabiskan memori. Body JSON sudah dibatasi 1 MB, tetapi zod adalah dependency runtime yang menerima input publik. Perbaikan: naik ke zod 4.6.7. Error map Bahasa Indonesia ditulis ulang dengan `z.config({ customError })`. Seluruh test lulus tanpa perubahan pesan.
4. **Belum ada pernyataan persetujuan wali** (butir 8). Lihat tabel di atas.
5. **URL bertoken bisa bocor lewat header Referer.** Halaman status dan form data diri memuat token di URL. Perbaikan: `<meta name="referrer" content="same-origin">` di `frontend/index.html`. Tautan Zoom yang dibuka dari aplikasi sudah memakai `rel="noopener noreferrer"` dan skemanya dibatasi `https://`.

## Dependency

Hasil `npm audit --omit=dev` setelah perbaikan:

| Paket | Tingkat | Jalur | Keputusan |
|---|---|---|---|
| `deepmerge-ts` < 8 | high | `prisma` → `@prisma/config` | Diterima. Hanya dipakai CLI Prisma untuk membaca file konfigurasinya sendiri, tidak menerima input pengguna. Perbaikannya baru ada di Prisma 7 (versi mayor dengan perubahan skema). Tinjau ulang saat migrasi ke Prisma 7 |
| `minimatch`, `uuid`, `archiver` | moderate | `exceljs` | Diterima. `exceljs` memakainya untuk membuat ZIP XLSX dari data sendiri, tanpa pola glob atau buffer dari pengguna. Perbaikan otomatis menurunkan `exceljs` ke 3.4 (breaking) |

Temuan lain (`eslint`, `@vue/test-utils`, `js-beautify`) hanya ada di devDependencies dan tidak ikut ke produksi.

## Uji beban ringan

Database terpisah `pkl_db_bersih`: 60 sekolah, 200 kebutuhan, 3.000 peserta, 20.000 baris audit log, 500 baris outbox. Satu proses Node, PostgreSQL lokal, 20 koneksi paralel selama 10 detik per endpoint. Skripnya memakai `fetch` bawaan Node, tanpa paket tambahan.

| Endpoint | Permintaan/detik | p50 (ms) | p95 (ms) | p99 (ms) | Gagal |
|---|---|---|---|---|---|
| `GET /dashboard/summary` | 97 | 197 | 288 | 362 | 0 |
| `GET /participants` (cari + filter status) | 190 | 104 | 132 | 147 | 0 |
| `GET /reports/pkl-berjalan` | 268 | 73 | 94 | 120 | 0 |
| `GET /requests` | 285 | 68 | 87 | 107 | 0 |
| `GET /audit-logs` (entitas + rentang tanggal) | 298 | 66 | 87 | 98 | 0 |
| `GET /mou/expiring` | 469 | 42 | 50 | 58 | 0 |

Rate limit portal publik terbukti: dari 61 permintaan berturut-turut ke `GET /public/quotas`, 60 berhasil dan 1 mendapat 429.

Dashboard paling berat karena menjalankan sekitar sepuluh query per permintaan tanpa cache. Untuk halaman yang dibuka beberapa orang HRD, angka ini cukup. Bila nanti dashboard dipasang di layar yang memuat ulang otomatis, pertimbangkan cache 1 menit.

## Migration dari database kosong

Database baru `pkl_db_bersih` dibuat dari kosong dengan `prisma migrate deploy` (10 migration, semuanya berhasil), lalu `prisma db seed` (4 akun contoh, 3 divisi, 5 jurusan, 17 setting, 5 templat surat). Cara ini setara dengan `prisma migrate reset` lalu seed di checklist bagian 13. `migrate reset` sendiri tidak dijalankan karena menghapus database dev.

## Checklist bagian 13

| Butir | Status |
|---|---|
| Endpoint, validasi, dan hak akses sesuai bagian 4 dan 11 | Terpenuhi. Peran per endpoint tercantum di `docs/openapi.json` (`x-roles`) |
| Migrasi bersih dari database kosong dan bisa di-seed | Terpenuhi (bagian sebelumnya) |
| Perubahan data penting tercatat di audit log | Terpenuhi. Halaman Audit log untuk admin/HRD ditambahkan di Fase 8 |
| Notifikasi lewat outbox dan kegagalan terlihat di monitoring | Terpenuhi. Kegagalan tampil di halaman Notifikasi, beranda HRD, dan Monitoring |
| Test lulus, tanpa error lint | Terpenuhi: backend 133 test, frontend 13 test, lint bersih |
| Frontend berfungsi di desktop dan HP, mode terang dan gelap, sesuai DESIGN.md dan warna.md | Terpenuhi. Diperiksa dengan klik-tembus Playwright di 390, 820, dan 1280 px |
| Dokumentasi API diperbarui | Terpenuhi: `docs/api.md` dan `docs/openapi.json` |
| Tidak ada rahasia atau data pribadi nyata di repositori | Terpenuhi. `.env` tidak di-commit; data seed dan test memakai domain `.test` |

## Akun superadmin demo

Akun `superadmin@epkl.test` (ditambahkan setelah review Fase 8) bisa memakai akun lain tanpa kata sandinya. Batasannya:

- Hanya aktif bila `ROLE_SWITCH_ENABLED=true`. `config/env.js` menolak menyalakan server bila flag ini aktif di production.
- Hanya akun dengan `can_switch_role` (diisi seed di luar production) yang bisa beralih. Superadmin lain tidak bisa dijadikan tujuan.
- Token peralihan diperiksa ulang di setiap request. Mematikan flag atau mencabut hak superadmin langsung mengakhiri sesi peralihan.
- Setiap peralihan tercatat di audit log (`switch_account`, `switch_back`) dengan superadmin sebagai pengubah. Tindakan selama peralihan tercatat atas nama akun yang dipakai.

## Login karyawan DBIS (2026-11-13)

- Memakai rute `POST /auth/login` yang sama, jadi ikut batas 10 percobaan gagal per 15 menit.
- Mode mock memakai satu kata sandi untuk semua karyawan contoh (`DBIS_MOCK_PASSWORD`, bawaannya `SEED_DEV_PASSWORD`). `config/env.js` mengosongkannya di production, jadi login karyawan mock tidak pernah aktif di sana.
- Karyawan yang jabatannya belum dipetakan ditolak; superadmin tidak bisa dipetakan dari jabatan.
- Mencabut akses jabatan mencabut sesi tersimpan karyawannya; akses yang sedang berjalan berakhir paling lama bersama token akses (`ACCESS_TOKEN_TTL`, bawaan 15 menit).
- Akun karyawan tertaut ke akun staf yang sudah ada lewat email yang sama; email yang sudah dipakai akun instansi atau mahasiswa ditolak (409).

## Pengiriman WhatsApp

Lihat [whatsapp-gowa.md](whatsapp-gowa.md).

- GOWA berjalan sebagai layanan terpisah. API-nya wajib memakai Basic Auth, dan port-nya hanya dibuka untuk server sendiri (`127.0.0.1`), karena siapa pun yang bisa menghubunginya bisa mengirim pesan atas nama nomor perusahaan.
- `GOWA_BASIC_AUTH` hanya ada di `.env`. Nomor pengirim tidak tersimpan di repo.
- `WHATSAPP_WEBHOOK` di `gowa/src/.env` wajib kosong. Contoh bawaan GOWA berisi alamat webhook.site milik pihak luar, sehingga setiap pesan yang masuk ke nomor sistem ikut terkirim ke sana.
- Isi pesan bertautan token dihapus dari outbox setelah terkirim, sama seperti email. Di HP penerima dan di basis data GOWA pesannya tetap tersimpan, jadi tautan token tetap dibatasi masa berlaku dan sekali pakai.
- WhatsApp bukan API resmi, jadi pesan penting tetap dikirim lewat email.

## Pemisahan data DTECH dan BMI

Lihat [multi-perusahaan.md](multi-perusahaan.md).

- Penyaringan per perusahaan dilakukan terpusat di ekstensi Prisma, jadi kueri baru pada tabel milik perusahaan otomatis tersaring. Kueri SQL mentah (`$queryRaw`) tidak ikut tersaring dan tidak boleh dipakai untuk membaca data milik perusahaan.
- Data perusahaan lain dijawab 404, bukan 403, supaya keberadaannya tidak terbuka.
- Perusahaan aktif superadmin datang dari header `X-Company` dan hanya berlaku untuk akun admin; HRD dan Divisi tidak bisa memilih perusahaan lain lewat header.
- Outbox notifikasi dan audit log juga dipisah: HRD hanya melihat catatan perusahaannya.
- Unduh berkas lewat id diperiksa: HRD hanya berkas yang tertaut ke data perusahaannya, supaya dokumen peserta perusahaan lain tidak terbuka dengan menebak id.
- `tests/companies.test.js` menguji pemisahan ini dan wajib tetap lulus.

## Audit sebelum rilis (2026-11-13)

Cakupan: akses data dan isi respons untuk fitur yang masuk sesudah review Fase 8 (lamaran mahasiswa, chat, surat, nurturing, rolling, pemisahan DTECH/BMI), pemindaian rahasia di riwayat Git, dan pemindaian dependency. Setiap temuan yang diperbaiki punya tes di `tests/companies.test.js`, `tests/students.test.js`, `tests/mou.test.js`, atau `tests/proposals.test.js`.

### Diperbaiki

| No | Temuan | Tingkat | Perbaikan |
|---|---|---|---|
| 1 | HRD bisa menempelkan id berkas apa pun (dokumen peserta, CV, berkas perusahaan lain) ke MOU atau proposal, lalu mengunduhnya | Tinggi | `assertMouFile` mensyaratkan berkas unggahan akun itu sendiri dengan kategori `mou`/`proposal_mou`; berkas yang sudah tertaut boleh dikirim ulang |
| 2 | `GET /institution-messages/unread` (`$queryRaw`) memuat chat perusahaan lain, termasuk isi pesan terakhir; SSE staf juga disiarkan ke kedua perusahaan | Tinggi | Kueri disaring `t.company_id`; kanal SSE staf dipisah per perusahaan |
| 3 | Ringkasan MOU di daftar dan detail sekolah memakai MOU perusahaan lain (relasi yang di-include dari model bersama tidak ikut tersaring ekstensi Prisma) | Sedang | `mouOfCompany()` di `schools.repository.js` dan saringan `?mou=` |
| 4 | Akun instansi bisa menebak status "pernah dikembalikan" siswa instansi lain lewat email | Sedang | Pengajuan instansi hanya mencocokkan email di instansinya sendiri; HRD tetap memeriksa lintas instansi saat menerima, dengan pesan tanpa kode peserta. Surat diperiksa sebelum isian siswa |
| 5 | Log sinkronisasi DBIS tidak dipisah per perusahaan | Rendah | Kolom `dbis_sync_logs.company_id` (migration `20261113100000_log_dbis_per_perusahaan`) dan disaring seperti audit log |
| 6 | Divisi menerima email dan NISN peserta di penilaian dan nurturing | Rendah | Dipotong untuk Divisi; tetap dipakai di dalam untuk email |
| 7 | Divisi bisa menolak perpanjangan yang sudah menunggu HRD | Rendah | Divisi hanya menolak yang masih `diajukan` |
| 8 | Audit log perubahan akun oleh superadmin tercatat di perusahaan yang sedang dipilih, bukan perusahaan akun itu | Rendah | `audit.log` menerima `companyId`; log akun memakai perusahaan akunnya |
| 9 | Aksi akun luar yang menyimpan data atau mengirim email tidak dibatasi, padahal akun bisa dibuat bebas lewat Google | Rendah | Batas per akun (bukan per IP) untuk akun instansi dan mahasiswa: pengajuan dan lamaran 10/15 menit, unggah berkas 40/15 menit, identitas instansi dan profil 10/15 menit, chat 30/menit. Batas disimpan di memori proses |

### Pemindaian rahasia di riwayat Git

Seluruh 95 commit di semua branch dipindai dengan pola kunci privat, kunci AWS/Google/GitHub/Slack/OpenAI/Anthropic, JWT, kredensial di URL, dan penugasan password/secret/token. Hasilnya bersih: tidak ada `.env` yang pernah ter-commit, kredensial hanya contoh (`USER:PASSWORD`, `user:kata-sandi`) dan kata sandi tes. Nomor pengirim WhatsApp tidak ada di riwayat. Berkas `docs/Review E-PKL.xlsx` di-ignore. Satu folder skill pihak ketiga (`.claude/skills/design-taste-frontend`) ikut ter-commit; isinya bukan rahasia.

### Dependency

`npm audit --omit=dev` (skrip `npm run audit:prod` di root) masih 5 temuan yang sama dengan bagian "Dependency" di atas. `.github/dependabot.yml` mengusulkan pembaruan minor dan patch setiap Senin ke branch `fondasi`. Peringatan keamanan (Dependabot alerts) perlu dinyalakan di Settings, Code security, repositori GitHub.

### Diputuskan pengguna dan diperbaiki (2026-11-13)

| No | Temuan | Tingkat | Perbaikan |
|---|---|---|---|
| 10 | Akun Google mana pun bisa menautkan diri ke instansi yang sudah ada lalu melihat seluruh pengajuan (nama, NISN, email, HP siswa), Monitoring siswa, MOU, dan chat HRD instansi itu, serta bertindak atas namanya | Tinggi | Persetujuan bergabung: akun ke instansi yang sudah punya akun disetujui atau data menunggu persetujuan akun instansi itu, atau HRD bila belum ada. Akun pertama instansi tanpa data langsung disetujui. Akun yang menunggu tidak membawa `schoolId` di `req.user` (`src/utils/institution.js`), jadi semua data bersama instansi tertutup. Akun instansi lama dianggap sudah disetujui (migration `20261113110000_persetujuan_akun_instansi`) |
| 11 | Isian akun luar melengkapi data induk sekolah yang sudah dipakai | Rendah | Hanya dilengkapi bila instansi belum punya akun disetujui maupun data. Email `instansi-baru` tidak lagi dikirim saat mendaftar (sejak 2026-11-17), hanya saat HRD menjadwalkan interview pertama, jadi akun luar tidak bisa memicunya |
| 12 | HRD satu perusahaan bisa mengubah atau menghapus sekolah dan jurusan yang juga dipakai perusahaan lain, termasuk email kontak sekolah tujuan surat | Sedang | `src/utils/shared-data.js`: sekolah atau jurusan yang dipakai perusahaan lain hanya diubah superadmin (403 `SHARED_DATA`) |

Catatan: akun instansi yang sudah disetujui belum bisa mengeluarkan rekan yang sudah tidak bekerja di instansinya; untuk sementara superadmin menonaktifkan akunnya di menu Pengguna.

## Belum dikerjakan (menunggu keputusan)

- Job penghapusan atau anonimisasi data setelah `data_retention_days` (menunggu kebijakan HRD).
- Bentuk persetujuan wali yang sah secara hukum (menunggu Legal).
- Pemindaian antivirus untuk unggahan (opsional, tergantung infrastruktur).
- Fase 9 (sertifikat, rolling, uang saku, worktime) sesuai instruksi.
