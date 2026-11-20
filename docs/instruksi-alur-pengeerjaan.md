# Instruksi Alur Pengerjaan: Sistem Digitalisasi PKL

> Dokumen ini ditujukan untuk developer. Sumber kebenaran proses bisnis adalah `Workflow_Digitalisasi_PKL.docx`, ditambah keputusan yang tercantum di Bagian 1.
> Tanda **[ASUMSI]** berarti belum dikonfirmasi client dan boleh diubah. Daftar lengkapnya ada di Bagian 14.
> Tanda **[DITUNDA]** berarti jangan dikerjakan dulu.
> Tampilan mengikuti [DESIGN.md](DESIGN.md) (tipografi, jarak, tata letak, komponen) dan [warna.md](warna.md) (token warna dan kontras).
> Nama aplikasi di antarmuka dan email adalah **DIIP** (DTECH Industrial Internship Program) sejak 2026-11-15, permintaan pengguna. Sebutan E-PKL di dokumen ini dan dokumen lain di `docs/` merujuk ke sistem yang sama.

---

## 1. Ruang Lingkup

### 1.1 Keputusan yang sudah ditetapkan

| Topik | Keputusan |
|---|---|
| Pemohon PKL | Siswa **SMK/SMA sederajat** didaftarkan **instansinya**; satu pengajuan memuat banyak siswa (keputusan klien 2026-11-02). Siswa SMK/SMA yang didaftarkan sekolah tidak punya akun; mereka memakai halaman publik lewat tautan email (cek status, form data diri). **Diubah 2026-11-17 (permintaan pengguna):** ada sekolah yang membebaskan siswanya mencari tempat PKL sendiri, jadi siswa SMK/SMA juga boleh **mendaftar sendiri** dengan akun Google seperti mahasiswa, dengan isian ringkas, dan sekolahnya dikabari saat siswa diterima (bagian 4, Jalur mendaftar sendiri). **Mahasiswa aktif** boleh melamar sendiri dengan akun Google, CV, KTM, dan surat pengantar kampus, atau didaftarkan kampusnya (keputusan klien 2026-11-11). MOU tetap diurus kampus. |
| MOU | Instansi tanpa MOU aktif tetap boleh mendaftar dan siswanya **boleh diterima**; MOU **wajib dilengkapi setelah peserta bergabung** (keputusan klien 2026-11-11, mengganti syarat MOU aktif sebelum penerimaan; bagian 7.2). |
| DBIS | Sistem yang **sudah ada** (eksternal). Dipakai untuk absensi, izin, notifikasi, surat pernyataan, chat HR, lost time, dan penilaian. |
| Lost time | Diatur di DBIS, tidak dibangun di sistem ini. |
| Penilaian | Dilakukan di DBIS, di luar sistem ini. |
| Notifikasi | Lewat **DBIS, email, dan WhatsApp**. WhatsApp memakai GOWA dan mendampingi email, bukan menggantikannya: semua notifikasi email ikut dikirim ke WhatsApp bila nomor penerima diketahui (keputusan pengguna, 2026-11-07). Nomor pengirim ditentukan oleh HP yang ditautkan ke GOWA, jadi tidak tersimpan di repo. Panduan ada di [whatsapp-gowa.md](whatsapp-gowa.md). |
| WS | Singkatan dari **Workshop**. |
| Periode PKL | Bervariasi per peserta (tanggal masuk dan selesai berbeda-beda). |
| Kebutuhan rutin | Pengingat ke PIC Divisi **H-30** (sebulan) sebelum tanggal selesai peserta, agar membuat request peserta PKL pengganti. Semula H-14, diubah atas permintaan klien (review 2026-11-09). |
| Rolling dan perbantuan | Dipisah dari formulir kebutuhan. Menunggu update dari client **[DITUNDA]**. |

### 1.2 Dikerjakan di sistem ini

1. Master referensi (divisi, workshop, jurusan, sekolah, pengguna) dan manajemen MOU. Divisi dan workshop tidak dikelola di frontend (kelak dari data karyawan DBIS) dan jurusan bertambah lewat form kebutuhan, jadi halaman Referensi dihapus (keputusan pengguna, 2026-11-03).
2. Pengajuan kebutuhan PKL oleh Divisi, review HRD, dan publikasi kuota
3. Portal publik kuota dan pendaftaran PKL (sekolah/siswa)
4. Seleksi, jadwal interview (Zoom), dan status penerimaan
5. Surat balasan otomatis dan fitur surat-menyurat
6. Master Data PKL (data diri, rekening, dokumen) dan verifikasi HRD
7. Undangan pembekalan, ubah atau hapus sesi selama kehadiran belum dicatat, pencatatan kehadiran, dan status aktivasi DBIS
8. Data PKL Berjalan dan Data PKL Kunci sebagai saringan Periode PKL di halaman Master Data (digabung 2026-11-10), plus periode cut-off
9. Pengingat otomatis (kebutuhan rutin dan penilaian H-30, MOU hampir habis)
10. Dashboard monitoring, audit log, dan monitoring notifikasi

### 1.3 Tidak dikerjakan di sistem ini

| Fitur | Alasan |
|---|---|
| Pencatatan absensi, izin, dan lost time harian | Ada di DBIS. E-PKL **menampilkannya** (Monitoring siswa untuk instansi; Rekap absensi untuk HRD dan Divisi) dan HRD **memvalidasi** rekap worktime per periode cut-off (bagian 8) |
| Penilaian berkala oleh pembimbing | Ada di DBIS, hanya ditampilkan. **Nilai akhir** diisi Divisi di E-PKL (workflow bagian 11) |
| Chat HR untuk siswa | Ada di DBIS. Akun instansi tidak masuk DBIS, jadi chat instansi dengan HRD ada di E-PKL (menu Chat HRD, keputusan pengguna 2026-11-03) |
| Pembayaran uang saku | Di DBIS (Tutup Buku). E-PKL hanya menghitung (lihat **Uang saku** di bawah); pengiriman otomatis ke DBIS menunggu spesifikasi API-nya |
| Pesan siswa ke layanan HRD | Lewat DBIS (keputusan pengguna 2026-11-02). Laporan pelanggaran dan nurturing kini dibangun di E-PKL (keputusan pengguna 2026-11-09, lihat bagian 7.7) |

**Ditambahkan 2026-11-02 setelah pencocokan peran dengan dokumen workflow (keputusan pengguna):**
- **Penilaian akhir dan sertifikat**: Divisi mengisi nilai, dengan pengingat H-30 dan setelah tanggal selesai. Divisi menandatangani di kotak tanda tangan setiap kali mengirim nilai (permintaan klien 2026-11-20); tanda tangan itu dicetak di daftar nilai sertifikat di atas nama penanggung jawab. Peserta yang pernah dirolling dinilai oleh divisi yang paling lama ia ikuti selama periode PKL, bukan penempatan terakhirnya (permintaan klien 2026-11-20). Lama dihitung dalam hari dari rolling yang sudah diterapkan, dan penempatan sekarang dihitung sampai tanggal selesai. Bila sama lama, divisi yang diikuti lebih akhir yang menilai. Workshop penilainya workshop paling lama di divisi itu. Perbantuan tidak dihitung. Kompetensi, kompetensi keahlian, pengingat, dan pemberitahuan nilai dikembalikan mengikuti divisi penilai. HRD memverifikasi atau mengembalikan, sertifikat PDF terbit, dan siswa mengunduhnya lewat tautan status. Sertifikat baru bisa terbit setelah masa PKL habis, yaitu mulai sehari setelah tanggal selesai (hari terakhir PKL masih masa PKL). Sebelum itu, termasuk selama PKL berjalan, HRD bisa mempratinjau sertifikat dari nilai yang tersimpan: tanpa nomor, bertanda PRATINJAU, tidak disimpan, dan tidak mengubah status (permintaan pengguna 2026-11-17).
- **Rekap absensi dan worktime**: per periode cut-off 26–25 dengan kode workflow. Worktime Senin–Jumat 7 jam dan Sabtu 5 jam, total = worktime − lost time. HRD memvalidasi rekapnya.
- **Surat pernyataan PKL** (review klien butir 7, keputusan pengguna 2026-11-10: DBIS khusus karyawan, E-PKL untuk PKL dan magang): di form data diri siswa mengisi nama dan pekerjaan orang tua/wali serta pilihan uang saku, mengunduh PDF surat pernyataan terisi (template klien), menandatanganinya di atas materai 10.000 bersama orang tua/wali dan guru pembimbing, lalu mengunggah scan-nya sebagai dokumen wajib `surat_pernyataan`. Data diri boleh dikirim lebih dulu; tautan tetap berlaku sampai scan diunggah. HRD memverifikasinya seperti dokumen lain dan bisa mengunduh surat terisi serta mengunggah scan atas nama peserta (langsung terverifikasi). Peserta impor yang sheet-nya mencatat surat pernyataan sudah diserahkan tidak perlu unggah ulang. Pilihan uang saku hanya keterangan bagi HRD. Untuk peserta dari universitas atau politeknik surat pernyataan **opsional** (keputusan klien 2026-11-11): isiannya tetap ada di form, tetapi tidak menghalangi Data Lengkap. **Diubah 2026-11-20 (permintaan klien):** form data diri tidak lagi mengunduh atau mengunggah surat pernyataan, dan surat pernyataan bukan syarat Data Lengkap. Isian orang tua dan uang saku tetap diisi di form. Di detail sesi pembekalan, setiap peserta yang hadir punya tombol **Tanda tangan** yang membuka surat pernyataannya; setelah dibaca sampai habis, peserta membubuhkan tanda tangan di bagian paling bawah. PDF bertanggal hari itu masuk ke dokumen peserta sebagai surat pernyataan terverifikasi. Tanda tangan orang tua/wali, guru pembimbing, dan tulisan materai dihapus dari surat.
- **Minta lengkapi data** (permintaan pengguna 2026-11-13): di detail peserta HRD menekan **Minta lengkapi data** untuk peserta Menunggu Data sampai Aktif, terutama peserta hasil impor sheet yang data dirinya belum lengkap. Tautan form data diri dikirim ke WhatsApp dan/atau email sesuai kontak yang ada; HRD juga menerima tautannya untuk disalin dan diteruskan sendiri bila peserta tidak punya kontak. Untuk peserta yang PKL-nya sudah berjalan form dibuka dalam mode pembaruan: isian lama sudah terisi dan boleh dibetulkan (keputusan pengguna), NIK tersimpan hanya tampil tersamar, statusnya tidak berubah, dan semua perubahan tercatat di riwayat. Form kini juga memuat NISN/NIM dan NIK (opsional). Kirim massal ke semua peserta yang belum lengkap ditunda (keputusan pengguna).
- **Uang saku** (rumus klien, review 2026-11-10): total worktime peserta ÷ worktime periode × uang saku maksimal (`settings.uang_saku_maksimal`, bawaan Rp600.000). Worktime periode = worktime terjadwal seluruh periode cut-off, jadi peserta yang masuk atau selesai di tengah periode mendapat bagian proporsional. Nominal sampai sen tanpa pembulatan lain dan tanpa potongan, disimpan saat HRD memvalidasi rekap, dan diunduh sebagai Excel untuk diinput ke Tutup Buku DBIS. Hanya HRD dan admin yang melihat nominalnya.
- **Rolling dan perbantuan**: disetujui Divisi tertuju lalu HRD; rolling mengubah penempatan pada tanggal efektif. Sejak 2026-11-14 "tertuju" adalah penempatan (divisi dan workshop): rolling ke workshop X disetujui PIC workshop X, perbantuan disetujui PIC workshop asal peserta. PIC tingkat divisi (tanpa workshop) mewakili semua workshop di divisinya dan HRD boleh mewakili semuanya; tujuan tanpa workshop tertentu hanya bisa disetujui PIC tingkat divisi atau HRD. Perbantuan antarworkshop dalam satu divisi diperbolehkan (tujuan harus berbeda dari penempatan peserta sekarang, divisi atau workshopnya). **Ditambah 2026-11-20 (permintaan klien), untuk peserta yang sudah dirolling di lapangan tetapi belum dicatat:** (1) HRD bisa mencatat **rolling koreksi** dengan tanggal mulai yang sudah lewat (tanggal pindah sebenarnya); koreksi langsung disetujui dan diterapkan tanpa persetujuan berjenjang, supaya riwayat penempatan dan perhitungan divisi penilai tetap benar. (2) Job harian membandingkan lokasi absen DBIS dengan workshop penempatan; peserta yang absen di lokasi lain sekian hari kerja berturut-turut (pengaturan `anomali_lokasi_hari`, bawaan 3) muncul sebagai temuan **Penempatan tidak sesuai absensi** di halaman Rolling dan perbantuan HRD. PIC penempatan asal diberi tahu. HRD menindaklanjutinya dengan rolling koreksi atau mengabaikannya dengan alasan. Lokasi absen hanya membedakan tempat fisik, jadi pindah divisi di workshop yang sama tetap harus dicatat manual. **[ASUMSI]** DBIS mengirim lokasi absen per hari (`lokasi: { id, nama }`); bentuknya menunggu dokumentasi API DBIS, dan mode mock menyimulasikannya.
- **Pengaturan sistem**: dikelola administrator. Template surat ditanam di kode mengikuti template klien dan tidak diatur dari aplikasi (keputusan pengguna 2026-11-09). Sejak 2026-11-12 kalimat, istilah ("Magang Kerja", "Kerja Praktek", "Praktek Kerja Industri" di sertifikat), huruf, dan tata letak surat, surat pernyataan, dan sertifikat disamakan dengan template yang dipakai klien secara manual.

---

## 2. Tech Stack dan Struktur Proyek

| Lapisan | Teknologi |
|---|---|
| Backend | Node.js + Express 5 (ES modules) |
| Frontend | Vue 3 (Vite, Vue Router, Pinia) + Tailwind CSS 4 |
| Database | PostgreSQL (database sudah dibuat) + Prisma ORM |

Satu npm workspace (`backend/`, `frontend/`). `npm run dev` di root menjalankan keduanya.

Library yang dipakai. Baris bertanda *sudah terpasang* sudah ada di `package.json`:

| Kebutuhan | Library |
|---|---|
| Migrasi dan query | **Prisma** (*sudah terpasang*). `prisma migrate` untuk migrasi, Prisma Client untuk query, `$queryRaw` untuk SQL yang tidak bisa diungkapkan lewat Prisma Client (mis. `SELECT ... FOR UPDATE`) |
| Validasi input | **`zod`** (*sudah terpasang*) |
| Auth | JWT (access token singkat + refresh token di cookie httpOnly), `argon2` atau `bcrypt` |
| Upload file | `multer` |
| Email | `nodemailer` |
| Penjadwalan | `node-cron` |
| PDF surat | `pdfmake` atau HTML ke PDF dengan `puppeteer` |
| Keamanan HTTP | `helmet`, `cors` (*sudah terpasang*), `express-rate-limit` |
| Test | `vitest` + `supertest` |
| Huruf | `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono` (lihat DESIGN.md bagian 3) |

Struktur proyek disusun **per modul**. Kerangka awal masih per lapisan (`controllers/`, `services/`, `repositories/`, `validators/`), dan dipindahkan ke `modules/` di Fase 0.

```
backend/
  prisma/
    schema.prisma      # seluruh model
    migrations/        # dibuat oleh `prisma migrate dev`, jangan diedit manual
    seed.js
  src/
    config/            # env.js, prisma.js, mail, konstanta
    middleware/        # request-id, error-handler, auth, rbac, validate, upload, audit
    modules/
      auth/
      users/
      references/      # divisi, workshop, jurusan, settings
      schools/         # sekolah + MOU + proposal MOU
      requests/        # kebutuhan PKL (Divisi), review, kuota
      public/          # endpoint publik (kuota, status pengajuan, form data diri)
      applications/    # pendaftaran, seleksi, interview
      participants/    # Master Data PKL, dokumen, rekening
      orientations/    # pembekalan, aktivasi DBIS
      letters/         # template, nomor surat, generate, perpanjangan
      notifications/   # outbox, channel email + DBIS + WhatsApp (GOWA)
      dbis/            # adapter integrasi DBIS
      dashboard/
      audit/
    jobs/              # cron: reminder, update status peserta
    utils/             # app-error, api-response, async-handler, cutoff, nomor, tanggal
    app.js
    server.js
  storage/             # file upload (di luar folder publik)
frontend/
  src/
    api/               # client.js (pengganti services/api.js) + satu file per modul
    assets/main.css    # token warna (warna.md) dan huruf
    router/
    stores/            # Pinia
    layouts/           # layout internal (sidebar) dan layout publik
    views/
      public/          # portal kuota, pendaftaran, cek status, form data diri
      hrd/
      divisi/
      sekolah/
      admin/
    components/
```

Isi satu modul backend, contoh `modules/requests/`:

```
requests.routes.js       # path, authenticate/authorize, validate(schema)
requests.controller.js   # baca req, panggil service, kirim respons
requests.service.js      # aturan bisnis, state machine, transaksi
requests.repository.js   # akses Prisma
requests.schema.js       # skema zod untuk body/query
```

Pola per modul backend: `routes -> controller -> service -> repository`. Aturan bisnis hanya boleh ada di `service`.

---

## 3. Konvensi Pengerjaan

1. **Database:** nama tabel dan kolom di database `snake_case`. Di `schema.prisma`, model dan field ditulis camelCase lalu dipetakan dengan `@@map("nama_tabel")` dan `@map("nama_kolom")`. Kolom tanggal PKL bertipe `@db.Date`, waktu kejadian `@db.Timestamptz(6)`. ID memakai `Int @id @default(autoincrement())`, bukan `BigInt`, karena `BigInt` tidak bisa langsung diubah ke JSON. Semua perubahan skema lewat `npm run prisma:migrate --workspace=backend -- --name <nama>`, tidak mengubah tabel manual.
2. **Zona waktu:** "hari ini" dihitung dengan zona `Asia/Jakarta` (`APP_TIMEZONE`, dipasang ke `process.env.TZ` di `config/env.js`). Prisma membaca kolom `@db.Date` sebagai `Date` pukul 00.00 UTC, jadi ubah ke string `YYYY-MM-DD` di repository dan bandingkan tanggal PKL sebagai string atau dengan fungsi tanggal PostgreSQL, jangan dengan objek `Date` yang bergeser zona.
3. **API:** prefix `/api/v1`. Respons sukses memakai helper `success()` di `utils/api-response.js`:
   ```json
   { "success": true, "message": "OK", "data": {}, "meta": { "page": 1, "limit": 20, "total": 0 } }
   ```
   `meta` hanya ada di endpoint daftar. Error dibentuk oleh `middleware/error-handler.js` dari `AppError(message, status, code, details)`:
   ```json
   { "success": false, "message": "...", "error": { "code": "VALIDATION_ERROR", "requestId": "...", "details": [{ "field": "email", "message": "..." }] } }
   ```
   Error validasi per field diletakkan di `error.details`. Pesan error untuk pengguna ditulis dalam Bahasa Indonesia.
4. **JSON:** `camelCase`. Untuk query Prisma Client, pemetaan `@map` sudah menangani konversi. Hasil `$queryRaw` masih `snake_case`, jadi beri alias kolom di SQL-nya atau ubah di repository, bukan di controller.
5. **Daftar data:** semua endpoint daftar wajib mendukung `page`, `limit`, `search`, `sort`, dan filter sesuai kebutuhan.
6. **Validasi:** semua input divalidasi di backend (skema `zod` di `<modul>.schema.js`). Validasi di frontend hanya untuk kenyamanan.
7. **Transaksi:** proses yang mengubah lebih dari satu tabel (terima peserta, buka kuota, generate nomor surat) wajib memakai transaksi.
8. **Audit log:** perubahan pada tanggal PKL, penempatan, status peserta, dan status MOU wajib tercatat (pengubah, waktu, nilai lama, nilai baru, alasan). Alasan wajib diisi untuk perubahan tanggal dan penempatan. Sediakan helper `audit.log(...)` yang dipanggil di dalam transaksi yang sama.
9. **Soft delete:** data master dan data peserta tidak dihapus permanen. Pakai kolom `deleted_at` atau status nonaktif. Pengecualian (2026-11-11): admin boleh menghapus permanen **akun pengguna yang belum punya jejak kerja** (mis. akun Google yang salah memilih jenis akun); akun yang sudah punya data PKL hanya bisa dinonaktifkan.
10. **Penomoran dokumen:** nomor dibuat di backend dengan tabel sequence per jenis per tahun, di dalam transaksi, agar tidak ganda. Contoh: pengajuan `REQ-2026-0001`, registrasi `REG-2026-0001`, peserta `PKL-2026-0001`. Format nomor surat resmi **[ASUMSI]**: bisa diatur lewat `settings` sampai HRD menetapkan.
11. **Konfigurasi:** nilai yang bisa berubah disimpan di tabel `settings`, bukan hardcode: tanggal cut-off (26 dan 25), hari pengingat (14), dokumen wajib/opsional, ukuran maksimum file, hari pengingat MOU.
12. **Git:** satu fitur satu branch, pesan commit jelas, folder migrasi di `prisma/migrations/` tidak boleh diedit setelah di-merge (ubah `schema.prisma` lalu buat migrasi baru).
13. **Environment:** semua rahasia di `.env` (tidak di-commit). `backend/.env.example` sudah berisi `NODE_ENV`, `PORT`, `DATABASE_URL`, `FRONTEND_ORIGIN`, `APP_TIMEZONE=Asia/Jakarta`, `TRUST_PROXY`. Tambahkan sesuai fase: `JWT_SECRET`, `JWT_REFRESH_SECRET`, `SMTP_*`, `APP_BASE_URL`, `STORAGE_PATH`, `DBIS_MODE` (`mock|api|manual`), `DBIS_BASE_URL`, `DBIS_API_KEY`. Variabel baru yang wajib juga ditambahkan ke daftar `required` di `config/env.js`. Frontend: `VITE_API_BASE_URL=/api/v1`.
14. **Riwayat:** setiap unit pekerjaan yang mengubah repo dicatat di `docs/riwayat-pengerjaan.md` sesuai aturan di `CLAUDE.md`.

---

## 4. Peran dan Hak Akses (RBAC)

| Peran | Autentikasi | Hak utama |
|---|---|---|
| `admin` | Akun | Kelola pengguna, peran, parameter (settings), lihat audit log |
| `hrd` | Akun | Review kuota, seleksi, penempatan, master data, pembekalan, nurturing (panggil siswa dan catat hasil), MOU, surat, monitoring |
| `divisi` | Akun | Ajukan kebutuhan, lihat peserta divisinya sendiri di menu **Peserta divisi** (per tahap: segera selesai, sedang PKL, akan masuk, sudah selesai; hanya data kerja), ajukan dan setujui perpanjangan, usulkan rolling/perbantuan, laporkan pelanggaran untuk nurturing, isi nilai akhir, atur kompetensi penilaian divisinya dan workshop-nya. Master Data beserta saringan PKL Berjalan/Kunci hanya untuk HRD dan admin (keputusan pengguna 2026-11-03). **PIC yang terikat workshop** (`users.workshop_id` terisi) hanya melihat dan mengurus workshop dan divisinya sendiri (keputusan pengguna 2026-11-14); akun tanpa workshop mengurus seluruh divisinya. Aturannya di `backend/src/utils/unit-scope.js`. **Satu penempatan (divisi dan workshop) hanya punya satu PIC Divisi aktif, dan PIC tingkat divisi (tanpa workshop) satu per divisi** (keputusan pengguna 2026-11-14): dijaga di menu Pengguna (buat, ubah, dan aktifkan kembali), login karyawan DBIS, dan indeks unik parsial `users_satu_pic_per_penempatan` di database; akun nonaktif tidak dihitung |
| `mahasiswa` | Akun pribadi lewat **Masuk dengan Google**: akun Google baru memilih jenis akun Mahasiswa sebelum mengisi identitas instansi (2026-11-11) | Mahasiswa aktif yang melamar magang sendiri. Mengisi **profil mahasiswa** sekali (NIM, kampus, program studi, jenjang, semester, IPK opsional, HP, CV dan KTM wajib, transkrip dan portofolio opsional, pernyataan masih mahasiswa aktif), lalu melamar lowongan yang terbuka untuk mahasiswa dengan surat pengantar kampus (wajib), jenis magang (wajib kurikulum, MBKM, mandiri), periode yang diinginkan, dan motivasi opsional. Memantau lamaran, jadwal interview, status peserta, dan mengunduh sertifikat di menu **Lamaran saya**; setiap lamaran menampilkan jejak tahap dari Pengajuan Masuk sampai Selesai beserta langkah berikutnya (2026-11-11). Mahasiswa hanya boleh punya **satu lamaran yang sedang diproses** (Pengajuan Masuk atau Interview, di perusahaan mana pun): selama ada, tombol Lamar di lowongan lain dikunci dan lamaran baru ditolak; lowongan lain terbuka lagi bila lamaran itu ditolak (permintaan pengguna 2026-11-11, khusus mahasiswa, tidak berlaku untuk pengajuan instansi). Selama magangnya berjalan (status peserta Menunggu Data sampai Aktif, di perusahaan mana pun) menu dan tombol **Cari lowongan** disembunyikan dan lamaran baru ditolak, karena mahasiswa itu sudah bekerja di perusahaan (permintaan pengguna 2026-11-11); setelah selesai atau diakhiri, ia bisa melamar lagi. Tidak melihat data instansi kampusnya |
| `pemohon` | Akun perwakilan instansi lewat **Masuk dengan Google** (atau email dan kata sandi), tanpa persetujuan HRD, lalu mengisi **identitas instansi** sekali | Guru, BKK, atau bagian kerja sama. Sebelum memakai aplikasi wajib menautkan akun ke satu sekolah/kampus (dicari dari sumber data sekolah/kampus atau diisi manual). Mendaftarkan siswa dari instansinya ke lowongan (banyak siswa, satu surat resmi). Mengunggah MOU instansinya untuk divalidasi HRD (halaman Identitas instansi). Semua akun dari instansi yang sama melihat seluruh pengajuan instansi itu di menu Pengajuan PKL, termasuk lamaran mahasiswanya yang melamar sendiri setelah diterima (ditandai Melamar sendiri, 2026-11-11), yang sekaligus memuat tab Lowongan dibuka untuk mendaftarkan siswa, dan memantau siswanya yang sedang atau sudah PKL di menu **Monitoring siswa** (absensi, izin, lost time, dan penilaian dari DBIS). Bertanya atau memberi kabar ke HRD lewat menu **Chat HRD** Sejak 2026-11-13 (audit keamanan, keputusan pengguna): akun yang menautkan diri ke instansi yang sudah punya akun disetujui atau data (pengajuan, peserta termasuk hasil impor, MOU, chat) **menunggu persetujuan** akun instansi yang sudah disetujui, atau HRD bila belum ada (di detail sekolah). Akun pertama instansi yang belum punya data langsung disetujui. Selama menunggu, akun hanya bisa mendaftarkan siswa dan melihat pengajuan kirimannya sendiri; Monitoring siswa, MOU, Chat HRD, dan pengajuan rekan terbuka setelah disetujui. Akun yang ditolak terlepas dari instansinya |

Aturan:

- Middleware `authorize(...roles)` di setiap route, ditambah **scoping data** di service: Divisi hanya melihat data divisinya, pemohon hanya melihat pengajuan instansinya (`applications.school_id = users.school_id`, ditambah lamaran `source = 'siswa'` yang sudah diterima) dan siswanya yang berstatus Aktif atau Selesai (`participants.school_id = users.school_id`).
- Portal publik (daftar kuota) tidak butuh login dan hanya menampilkan field aman: divisi/area penempatan, jurusan, sisa kuota, periode, persyaratan, batas pendaftaran. Jangan tampilkan PIC, alasan kebutuhan, atau data peserta lain.
- Tautan siswa memakai token acak, disimpan dalam bentuk **hash**, punya masa berlaku, dan terbatas pada satu tujuan (`data_diri` atau `status_pengajuan`).
- **Peran `sekolah` dan `siswa` digabung menjadi `pemohon`** (keputusan pengguna, 2026-11-02; migration `akun_pemohon`). Workflow resmi tidak mewajibkan akun sekolah dibuat atau disetujui HRD; keabsahan pengajuan jalur sekolah dinilai HRD dari surat resmi yang diunggah. Registrasi akun sekolah, verifikasi email sekolah, dan halaman persetujuan Akun sekolah dihapus. Akun sekolah lama dipindah menjadi pemohon; pengajuan yang pernah dikirimnya tetap tertaut lewat `submitted_by_user_id`.
- **Siswa SMK/SMA mendaftar sendiri** (permintaan pengguna 2026-11-17; migration `pendaftar_mandiri_siswa`). Memakai jalur mahasiswa di bawah: peran `mahasiswa`, dibedakan oleh `student_profiles.kategori = 'siswa'`. Di halaman Pilih jenis akun ada tiga pilihan: Sekolah atau kampus, Siswa SMK/SMA, Mahasiswa. Profil siswa sengaja ringkas: nama, NISN, sekolah (dicari atau manual, jenis SMK/SMA/sederajat), jurusan, kelas X sampai XIII, nama guru pembimbing, HP siswa, telepon sekolah, dan pernyataan masih siswa aktif; tanpa CV, KTM, atau surat pengantar. Dokumen diminta setelah diterima lewat form data diri seperti siswa lain. Siswa mendaftar ke kuota bersasaran `sekolah` atau `semua` (sasaran `sekolah` kini berarti siswa SMK/SMA, didaftarkan sekolah atau mendaftar sendiri); periodenya mengikuti kuota. Sekolah **tidak** dikabari saat siswa mendaftar, hanya saat diterima: pesan `pendaftar-mandiri-diterima` beserta surat balasan ke telepon sekolah lewat WhatsApp (bila nomor HP) dan ke email kontak sekolah bila tercatat; setelah diterima, pendaftarannya juga tampil di akun sekolah seperti lamaran mahasiswa yang diterima. Istilah untuk siswa tetap PKL (bukan magang). Mahasiswa juga wajib mengisi telepon kampus sejak tanggal yang sama. HRD melihat keduanya di Pendaftaran mandiri.
- **Jalur mahasiswa melamar sendiri** (keputusan klien 2026-11-11; migration `jalur_mahasiswa`), menggantikan sebagian keputusan 2026-11-02 di bawah. Peran `mahasiswa`; akun Google baru dibuat sebagai `pemohon` lalu memilih jenis akun di halaman Pilih jenis akun (`POST /my/mahasiswa/akun`, hanya selama akun belum menautkan instansi dan belum mengirim pengajuan). Profil di `student_profiles`; kampus dicocokkan atau dibuat seperti identitas instansi, tetapi mahasiswa tidak dijadikan kontak kampus. Lamaran dicatat sebagai pengajuan kampusnya (`applications.source = 'siswa'`, satu siswa, surat pengantar kampus sebagai surat pengajuan) dengan salinan isi profil dan isian lamaran di `student_application_details`. Seleksi, penerimaan (tanpa syarat MOU sejak 2026-11-11, lihat 7.2), data diri, pembekalan, penilaian, dan sertifikat sama dengan jalur instansi. Lamaran mandiri yang masih diseleksi atau ditolak tidak tampil di akun kampus; **diubah 2026-11-11 (permintaan pengguna):** setelah diterima, lamaran itu tampil di Pengajuan PKL semua akun kampusnya dengan tanda Melamar sendiri, beserta surat pengantar kampus, tanpa CV, KTM, transkrip, atau motivasi. Setelah PKL berjalan, mahasiswanya tampil di Monitoring siswa seperti siswa instansi. Menghubungi kampus yang belum ber-MOU dilakukan HRD.
- **Hanya instansi yang mendaftar** (keputusan klien 2026-11-02; migration `instansi_pemohon`). Jalur siswa mandiri dihapus, siswa tidak lagi dibuatkan akun, dan akun yang dulu dibuat otomatis untuk siswa dinonaktifkan. Kolom `application_students.user_id` dihapus. Siswa hanya memakai halaman publik: tautan cek status dan form data diri lewat email.
- **Identitas instansi**: akun pemohon tanpa `users.school_id` diarahkan ke halaman Identitas instansi. Instansi dicari lewat backend (`/my/institution/search`): API Indonesia (sekolah dan kampus, `APIINDONESIA_API_KEY`), atau API komunitas api-sekolah-indonesia untuk sekolah bila key kosong; isian manual selalu tersedia. Instansi dicocokkan lewat NPSN, id kampus, lalu nama; bila belum ada dibuat baru (`schools.self_registered = true`). HRD tidak dikirimi pesan tentang instansi baru maupun akun instansi yang menunggu persetujuan; keduanya tampil di Sekolah dan MOU (pesan `instansi-baru` dan `akun-instansi-perlu-persetujuan` dihapus atas permintaan pengguna 2026-11-18). Permintaan bergabung juga tidak dikirim ke rekan satu instansi, dan hasil persetujuannya tidak dikirim ke pemohon; semuanya terlihat di halaman Identitas instansi. Beberapa akun boleh menautkan ke instansi yang sama. Instansi terkunci setelah akun mengirim pengajuan.
- Kata sandi **tidak pernah** ditampilkan di layar atau dikirim lewat email. Akun yang dibuat admin menerima tautan "Buat kata sandi" sekali pakai (`reset_password`); membuat kata sandi sekaligus memverifikasi email dan langsung membuka sesi. Tautan yang kedaluwarsa diganti lewat "Lupa kata sandi?".
- Akun pemohon tidak bisa dibuat atau diubah perannya oleh admin; admin hanya bisa melihat, memfilter, dan menonaktifkannya. Admin hanya membuat akun staf (`admin`, `hrd`, `divisi`).
- Login internal (admin, hrd, divisi) memakai akun sendiri dulu **[ASUMSI]**. Lapisan auth dibuat terpisah supaya bisa diganti SSO DBIS nanti.
- **Rencana (keputusan pengguna, 2026-11-03):** login pengurus (HRD, Divisi, dan staf lain) nanti memakai database karyawan DBIS. Di sana setiap orang sudah memiliki divisi (dan workshop), sehingga divisi dan workshop akun staf ikut terisi dari DBIS saat masuk.
- **Login karyawan DBIS dan Pemetaan jabatan (dikerjakan 2026-11-13, permintaan pengguna, mengikuti pola E-PROC):** karyawan mengetik username DBIS (tanpa "@") di isian yang sama dengan email pada halaman Masuk. Identitas, perusahaan, dan (untuk PIC Divisi) divisi serta workshop diambil dari DBIS setiap kali masuk; divisi dan workshop dicocokkan lewat id DBIS, lalu nama, dan dibuat bila belum ada. Role E-PKL diambil dari **Pemetaan jabatan** (menu superadmin: jabatan DBIS → HRD, PIC Divisi, atau belum diberi akses); jabatan yang belum dikenal tercatat otomatis saat karyawannya mencoba masuk dan karyawan itu ditolak. Superadmin bisa mengatur role per akun di menu Pengguna (`role_manual`), yang mengalahkan pemetaan, dan mengembalikannya. Akun staf buatan menu Pengguna tetap masuk dengan email dan kata sandi, dan tertaut ke karyawan DBIS bila emailnya sama. Superadmin tidak bisa dipetakan dari jabatan. **[ASUMSI]** bentuk data karyawan (`verifyEmployee` di `dbis.adapter.js`) menunggu dokumentasi API DBIS; sampai itu login karyawan hanya berjalan di mode mock dengan karyawan contoh (`dbis.mock-employees.js`) di luar production, dan mode api menyembunyikannya. Karyawan yang jabatannya dipetakan ke Divisi dan penempatannya (divisi dan workshop dari DBIS) sudah dipegang PIC aktif lain ditolak masuk (409, `PIC_CONFLICT`) dengan pesan yang menyebut PIC itu; masuk lagi setelah PIC lama dinonaktifkan atau dipindahkan (2026-11-14).
- **Masuk dengan Google** (disepakati dengan klien, 2026-11-02) hanya untuk `pemohon` dan (sejak 2026-11-11) `mahasiswa`, di samping email dan kata sandi yang tetap berlaku. Akun dicocokkan lewat email Google yang sudah diverifikasi Google. Email yang belum terdaftar otomatis dibuatkan akun `pemohon` tanpa pengajuan dan tanpa persetujuan; pengajuan berikutnya dengan email itu tertaut ke akun tersebut. Login Google menandai email terverifikasi. Akun staf yang mencoba Google ditolak dan diarahkan ke kata sandi. Fitur aktif bila `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` diisi.

---

## 5. Model Data

Gunakan `id` (`Int @default(autoincrement())`), `created_at`, `updated_at`, dan `created_by` di setiap tabel utama. Nama di bawah adalah nama tabel dan kolom di database. Di `schema.prisma` ditulis camelCase dengan `@map` (lihat Bagian 3). Berikut kolom pokoknya.

### 5.1 Referensi dan akun

| Tabel | Kolom pokok |
|---|---|
| `users` | name, email (unik), password_hash, role, division_id?, workshop_id? (workshop tempat PIC Divisi bekerja, harus di divisinya; bila terisi, akun hanya melihat dan mengurus workshop itu), school_id?, is_active, email_verified_at |
| `divisions` | name (sejak 2026-11-20 unik per perusahaan tanpa memandang huruf besar kecil, dan daftarnya mengikuti file kompetensi klien `docs/Kompetensi_Sertifikat_PKL_per_Divisi.xlsx`: 40 divisi DTECH dan 7 BMI, lihat `backend/src/modules/references/division-names.js`; nama pengawas dalam kurung seperti "ASSEMBLY (Imam)" tidak dipakai lagi dan pengawasnya dicatat di kolom PIC peserta), is_active, aspek_penilaian (JSON daftar kompetensi khusus divisi, boleh kosong; diatur akun Divisi untuk divisinya sendiri atau HRD/admin, sejak 2026-11-10), kompetensi_keahlian (judul daftar nilai sertifikat, boleh kosong) |
| `workshops` | division_id, name, is_active, aspek_penilaian (JSON kompetensi khusus workshop, boleh kosong = ikut divisi), kompetensi_keahlian (boleh kosong = ikut divisi) |
| `majors` | name |
| `schools` | name, type (SMK/SMA/Universitas/dll), address, contact_name, contact_email, contact_phone |
| `settings` | key, company_id (kosong untuk aturan global), value (jsonb), description; unik per (key, perusahaan). Aturan per perusahaan dan yang global diatur di `settings-definitions.js` (`GLOBAL_SETTINGS`), lihat docs/multi-perusahaan.md (2026-11-16) |
| `files` | original_name, stored_path, mime, size, sha256, category, uploaded_by |

### 5.2 MOU

| Tabel | Kolom pokok |
|---|---|
| `mou` | school_id, nomor, tanggal_mulai, tanggal_berakhir, file_id, status (`draft`/`aktif`/`kedaluwarsa`/`arsip`/`ditolak`), validated_by, validated_at, from_institution, review_note, created_by |
| `mou_proposals` | school_id, status (`draft`/`review_internal`/`dikirim`/`direspons`/`pembahasan`/`final`/`ditandatangani`), file_id, catatan |
| `mou_proposal_logs` | proposal_id, event, catatan, actor_id, created_at (catat respons sekolah dan riwayat pembahasan) |

Status `aktif` dianggap valid hanya jika hari ini berada di antara `tanggal_mulai` dan `tanggal_berakhir`. Cek berdasarkan tanggal, bukan hanya kolom status.

**MOU diunggah instansi (keputusan pengguna 2026-11-02, mengubah langkah "HRD → Upload MOU" di dokumen workflow bagian 12).** Alurnya: instansi unggah → HRD periksa → validasi atau tolak.
- Unggah: akun instansi mengunggah MOU yang sudah ditandatangani beserta nomor dan masa berlakunya (semuanya wajib) dari halaman Identitas instansi. MOU tersimpan sebagai `draft` dengan `from_institution = true`, dan tampil di detail instansi untuk diperiksa HRD (email `mou-diunggah` dihapus 2026-11-18).
- Batas: hanya satu unggahan instansi yang boleh menunggu dalam satu waktu.
- Pemeriksaan HRD: mencocokkan dokumen dengan isian, boleh membetulkan data draft, lalu:
  - **memvalidasi**: aturan lama berlaku;
  - **menolak** dengan alasan wajib: status `ditolak`, alasan di `review_note`.
  - Hasilnya tampil di halaman Identitas instansi; email `mou-divalidasi` dan `mou-ditolak` dihapus 2026-11-18.
- Setelah ditolak, instansi bisa mengunggah ulang sebagai MOU baru; MOU yang ditolak tetap tercatat sebagai riwayat.
- HRD tetap bisa mengunggah MOU sendiri seperti sebelumnya, misalnya MOU final dari Proposal MOU.
- File MOU boleh diunduh semua akun instansi pemiliknya.

### 5.3 Kebutuhan dan kuota

| Tabel | Kolom pokok |
|---|---|
| `placement_requests` | nomor, division_id, workshop_id?, pic_user_id, jumlah, jenis (`rutin`/`tambahan`), sasaran (`sekolah`/`mahasiswa`/`semua`, bawaan `semua`, sejak 2026-11-11), periode_mulai, periode_selesai, alasan, persyaratan, tugas?, kompetensi? (tidak lagi diisi dari form, tidak wajib, dan tidak ditampilkan sejak 2026-11-17; kolom dan isi lama dibiarkan), batas_pendaftaran, status, reviewed_by, reviewed_at, review_note, closed_by?, closed_at?, close_reason? (pendaftaran ditutup HRD sebelum penuh, sejak 2026-11-11) |
| `placement_request_majors` | request_id, major_id |

### 5.4 Pendaftaran dan seleksi

| Tabel | Kolom pokok |
|---|---|
| `applications` | no_registrasi, request_id, school_id, source (`sekolah` = instansi, `siswa` = siswa atau mahasiswa mendaftar sendiri), submitted_by_user_id?, contact_email, surat_pengajuan_file_id? (surat pengantar kampus untuk mahasiswa; kosong untuk siswa yang mendaftar sendiri sejak 2026-11-17), submitted_at |
| `student_profiles` | user_id (unik), kategori (`mahasiswa`/`siswa`, sejak 2026-11-17), nim (NIM, atau NISN untuk siswa), school_id (kampus atau sekolah), major_id, jenjang? (`d3`/`d4`/`s1`/`s2`, kosong untuk siswa), semester?, ipk?, kelas? (siswa, 10–13), guru_pembimbing? (siswa), telepon_instansi? (wajib diisi di form sejak 2026-11-17), phone, cv_file_id?, ktm_file_id?, transkrip_file_id?, portofolio_url?, aktif_dinyatakan_at (2026-11-11) |
| `student_application_details` | application_student_id (PK), salinan kategori, jenjang?, semester?, ipk, kelas?, guru_pembimbing?, telepon_instansi?, cv/ktm/transkrip file (kosong untuk siswa), portofolio_url, jenis_magang? (`wajib_kurikulum`/`mbkm`/`mandiri`, kosong untuk siswa), periode_mulai, periode_selesai (yang diminta; untuk siswa mengikuti kuota), motivasi? |
| `application_students` | application_id, no_registrasi_peserta (unik), nama, major_id, nisn_nim, email, phone, status (`pengajuan_masuk`/`interview`/`diterima`/`ditolak`), reject_reason, user_id? (akun siswa pemilik, dicocokkan lewat email) |
| `interviews` | application_student_id, scheduled_at, zoom_url, interviewer_id, status (`dijadwalkan`/`hadir`/`tidak_hadir`/`dijadwal_ulang`), catatan |

Di sisi HRD, seleksi dipisah menurut `applications.source` menjadi dua menu (permintaan pengguna 2026-11-17, menggantikan menu Seleksi pelamar): **Pendaftaran instansi** (`source = 'sekolah'`, dikelompokkan per instansi, dengan tampilan per kuota dan semua pelamar) dan **Pendaftaran mandiri** (`source = 'siswa'`, satu baris per siswa atau mahasiswa beserta CV dan KTM mahasiswa, atau kelas dan telepon sekolah siswa). Aturan seleksi, interview, penerimaan, dan penolakan sama untuk keduanya.

### 5.5 Peserta (Master Data PKL)

| Tabel | Kolom pokok |
|---|---|
| `participants` | kode_peserta (unik), application_student_id (unik, kosong untuk peserta impor), request_id (kosong untuk peserta impor), nama, nama_ktp, nik (terenkripsi), school_id, major_id (boleh kosong), nisn_nim (boleh kosong), tempat_lahir, tanggal_lahir, alamat, phone, phone_wali, email, tanggal_masuk, tanggal_selesai, division_id, workshop_id, bank_name, no_rekening, nama_pemilik_rekening, hubungan_pemilik (`sendiri`/`orang_tua`), status, is_minor, email_verified_at, status_bpjs, surat_pernyataan, pic, keterangan (catatan bebas HRD untuk kolom Keterangan PKL Berjalan, sejak 2026-11-10; sejak 2026-11-12 rolling yang diterapkan dan perbantuan yang disetujui HRD menambah baris otomatis, mis. "Rolling dari INVENTORY PF mulai 12 Nov 2026", "Perbantuan ke Maintenance 12 Nov 2026 sampai 20 Nov 2026"), imported_at (diisi bila peserta berasal dari impor sheet) |
| `participant_documents` | participant_id, type (`kartu_pelajar`/`kk`/`ktp`/`bpjs_tk`), file_id, status (`diunggah`/`terverifikasi`/`ditolak`), verified_by, verified_at, note |
| `secure_tokens` | token_hash, purpose, subject_type, subject_id, expires_at, used_at |
| `orientation_sessions` | tanggal, waktu, lokasi, kontak_nama, kontak_nomor (dipisah dari kontak_hrd sejak 2026-11-13), catatan |
| `orientation_attendees` | session_id, participant_id, kehadiran (`diundang`/`hadir`/`tidak_hadir`), dbis_status (`belum`/`aktif`), dbis_activated_at |

| `participant_evaluations` | participant_id (unik), aspek (JSON nama, kelompok `kompetensi` atau `kepribadian`, dan nilai 0–100; kompetensi mengikuti workshop, divisi, atau `settings.evaluation_aspects`, kepribadian mengikuti workshop, divisi, atau `settings.evaluation_personality`; unsur per divisi dan workshop sejak 2026-11-16 karena daftar kompetensi klien memakai unsur lain untuk beberapa divisi), nilai_akhir (rata-rata dari rata-rata kedua kelompok), catatan, status (`menunggu_verifikasi`/`perlu_perbaikan`/`siap_diunduh`; tanpa baris = Belum Dinilai), evaluated_by/at, review_note, verified_by/at, certificate_number (unik), certificate_file_id, kompetensi_keahlian (disalin saat Divisi menilai, judul daftar nilai sertifikat), corrected_by/at (koreksi HRD terakhir sebelum sertifikat terbit: nama, urutan, jumlah, dan nilai kompetensi, nilai kepribadian, kompetensi keahlian; sejak 2026-11-10) |
| `worktime_validations` | periode (`YYYY-MM`, unik), dari, sampai, totals (JSON per peserta: worktime, lost time, total dalam menit), validated_by/at. Hanya total yang disimpan; absensi harian tetap di DBIS |
| `message_threads` | school_id (unik: satu chat per instansi), status (`menunggu_hrd`/`ditangani`), last_message_at, handled_at/by (ditangani tanpa membalas: sejak 2026-11-13 diisi saat HRD membuka chat), hrd_read_at, instansi_read_at (waktu pesan terakhir yang sudah diterima tiap pihak), admin_read_at (hanya untuk penanda admin) |
| `messages` | thread_id, author_id, isi (kosong bila hanya berisi file atau sudah dihapus), file_id, created_at, deleted_at. Pesan tidak bisa diubah; pengirim bisa menghapusnya dan barisnya tetap ada sebagai tanda Pesan dihapus |
| `placement_changes` | participant_id, jenis (`rolling`/`perbantuan`), from_division_id/from_workshop_id, to_division_id/to_workshop_id, alasan, tanggal_mulai, tanggal_selesai (perbantuan), status (`diajukan`/`disetujui_divisi`/`disetujui`/`ditolak`), requested_by, division_approved_by/at, hrd_approved_by/at, reject_reason, applied_at |

Status peserta: `menunggu_data`, `data_lengkap`, `siap_mulai`, `aktif`, `selesai`, serta `mengundurkan_diri` dan `dikembalikan` **[ASUMSI]**. `is_minor` dihitung dari `tanggal_lahir` (umur kurang dari 18 tahun), hanya sebagai penanda (lihat A9 di Bagian 14).

### 5.6 Surat

| Tabel | Kolom pokok |
|---|---|
| `letter_templates` | Tidak dipakai lagi sejak 2026-11-09; dibiarkan untuk rujukan surat lama. Isi surat ada di `backend/src/config/letter-templates.js` |
| `letter_sequences` | type, year, last_number |
| `letters` | type, nomor, tanggal, template_id, school_id?, participant_id?, application_id?, request_id? (kuota sumber surat permohonan, sejak 2026-11-13), request_ids (semua kuota surat permohonan, urut seperti tabel surat, sejak 2026-11-16), file_id, version (bertambah setiap draft dicetak ulang), status (`draft`/`diperiksa`/`disetujui`/`terkirim`), created_by, checked_by, approved_by |
| `letter_deliveries` | letter_id, channel, recipient, sent_at, status |
| `extension_requests` | participant_id, alasan, tanggal_selesai_baru, status, divisi_approved_by/at, hrd_approved_by/at |

Jenis surat: `permohonan`, `balasan`, `pengembalian` (ditarik instansi), `pengembalian_pelanggaran`, `pemberhentian` (PKL dikeluarkan), `keterangan_pkl`, `perpanjangan`. Isi dan tata letaknya mengikuti dokumen "SURAT PKL" dari klien (review 2026-11-09): tujuan "Kepala Sekolah" atau "Kaprodi <jurusan>" untuk kampus, tabel bernomor, dan "Hormat Kami" dengan nama perusahaan. Surat keterangan memakai judul di tengah tanpa tujuan.

Cetak ulang draft (permintaan pengguna 2026-11-13): isi surat tidak diedit di aplikasi. Bila draft tidak pas, HRD membetulkan data di tempat asalnya (data peserta, sekolah, kuota, identitas perusahaan), lalu menekan **Cetak ulang**. PDF dibuat lagi dari template dengan nomor dan tanggal yang sama, `version` bertambah, PDF lama dihapus karena belum pernah dikirim, dan audit log mencatat `reprint`. Surat pengembalian dan pemberhentian mengambil alasan, kategori pelanggaran, dan tanggal berhenti dari audit log status peserta. Surat permohonan yang dibuat sebelum 2026-11-13 tidak menyimpan kuotanya, jadi tidak bisa dicetak ulang (409 `REPRINT_UNAVAILABLE`); buat surat permohonan baru. Surat yang sudah Disetujui atau Terkirim tidak bisa dicetak ulang.

Surat permohonan beberapa kuota (permintaan pengguna 2026-11-16: permohonan ke sekolah sering untuk beberapa divisi sekaligus, mis. Assembly, CNC, dan Anodize): HRD mencentang satu atau beberapa kuota Disetujui atau Dibuka. Setiap kuota menjadi satu baris tabel (DIVISI, JUMLAH, JURUSAN) dengan urutan menurut divisi dan workshop. Template klien hanya punya satu kalimat periode, jadi periodenya dari tanggal mulai paling awal sampai tanggal selesai paling akhir di antara kuota itu; modal menyebutkannya bila periode kuota berbeda. Cetak ulang membaca semua kuota di `request_ids`.

### 5.7 Sistem

| Tabel | Kolom pokok |
|---|---|
| `notification_outbox` | channel (`email`/`dbis`/`whatsapp`), recipient, subject, body, payload (jsonb), status (`pending`/`sent`/`failed`/`ditahan`, sejak 2026-11-18), attempts, last_error, related_type, related_id, sent_at |
| `reminder_logs` | type, entity_id, scheduled_for (date), sent_at. Constraint `UNIQUE(type, entity_id, scheduled_for)` untuk mencegah pengingat ganda |
| `audit_logs` | entity, entity_id, action, old_value (jsonb), new_value (jsonb), reason, user_id, created_at |
| `dbis_sync_logs` | direction, entity, entity_id, status, request, response, created_at |
| `nurturings` | participant_id, kategori (`absensi`/`kedisiplinan`/`sikap_etika`/`k3`/`lainnya`), tanggal_kejadian, kronologi, status (`dilaporkan`/`dijadwalkan`/`selesai`/`dibatalkan`), reported_by, tanggal, waktu, lokasi, kontak_hrd, scheduled_by/at, hasil (`pembinaan`/`sp1`/`sp2`/`sp3`/`dikembalikan`), catatan, completed_by/at, cancel_reason |

Index minimal: `participants(tanggal_masuk, tanggal_selesai)`, `participants(division_id)`, `application_students(status)`, `placement_requests(status)`, `mou(school_id, status)`, `notification_outbox(status)`.

---

## 6. Status dan Aturan Transisi

Terapkan sebagai **state machine** di service: tabel transisi yang diizinkan, ditolak dengan HTTP 409 jika tidak valid.

### 6.1 Pengajuan kebutuhan Divisi (`placement_requests.status`)

Tabel A di dokumen workflow memakai "Menunggu Review". Itu disamakan dengan **Diajukan**.

| Dari | Ke | Oleh | Syarat |
|---|---|---|---|
| `draft` | `diajukan` | divisi | Semua field wajib terisi: tanggal mulai dan selesai, alasan, dan minimal satu jurusan (tugas selama PKL wajib 2026-11-11 sampai 2026-11-16, lalu dihapus dari form) |
| ~~`diajukan`~~ | ~~`perlu_revisi`~~ | ~~hrd~~ | **Dihapus 2026-11-20 (permintaan klien):** HRD tidak lagi mengembalikan pengajuan ke Divisi. HRD merevisi sendiri isi pengajuan yang berstatus `diajukan` (status tetap, perubahan tercatat di audit log, PIC diberi tahu) |
| `diajukan` | `disetujui` | hrd | Jumlah yang disahkan boleh lebih kecil dari usulan, tidak lebih besar (2026-11-11) |
| `diajukan` | `ditolak` | hrd | Alasan wajib |
| `perlu_revisi` | `diajukan` | divisi | Tetap ada untuk pengajuan lama yang sudah dikembalikan sebelum 2026-11-20 |
| `disetujui` | `dibuka` | hrd | Batas pendaftaran diisi |
| `dibuka` | `terpenuhi` | sistem | Jumlah peserta diterima sama dengan `jumlah` |
| `dibuka` | `terpenuhi` | hrd | Tutup pendaftaran sebelum penuh (2026-11-11, alur umum tahap 3). Alasan wajib, disimpan di `closed_by`, `closed_at`, `close_reason`; alasannya tampil di detail kebutuhan (tanpa pesan sejak 2026-11-18) |

"Periode ditutup" (batas pendaftaran lewat) dihitung dari tanggal, bukan status baru. Pendaftaran ditolak jika status bukan `dibuka` atau batas sudah lewat.

### 6.2 Peserta dalam pengajuan (`application_students.status`)

| Dari | Ke | Catatan |
|---|---|---|
| `pengajuan_masuk` | `interview` | Undangan email terkirim |
| `interview` | `diterima` | Cek kuota (lihat 7.1), buat record `participants`, kirim surat balasan. Jadwal interview yang belum dicatat kehadirannya menjadi `dijadwal_ulang`, sama seperti saat ditolak |
| `interview` | `ditolak` | Alasan wajib, email pemberitahuan |
| `pengajuan_masuk` | `ditolak` | Boleh ditolak tanpa interview |

### 6.3 Peserta (`participants.status`)

`menunggu_data` -> `data_lengkap` (setelah HRD memverifikasi data dan dokumen; sejak 2026-11-20 otomatis oleh sistem begitu data diri terisi dan semua dokumen wajib terverifikasi, tanpa tombol Tandai data lengkap; dokumen yang diunggah peserta lewat form data diri langsung terverifikasi tanpa persetujuan HRD, sehingga form yang dikirim lengkap langsung menjadikan peserta Data Lengkap) -> `siap_mulai` (pembekalan hadir dan DBIS aktif) -> `aktif` (otomatis pada `tanggal_masuk`) -> `selesai` (otomatis setelah `tanggal_selesai`). Job harian menjalankan dua perubahan otomatis tersebut.

HRD mengakhiri PKL sebelum waktunya dengan status `mengundurkan_diri` (tanpa surat) atau `dikembalikan` beserta jenisnya: ditarik instansi (surat pengembalian), pelanggaran (surat pengembalian yang menyebut pelanggarannya), atau dikeluarkan (surat pemberhentian). Status peserta untuk ketiga jenis tetap `dikembalikan`.

`selesai`, `mengundurkan_diri`, dan `dikembalikan` adalah status akhir (keputusan pengguna, 2026-11-04): penempatan dan tanggal PKL menjadi riwayat dan tidak bisa diubah, baik langsung, lewat perpanjangan, maupun lewat rolling. Pengajuan perpanjangan atau usulan rolling dan perbantuan yang masih menunggu saat peserta berhenti tidak bisa disetujui, hanya bisa ditolak, dan rolling yang sudah disetujui tidak dijalankan job harian. Data kontak peserta tetap boleh dibetulkan.

Status yang dilihat pemohon: jika belum `diterima`, tampilkan status pengajuan. Jika sudah `diterima`, tampilkan status peserta.

---

## 7. Aturan Bisnis Penting

### 7.1 Kuota

- Kuota adalah `placement_requests.jumlah`. Terisi = jumlah `participants` dengan `request_id` tersebut **[ASUMSI]**: peserta yang keluar di tengah jalan tetap dihitung dan kuota tidak dibuka lagi otomatis.
- Jumlah pelamar boleh lebih banyak dari kuota (karena ada seleksi). Yang dibatasi adalah **penerimaan** **[ASUMSI]**.
- Saat menerima peserta, kunci baris request untuk mencegah balapan. Prisma Client tidak punya `FOR UPDATE`, jadi kuncinya lewat `$queryRaw` di dalam transaksi interaktif:
  ```js
  await prisma.$transaction(async (tx) => {
    const [request] = await tx.$queryRaw`
      SELECT id, jumlah FROM placement_requests WHERE id = ${requestId} FOR UPDATE`;
    const terisi = await tx.participant.count({ where: { requestId } });
    if (terisi >= request.jumlah) throw new AppError('Kuota sudah penuh.', 409, 'QUOTA_FULL');
    await tx.participant.create({ data: { /* ... */ } });
    if (terisi + 1 === request.jumlah) {
      await tx.placementRequest.update({ where: { id: requestId }, data: { status: 'terpenuhi' } });
    }
    // audit.log(tx, ...) di transaksi yang sama
  });
  ```
- Satuan kuota belum final (per 6 bulan atau bulanan). Sementara kuota dihitung per pengajuan. Sediakan `settings.monthly_cap` (nullable, default non-aktif) supaya batas bulanan bisa diaktifkan tanpa ubah skema **[ASUMSI]**.

### 7.2 Pengecekan MOU saat pendaftaran

**Diubah 2026-11-02 (keputusan klien):** instansi tanpa MOU aktif **tetap boleh mendaftar**. `POST /applications` tidak lagi memeriksa MOU; respons memuat `mouAktif`, dan detail pelamar untuk HRD menandai instansi yang belum ber-MOU. Pengecekan dipindah ke **penerimaan peserta**: `POST /application-students/:id/accept` menolak dengan `MOU_INACTIVE` bila sekolah belum punya MOU dengan `status = 'aktif'` yang berlaku hari ini, sehingga HRD menyelesaikan MOU lebih dulu.

**Diubah 2026-11-11 (keputusan klien):** penerimaan **tidak lagi** mensyaratkan MOU aktif; mahasiswa atau instansi tanpa MOU tetap bisa mendaftar dan diterima. MOU tetap wajib dilengkapi setelah peserta bergabung: email surat balasan ke akun instansi (atau email penerimaan mahasiswa yang melamar sendiri) memintanya, akun instansi mengunggahnya di halaman Identitas instansi (alur 5.2), dan Monitoring HRD mendaftar instansi yang punya peserta berjalan (Menunggu Data, Data Lengkap, Siap Mulai, Aktif) tanpa MOU aktif. Penerimaan tidak diblokir dan belum ada batas waktu.

### 7.3 Validasi pendaftaran

- Kuota yang dipilih harus berstatus `dibuka`, belum lewat batas, dan belum `terpenuhi`.
- **Pelamar yang didaftarkan HRD di program yang sudah ditutup** (persetujuan klien 2026-11-20): program tetap tertutup dan tidak tampil di portal. Di detail program, HRD memakai **Tambah peserta** untuk mendaftarkan satu pelamar (nama, sekolah/kampus, jurusan, NISN/NIM, email, HP, dan surat pengajuan). Kuota bertambah satu khusus untuk pelamar itu: ia tetap bisa diterima walau program Terpenuhi, dan pelamar lain tidak memakai kursinya. Tahapan selanjutnya sama dengan pelamar lain, dan tidak ada penanda khusus di daftar maupun detail. Penambahan kuota dan siapa yang mendaftarkan hanya tercatat di audit log dengan kalimat netral. Bila pelamar itu ditolak, kuota dikembalikan. Syarat MOU tidak perlu dikecualikan secara khusus, karena sejak 2026-11-11 penerimaan memang tidak mensyaratkan MOU aktif.
- Sasaran kuota (2026-11-11): instansi SMK/SMA hanya ke kuota `sekolah` atau `semua`; kampus (universitas, politeknik) dan mahasiswa yang melamar sendiri hanya ke kuota `mahasiswa` atau `semua` (409 `AUDIENCE_MISMATCH`). Instansi berjenis lainnya tidak dibatasi.
- Lamaran mahasiswa: profil wajib ada dengan CV dan KTM (409 `PROFILE_INCOMPLETE`), surat pengantar unggahan sendiri, periode selesai tidak sebelum mulai dan tidak sebelum hari ini. Tanpa email bukti lamaran (dihapus 2026-11-19): nomor registrasinya tampil setelah mengirim dan di Lamaran saya; tanpa tautan status terpisah karena dipantau dari akun.
- ~~Jurusan siswa harus termasuk dalam `placement_request_majors` kuota tersebut.~~ **Diubah 2026-11-20 (permintaan klien):** semua jurusan boleh mendaftar ke semua program. `placement_request_majors` menjadi **jurusan utama** kuota: ditonjolkan di lowongan ("Jurusan utama"), di dialog pendaftaran sekolah (kelompok teratas pilihan jurusan), dan di seleksi HRD (pendaftar di luar jurusan utama ditandai "di luar jurusan utama"). Jurusannya tetap harus jurusan aktif dari daftar.
- Email wajib valid. Email akun instansi terverifikasi lewat Google atau tautan kata sandi. Untuk siswa, email dianggap terverifikasi ketika tautan data diri dibuka dan form dikirim (`email_verified_at`) **[ASUMSI]**.
- Satu siswa (kombinasi NISN/NIM + email) tidak boleh punya dua pengajuan aktif pada kuota yang sama.
- Siswa yang PKL-nya diakhiri `dikembalikan` karena pelanggaran atau dikeluarkan tidak bisa didaftarkan atau melamar lagi, di perusahaan mana pun; instansinya tetap boleh mendaftarkan siswa lain dan akun mahasiswanya tetap aktif untuk melihat riwayat (permintaan pengguna 2026-11-13). Dikembalikan karena ditarik instansi tidak mengunci. Siswa dikenali dari akun mahasiswanya, NISN/NIM di instansi yang sama, atau email (tanpa membedakan huruf besar); jenisnya dibaca dari audit log status. Pengajuan instansi ditolak per baris siswa (400, field `students.N.nisnNim`), lamaran mahasiswa ditolak 409 `PARTICIPATION_RETURNED`, dan pengajuan yang masuk sebelum siswanya dikembalikan tidak bisa diterima HRD (409 `PARTICIPATION_RETURNED`). Peserta impor tanpa NISN/NIM dan email tidak bisa dikenali.
- Setelah pengajuan dibuat: buat nomor registrasi. Bukti penerimaan ke email hanya untuk pendaftar mandiri; pengajuan instansi tidak lagi menerimanya (permintaan pengguna 2026-11-18).

### 7.4 Rekening

Nomor rekening harus milik sendiri atau orang tua. **E-wallet tidak boleh.** Sediakan daftar bank (dropdown) yang hanya berisi bank, bukan penyedia e-wallet. Pertimbangkan enkripsi kolom untuk `no_rekening`.

### 7.5 Periode cut-off 26-25

Periode bernama bulan akhir. Contoh: periode **Februari** = 26 Januari sampai 25 Februari. Ambil 26 dan 25 dari `settings`, jangan hardcode. Tanggal cut-off diatur per perusahaan sejak 2026-11-16, jadi periode yang sama bisa punya rentang berbeda di DTECH dan BMI; rekap Monitoring siswa untuk instansi dipisah per perusahaan.

```js
// startDay=26, endDay=25 dari settings
function getCutoffRange(year, month, startDay = 26, endDay = 25) {
  const start = new Date(Date.UTC(year, month - 2, startDay)); // bulan sebelumnya
  const end   = new Date(Date.UTC(year, month - 1, endDay));
  return { start, end };
}
function getCutoffPeriodOf(date, startDay = 26) {
  let y = date.getFullYear(), m = date.getMonth() + 1;
  if (date.getDate() >= startDay) { m += 1; if (m === 13) { m = 1; y += 1; } }
  return { year: y, month: m };
}
```

Wajib ada unit test, termasuk: 26 Jan 2026 -> periode Feb 2026; 25 Feb 2026 -> periode Feb 2026; 26 Des 2026 -> periode Jan 2027.

### 7.6 Data PKL Berjalan dan Data PKL Kunci

Keduanya adalah **query/view dari tabel `participants`**, bukan tabel input terpisah (hindari input ganda). SQL di bawah menjelaskan logikanya. Di kode cukup memakai filter Prisma yang setara (`tanggalMasuk: { lte }`, `tanggalSelesai: { gte }`).

```sql
-- Data PKL Berjalan (tahun $1). Memakai irisan tanggal agar peserta yang
-- melewati pergantian tahun tetap muncul.
SELECT * FROM participants
WHERE tanggal_masuk <= make_date($1, 12, 31)
  AND tanggal_selesai >= make_date($1, 1, 1);

-- Data PKL Kunci (periode cut-off: $1 = start, $2 = end)
SELECT * FROM participants
WHERE tanggal_masuk <= $2 AND tanggal_selesai >= $1;
```

Sejak 2026-11-10 keduanya bukan halaman tersendiri (keputusan pengguna: data PKL cukup satu halaman). Halaman Master Data punya saringan **Periode PKL**: Semua (semua waktu), Tahunan (PKL Berjalan, query `periode=YYYY`), atau Cut-off (PKL Kunci, query `periode=YYYY-MM`). Saringan ini bisa digabung dengan status, divisi, workshop, sekolah, jurusan, dan pencarian, dan `meta.periode` membawa rentang serta judulnya. Unduhan Excel Master Data mengikuti saringan yang sama; dengan periode, judulnya "Data PKL Kunci periode …" atau "Data PKL Berjalan …". Unduhan CSV tersendiri tidak ada lagi. Alamat lama `/laporan` dialihkan ke Master Data dengan saringan periodenya. Sejak 2026-11-11 (koreksi klien) halaman PKL Berjalan hanya memuat peserta `aktif` dan `siap_mulai` (`lingkup=berjalan`, seperti tab PKL Berjalan di sheet) dan Excel-nya berkolom tab itu; peserta berstatus lain beserta saringan periodenya tetap ada di Data Diri PKL. Rekap worktime dan lost time tidak ada di sini (data dari DBIS).

### 7.6a Pengingat otomatis (cron harian)

**Kebutuhan rutin H-30.** Jaraknya diatur `settings.reminder_days_before_end` (bawaan 30). Job berjalan tiap hari pada jam tetap (mis. 07:00 WIB):

```sql
SELECT p.id, p.nama, p.tanggal_selesai, r.pic_user_id, r.division_id
FROM participants p
JOIN placement_requests r ON r.id = p.request_id
WHERE r.jenis = 'rutin'
  AND p.status IN ('siap_mulai','aktif')
  AND p.tanggal_selesai BETWEEN CURRENT_DATE AND CURRENT_DATE + 30;
```

Kirim ke PIC Divisi lewat email dan DBIS (via outbox), digabung per PIC dalam satu pesan berisi daftar peserta dan tautan ke formulir kebutuhan baru. Gunakan `BETWEEN` (bukan sama dengan hari ke-30) supaya tidak terlewat jika job sempat mati, dan cegah duplikat lewat `reminder_logs`. Kebutuhan berjenis `tambahan` **tidak** diingatkan. Sistem hanya mengirim notifikasi, tidak membuat draft request otomatis.

**MOU hampir habis.** Kirim ke HRD pada H-90, H-60, H-30 (nilai dari `settings`) **[ASUMSI]**. Peserta yang sedang aktif tetap berjalan sampai selesai meski MOU kedaluwarsa.

**Pengingat penilaian H-30** ke PIC Divisi memakai jarak yang sama, dan penilaian di E-PKL dibuka sejak hari itu. Pengingat kedua dikirim setelah tanggal selesai bila nilai belum ada atau perlu diperbaiki.

---

### 7.7 Nurturing

Keputusan pengguna 2026-11-09 (review klien butir 6 dan 12), menggantikan keputusan 2026-11-02 bahwa laporan pelanggaran lewat DBIS.

1. **Laporan.** Divisi melaporkan pelanggaran peserta Aktif di divisinya; HRD juga boleh mencatat sendiri. Isi: kategori (absensi, kedisiplinan, sikap dan etika, K3, lainnya), tanggal kejadian (tidak setelah hari ini), dan kronologi. Status `dilaporkan`; laporan tampil di daftar Nurturing HRD (email ke HRD dihapus 2026-11-18).
2. **Panggilan.** HRD menjadwalkan tanggal, jam, tempat, dan kontak HRD. Status `dijadwalkan`; siswa menerima panggilan lewat email dan WhatsApp. Mengubah jadwal mengirim panggilan baru.
3. **Hasil.** Setelah nurturing, HRD mencatat hasil (Pembinaan, SP 1, SP 2, SP 3, atau Dikembalikan) dan catatan untuk instansi. Status `selesai`. Surat peringatan tetap diajukan di DBIS; E-PKL hanya mencatat tingkatnya. Hasil Dikembalikan langsung mengakhiri PKL (permintaan pengguna 2026-11-12, menggantikan langkah Akhiri PKL terpisah): status peserta menjadi `dikembalikan` dan draft surat `pengembalian_pelanggaran` dibuat. Kalimat suratnya menyebut kategori laporan ("mengenai pelanggaran kedisiplinan yang dilakukan oleh siswa"; kategori Lainnya tanpa kata tambahan), dan catatan HRD menjadi alasan di audit log. Tabel surat tetap NAMA dan DIVISI seperti template klien, jadi tidak ada isian pelanggaran tambahan (keputusan pengguna 2026-11-12). Peserta yang sudah berhenti lebih dulu tidak diubah. Hasil Dikembalikan yang tercatat sebelum perubahan ini dan pesertanya masih berjalan diakhiri saat server menyala, dengan cara yang sama. Akhiri PKL manual dengan jenis Dikembalikan karena pelanggaran atau Dikeluarkan juga meminta **Jenis pelanggaran** (kategori yang sama); surat pemberhentian hanya mencetak paragraf catatan absensi bila jenisnya Absensi.
4. **Batal.** HRD bisa membatalkan laporan yang belum selesai dengan alasan; bila sudah dijadwalkan, siswa diberi tahu.
4a. **Ubah laporan** (permintaan pengguna 2026-11-11). Selama laporan `dilaporkan` atau `dijadwalkan`, kategori, tanggal kejadian, dan kronologi bisa diubah oleh HRD atau admin, atau oleh Divisi yang melaporkannya. Peserta tidak bisa diganti; laporan untuk peserta yang salah dibatalkan lalu dilaporkan ulang. Panggilan yang sudah terkirim tidak dikirim ulang. Perubahan tercatat di audit log.
5. **Instansi.** Monitoring siswa menampilkan nurturing yang `selesai`: tanggal panggilan, kategori, hasil, dan catatan HRD. Kronologi pelapor tidak ditampilkan ke instansi. Panggilan yang masih `dijadwalkan` tetap tidak ditampilkan dan instansi tidak diberi tahu saat penjadwalan (dikonfirmasi pengguna 2026-11-12); kalimat kosong kartu Nurturing menyebut bahwa yang tampil hanya nurturing yang sudah selesai.

Divisi hanya melihat nurturing peserta divisinya dan tidak bisa menjadwalkan, mencatat hasil, atau membatalkan; Divisi hanya bisa mengubah laporannya sendiri.

## 8. Integrasi DBIS

Bentuk integrasi (API atau file) belum diketahui. Karena itu **jangan memanggil DBIS langsung dari modul bisnis**. Bangun satu lapisan adapter di `modules/dbis/`:

```js
// modules/dbis/dbis.adapter.js  (kontrak yang dipakai modul lain)
{
  createOrUpdateAccount(participant),  // email, nama, penempatan, periode
  sendNotification({ email, title, body }),
  getAccountStatus(email)              // aktif / belum
}
```

Implementasi dipilih lewat `DBIS_MODE`:

| Mode | Perilaku |
|---|---|
| `mock` | Mencatat ke `dbis_sync_logs`, selalu sukses. Dipakai saat pengembangan |
| `manual` | HRD mengekspor/impor CSV (daftar peserta untuk didaftarkan, status aktivasi untuk diperbarui) |
| `api` | Memanggil API DBIS (diaktifkan setelah dokumentasi tersedia) |

Aturan:

- Aktivasi akun DBIS memakai **email yang sama** dengan email di Master Data. Karena itu validasi dan verifikasi email penting.
- Mulai dengan `mock`. Semua panggilan DBIS lewat outbox/retry dan dicatat di `dbis_sync_logs`.
- Status aktivasi bisa diubah HRD secara manual (`orientation_attendees.dbis_status`) selama integrasi API belum ada.
- Data yang dikirim ke DBIS: akun peserta, penempatan, periode, notifikasi. Data yang diterima kembali (absensi, lost time, nilai) **tidak** disimpan di sistem ini pada fase ini.
- **Monitoring siswa untuk instansi (keputusan pengguna, 2026-11-02):** akun instansi melihat absensi harian (status, jam masuk/pulang), izin/sakit/cuti, lost time, dan penilaian (berkala dan nilai akhir) setiap siswanya. Sejak 2026-11-12 (permintaan pengguna) siswa yang berhenti lebih awal, yaitu `dikembalikan` (ditarik instansi, karena pelanggaran, atau dikeluarkan) dan `mengundurkan_diri`, tetap tampil sebagai riwayat di tab Berhenti dan Semua. Cara berhentinya ikut tampil: jenis pengembalian, kategori pelanggaran, dan tanggal, diambil dari audit log status. Alasan bebas dari HRD tidak tampil. `GET /my/students?status=` menerima `aktif`, `selesai`, `berhenti`, `semua`.
  - Data **dibaca langsung dari DBIS saat halaman dibuka** lewat adapter `getActivity(participant, { from, to, today })`, per bulan dalam periode PKL, dan tidak disimpan.
  - Setiap pembacaan dicatat di `dbis_sync_logs` (arah `masuk`) hanya dengan rentang tanggal dan jumlah baris, bukan isinya.
  - Mode `mock` mengembalikan data contoh yang tetap sama per peserta dan tanggal, untuk pengembangan dan demo.
  - Mode `manual` menyatakan data belum tersambung (`supportsActivity: false`).
  - Mode `api` (2026-11-13, hasil diskusi dengan developer DBIS: E-PKL merumuskan permintaan absensinya lebih dulu, DBIS membuat endpoint-nya belakangan) memanggil `GET /pkl/attendance` DBIS per peserta lewat `dbis.client.js`; bentuk permintaan dan jawabannya di `docs/api.md` (bagian DBIS) dan masih [ASUMSI] sampai DBIS selesai. Bila DBIS gagal dihubungi atau jawabannya tidak sesuai bentuk, endpoint menjawab 503 `DBIS_UNAVAILABLE`. Akun, notifikasi, dan status akun di mode `api` masih menunggu API DBIS.
- **Chat instansi dengan HRD (keputusan pengguna, 2026-11-03):** satu percakapan berkelanjutan per instansi, seperti chat biasa, tanpa topik, subjek, atau formulir. Akun instansi membukanya di menu Chat HRD dan langsung mengetik; HRD melihat satu baris per instansi di menu Pesan instansi.
  - Semua akun instansi itu melihat dan menulis di chat yang sama; HRD (dan admin) melihat semua instansi.
  - Pesan instansi → `menunggu_hrd`. Balasan HRD → `ditangani`. Sejak 2026-11-13 (permintaan pengguna, menggantikan tombol Tandai ditangani) chat yang dibuka akun HRD juga langsung `ditangani`, dicatat di audit log sebagai `dibuka_hrd`. Admin yang membuka chat tidak dihitung, sama seperti tanda baca. Pesan instansi yang masuk tepat saat chat dibuka tetap menunggu HRD.
  - Chat tidak mengirim email ke pihak mana pun (keputusan pengguna, 2026-11-04). Pemberitahuannya hanya di dalam aplikasi, jadi penerima baru tahu ada pesan setelah masuk ke E-PKL.
  - Beranda HRD punya antrean "Pesan instansi menunggu balasan". Audit log mencatat chat pertama kali dibuat dan tanda ditangani; isi pesan tersimpan di `messages`.
  - Status terbaca (keputusan pengguna, 2026-11-04) dicatat per pihak, bukan per orang: satu akun yang membuka chat sudah menandai terbaca untuk seluruh pihaknya. Admin yang membuka chat tidak dihitung sebagai HRD membaca. Nilai `hrd_read_at` dan `instansi_read_at` adalah waktu pesan terakhir yang diterima pembaca, bukan jam membuka, jadi waktu baca sebenarnya tidak tersedia. Status ini terpisah dari `ditangani` dan tidak masuk audit log.
  - Lampiran chat (keputusan pengguna, 2026-11-04): satu file satu pesan seperti aplikasi pesan pada umumnya, dengan keterangan opsional. Jenisnya mengikuti `settings.upload_allowed_mimes` ditambah WEBP, Word, dan Excel khusus chat (`CHAT_EXTRA_MIMES`), ukurannya mengikuti `upload_max_size_mb`, dan tipe diperiksa dari isi file. File diunggah bersama pesannya dan tidak pernah dirujuk lewat id dari browser, supaya file orang lain tidak bisa ditempelkan ke chat untuk mendapat akses. File kategori `chat` bisa dibuka HRD, admin, dan semua akun instansi di chat itu, tidak oleh instansi lain atau Divisi.
  - Sedang mengetik (keputusan pengguna, 2026-11-04): sinyal lewat SSE, tidak disimpan dan tidak dicatat di audit log. Ini satu-satunya event yang membawa data, yaitu id dan nama pengetik, karena tidak ada yang bisa diambil lewat GET; isi ketikan tidak pernah dikirim. Sinyal hanya sampai ke pihak lawan bicara dan tidak memicu muat ulang chat.
  - Kamera di chat (keputusan pengguna, 2026-11-04): saat ini hanya foto, untuk memfoto dokumen dan mengirimnya. Fotonya diperlakukan sama dengan lampiran chat lain dan dikecilkan di browser sebelum diunggah. Kamera di dalam aplikasi butuh alamat `https` (kecuali `localhost`); proxy produksi tidak boleh memblokirnya lewat `Permissions-Policy`.
  - Hapus pesan (keputusan pengguna, 2026-11-04): hanya pengirimnya yang bisa menghapus pesan, bukan rekan satu pihak dan bukan HRD untuk pesan instansi, tanpa batas waktu. Isi dan file dihapus permanen dari database dan penyimpanan karena fitur ini ada untuk salah kirim, dan tidak bisa dikembalikan. Di chat tersisa tanda Pesan dihapus. Audit log mencatat pengirim, waktu, dan nama file, tanpa isi pesan. Pesan yang dihapus tidak dihitung belum dibaca. Status chat dihitung ulang dari pesan terakhir yang tersisa: balasan HRD yang dihapus membuat pertanyaan instansi kembali `menunggu_hrd`, pesan instansi yang ditarik tidak lagi ditunggu HRD, dan tanda ditangani yang lebih baru tetap berlaku.
  - Pemberitahuan di aplikasi (keputusan pengguna, 2026-11-04): toast, penanda di menu dan bilah atas, serta jumlah di judul tab, untuk HRD, admin termasuk superadmin, dan instansi. Angkanya menghitung pengirim, bukan pesan. Admin memakai `admin_read_at`, jadi membuka chat hanya mengosongkan penanda admin; centang di sisi instansi tetap mengikuti HRD.
  - Pembaruan chat memakai SSE (keputusan pengguna, 2026-11-04), bukan polling. Event hanya berisi `threadId`; browser mengambil datanya lewat GET biasa, jadi hak akses dan tanda baca tetap di satu tempat, dan tab di latar belakang tidak dihitung membaca. Stream dibaca lewat `fetch` karena `EventSource` tidak bisa mengirim header `Authorization`, dan token tidak boleh ditaruh di URL. Pengumuman disimpan di memori proses, jadi backend harus berjalan **satu proses**; bila kelak lebih dari satu, ganti dengan LISTEN/NOTIFY PostgreSQL. Proxy di depan backend tidak boleh menahan respons (`X-Accel-Buffering: no` sudah dikirim untuk nginx). Saat browser kembali online, stream langsung tersambung ulang dan data diambil sekali, supaya pesan yang terlewat tidak menunggu batas diam 60 detik.
- **Rekap absensi untuk instansi dihapus (keputusan pengguna, 2026-11-04):** menggantikan keputusan 2026-11-03. Absensi siswa sudah ada di Monitoring siswa, jadi menu dan endpoint `GET /attendance/recap` hanya untuk HRD, admin, dan Divisi. Instansi tidak lagi melihat tabel semua siswa per periode cut-off; alamat lama `/absensi` dialihkan ke Monitoring siswa.
- **Unduh rekap absensi untuk instansi (permintaan klien, review 2026-11-09):** Monitoring siswa mendapat tombol **Unduh rekap absensi**: berkas Excel satu periode cut-off untuk semua siswa instansi itu (`GET /my/students/rekap-absensi`), berisi kode per tanggal, jumlah per jenis kehadiran, worktime, lost time, dan total. Tabel rekap di aplikasi tetap hanya untuk HRD, admin, dan Divisi.
- **Rencana (keputusan pengguna, 2026-11-02):** DBIS memiliki data karyawan beserta divisi dan workshopnya. Setelah tersambung, divisi dan workshop akun PIC Divisi diisi dari data karyawan itu, sehingga form kebutuhan PKL terisi otomatis. Sampai saat itu admin mengisi `users.division_id` dan `users.workshop_id` di menu Pengguna. Form kebutuhan sudah memakai kedua kolom ini, jadi sinkronisasi DBIS nanti cukup mengisi kolomnya.

---

## 9. Notifikasi

Semua pengiriman lewat tabel `notification_outbox`, bukan dikirim langsung di dalam request:

1. Service menulis baris `pending` ke outbox (dalam transaksi bisnis yang sama).
2. Worker (cron tiap menit) mengambil baris `pending`, mengirim via channel (`email` lewat nodemailer, `dbis` lewat adapter), lalu menandai `sent` atau `failed` (simpan `last_error`, naikkan `attempts`, retry maksimal 3 kali dengan jeda bertahap).
3. HRD dapat melihat notifikasi gagal dan menekan "kirim ulang" (`GET /notifications/outbox?status=failed`, `POST /notifications/:id/retry`).

**Saklar pengiriman (`MESSAGING_PAUSED`, permintaan pengguna 2026-11-18).** Selama sistem dikembangkan dengan data seed dan data sungguhan, dan produksi masih lewat ngrok, pengiriman email dan WhatsApp bisa dimatikan dengan `MESSAGING_PAUSED=true` di `backend/.env` (mulai ulang backend). Selama mati:

- Baris email dan WhatsApp baru langsung berstatus `ditahan` (`last_error` menyebut alasannya); baris `pending` yang sudah ada ikut ditahan oleh worker tanpa menambah `attempts`. Channel `dbis` tidak ikut ditahan.
- Pesan `ditahan` **tidak pernah dikirim otomatis**, juga setelah saklar dimatikan, supaya pesan yang menumpuk selama pengembangan tidak terkirim sekaligus. Yang perlu dikirim dipilih lewat Kirim ulang di Pesan keluar setelah pengiriman dinyalakan.
- Kirim ulang, email uji coba, dan WhatsApp uji coba ditolak (409 `MESSAGING_PAUSED`).
- Profil admin dan HRD membawa `pengirimanDimatikan`, dan aplikasi menampilkan pemberitahuan `warn` di atas setiap halaman. Status surat di halaman Surat menyebut email yang ditahan ("Ditahan, belum dikirim ke …"). Surat yang semua emailnya ditahan tetap berstatus Disetujui (tab Belum dikirim, label Ditahan), bukan Terkirim, supaya bisa dikirim lagi setelah pengiriman dinyalakan (2026-11-19).
- Test selalu berjalan dengan saklar mati (`vitest.config.js`), kecuali test saklar sendiri.

**WhatsApp** mendampingi email lewat `enqueue`, jadi pemanggil notifikasi tidak perlu tahu channel ini:

- Setiap baris email membuat baris `whatsapp` dengan judul tebal dan isi yang sama. Penerima tanpa nomor tetap mendapat email, dan email uji coba serta notifikasi channel `dbis` tidak ikut.
- Email saja, tanpa WhatsApp (permintaan pengguna 2026-11-19): tautan cek status (`tautan-status`), sertifikat siap (`sertifikat-siap`), dan surat dari halaman Surat termasuk surat perpanjangan (`surat-umum`). Isinya perlu disimpan tetapi tidak mendesak, jadi WhatsApp disisakan untuk pesan yang menuntut tindakan atau kehadiran (`NOT_FOR_WHATSAPP` di `notifications.service.js`).
- Nomor dicari dari email penerima (`findWhatsappNumber`), berurutan: nomor di akun, nomor peserta, nomor siswa saat didaftarkan, nomor kontak di pengajuan terbaru, kontak instansi akun itu, lalu kontak sekolah. Nomor pengajuan didahulukan karena pengaju dari satu instansi bisa berganti orang, sedangkan kontak instansi diisi HRD. Hanya nomor HP Indonesia yang dipakai; nomor kantor dilewati.
- Lampiran menjadi baris sendiri, jadi coba ulang tidak mengirim teksnya dua kali.
- Isi bertautan token dihapus dari outbox setelah terkirim, sama seperti email.
- Pengiriman diberi jeda (`GOWA_SEND_DELAY_MS`, bawaan 3 detik, ditambah acak) supaya nomor tidak dianggap spam.
- Selama `GOWA_BASE_URL` kosong tidak ada baris WhatsApp yang dibuat.

Template email disimpan sebagai file/tabel template terpisah, bukan string di dalam kode.

Aturan isi pesan (pemeriksaan menyeluruh 2026-11-11, dijaga `tests/notification-templates.test.js`):
- Pesan menyebut perusahaan pengirimnya (DTECH atau BMI), diambil dari konteks perusahaan aktif. Kepala email memakai nama perusahaan; pesan ke siswa, mahasiswa, dan instansi ditutup "Salam, HRD <nama perusahaan>". Pesan untuk staf (HRD, Divisi, admin) dan pesan akun tidak memakai penutup itu. HRD selalu milik satu perusahaan, jadi pesan tanpa perusahaan aktif (mis. lupa kata sandi) tidak diberi penutup HRD dan tidak pernah ditandatangani "HRD DIIP"; kepala emailnya memakai nama aplikasi, DIIP.
- Sapaan memakai nama yang dipakai untuk mendaftar (permintaan pengguna 2026-11-17): pesan ke instansi (surat balasan, hasil seleksi instansi, surat) menyapa nama instansinya, bukan nama kontak di formulir atau nama akun; siswa dan mahasiswa disapa dengan nama di pengajuan atau profilnya; staf dengan nama akunnya.
- Isi pesan tidak mencantumkan alamat email siapa pun. Orang lain disebut dengan namanya (mis. "Bu Guru dari SMK X mengunggah MOU"); email lengkapnya ada di aplikasi.
- Isian opsional yang kosong tidak meninggalkan baris kosong; WhatsApp memakai teks yang sama tanpa ajakan membalas email.
- Bukti pengajuan berbunyi "tercatat" atau "terkirim", bukan "diterima", supaya tidak terbaca lolos seleksi.
- Hasil seleksi ditolak dikirim terpisah: siswa yang didaftarkan instansi diarahkan ke sekolah atau kampusnya, mahasiswa yang melamar sendiri ke Cari lowongan, dan instansi pengaju mendapat pesannya sendiri dengan nama siswa. Lamaran mahasiswa menyebut "magang", lainnya "PKL".
- Surat menyebut jenis suratnya sekali ("surat balasan PKL") dan nama pesertanya bila surat itu tentang satu peserta. Tautan data diri menyebut dokumen wajib dan opsional sesuai pengaturan dokumen peserta dan jenis instansinya.

Peristiwa yang wajib mengirim notifikasi:

| Peristiwa | Penerima | Channel |
|---|---|---|
| Undangan interview (tanggal, link Zoom) | Siswa | Email |
| Diterima / ditolak + surat balasan | Pemohon dan siswa | Email; siswa yang didaftarkan instansi juga ke notifikasi aplikasi semua akun instansi itu (`hasil-seleksi-instansi`, 2026-11-19) |
| Tautan form data diri | Siswa | Email |
| Undangan pembekalan | Siswa | Email |
| Perubahan jadwal dan pembatalan pembekalan | Siswa yang sudah diundang | Email |
| Panggilan nurturing (juga saat jadwal diubah) dan pembatalannya | Siswa | Email |
| Pengingat kebutuhan rutin H-30 | PIC Divisi | Notifikasi aplikasi dan DBIS |
| Pengingat penilaian akhir | PIC Divisi | Notifikasi aplikasi dan DBIS |
| MOU hampir habis | HRD | Notifikasi aplikasi |
| Surat perpanjangan setelah disetujui | Peserta dan instansi | Email saja |

**Notifikasi aplikasi (lonceng di bilah atas, permintaan pengguna 2026-11-19).** Pemberitahuan antarpihak yang penerimanya masuk ke aplikasi (HRD, Divisi, admin, dan akun instansi) tidak lagi lewat email atau WhatsApp, tetapi lewat notifikasi di dalam aplikasi. Email dan WhatsApp tetap untuk siswa, mahasiswa, kontak instansi yang menerima surat, dan pesan akun (akun baru, lupa kata sandi).

- Tabel `inbox_notifications`: satu baris per penerima berisi `jenis`, `judul`, `isi`, `tautan` (alamat halaman di aplikasi), dan `read_at`. Ditulis di transaksi bisnis yang sama lewat `inbox.notify` (`modules/notifications/inbox.service.js`).
- Pelaku peristiwa tidak diberi tahu tentang tindakannya sendiri (mis. HRD yang mereview, pelapor nurturing). Pengecualian: instansi baru tanpa MOU juga sampai ke HRD yang menjadwalkan interview, karena yang diingatkan adalah MOU-nya.
- `companyId` diisi dari perusahaan aktif. Tabel ini tidak disaring perusahaan secara otomatis karena akun instansi menerima notifikasi dari kedua perusahaan; panel menulis nama perusahaannya untuk akun instansi dan admin.
- Peristiwa sekali-saja (instansi baru per perusahaan, akun instansi menunggu HRD) dicek lewat `inbox.alreadyNotified`.
- Endpoint: `GET /my/notifications` (30 terbaru, `?sebelum=<id>` untuk halaman berikutnya), `GET /my/notifications/unread`, `POST /my/notifications/:id/read`, `POST /my/notifications/read-all`. Semua peran; hanya notifikasi milik akun itu sendiri.
- Browser memeriksa jumlah belum dibaca tiap 60 detik, saat tab kembali dibuka, dan saat pindah halaman. Ini polling, bukan SSE seperti chat: Divisi tidak punya stream, dan stream kedua per tab cepat menghabiskan batas enam koneksi browser bila banyak tab terbuka.
- Pengingat H-30 dan pengingat penilaian tetap dikirim ke DBIS bila adapternya mendukung notifikasi; email ke PIC tidak lagi. Templat `mou-akan-berakhir` dihapus.
- Bukti pengajuan instansi tidak dijadikan notifikasi: penerimanya adalah orang yang baru saja menekan Kirim, dan nomor registrasinya sudah tampil di layar.
- Hasil seleksi siswa yang didaftarkan instansi (diterima atau tidak lolos) juga masuk notifikasi semua akun instansi yang disetujui dan pengirim pengajuannya (`hasil-seleksi-instansi`), di samping email ke kontak pengajuan, karena email di formulir belum tentu milik akun yang dipakai masuk.

**Pesan yang dihapus (permintaan pengguna 2026-11-18, mengubah tabel di atas dan sebagian alur di dokumen workflow).** Pesan berikut tidak lagi dikirim lewat email, WhatsApp, maupun DBIS. Sejak 2026-11-19 semuanya kecuali bukti pengajuan instansi kembali sampai ke penerimanya sebagai notifikasi aplikasi dengan `jenis` yang sama; tautannya membuka halaman di kolom terakhir:

| Pesan yang dihapus | Penerima semula | Tempat melihatnya di aplikasi |
|---|---|---|
| Status kebutuhan PKL: disetujui, perlu revisi, ditolak, dibuka, ditutup (`status-kebutuhan`) | PIC Divisi | Detail kebutuhan |
| Bukti pengajuan dari instansi (`bukti-pendaftaran`) | Kontak instansi | Pengajuan PKL di akun instansi |
| Permintaan bergabung ke akun instansi (`akun-instansi-minta-gabung`) | Rekan akun instansi | Identitas instansi |
| Akun instansi menunggu persetujuan HRD (`akun-instansi-perlu-persetujuan`) | HRD | Detail instansi |
| Hasil persetujuan akun instansi (`akun-instansi-disetujui`, `akun-instansi-ditolak`) | Akun yang meminta | Identitas instansi |
| Interview pertama dari instansi tanpa MOU (`instansi-baru`) | HRD | Sekolah dan MOU |
| Laporan nurturing baru (`laporan-nurturing`) | HRD | Nurturing |
| Rolling dan perbantuan: diajukan, disetujui divisi, disetujui HRD, ditolak (`rolling-perbantuan`) | PIC divisi, HRD, pengusul | Rolling dan perbantuan |
| Perpanjangan menunggu persetujuan Divisi (`perpanjangan-menunggu`) | PIC Divisi | Perpanjangan |
| Nilai dikembalikan untuk diperbaiki (`nilai-perlu-perbaikan`) | PIC Divisi | Penilaian |
| MOU diunggah instansi (`mou-diunggah`) | HRD | Detail instansi |
| Hasil pemeriksaan MOU (`mou-divalidasi`, `mou-ditolak`) | Akun instansi pengunggah | Identitas instansi |

**Dihapus 2026-11-19 tanpa pengganti di lonceng** (permintaan pengguna, setelah crosscheck daftar pesan email dan WhatsApp):

| Pesan yang dihapus | Penerima semula | Tempat melihatnya |
|---|---|---|
| Bukti lamaran pendaftar mandiri (`bukti-lamaran`) | Pendaftar mandiri | Layar setelah mengirim dan Lamaran saya |
| Data peserta sudah lengkap (`data-lengkap`) | Peserta | Langkah berikutnya, undangan pembekalan, tetap dikirim |

---

## 10. Fase Pengerjaan

Kerjakan berurutan. Setiap fase dianggap selesai jika kriteria "Selesai bila" terpenuhi dan test-nya lulus.

### Fase 0: Fondasi

**Backend**
- Sudah ada di kerangka awal: Express, koneksi Prisma ke PostgreSQL, `.env.example`, handler error global, helper respons, request id, endpoint `/health`.
- Rapikan ke konvensi: pindahkan ke struktur `modules/` (Bagian 2), ubah prefix `/api` menjadi `/api/v1`, tambahkan `meta` untuk endpoint daftar, siapkan `prisma/seed.js` dan logger.
- Auth: login, refresh, logout, `me`, reset password. Middleware `authenticate`, `authorize`.
- Modul `files` (upload ke `storage/`, validasi tipe berdasarkan isi file, batas ukuran, akses lewat endpoint terotorisasi).
- Modul `audit` dan `notifications` (outbox + worker email).
- Modul `settings`.
- Seed: akun admin, beberapa divisi, workshop, jurusan, nilai `settings` awal.

**Frontend**
- Pindahkan `services/api.js` ke `api/client.js`, ubah `VITE_API_BASE_URL` dan proxy Vite ke `/api/v1`, tambahkan penanganan token (refresh otomatis saat 401).
- Pasang token warna dari warna.md di `assets/main.css` (`@theme`, mode terang dan gelap), huruf IBM Plex, dan pilihan tema Terang/Gelap/Ikuti sistem (DESIGN.md bagian 9).
- Layout internal (sidebar, laci di bawah 1024px) dan layout publik sesuai DESIGN.md bagian 5, halaman login, guard rute berdasarkan peran.
- Komponen dasar dari DESIGN.md bagian 6: tombol, field, chip status, dialog, Jejak Tahap, dan keadaan kosong/memuat/gagal.

**Selesai bila:** login per peran berfungsi, route terproteksi, email uji coba terkirim lewat outbox, dan upload/unduh file hanya bisa oleh pengguna berwenang.

### Fase 1: Master Referensi dan MOU

**Backend:** CRUD pengguna, divisi, workshop, jurusan, sekolah. Modul MOU berjalan (upload, lengkapi data, validasi HRD, arsip, status kedaluwarsa otomatis). Modul proposal MOU baru (status sesuai 5.2, pencatatan respons). Job pengingat MOU.

**Frontend:** daftar sekolah beserta status MOU, form MOU, daftar proposal. Halaman kelola referensi (divisi, workshop, jurusan) sempat dibuat lalu dihapus pada 2026-11-03.

**Selesai bila:** HRD bisa menambah sekolah, mengunggah MOU, memvalidasi, dan melihat sekolah yang MOU-nya akan habis. Fungsi `hasActiveMou(schoolId)` teruji (aktif, belum mulai, kedaluwarsa).

### Fase 2: Kebutuhan Divisi, Review HRD, dan Kuota

**Backend:** endpoint `placement_requests` dengan state machine 6.1, nomor pengajuan, review HRD (setuju/revisi/tolak), publikasi (`dibuka`), auto `terpenuhi`. Scoping: Divisi hanya melihat miliknya. Endpoint publik daftar kuota (hanya field aman). Notifikasi status ke PIC (dihapus 2026-11-18; status dan catatan HRD tampil di detail kebutuhan).

**Frontend:** formulir kebutuhan (Divisi), daftar dan detail pengajuan, layar review HRD, halaman publikasi, portal publik daftar kuota.

**Selesai bila:** alur Draft sampai Dibuka berjalan, transisi tidak sah ditolak, portal publik tidak membocorkan data internal.

### Fase 3: Pendaftaran PKL

**Backend:** registrasi dan verifikasi akun sekolah. `POST /applications` untuk sekolah (banyak siswa dalam satu pengajuan) dan siswa mandiri. Validasi 7.2 dan 7.3, nomor registrasi, bukti penerimaan via email (sejak 2026-11-18 hanya untuk pendaftar mandiri). Endpoint cek status lewat token/akun.

**Frontend:** portal pendaftaran sekolah (pilih kuota, tabel input siswa, unggah surat), jalur siswa mandiri, halaman cek status, daftar pengajuan milik sekolah.

**Selesai bila:** pendaftaran ditolak jika kuota tidak dibuka/penuh atau jurusan tidak sesuai (syarat jurusan dihapus 2026-11-20, lihat 7.2) (MOU diperiksa saat peserta diterima, bagian 7). Pengajuan valid menghasilkan nomor registrasi dan email bukti.

### Fase 4: Seleksi, Interview, dan Surat Balasan

**Backend:** Master List Pengajuan dengan filter (periode, institusi, jurusan, kuota/divisi, status). Penjadwalan interview (link Zoom diinput HRD **[ASUMSI]**), undangan email, penandaan hadir/tidak hadir/jadwal ulang. Aksi terima dan tolak dengan aturan 7.1 (transaksi + `FOR UPDATE`). Saat diterima: buat `participants` (`menunggu_data`), isi penempatan divisi/workshop dan tanggal masuk/selesai, buat token form data diri. Modul `letters` dasar: template, nomor surat, generate PDF, riwayat pengiriman. Surat balasan otomatis.

**Frontend:** Master List Pengajuan, detail pelamar, jadwal interview, tombol terima/tolak, pratinjau dan unduh surat.

**Selesai bila:** uji konkurensi (dua penerimaan bersamaan pada sisa kuota 1) hanya meloloskan satu, kuota otomatis `terpenuhi`, surat balasan terbentuk dengan nomor unik.

### Fase 5: Master Data PKL

**Backend:** form data diri via tautan token (tanpa login): identitas, kontak, rekening, dan unggah dokumen (kartu pelajar, KK, KTP opsional, BPJS TK opsional). Daftar dokumen wajib/opsional dari `settings`. Validasi rekening (7.4). HRD memverifikasi per dokumen dan data, lalu status menjadi `data_lengkap`. Penempatan, tanggal masuk/selesai hanya bisa diubah HRD dengan alasan dan tercatat di audit log. Hitung `is_minor`.

**Frontend:** form data diri publik (responsif, cocok untuk HP), halaman HRD untuk verifikasi dokumen dan melihat Master Data, filter dan pencarian.

**Selesai bila:** peserta bisa melengkapi data lewat tautan sekali pakai, dokumen hanya bisa dilihat petugas berwenang, dan setiap perubahan tanggal/penempatan muncul di audit log.

### Fase 6: Pembekalan dan Aktivasi DBIS

**Backend:** modul `orientations` (buat sesi, pilih peserta, kirim undangan email), pencatatan kehadiran, status aktivasi DBIS (manual oleh HRD, atau dari adapter). Adapter DBIS mode `mock` dan `manual` (ekspor CSV peserta untuk didaftarkan di DBIS, impor status aktivasi). Status `siap_mulai` otomatis jika hadir pembekalan **dan** DBIS aktif **[ASUMSI]**.

**Frontend:** halaman sesi pembekalan, daftar kehadiran, tombol aktivasi/impor.

**Selesai bila:** peserta yang hadir dan aktif di DBIS berubah menjadi `siap_mulai`, setiap panggilan DBIS tercatat di `dbis_sync_logs`.

### Fase 7: Monitoring Data, Pengingat, dan Surat Lanjutan

**Backend:** Data PKL Berjalan dan Data PKL Kunci (7.5 dan 7.6) beserta export (sejak 2026-11-10 menjadi saringan `periode` di `GET /participants` dan `/participants/export`). Job harian: ubah status `aktif`/`selesai`, pengingat H-30 kebutuhan rutin (7.6a). Surat lain: permohonan perusahaan ke sekolah, pengembalian, keterangan pelaksanaan PKL, perpanjangan (`extension_requests` dengan persetujuan Divisi dan HRD, lalu `tanggal_selesai` diperbarui dengan audit).

**Frontend:** PKL Berjalan dan PKL Kunci dengan filter dan export (sejak 2026-11-10 saringan Periode PKL di Master Data), formulir perpanjangan, daftar surat.

**Selesai bila:** unit test cut-off lulus, pengingat H-30 tidak mengirim ganda, perpanjangan mengubah tanggal selesai dan tercatat di audit log.

### Fase 8: Dashboard dan Hardening

**Backend/Frontend:** dashboard: kuota dibuka/terisi, pengajuan per status, peserta aktif, periode akan selesai (30 hari ke depan), kelengkapan dokumen, **absensi** (periode cut-off berjalan, periode berakhir yang belum divalidasi, validasi terakhir; ditambahkan 2026-11-14 karena daftar dashboard di workflow bagian F menyebut absensi), MOU hampir habis, notifikasi gagal. Halaman audit log (admin/HRD). Review keamanan (Bagian 12), uji beban ringan, perapihan UI, dokumentasi API (OpenAPI/Swagger atau koleksi Postman).

**Selesai bila:** checklist Bagian 13 terpenuhi.

### Fase 9: [DITUNDA] Menunggu Konfirmasi

Jangan dikerjakan sebelum ada keputusan:

- **Sertifikat:** apakah diterbitkan di sistem ini dan bagaimana nilai dari DBIS masuk (API atau input manual HRD).
- **Rolling dan perbantuan:** menunggu update client. Saran awal: alur terpisah dari kebutuhan, dengan tabel riwayat penempatan (`placement_history`) dan persetujuan Divisi tujuan dan HRD.
- **Uang saku ke DBIS otomatis:** menunggu spesifikasi endpoint Tutup Buku DBIS; sementara lewat unduhan Excel.
- **Rekap worktime/lost time:** hanya jika client menginginkan tampilan baca dari data DBIS.

---

## 11. Ringkasan Endpoint

Semua di bawah `/api/v1`. `(P)` berarti publik tanpa login, `(T)` berarti memakai token tautan.

| Modul | Endpoint |
|---|---|
| Auth | `POST /auth/login`, `/auth/refresh`, `/auth/logout`, `GET /auth/me`, `/auth/forgot-password`, `/auth/reset-password`, `GET /auth/options` (P), `GET /auth/google` (P), `GET /auth/google/callback` (P) |
| Referensi | CRUD `/users`, `/divisions`, `/workshops`, `/majors`, `/schools`, `/settings` (tambah/ubah divisi, workshop, dan jurusan tetap ada di API tetapi tidak dipakai frontend) |
| MOU | `GET/POST /schools/:id/mou`, `PATCH /mou/:id`, `POST /mou/:id/validate`, `GET /mou/expiring`, CRUD `/mou-proposals`, `POST /mou-proposals/:id/transition` |
| Kebutuhan | `GET/POST /requests`, `GET/PATCH /requests/:id`, `POST /requests/:id/submit`, `/review`, `/publish` |
| Publik | `GET /public/quotas` (P), `GET /public/quotas/:id` (P), `GET /public/status/:token` (T) |
| Pendaftaran | `POST /applications` (pemohon, instansi dari akun), `GET /applications`, `GET /applications/:id` |
| Seleksi | `POST /application-students/:id/interviews`, `PATCH /interviews/:id`, `POST /application-students/:id/accept`, `/reject` |
| Peserta | `GET /participants`, `GET/PATCH /participants/:id`, `GET/POST /public/participant-form/:token` (T), `POST /participants/:id/documents/:type/verify`, `GET /files/:id` |
| Pembekalan | `POST /orientations`, `PATCH /orientations/:id`, `DELETE /orientations/:id`, `POST /orientations/:id/invite`, `PATCH /orientations/:id/attendance`, `PATCH /participants/:id/dbis-activation`, `GET /dbis/export`, `POST /dbis/import` |
| Laporan | `GET /participants?periode=YYYY` (PKL Berjalan) atau `periode=YYYY-MM` (PKL Kunci), unduhan `GET /participants/export` dengan query yang sama |
| Surat | `GET /letter-templates`, `POST /letters/generate`, `GET /letters`, `POST /letters/:id/approve`, `POST /letters/:id/send`, `POST /extension-requests`, `POST /extension-requests/:id/approve` |
| Sistem | `GET /dashboard/summary`, `GET /notifications/outbox`, `POST /notifications/:id/retry`, `GET /audit-logs` |
| Akun pemohon | `GET/PUT /my/institution`, `GET /my/institution/search`, `GET /my/institution/detail` |
| Akun mahasiswa | `POST /my/mahasiswa/akun`, `GET/PUT /my/mahasiswa/profil`, `GET /my/mahasiswa/kampus/search`, `GET /my/mahasiswa/kampus/detail`, `GET/POST /my/mahasiswa/lamaran`, `GET /my/mahasiswa/lamaran/:id/sertifikat` |

---

## 12. Keamanan dan Data Pribadi

Peserta sering berusia di bawah 18 tahun dan datanya mencakup KK, KTP, dan rekening, sehingga termasuk data pribadi yang sensitif (UU PDP).

1. Hash password dengan `argon2`/`bcrypt`. Batasi percobaan login. Pasang rate limit pada endpoint publik dan endpoint token.
2. Token tautan: acak (minimal 32 byte), disimpan sebagai hash, punya masa berlaku, tidak bisa dipakai ulang untuk tujuan lain.
3. File pribadi disimpan di luar folder publik, nama file diacak, tipe diperiksa dari isi file, ukuran dibatasi, dan diakses hanya lewat endpoint yang memeriksa peran. Pertimbangkan antivirus scan jika tersedia.
4. Jangan menampilkan data sensitif di portal publik. Samarkan data pribadi (nomor rekening, NIK) di log dan di tampilan daftar.
5. Akses dokumen pribadi hanya untuk HRD dan admin. Divisi hanya melihat data kerja peserta di divisinya.
6. Pasang `helmet`, CORS whitelist, dan gunakan HTTPS di produksi. Query selalu berparameter (tidak ada penggabungan string SQL).
7. Siapkan kolom/konfigurasi **masa simpan data** di `settings`. Job penghapusan atau anonimisasi dikerjakan setelah HRD menetapkan kebijakannya **[ASUMSI]**.
8. Rekening dan dokumen peserta di bawah umur: pastikan ada persetujuan orang tua/wali. Kebijakan detailnya perlu dikonfirmasi ke Legal.

---

## 13. Pengujian dan Definition of Done

**Wajib ada test (unit atau integrasi):**

- State machine pengajuan Divisi dan status peserta (transisi sah dan tidak sah)
- Pengecekan MOU aktif (termasuk tanggal batas)
- Logika kuota dan konkurensi penerimaan
- Fungsi cut-off 26-25 (kasus pergantian bulan dan tahun)
- Query PKL Berjalan lintas tahun dan PKL Kunci
- Pengingat H-30: tepat sasaran, tidak ganda, tidak mengirim kebutuhan `tambahan`
- Hak akses per peran dan scoping data (Divisi dan sekolah tidak bisa melihat data pihak lain)
- Validasi rekening (e-wallet ditolak) dan validasi jurusan

**Sebuah fitur dianggap selesai jika:**

- [ ] Endpoint, validasi, dan hak akses sesuai Bagian 4 dan 11
- [ ] Migrasi berjalan bersih dari database kosong dan bisa di-seed (`prisma migrate reset` lalu seed)
- [ ] Perubahan data penting tercatat di audit log
- [ ] Notifikasi lewat outbox dan kegagalan terlihat di monitoring
- [ ] Test lulus, tidak ada error lint
- [ ] Tampilan frontend berfungsi di desktop dan HP (portal publik wajib responsif), di mode terang dan gelap, dan mengikuti DESIGN.md serta warna.md
- [ ] Dokumentasi API diperbarui
- [ ] Tidak ada rahasia atau data pribadi nyata di repositori

---

## 14. Asumsi dan Pertanyaan Terbuka

| ID | Topik | Asumsi sementara | Perlu dikonfirmasi ke |
|---|---|---|---|
| A1 | Satuan kuota (6 bulan / bulanan / batas bulanan perusahaan) | Kuota per pengajuan, `monthly_cap` opsional non-aktif | Client / HRD |
| A2 | Bentuk integrasi DBIS (API atau file) dan data yang dipertukarkan | Adapter dengan mode `mock`, `manual`, `api` | Tim DBIS |
| A3 | Login pengguna internal | Akun sendiri, bisa diganti SSO DBIS | Client / Tim DBIS |
| A4 | Persetujuan kuota | Satu langkah oleh HRD (dokumen menyebut "pejabat pemberi persetujuan" juga) | HRD |
| A5 | Zoom | Link diinput manual oleh HRD | HRD |
| A6 | Sertifikat | Ditunda sampai alur nilai dari DBIS jelas | Client |
| A7 | Uang saku | Rumus klien diterapkan (bagian 2), tanpa potongan e-meterai. Ke DBIS lewat Excel sampai API Tutup Buku tersedia | Selesai sebagian (API DBIS) |
| A8 | Status lanjutan (mengundurkan diri, dikembalikan) | Enum disiapkan, diubah HRD dengan alasan, kuota tidak dibuka lagi otomatis | HRD |
| A9 | Peserta di bawah 18 tahun pada shift 16.00-00.00 | Hanya menyimpan penanda `is_minor`, belum ada pembatasan. Sejak 2026-11-20 (permintaan klien) peserta perempuan non-shift (08.00-16.00, Sabtu 08.00-14.00) dan hanya peserta laki-laki yang ikut shift; aturan ini baru tertulis di halaman publik, belum ditegakkan sistem | Legal / HRD |
| A10 | Masa simpan data pribadi | Parameter disiapkan, belum ada job penghapusan | Legal / HRD |
| A11 | MOU kedaluwarsa saat peserta aktif | Peserta lanjut sampai selesai, HRD menerima peringatan H-90/60/30 | HRD |
| A12 | Verifikasi email siswa | Dianggap terverifikasi saat tautan data diri dipakai, saat kata sandi akun dibuat lewat tautan email, atau saat masuk dengan Google | HRD |
| A13 | Pengingat penilaian H-30 | Dikirim E-PKL ke PIC Divisi (penilaian akhir diisi di E-PKL) | Selesai |
| A14 | Dokumen wajib/opsional | Wajib: kartu pelajar, KK, surat pernyataan bermaterai (sejak 2026-11-10). Opsional: KTP, BPJS TK (diatur di `settings`) | HRD / Legal |
| A15 | Jumlah pelamar melebihi kuota | Boleh, yang dibatasi adalah penerimaan | HRD |
| A16 | Rolling dan perbantuan | Ditunda, tidak ada tabel/endpoint pada fase ini | Client |
| A17 | Format nomor surat resmi | Per perusahaan per jenis surat dan sertifikat (Pengaturan, Identitas), mengikuti nomor klien 2026-11-10; urutan direset tiap tahun. Sertifikat 4 digit (13.0001) dan BMI mengikuti pola DTECH. Format BMI untuk surat keterangan dan PKL dikeluarkan masih sementara, menunggu penjelasan klien; nomor awal tiap kode menyusul | HRD |
| A18 | Alur pelanggaran dan nurturing (Divisi melaporkan pelanggaran) | Dibangun di E-PKL (keputusan pengguna 2026-11-09, bagian 7.7) | Selesai |

### Hal yang belum diatur di workflow (catat untuk pembahasan berikutnya)

- Pembimbing lapangan per peserta (siapa yang menyetujui izin dan memberi nilai di DBIS).
- Penanganan hari libur nasional dan cuti bersama pada worktime (kemungkinan diurus DBIS).
- Aturan proporsional untuk peserta yang mulai atau selesai di tengah periode cut-off (kemungkinan diurus DBIS).
- Skenario interview: peserta tidak hadir, dan siapa pewawancara (HRD saja atau Divisi ikut).