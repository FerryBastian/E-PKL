# Dokumentasi API

Semua endpoint di bawah `/api/v1`. Format respons dan error mengikuti instruksi bagian 3. Dokumen ini menjelaskan aturan bisnis per endpoint.

Spesifikasi OpenAPI 3.1 ada di `docs/openapi.json`, dibangkitkan dari route dan skema zod server dengan `npm run docs:openapi --workspace=backend`. Isinya mencakup parameter, body, peran, dan rate limit. File ini bisa diimpor ke Postman, Insomnia, atau Swagger Editor. Test `tests/openapi.test.js` gagal bila route berubah tetapi file belum dibangkitkan ulang.

## Autentikasi

- Access token (JWT, 15 menit) dikirim di header `Authorization: Bearer <token>`.
- Refresh token acak disimpan di cookie httpOnly `epkl_refresh` (path `/api/v1/auth`, SameSite Strict, 7 hari). Di database hanya hash-nya yang disimpan.
- Setiap `POST /auth/refresh` merotasi refresh token. Token lama yang dipakai lagi lebih dari 30 detik setelah dirotasi dianggap dicuri, dan semua sesi pengguna itu dicabut.
- Akun demo (`users.can_switch_role`, hanya bila `ROLE_SWITCH_ENABLED=true` dan bukan production):
  - `GET /auth/switch-targets` mengembalikan akun aktif yang bisa dipakai, dengan `company { kode, nama, namaSingkat, tema }` untuk membedakan HRD dan Divisi DTECH dan BMI.
  - `POST /auth/switch` dengan body `{ userId }` mengganti sesi menjadi milik akun itu; `userId` milik superadmin sendiri berarti kembali.
  - Selama peralihan, access token membawa klaim `act` dan refresh token menyimpan `actor_id`. Keduanya ditolak begitu flag dimatikan atau hak superadmin dicabut.
  - Profil (`login`, `refresh`, `me`) memuat `roleSwitch: { actor, active }`, atau `null` untuk akun biasa.

### Perusahaan aktif (docs/multi-perusahaan.md)

- Data milik perusahaan (divisi, kuota, pengajuan, pelamar, peserta, surat, MOU, chat, pembekalan, validasi rekap, dan turunannya) hanya terlihat dan bisa diubah dalam perusahaan aktif. Data perusahaan lain menjawab 404.
- HRD dan Divisi: perusahaan aktif selalu perusahaan akunnya. Akun HRD atau Divisi tanpa perusahaan ditolak 403 `NO_COMPANY`.
- Superadmin (`admin`): header `X-Company: dtech|bmi` memilih perusahaan aktif; tanpa header, perusahaan pertama (DTECH). Kode tidak dikenal → 400 `UNKNOWN_COMPANY`.
- Akun instansi (`pemohon`) tidak punya perusahaan aktif: pengajuan mengikuti perusahaan pemilik lowongan. Chat HRD dan MOU instansi memakai perusahaan dari header `X-Company` (lihat di bawah).
- Profil (`login`, `refresh`, `me`) memuat `company` (perusahaan akun, `null` untuk superadmin dan instansi); superadmin juga menerima `companies` (daftar perusahaan aktif: `id, kode, nama, namaSingkat, kota, tema`). `GET /auth/me` menambahkan `activeCompany` sesuai header `X-Company`.
- `GET /users` untuk superadmin memuat HRD dan Divisi perusahaan aktif ditambah semua akun admin dan instansi. HRD atau Divisi baru dibuat di perusahaan aktif.
- Endpoint publik (`/public/quotas`, `/public/quotas/filters`, `/public/divisions`, `/public/company`) menerima `?perusahaan=dtech|bmi` untuk menyaring ke perusahaan itu (kode tidak dikenal → 404). Tanpa parameter, data semua perusahaan tampil (portal publik gabungan) dan `/public/company` mengembalikan perusahaan pertama. Lowongan dan divisi publik membawa `company { kode, nama, namaSingkat, tema }`; pilihan divisi di `/public/quotas/filters` membawa `company` berisi nama singkat perusahaannya. `/public/company` membawa `kode, namaSingkat, tema` di samping `name, address, city, mapsUrl`. `GET /public/companies` (tanpa login): `[{ kode, nama, namaSingkat, tema, kota, alamat, mapsUrl, lowonganDibuka }]` untuk judul beranda, penyaring Perusahaan, dan blok Lokasi PKL di detail lowongan.
- `GET /public/status/:token` dan `GET /public/participant-form/:token` membawa `company { kode, nama, namaSingkat, tema }` untuk nama perusahaan di kepala halaman (temanya tetap bawaan).
- Akun instansi mengirim `X-Company` di `GET/POST /my/mou` dan `/my/messages` (termasuk hapus dan sedang mengetik) untuk memilih perusahaan; tanpa header, perusahaan pertama. Pengajuan instansi (`GET /applications`) membawa `company { kode, namaSingkat, tema }`.
- `GET /companies/active` (admin, hrd): identitas perusahaan aktif `{ id, kode, nama, namaSingkat, alamat, kota, mapsUrl, tema, tentang, fasilitasPkl, penandaTangan, jabatanPenandaTangan, penandaTanganSertifikat, jabatanPenandaTanganSertifikat, kodeFormulirSertifikat, kodeFormulirPernyataan, logoFileId, capFileId, tandaTanganFileId, kopFileId }`. `PATCH /companies/active` (admin): body semua isian teks itu kecuali `id`, `kode`, `tema` (`mapsUrl`, tiga isian sertifikat, dan `kodeFormulirPernyataan` boleh `null`; penanda tangan sertifikat kosong = penanda tangan surat); audit `companies` `update`.
- `PUT /companies/active/number-formats` (admin): body berisi format untuk `balasan, permohonan, perpanjangan, keterangan_pkl, pengembalian, pengembalian_pelanggaran, pemberhentian, sertifikat`; setiap format wajib memuat `{nomor}` atau `{nomor4}`. Mengembalikan identitas (`formatNomor`); audit `companies` `format_nomor`. Nomor yang sudah terbit tidak berubah.
- `PUT /companies/active/images/:jenis` (admin, multipart `file`, PNG atau JPG; `jenis` = `logo`, `cap`, `tanda_tangan`, `kop`) menyimpan gambar sertifikat dan kop surat perusahaan aktif (`kop`: gambar selebar halaman di atas setiap surat; kosong berarti kop teks); `DELETE` yang sama menghapusnya. Keduanya mengembalikan identitas dan tercatat di audit. Gambarnya dibuka lewat `GET /files/:id` (admin, dan HRD perusahaan itu).
- Sertifikat PKL (template klien, review butir 11, 18, 19) dua halaman A4 mendatar: depan berisi kop dengan logo dan kontak `hrd_contact`, nomor, nama dan instansi, periode, predikat (nama), tanggal, tanda tangan penanda tangan sertifikat dengan cap, dan kode formulir; belakang berisi daftar nilai: tabel kompetensi/sub kompetensi dan tabel unsur kepribadian (angka dan predikat huruf, masing-masing dengan rata-rata), kompetensi keahlian, dan penanggung jawab (penilai Divisi). Warna aksen mengikuti tema perusahaan.
- Nomor surat dan sertifikat diurutkan per perusahaan; kode peserta, nomor registrasi, dan nomor kebutuhan tetap satu urutan bersama.
- `GET /notifications/outbox` dan `GET /audit-logs`: HRD hanya melihat catatan perusahaannya; superadmin juga melihat catatan tanpa perusahaan (email akun, lupa kata sandi, identitas instansi).
- `GET /files/:id`: HRD hanya bisa mengunduh berkas yang tertaut ke data perusahaannya (MOU, proposal, surat pengajuan, surat, dokumen peserta, sertifikat, lampiran chat) atau unggahannya sendiri; selain itu 404. Superadmin bisa mengunduh semua.

## Endpoint Fase 0

| Metode dan path | Akses | Keterangan |
|---|---|---|
| `GET /health` | publik | Cek API dan koneksi database |
| `POST /auth/login` | publik, rate limit 10/15 menit | Body `{ email, password }`. Mengembalikan `{ accessToken, user }` dan memasang cookie refresh. Akun yang belum disetujui mendapat `ACCOUNT_PENDING` (pemohon selalu disetujui saat dibuat) |
| `GET /auth/options` | publik, rate limit 60/menit | `{ google }`: apakah tombol Masuk dengan Google ditampilkan (`GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` terisi) |
| `GET /auth/google` | publik, rate limit 10/15 menit | Navigasi browser, bukan fetch. Query opsional `redirect` (path internal). Menyimpan state, nonce, dan redirect di cookie `epkl_google` (httpOnly, SameSite lax, 10 menit) lalu mengalihkan ke Google dengan scope `openid email profile` |
| `GET /auth/google/callback` | publik, rate limit 10/15 menit | Redirect URI yang didaftarkan di Google: `<APP_BASE_URL>/api/v1/auth/google/callback`. Menukar kode di server, memeriksa klaim ID token (penerbit, audiens, masa berlaku, nonce, `email_verified`), lalu memasang cookie refresh dan mengalihkan ke `redirect` atau `/beranda`. Hanya `pemohon`; email baru dibuatkan akun pemohon tanpa persetujuan. Gagal dialihkan ke `/masuk?alasan=`: `google-staf`, `google-menunggu`, `google-nonaktif`, `google-batal`, `google-gagal`, `google-belum-aktif` |
| `POST /auth/refresh` | cookie refresh | Mengembalikan `{ accessToken, user }` dan cookie baru |
| `POST /auth/logout` | cookie refresh | Mencabut refresh token, 204 |
| `GET /auth/me` | login | Profil: `id, name, email, role, division, workshop, school`. `workshop` adalah workshop tempat PIC Divisi bekerja (atau null) |
| `POST /auth/forgot-password` | publik, rate limit 5/15 menit | Body `{ email }`. Jawaban selalu sama, terdaftar atau tidak. Tautan dikirim lewat outbox, berlaku sesuai `settings.reset_password_ttl_minutes` |
| `POST /auth/reset-password` | publik, rate limit 5/15 menit | Body `{ token, password }` (minimal 8 karakter). Token sekali pakai, semua sesi lama pengguna dicabut. Bila akun aktif dan sudah disetujui, respons sama seperti login (`{ accessToken, user }` + cookie refresh) sehingga pengguna langsung masuk; bila belum, `data: null` |
| `POST /files` | login | Multipart: `file`, `category` (`surat_pengajuan`, `mou`, `dokumen_peserta`, `surat`, `cv`, `ktm`, `transkrip`, `lainnya`; tiga terakhir untuk profil mahasiswa). CV, KTM, dan transkrip yang tertaut ke lamaran bisa dibuka HRD perusahaan lowongan itu. Tipe diperiksa dari isi file terhadap `settings.upload_allowed_mimes`, ukuran terhadap `settings.upload_max_size_mb` |
| `GET /files/:id` | login | Unduh. Fase 0: admin dan HRD semua file, pengguna lain hanya file unggahannya sendiri |
| `GET /settings` | admin, hrd | Semua parameter beserta nilai bawaan |
| `PATCH /settings/:key` | admin | Body `{ value }`, divalidasi per kunci (`backend/src/config/settings-definitions.js`), tercatat di audit log |
| `GET /notifications/outbox` | admin, hrd | Daftar outbox. Query `page, limit, search, sort, status, channel` (`email`, `dbis`, `whatsapp`). Isi pesan tidak ikut dikirim |
| `POST /notifications/:id/retry` | admin, hrd | Kirim ulang notifikasi berstatus `failed` |
| `POST /notifications/test-email` | admin | Body `{ recipient }`. Memasukkan email uji coba ke outbox |
| `POST /notifications/test-whatsapp` | admin | Body `{ recipient }` berisi nomor HP. Memasukkan pesan WhatsApp uji coba ke outbox. 409 bila `GOWA_BASE_URL` kosong |
| `GET /audit-logs` | admin, hrd | Query `page, limit, search, sort, entity, entityId, userId, from, to` (`YYYY-MM-DD`, hari penuh WIB; `from`/`to` ditambahkan di Fase 8) |

## Endpoint Fase 1

| Metode dan path | Akses | Keterangan |
|---|---|---|
| `GET /settings/upload-rules` | login | `{ maxSizeMb, allowedMimes }` untuk keterangan di field unggah |
| `GET /users` | admin | Query `page, limit, search, sort, role, isActive` |
| `POST /users` | admin | Body `{ name, email, role, divisionId?, workshopId? }`. Peran hanya `admin`, `hrd`, atau `divisi`; `divisi` wajib `divisionId`, dan `workshopId` (opsional) harus workshop aktif di divisi itu. Tautan pembuatan kata sandi dikirim lewat outbox (`settings.account_invite_ttl_hours`) |
| `PATCH /users/:id` | admin | `name, role, divisionId, workshopId, isActive`. Mengganti divisi tanpa mengirim `workshopId` melepas workshop lama yang tidak cocok; peran selain `divisi` selalu tanpa divisi dan workshop. Menonaktifkan akun mencabut sesinya. Admin tidak bisa mengubah peran atau menonaktifkan dirinya sendiri |
| `POST /users/:id/password-link` | admin | Kirim ulang tautan pembuatan kata sandi |
| `DELETE /users/:id` | admin | Hapus akun permanen beserta data pribadinya (profil mahasiswa, berkas pribadi yang tidak dipakai data lain, sesi, dan token). Hanya untuk akun tanpa jejak kerja; akun yang punya data pengajuan atau lamaran, kebutuhan, interview, chat, MOU, nurturing, penilaian, rolling atau perbantuan, atau validasi worktime di perusahaan mana pun ditolak 409 `USER_HAS_HISTORY` (`details` berisi jenis datanya) dengan saran menonaktifkan. Akun sendiri ditolak 409 `INVALID_STATE`. Audit log lama tetap ada tanpa tautan pengguna. Bila orang yang sama masuk lagi dengan Google, ia mendapat akun baru |
| `GET /divisions`, `/workshops`, `/majors` | login | Daftar aktif. `includeInactive=true` hanya berlaku untuk admin dan HRD. `/divisions` menyertakan workshop, `/workshops` bisa difilter `divisionId` |
| `POST`, `PATCH /:id` pada `/divisions`, `/workshops`, `/majors` | admin, hrd | Body `{ name }` (workshop juga `divisionId`), PATCH `{ name?, isActive? }`. Divisi juga menerima `deskripsi` (maks. 500 karakter) dan workshop `kegiatan` (maks. 1000 karakter, satu kegiatan per baris) untuk beranda publik; string kosong disimpan sebagai null. Nama unik tanpa memperhatikan huruf besar kecil. Tidak ada hapus. Kompetensi penilaian dan kompetensi keahlian tidak lagi diterima di sini (sejak 2026-11-10); pakai `PUT /evaluations/aspects/:divisionId` |
| `GET /schools` | admin, hrd | Query `page, limit, search, sort, type, mou` (`aktif`, `akan_berakhir`, `tidak_aktif`). Setiap sekolah membawa `mou: { state, mouId, tanggalBerakhir }` |
| `POST /schools`, `GET/PATCH/DELETE /schools/:id` | admin, hrd | DELETE berupa soft delete |
| `GET /schools/:id/mou`, `POST /schools/:id/mou` | admin, hrd | POST membuat MOU `draft`: `{ fileId?, nomor?, tanggalMulai?, tanggalBerakhir? }`, tanggal `YYYY-MM-DD` |
| `PATCH /mou/:id` | admin, hrd | Hanya saat `draft` |
| `POST /mou/:id/validate` | admin, hrd | Wajib nomor, kedua tanggal, dan file. Hasil `aktif`, atau `kedaluwarsa` jika tanggal berakhir sudah lewat. MOU unggahan instansi: pengunggah menerima email `mou-divalidasi` |
| `POST /mou/:id/reject` | admin, hrd | Body `{ alasan }` (5–1000 karakter). Hanya MOU `draft`; status menjadi `ditolak`, alasan di `reviewNote`, tercatat di audit log (`reject`), dan pengunggah instansi menerima email `mou-ditolak` |
| `GET /mou/pending` | admin, hrd | Query `page, limit`. MOU unggahan instansi yang masih `draft`, terlama di atas (antrean beranda HRD) |
| `POST /mou/:id/archive` | admin, hrd | Body `{ alasan? }` |
| `GET /mou/expiring?days=90` | admin, hrd | MOU aktif yang berakhir dalam rentang hari, dengan `sisaHari` |
| `GET/POST /mou-proposals`, `GET/PATCH /mou-proposals/:id` | admin, hrd | PATCH hanya saat `draft` atau `pembahasan` |
| `POST /mou-proposals/:id/notes` | admin, hrd | Body `{ catatan }`, masuk riwayat pembahasan |
| `POST /mou-proposals/:id/transition` | admin, hrd | Body `{ to, catatan?, mou? }`. Alur: draft → review_internal (wajib file) → dikirim atau kembali ke draft (wajib catatan) → direspons (wajib catatan) → pembahasan → final → ditandatangani (wajib `mou.fileId`, membuat MOU draft) |

## Endpoint Fase 2

| Metode dan path | Akses | Keterangan |
|---|---|---|
| `GET /requests` | admin, hrd, divisi | Query `page, limit, search, sort, status, jenis, divisionId`. Divisi hanya melihat divisinya sendiri (filter `divisionId` diabaikan). Setiap item membawa `pendaftaranDitutup` |
| `POST /requests` | divisi | Body `{ workshopId?, jumlah, jenis, sasaran?, periodeMulai?, periodeSelesai?, alasan?, persyaratan?, batasPendaftaran?, majorIds, majorNames? }`. Tersimpan sebagai `draft`, divisi dan PIC dari akun pengaju. `majorNames` (maks. 10, 2–120 karakter) adalah jurusan yang diketik PIC: nama yang sama tanpa memandang huruf besar/kecil dan spasi berlebih memakai jurusan yang ada (yang nonaktif diaktifkan lagi), selebihnya dibuat sebagai jurusan baru. Pembuatan dan pengaktifan tercatat di audit log (`majors`). Galat per nama memakai field `majorNames.N`. `sasaran` (`sekolah` = SMK/SMA sederajat, `mahasiswa`, `semua`, bawaan `semua`) menentukan siapa yang bisa mendaftar (2026-11-11). `tugas` dan `kompetensi` (maks. 4000 karakter, satu butir per baris) tampil di detail lowongan; `tugas` wajib saat diajukan (`POST /requests/:id/submit` menolak dengan field `tugas`) |
| `GET /requests/:id` | admin, hrd, divisi (miliknya) | Detail beserta jurusan, PIC, peninjau, `terisi` (peserta diterima), `pelamarMenunggu` (pelamar Pengajuan Masuk atau Interview), serta `closedAt`, `closer`, `closeReason` bila pendaftaran ditutup HRD |
| `PATCH /requests/:id` | divisi (miliknya) | Hanya saat `draft` atau `perlu_revisi`. Menerima `majorNames` seperti `POST`; jurusan baru ditambahkan ke `majorIds` yang dikirim (atau ke jurusan pengajuan bila `majorIds` tidak dikirim) |
| `POST /requests/:id/submit` | divisi (miliknya) | `draft`/`perlu_revisi` → `diajukan`. Wajib periode, alasan, minimal satu jurusan, tanggal mulai belum lewat. Nomor `REQ-YYYY-NNNN` dibuat saat pengajuan pertama |
| `POST /requests/:id/review` | admin, hrd | Body `{ keputusan: disetujui|perlu_revisi|ditolak, catatan?, jumlah? }`. Catatan wajib untuk revisi dan tolak. `jumlah` mengganti jumlah menjadi jumlah yang disahkan, paling banyak jumlah usulan Divisi (lebih dari itu 400 di field `jumlah`). Email ke PIC |
| `POST /requests/:id/publish` | admin, hrd | Body `{ batasPendaftaran, persyaratan? }`. `disetujui` → `dibuka`; batas belum lewat dan tidak setelah tanggal mulai. Email ke PIC |
| `POST /requests/:id/close` | admin, hrd | Tutup pendaftaran sebelum kuota penuh (2026-11-11). Body `{ alasan }` (minimal 5 karakter). `dibuka` → `terpenuhi`, mengisi `closedBy`, `closedAt`, `closeReason`; kuota hilang dari portal dan pelamar yang belum diputuskan tidak bisa diterima lagi. Status lain 409. Audit log `close` dengan alasan; email ke PIC berisi jumlah diterima dan alasan. Respons sama dengan detail |
| `GET /public/quotas` | publik, rate limit | Kuota `dibuka` yang batasnya belum lewat dan masih punya kursi (sisa > 0; kuota penuh disembunyikan walau statusnya belum `terpenuhi`). Query `page, limit, search, divisionId, majorId, sasaran` (`mahasiswa` atau `sekolah`: kuota bersasaran itu dan `semua`). Hanya field aman: divisi, workshop, jurusan, jumlah, sisa, periode, batas, persyaratan, sasaran |
| `GET /public/quotas/filters` | publik | Divisi dan jurusan yang sedang punya kuota dibuka |
| `GET /public/quotas/:id` | publik | 404 jika kuota tidak dibuka, batasnya lewat, atau kursinya sudah habis. Sejak 2026-11-11 kuota (daftar dan detail) membawa `tugas` dan `kompetensi` (teks, satu butir per baris) serta `kompetensiKeahlian` (dari workshop, atau divisi); detail juga `kontakHrd` (`{ email, phone }` dari pengaturan `hrd_contact`, `null` bila kosong). `GET /public/companies` membawa `tentang` dan `fasilitasPkl` perusahaan |
| `meta.statusCounts` | - | Daftar `/requests`, `/application-students`, `/participants`, `/letters`, dan `/mou-proposals` menyertakan jumlah per status dengan filter dan pembatasan data yang sama, kecuali filter status, untuk tab status di frontend |
| `GET /public/divisions` | publik, rate limit | Divisi aktif untuk beranda publik: `id`, `name`, `deskripsi`, `kuotaDibuka` (jumlah kuota yang sedang dibuka), dan workshop aktif dengan `kegiatan` sebagai array (dipecah per baris). Tanpa PIC atau data internal |

`dibuka` → `terpenuhi` dijalankan sistem saat penerimaan peserta (Fase 4) lewat `markFulfilled`.

## Endpoint Fase 3

| Metode dan path | Akses | Keterangan |
|---|---|---|
| `GET /public/upload-rules` | publik | Sama dengan `/settings/upload-rules`, untuk formulir tanpa login |
| `POST /applications` | pemohon (sudah menautkan instansi) | Body `{ requestId, contactName, contactEmail, contactPhone, suratFileId, students: [{ nama, majorId, nisnNim, email, phone }] }` (1 sampai 50 siswa). Instansi diambil dari akun (`users.school_id`); akun tanpa instansi mendapat `INSTITUTION_REQUIRED` (409). MOU tidak diperiksa (respons memuat `mouAktif`). Surat diunggah lebih dulu lewat `POST /files` (kategori `surat_pengajuan`) oleh akun yang sama. Pilihan kosong diberi pesan "Pilih kuota.", "Pilih jurusan.", atau "Unggah surat pengajuan resmi dari sekolah.". Instansi SMK/SMA ke kuota `mahasiswa`, atau kampus ke kuota `sekolah`, ditolak 409 `AUDIENCE_MISMATCH`. Akun instansi tidak melihat lamaran mandiri mahasiswa kampusnya (`GET /applications` dan `/:id` hanya `source = sekolah`) |
| `POST /my/mahasiswa/akun` | pemohon tanpa instansi dan tanpa pengajuan | Body `{ jenis: 'mahasiswa' }`. Peran akun menjadi `mahasiswa` (audit log); sesi lalu diperbarui lewat `/auth/refresh`. Akun yang sudah menautkan instansi atau mengirim pengajuan 409 (2026-11-11) |
| `GET/PUT /my/mahasiswa/profil` | mahasiswa | Profil: `{ nama, nim, kampus: { name, type (universitas/politeknik/lainnya), address, city, province, npsn?, kampusId? }, majorId, jenjang, semester (1–14), ipk? (0–4), phone, cvFileId?, ktmFileId?, transkripFileId?, portofolioUrl?, mahasiswaAktif: true }`. Kampus dicocokkan atau dibuat seperti identitas instansi tanpa menjadikan mahasiswa kontaknya. Berkas harus unggahan sendiri dengan kategori yang sesuai. Nama dan HP akun ikut diperbarui. Respons memuat `lengkap` (CV dan KTM sudah ada). `/auth/me` akun mahasiswa memuat `studentProfile: boolean`. `nama` mengganti nama akun dan nama di lamaran mahasiswa itu yang masih diseleksi (`pengajuan_masuk`, `interview`); lamaran yang sudah diterima atau ditolak tidak diubah |
| `GET /my/mahasiswa/kampus/search`, `/kampus/detail` | mahasiswa | Sama dengan pencarian identitas instansi, untuk kampus |
| `POST /my/mahasiswa/lamaran` | mahasiswa | Body `{ requestId, suratPengantarFileId, jenisMagang (wajib_kurikulum/mbkm/mandiri), periodeMulai, periodeSelesai, motivasi? }`. Profil wajib lengkap (409 `PROFILE_REQUIRED`/`PROFILE_INCOMPLETE`); validasi kuota sama dengan instansi ditambah sasaran `mahasiswa`/`semua`; galat jurusan di field `majorId`. Tercatat sebagai pengajuan kampus (`source = siswa`) dengan `student_application_details`. Email `bukti-lamaran` ke mahasiswa. 201 berisi item lamaran |
| `GET /my/mahasiswa/lamaran` | mahasiswa | Lamaran milik akun, terbaru dulu: nomor, perusahaan, kampus, penempatan, periode kuota dan yang diminta, jenis magang, status, alasan ditolak, jadwal interview yang aktif, peserta (kode, status, tanggal) setelah diterima, `sertifikatTersedia`, `mouKampusAktif` |
| `GET /my/mahasiswa/lamaran/:id/sertifikat` | mahasiswa | Unduh PDF sertifikat lamaran milik sendiri bila sudah terbit, selain itu 404 |
| `GET /applications`, `GET /applications/:id` | admin, hrd, pemohon (semua pengajuan instansinya, termasuk dari akun lain di instansi yang sama) | Query `page, limit, search, sort, requestId` |
| `GET /public/status/:token` | token | Status pengajuan satu siswa tanpa NISN, email, atau nomor HP |

Validasi pendaftaran: kuota `dibuka` dan batasnya belum lewat (`QUOTA_CLOSED`), bukan `terpenuhi` (`QUOTA_FULL`), jurusan termasuk kuota, NISN/NIM tidak ganda dalam satu pengajuan, dan kombinasi NISN/NIM + email belum punya pengajuan aktif (belum ditolak) pada kuota yang sama. Nomor `REG-YYYY-NNNN` per pengajuan dan `REG-YYYY-NNNN-01` per siswa. Bukti penerimaan dikirim ke email pemohon; setiap siswa mendapat tautan cek status (`settings.status_link_ttl_days`).

Sejak migration `akun_pemohon` (2026-11-02) endpoint registrasi akun sekolah (`POST /auth/register-sekolah`, `POST /auth/verify-email`) dan persetujuan akun sekolah (`/school-accounts`) dihapus.

## Endpoint Fase 4

| Metode dan path | Akses | Keterangan |
|---|---|---|
| `GET /application-students` | admin, hrd | Master List Pengajuan, satu baris per pelamar. Query `page, limit, search` (nama, nomor registrasi, NISN), `sort` (`submittedAt` bawaan, `nama`, `status`, `createdAt`), `status, requestId, divisionId, schoolId, majorId, periode` (`YYYY-MM`, bulan mulai PKL) |
| `GET /application-students/groups` | admin, hrd | Master List per kuota, satu baris per kuota yang punya pelamar cocok dengan filter (query sama dengan daftar pelamar; `sort` diabaikan). Tiap baris: `request` (nomor, status, `jumlah`, `terisi`, periode, divisi, workshop), `total` (pelamar cocok filter), `statusCounts` kuota itu tanpa filter status. Kuota dengan pelamar Pengajuan Masuk/Interview di atas, urut pelamar terlama menunggu; sisanya urut pengajuan terbaru. `meta.total` = jumlah kuota |
| `POST /application-students/bulk/interviews` | admin, hrd | Body `{ ids (1-100, unik), scheduledAt, zoomUrl, catatan? }`. Menjadwalkan interview beberapa pelamar Pengajuan Masuk sekaligus dengan aturan aksi satuan; tiap pelamar di transaksinya sendiri. Pelamar yang sudah Interview tidak dijadwal ulang. Respons `{ berhasil: [id], gagal: [{ id, nama, message }] }` |
| `POST /application-students/bulk/reject` | admin, hrd | Body `{ ids (1-100, unik), alasan }`. Menolak beberapa pelamar dengan satu alasan; respons sama dengan aksi massal interview |
| `GET /application-students/:id` | admin, hrd | Detail pelamar, riwayat interview, peserta (jika diterima), `kuota: { jumlah, terisi }`, surat beserta status pengirimannya. Lamaran mahasiswa membawa `studentDetail` (jenjang, semester, ipk, jenisMagang, periode yang diminta, motivasi, portofolioUrl, `cv`, `ktm`, `transkrip`) |
| `POST /application-students/:id/interviews` | admin, hrd | Body `{ scheduledAt (ISO dengan zona), zoomUrl (https), catatan? }`. Pengajuan Masuk → Interview. Jadwal lama yang belum terlaksana menjadi `dijadwal_ulang`. Undangan dikirim ke email siswa |
| `PATCH /interviews/:id` | admin, hrd | Body `{ status: hadir|tidak_hadir, catatan? }`, hanya untuk jadwal `dijadwalkan` |
| `POST /application-students/:id/accept` | admin, hrd | Body `{ divisionId, workshopId?, tanggalMasuk, tanggalSelesai }`. Dari Interview saja. Sekolah wajib punya MOU aktif (`MOU_INACTIVE`, 409); detail pelamar memuat `mouAktif`. Baris kuota dikunci (`FOR UPDATE`); kuota penuh atau tidak `dibuka` → `QUOTA_FULL`. Membuat peserta `PKL-YYYY-NNNN` (`menunggu_data`), menandai kuota `terpenuhi` bila penuh, membuat surat balasan PDF, dan mengirimnya ke siswa dan pemohon. Jadwal interview yang masih `dijadwalkan` menjadi `dijadwal_ulang` |
| `POST /application-students/:id/reject` | admin, hrd | Body `{ alasan }`. Dari Pengajuan Masuk atau Interview; jadwal interview yang tersisa dibatalkan; email ke siswa dan pemohon |
| `GET /letters`, `GET /letters/:id` | admin, hrd | Query `page, limit, search, sort, type`. Setiap surat membawa `deliveries` dengan status dari outbox |

Nomor surat dan sertifikat mengikuti `companies.format_nomor` perusahaan pemilik surat: satu format per jenis surat dan untuk `sertifikat` (nomor yang biasa dipakai klien, 2026-11-10; mis. DTECH balasan `11.{nomor}/DTECH-HRD/{bulan_romawi}/{tahun}`, BMI balasan `09.{nomor}/BMI/HR/{bulan_romawi}/{tahun}`). Isian: `{nomor}` (3 digit), `{nomor4}`, `{perusahaan}` (nama singkat), `{jenis}` (BLS, PMH, KET, PGB, PGL, PBH, PPJ, SRT), `{bulan_romawi}`, `{tahun}`. Jenis dengan format sama berbagi satu urutan; urutan per perusahaan dan direset setiap tahun. Jenis tanpa format memakai `{nomor}/{jenis}/{perusahaan}/{bulan_romawi}/{tahun}`. Kop, "Hormat Kami", dan penanda tangan dari identitas perusahaan pemilik surat (tabel `companies`). `settings.company_profile` tidak dipakai lagi. Isi surat ditanam di `backend/src/config/letter-templates.js` mengikuti template klien (review 2026-11-09) dan tidak bisa diubah lewat API; tabel `letter_templates` tidak dipakai lagi. Jenis surat: `permohonan`, `balasan`, `pengembalian` (ditarik instansi), `pengembalian_pelanggaran`, `pemberhentian` (PKL dikeluarkan), `keterangan_pkl`, `perpanjangan`.

## Endpoint Fase 5

| Metode dan path | Akses | Keterangan |
|---|---|---|
| `GET /participants` | admin, hrd, divisi (divisinya) | Master Data. Query `page, limit, search, sort, status, lingkup` (`berjalan` = halaman PKL Berjalan: hanya status `aktif` dan `siap_mulai`, `status` lain menghasilkan daftar kosong, dan `meta.statusCounts` hanya berisi kedua status itu; koreksi klien 2026-11-11), `divisionId, workshopId, area` (nama area workshop, tidak membedakan huruf besar; mencakup workshop bernama sama di semua divisi), `schoolId, majorId, dokumen=menunggu, tanggalMasuk` (`YYYY-MM-DD`, isi satu angkatan), `masukDari` dan `masukSampai` (rentang tanggal masuk, inklusif), `asal` (`pengajuan` atau `impor`), `tahap` (`akan_masuk`, `segera_selesai` = Aktif dan selesai dalam 30 hari, `berjalan`, `selesai` termasuk berhenti), `periode` (`YYYY` = PKL Berjalan tahun itu, `YYYY-MM` = PKL Kunci periode cut-off dari `settings.cutoff_start_day`/`cutoff_end_day`, bawaan 26-25; irisan tanggal masuk dan selesai, pengganti `/reports`). Dengan `periode`, `meta.periode` berisi `{ jenis: tahun|cutoff, start, end, judul }`. `sort` juga menerima `tanggalSelesai`; nama dan id menjadi pengurut kedua. Item membawa `keterangan`, `penanggungJawab` (PIC dari sheet impor, atau nama PIC Divisi pengaju kebutuhan, atau `null`), dan `statusSertifikat` (status penilaian akhir `menunggu_verifikasi`, `perlu_perbaikan`, `siap_diunduh`, atau `null` bila belum dinilai; hanya HRD dan admin). Tanpa nomor rekening. Divisi hanya menerima data kerja |
| `GET /participants/stages` | admin, hrd, divisi (divisinya) | Jumlah peserta per tahap `{ segera_selesai, berjalan, akan_masuk, selesai }`, query `search`. Dipakai halaman Peserta divisi |
| `GET /participants/data-diri` | admin, hrd | Data Diri PKL (permintaan klien 2026-11-10, mengikuti sheet DATA DIRI PKL). Query sama dengan `GET /participants`. Satu sumber untuk empat tab. Item: identitas dan tempat PKL (kode, nama, status, sekolah, tanggal masuk dan selesai, area workshop, divisi), uang saku (`noRekening` tersamar `•••• 1234`, `bankName`, `namaPemilikRekening`, `hubunganPemilik`, `butuhUangSaku`), BPJS (`nik` tersamar, `namaKtp`, `tanggalLahir`, `phone`, `email`, `statusBpjs`), identitas sertifikat (`nisnNim`, `major`, `tempatLahir`), dokumen dan kontak (`documents` jenis dan status, `alamat`, `phoneWali`). `meta.statusCounts` seperti daftar. Nilai lengkap NIK dan rekening hanya di detail peserta dan unduhan Excel |
| `GET /participants/export` | admin, hrd | Unduhan Excel Master Data (review klien butir 1): semua status, dengan filter yang sama seperti daftar (`status`, `divisionId`, `schoolId`, `dokumen`, `search`, dan filter daftar lainnya), tanpa halaman. Kolom lengkap seperti sheet data diri HRD, termasuk NIK dan rekening terdekripsi. Nama berkas `master-data-pkl-{perusahaan}-{tanggal}.xlsx`, atau `master-data-pkl-{perusahaan}-pkl-berjalan-{YYYY}-{tanggal}.xlsx` / `…-pkl-kunci-{YYYY-MM}-{tanggal}.xlsx` dengan `periode`; judulnya lalu "Data PKL Berjalan …" atau "Data PKL Kunci periode …". Baris kedua menyebut filter yang dipakai, termasuk rentang periode. Dengan `kategori` (`uang-saku`, `bpjs`, `sertifikat`, `dokumen`) berkas hanya berisi satu tab Data Diri PKL: kolom dasar (No, Nama, Asal sekolah, Mulai, Selesai, Area workshop, Divisi) lalu kolom kategorinya; kategori `bpjs` menulis tanggal lahir `DD-MM-YYYY` dan nomor HP diawali `08` seperti template BPJS klien. Nama berkas `data-diri-pkl-{kategori}-{perusahaan}-{tanggal}.xlsx`, judul "Data Diri PKL: {kategori}". Dengan `lingkup=berjalan` tanpa `kategori` berkas berisi kolom tab PKL Berjalan sheet klien (No, Nama, Asal sekolah, Mulai magang, Selesai magang, Area workshop, Divisi, Keterangan, Sertifikat, Jurusan, PIC; Sertifikat berisi Belum Dinilai, Menunggu Verifikasi HRD, Perlu Perbaikan, atau Siap Diunduh), lembar "PKL Berjalan", nama berkas `pkl-berjalan-{perusahaan}-{tanggal}.xlsx`. Setiap unduhan tercatat di audit log (`participants`, `export`, berisi kategori bila ada, filter, dan jumlah baris) |
| `GET /participants/:id` | admin, hrd; divisi (data kerja saja) | HRD/admin menerima data lengkap termasuk rekening dan NIK terdekripsi serta dokumen; Divisi menerima data kerja termasuk `pic`. Untuk peserta impor (`importedAt` terisi), `applicant`, `major`, `nisnNim`, dan `email` bisa `null` |
| `PATCH /participants/:id` | admin, hrd | `tempatLahir, tanggalLahir, alamat, phone, phoneWali`, `keterangan` (catatan HRD maks. 500 karakter untuk kolom Keterangan PKL Berjalan; string kosong menghapus), data diri sheet DATA DIRI PKL yang dilengkapi HRD (`nik` 16 angka, `namaKtp`, `email`, `nisnNim`, `noRekening` 6–20 angka, `bankName`, `namaPemilikRekening`; string kosong mengosongkan; NIK dan rekening disimpan terenkripsi dan tercatat tersamar `•••• 1234` di audit log), dan `tanggalMasuk, tanggalSelesai, divisionId, workshopId` (peserta berstatus akhir → 409 `INVALID_STATE`) (wajib `alasan`). Tercatat di audit log dengan nilai lama, nilai baru, dan alasan |
| `POST /participants/:id/documents/:type/verify` | admin, hrd | Body `{ status: terverifikasi|ditolak, note? }`; `note` wajib saat ditolak |
| `POST /participants/:id/documents/:type` | admin, hrd | Multipart `file`. HRD mengunggah dokumen atas nama peserta (mis. scan surat pernyataan peserta lama); langsung `terverifikasi` dan menggantikan dokumen sejenis. Audit `unggah_hrd` |
| `GET /participants/:id/surat-pernyataan` | admin, hrd | PDF surat pernyataan PKL terisi data tersimpan (template klien, kode formulir `companies.kode_formulir_pernyataan`), untuk dicetakkan |
| `POST /participants/:id/data-complete` | admin, hrd | Menunggu Data → Data Lengkap. Syarat: identitas, kontak (HP wali bila di bawah 18 tahun), rekening, dan semua dokumen wajib terverifikasi; jika belum, `DATA_INCOMPLETE` berisi daftar yang kurang |
| `POST /participants/:id/data-link` | admin, hrd | Kirim tautan data diri baru (hanya saat Menunggu Data) |
| `GET /public/participant-form/:token` | token, rate limit 60/menit | Isian awal (termasuk isian surat pernyataan), daftar dokumen wajib/opsional beserta status dan catatan penolakan, daftar bank, rekening tersimpan disamarkan |
| `POST /public/participant-form/:token` | token, rate limit 10/15 menit | Multipart: `tempatLahir, tanggalLahir, alamat, phone, phoneWali, bankName, noRekening (kosong = tidak diubah), namaPemilikRekening, hubunganPemilik, persetujuanWali` (`true` wajib untuk peserta di bawah 18 tahun, ditambahkan di Fase 8), `namaOrangTua, pekerjaanOrangTua, butuhUangSaku (ya|tidak), alasanUangSaku?`, file `kartu_pelajar, kk, surat_pernyataan, ktp, bpjs_tk`. Tautan sekali pakai, kecuali surat pernyataan wajib belum diunggah: data tetap tersimpan, `data.menungguSuratPernyataan: true`, dan tautan tetap berlaku sampai scan-nya diunggah |
| `POST /public/participant-form/:token/surat-pernyataan` | token, rate limit 60/menit | Body JSON `tempatLahir, tanggalLahir, alamat, namaOrangTua, pekerjaanOrangTua, butuhUangSaku, alasanUangSaku?` (isian yang sedang diketik). PDF surat pernyataan terisi untuk dicetak dan ditandatangani di atas materai; tidak memakai tautan dan tidak menyimpan apa pun |

Tautan data diri dikirim otomatis saat pelamar diterima (`settings.data_form_ttl_days`). Bank harus dari daftar `backend/src/config/banks.js`; nama e-wallet ditolak dengan pesan khusus. Nomor rekening disimpan terenkripsi AES-256-GCM (`DATA_ENCRYPTION_KEY`). `is_minor` dihitung dari tanggal lahir. Dokumen peserta hanya bisa diunduh HRD dan admin.

## Endpoint Fase 6

| Metode dan path | Akses | Keterangan |
|---|---|---|
| `GET /orientations` | admin, hrd | Sesi pembekalan dengan jumlah peserta (`total, hadir, tidakHadir, diundang`). Query `page, limit, waktu` (`mendatang`, `lewat`) |
| `POST /orientations` | admin, hrd | Body `{ tanggal, waktu (HH:mm WIB), lokasi, kontakHrd, catatan? }`; tanggal tidak boleh lewat |
| `GET /orientations/:id` | admin, hrd | Sesi beserta peserta, kehadiran, status peserta, dan status DBIS |
| `POST /orientations/:id/invite` | admin, hrd | Body `{ participantIds }`. Hanya peserta Data Lengkap yang belum punya undangan aktif (diundang/hadir) di sesi mana pun. Undangan dikirim lewat email |
| `PATCH /orientations/:id` | admin, hrd | Body sebagian dari isian `POST` (minimal satu); `catatan: ""` menghapus catatan. Hanya selama kehadiran belum dicatat (selain itu 409). Bila tanggal, jam, atau lokasi berubah, peserta yang diundang menerima email `perubahan-pembekalan`. Audit `update` dengan nilai lama dan baru |
| `DELETE /orientations/:id` | admin, hrd | Hanya selama kehadiran belum dicatat (selain itu 409). Undangan ikut terhapus sehingga peserta bisa diundang ke sesi lain; peserta yang diundang menerima email `pembatalan-pembekalan`. `{ dibatalkan }` jumlah peserta yang diberi tahu. Audit `delete` |
| `PATCH /orientations/:id/attendance` | admin, hrd | Body `{ items: [{ participantId, kehadiran: hadir|tidak_hadir }] }`. Hadir → akun didaftarkan ke DBIS lewat adapter; jika aktif dan peserta Data Lengkap → Siap Mulai otomatis |
| `PATCH /participants/:id/dbis-activation` | admin, hrd | Body `{ status: aktif|belum }`. Status DBIS manual |
| `GET /participants?pembekalan=belum` | admin, hrd | Peserta Data Lengkap yang belum diundang pembekalan |
| `GET /dbis/status` | admin, hrd | `{ mode, supportsNotifications }` |
| `GET /dbis/export` | admin, hrd | CSV peserta Data Lengkap/Siap Mulai yang DBIS-nya belum aktif |
| `POST /dbis/import` | admin, hrd | Multipart `file` (.csv, maks 1 MB) dengan kolom `email, status` (`aktif`/`belum`). Hasil `{ diperbarui, tidakDitemukan, tidakValid }` |
| `GET /dbis/logs` | admin, hrd | Log semua panggilan, ekspor, dan impor DBIS. Query `entity, entityId` |

`DBIS_MODE`: `mock` (bawaan di luar produksi; selalu sukses, akun langsung aktif), `manual` (akun didaftarkan HRD dari CSV ekspor; notifikasi channel `dbis` gagal dengan alasan jelas dan tidak diantrekan), `api` (belum tersedia). Notifikasi status kebutuhan ke PIC dikirim lewat email dan, bila mode mendukung, DBIS.

## Endpoint Fase 7

| Metode dan path | Akses | Keterangan |
|---|---|---|
| `GET /participants?selesaiDalam=N` | admin, hrd, divisi (divisinya) | Peserta Siap Mulai/Aktif yang selesai dalam N hari |
| `POST /participants/:id/end` | admin, hrd | Body `{ status: dikembalikan|mengundurkan_diri, jenis?, alasan }` (A8). `jenis` wajib untuk Dikembalikan: `ditarik_instansi` (surat `pengembalian`), `pelanggaran` (surat `pengembalian_pelanggaran`, alasan tertulis sebagai pelanggaran), atau `dikeluarkan` (surat `pemberhentian`, alasan tertulis sebagai kategori pelanggaran). Surat dibuat sebagai draft. Mengundurkan diri tanpa surat |
| `GET /extension-requests` | admin, hrd, divisi (divisinya) | Query `page, limit, sort, status, participantId` |
| `POST /extension-requests` | admin, hrd, divisi (divisinya) | Body `{ participantId, alasan, tanggalSelesaiBaru }`. Sebelum tanggal selesai; satu pengajuan aktif per peserta. Pengajuan oleh Divisi langsung tercatat disetujui divisi; oleh HRD memberi tahu PIC Divisi |
| `POST /extension-requests/:id/approve` | divisi lalu admin/hrd | Diajukan → Disetujui Divisi → Disetujui. Peserta yang sudah berhenti → 409 `INVALID_STATE`, pengajuannya hanya bisa ditolak. Persetujuan akhir mengubah tanggal selesai (audit dengan alasan) dan mengirim surat perpanjangan. Bila sekolah belum punya email kontak (sekolah maupun pengajuan), persetujuan tetap jalan dan surat perpanjangan tertahan berstatus Disetujui untuk dikirim dari menu Surat; respons membawa `suratTertunda: true` dan pesan yang menjelaskannya. Pengajuan oleh HRD memberi tahu PIC kuota peserta, atau semua akun Divisi aktif di divisi peserta bila tidak ada PIC kuota (mis. peserta hasil impor) |
| `POST /extension-requests/:id/reject` | admin, hrd, divisi | Body `{ alasan }` |
| `POST /letters/generate` | admin, hrd | Body `{ type: permohonan, schoolId, requestId }` atau `{ type: keterangan_pkl, participantId }` (Aktif/Selesai). Hasil draft |
| `POST /letters/bulk/approve-send` | admin, hrd | Body `{ ids (1-50, unik) }`. Draft disetujui lalu dikirim; Disetujui langsung dikirim. Tiap surat diproses terpisah; Draft yang gagal dikirim tetap Disetujui. Respons `{ berhasil: [id], gagal: [{ id, nomor, message }] }` |
| `POST /letters/:id/approve` | admin, hrd | Draft → Disetujui |
| `POST /letters/:id/send` | admin, hrd | Disetujui → Terkirim. Penerima: kontak sekolah (permohonan); peserta dan kontak sekolah/pemohon (surat tentang peserta). Tanpa email kontak → `NO_RECIPIENT` |
| `GET /letters` | admin, hrd | Filter tambahan `status, participantId`. `sort=antrean` menaruh surat menurut status (Draft, Diperiksa, Disetujui, Terkirim) lalu yang terbaru. `meta.typeCounts` berisi jumlah per jenis dengan filter yang sama, kecuali filter jenis, untuk filter Asal surat |

## Endpoint Fase 8

| Metode dan path | Akses | Keterangan |
|---|---|---|
| `GET /dashboard/summary` | admin, hrd | Ringkasan monitoring tanpa cache. `kuota` (kebutuhan Dibuka: jumlah, terisi, sisa, 10 batas pendaftaran terdekat), `kebutuhan`/`pelamar`/`peserta` (jumlah per status, termasuk 0), `akanSelesai` (Siap Mulai/Aktif yang selesai dalam 30 hari), `dokumen` (menunggu verifikasi, belum unggah dokumen wajib, ditolak, total Menunggu Data), `mou` (aktif yang berakhir dalam ambang terbesar `settings.mou_reminder_days`), `notifikasi` (jumlah gagal dan tertunda, 5 kegagalan terakhir tanpa isi email) |


| Jadwal (WIB) | Job |
|---|---|
| 00.05 | MOU `aktif` yang tanggal berakhirnya sudah lewat menjadi `kedaluwarsa`, tercatat di audit log |
| 00.10 | Peserta Siap Mulai → Aktif pada tanggal masuk; Aktif → Selesai setelah tanggal selesai (audit tanpa pengguna) |
| 07.05 | Pengingat kebutuhan rutin ke PIC Divisi untuk peserta Siap Mulai/Aktif yang selesai dalam `settings.reminder_days_before_end` hari (bawaan 14). Satu pesan per PIC lewat email dan DBIS, dicegah ganda oleh `reminder_logs`, kebutuhan tambahan tidak diingatkan |
| 07.00 | Pengingat MOU hampir habis ke semua HRD aktif, sekali per ambang `settings.mou_reminder_days` (bawaan 90, 60, 30), dicegah ganda oleh `reminder_logs` |

## Akun pemohon (instansi)

Akun pemohon adalah perwakilan sekolah atau kampus (keputusan klien 2026-11-02): dibuat lewat Masuk dengan Google tanpa persetujuan HRD, lalu wajib menautkan instansi sebelum memakai aplikasi. Siswa tidak punya akun; jalur mandiri (`POST /public/applications`, `GET /public/schools`) dan portal siswa (`/my/profile`, `/my/applications`) sudah dihapus. Siswa memakai tautan cek status dan form data diri lewat email.

| Metode dan path | Akses | Keterangan |
|---|---|---|
| `GET /my/institution` | pemohon | `{ school: { id, name, type, address, city, province, npsn, kampusId, mouAktif } \| null, locked, lookup: { sekolah, kampus } }`. `lookup` menyebut sumber pencarian yang aktif (`apiindonesia`, `komunitas`, atau `null` untuk isian manual). `locked` true setelah akun mengirim pengajuan |
| `PUT /my/institution` | pemohon | Body `{ npsn?, kampusId?, name, type, address, city, province }`. Instansi dicocokkan lewat NPSN, id kampus, lalu nama (tanpa beda huruf besar kecil); data HRD tidak ditimpa, hanya field kosong dilengkapi. Bila belum ada, dibuat baru (`selfRegistered`) dan semua HRD aktif menerima email `instansi-baru`. Ditolak `INVALID_STATE` bila `locked` |
| `GET /my/institution/search` | pemohon, rate limit 60/menit | Query `jenis` (`sekolah`/`kampus`), `q` (minimal 3 huruf). `{ source, items: [{ kind, id, npsn, kampusId, name, jenis, type, status, address, city, province, complete }] }`, maksimal 20, diurutkan menurut relevansi (nama diawali ketikan, kata diawali ketikan, singkatan, sisanya). Kampus memakai `/kampus/search` API Indonesia (singkatan seperti "undip" tidak dikenali sumbernya); sekolah memakai `/sekolah/search`, atau daftar sekolah bila yang diketik NPSN 8 angka; "SMK Negeri" dicari sebagai "SMKN". Hasil disimpan di memori 24 jam. Sambungan gagal dicoba ulang sekali; tetap gagal atau lebih dari 8 detik → `LOOKUP_UNAVAILABLE` (503). Halaman Identitas instansi hanya memakai nama dari hasil ini |
| `GET /my/institution/detail` | pemohon, rate limit 60/menit | Query `jenis`, `id`. Detail dari API Indonesia untuk hasil `complete: false` (alamat dan wilayah) |
| `GET /my/mou` | pemohon | `{ items, mouAktif, menunggu }`. Semua MOU instansi akun ini, terbaru di atas, dengan `pengunggah`, `pemeriksa`, `reviewNote`, dan `fromInstitution`. `menunggu` true bila ada unggahan instansi yang belum diperiksa |
| `POST /my/mou` | pemohon | Body `{ fileId, nomor, tanggalMulai, tanggalBerakhir }`, semuanya wajib. File harus unggahan akun ini dengan kategori `mou`. Tersimpan `draft` dengan `fromInstitution: true`, dan semua HRD aktif menerima email `mou-diunggah`. Ditolak `INVALID_STATE` (409) bila masih ada unggahan yang menunggu. File MOU instansi bisa diunduh semua akun instansi itu lewat `GET /files/:id` |
| `GET /my/students` | pemohon | Monitoring siswa. Query `page, limit, search` (nama, kode peserta), `sort` (`nama` bawaan, `tanggalMasuk`, `tanggalSelesai`), `status` (`aktif` bawaan, `selesai`). Hanya peserta instansi akun ini. Item: `id, kodePeserta, nama, status, tanggalMasuk, tanggalSelesai, division, workshop` (tanpa data pribadi lain). `meta.statusCounts` `{ aktif, selesai }` dan `meta.periodeBerjalan` (periode cut-off hari ini, `YYYY-MM`). `meta.periodePertama` (periode cut-off tanggal masuk siswa paling awal) dan `meta.periodeBerjalan` membatasi pilihan unduhan rekap |
| `GET /my/students/rekap-absensi` | pemohon | Query `periode` (`YYYY-MM`, bawaan periode berjalan). Berkas `.xlsx` rekap absensi satu periode cut-off untuk semua siswa instansi ini yang PKL pada periode itu: kode per tanggal, jumlah per jenis kehadiran, worktime, lost time, dan total (jam). Data dibaca dari DBIS saat diunduh. DBIS mode manual → 409 `DBIS_NOT_CONNECTED`; tanpa siswa → 404; DBIS gagal → 503. `periode=semua`: semua periode sejak `periodePertama` sampai periode berjalan (paling banyak 36), satu berkas berisi sheet Ringkasan (total per siswa dari seluruh periode) lalu satu sheet per periode urut naik; periode tanpa siswa dilewati; nama berkas `Rekap-absensi-semua.xlsx` |
| `GET /my/students/:id/activity` | pemohon | Query `bulan` (`YYYY-MM`, bawaan bulan terakhir yang sudah berjalan; di luar periode → 400). `{ student, progress: { hariKe, totalHari }, bulan, months, range: { from, to }, available }`. Bila `available`: `fetchedAt`, `summary { hariKerja, hadir, terlambat, tidakHadir, izin, sakit, cuti, lostTimeMenit, persentaseKehadiran }`, `attendance [{ tanggal, status, jamMasuk, jamPulang, lostTimeMenit }]`, `leaves [{ id, jenis, mulai, selesai, alasan, status }]`, `scores { evaluations [{ periode, tanggal, aspek [{ nama, nilai }] }], nilaiAkhir }`. Dibaca langsung dari DBIS dan tidak disimpan; `available: false` di mode manual; DBIS gagal → `DBIS_UNAVAILABLE` (503). Siswa instansi lain atau belum mulai → 404. Juga `nurturing [{ id, tanggal, kategori, hasil, catatan }]`: nurturing yang selesai, tanpa kronologi. Juga `surat`: surat tentang siswa ini yang sudah dikirim (`id, type, nomor, tanggal, file { id, originalName }`); berkasnya boleh diunduh akun instansi itu lewat `GET /files/:id` |

Sumber data diatur di `backend/.env`: `APIINDONESIA_API_KEY` (apiindonesia.id, header `x-api-key`, sekolah dan kampus, berbayar per permintaan) dan `INSTITUTION_FREE_LOOKUP` (bawaan `true`: tanpa key, sekolah dicari di api-sekolah-indonesia.vercel.app; kampus diisi manual).

`GET /users?role=pemohon` memfilter akun pemohon. `POST /users` menolak peran `pemohon`, dan `PATCH /users/:id` menolak mengubah peran akun pemohon.

## Penilaian, absensi, rolling, dan pengaturan (2026-11-02)

| Endpoint | Akses | Keterangan |
|---|---|---|
| `GET /evaluations` | admin, hrd, divisi (divisinya) | Peserta yang boleh dinilai: Aktif dengan tanggal selesai ≤ hari ini + `reminder_days_before_end`, atau Selesai. Query `page, limit, search, sort` (`tanggalSelesai`, `nama`), `status` (`belum_dinilai`/`menunggu_verifikasi`/`perlu_perbaikan`/`siap_diunduh`), `divisionId`. Item membawa `statusPenilaian` dan `evaluation`; `meta.statusCounts` per status dan `meta.hariSebelumSelesai` (nilai `reminder_days_before_end`, bawaan 30) |
| `GET /evaluations/groups` | admin, hrd | Penilaian per divisi: `division`, `total` (cocok filter), `statusCounts` divisi itu tanpa filter status, `terlambat` (belum dinilai padahal tanggal selesai sudah lewat). Urut nilai menunggu verifikasi terbanyak, lalu terlambat, lalu tunggakan Divisi. `meta` sama seperti `GET /evaluations` |
| `POST /evaluations/bulk/verify` | admin, hrd | Body `{ participantIds (1-50, unik) }`. Verifikasi seperti satuan untuk tiap peserta (menunggu verifikasi dan PKL sudah selesai), sertifikat bernomor berurutan. Respons `{ berhasil, gagal: [{ id, nama, message }] }` |
| `GET /evaluations/:participantId` | admin, hrd, divisi | Ditambah `bisaDinilai`, `hariSebelumSelesai`, `aspekPenilaian` (aspek workshop peserta bila diatur, lalu aspek divisinya, lalu `settings.evaluation_aspects`), `sumberAspek` (`workshop`, `divisi`, atau `umum`), `aspekKepribadian` (dari `settings.evaluation_personality`), dan `kompetensiKeahlian` (milik workshop, lalu divisi, lalu nama divisi). `PUT /evaluations/:participantId` menerima `aspek: [{ nama, kelompok: kompetensi|kepribadian, nilai }]` dan wajib memuat semua kompetensi dan unsur kepribadian; nilai akhir = rata-rata dari rata-rata kompetensi dan rata-rata kepribadian. Daftar dan detail penilaian membawa `predikat` (dari `settings.evaluation_predicates`) bila nilai sudah diisi. Sertifikat memuat predikat; surat keterangan PKL memuat kompetensi yang dinilai dan predikat umum bila penilaian sudah diverifikasi |
| `GET /evaluations/aspects` | admin, hrd, divisi (divisinya) | Pengaturan kompetensi penilaian (review klien butir 11): `{ divisions: [{ id, name, aspekPenilaian, kompetensiKeahlian, workshops: [{ id, name, aspekPenilaian, kompetensiKeahlian }] }], umum, kepribadian }`. Divisi hanya menerima divisinya sendiri; HRD/admin semua divisi aktif. `aspekPenilaian` kosong `[]` = ikut daftar di atasnya |
| `PUT /evaluations/aspects/:divisionId` | admin, hrd, divisi (divisinya; divisi lain → 404) | Body `{ aspekPenilaian: [nama], kompetensiKeahlian?, workshops?: [{ id, aspekPenilaian, kompetensiKeahlian? }] }`. Nama 2–60 huruf, maks. 12, tanpa nama kembar; `[]` = ikut di atasnya (workshop ke divisinya, divisi ke `settings.evaluation_aspects`). Workshop harus milik divisi itu (`workshops.N.id`). Workshop yang tidak dikirim tidak berubah. Audit `divisions` `aspek_penilaian` berisi daftar lama dan baru. Nilai yang sudah dikirim tidak berubah |
| `PUT /evaluations/:participantId/correction` | admin, hrd | Koreksi HRD saat finalisasi, hanya untuk status `menunggu_verifikasi` (lainnya 409). Body `{ aspek: [{ nama, kelompok: kompetensi|kepribadian, nilai 0–100 }], kompetensiKeahlian? }`: daftar kompetensi baru lengkap sesuai urutan (1–12, nama 2–60 huruf, tanpa kembar) dan unsur kepribadian dengan nama dan urutan yang sama seperti saat dinilai. Nilai akhir dihitung ulang; `kompetensiKeahlian` kosong = pengaturan divisi/workshop. Mengisi `evaluation.correctedBy/correctedAt` (detail membawa `corrector { id, name }`); status tetap. Audit `koreksi_penilaian` berisi nilai lama dan baru. Sertifikat yang diterbitkan sesudahnya memakai hasil koreksi |
| `PUT /evaluations/:participantId` | divisi (divisinya) | Body `{ aspek: [{ nama, nilai 0–100 }], catatan? }`; semua aspek wajib. Kompetensi keahlian yang berlaku disalin ke `evaluation.kompetensiKeahlian` dan dipakai sertifikat; koreksi HRD sebelumnya dikosongkan. Nilai akhir = rata-rata dibulatkan. Status menjadi `menunggu_verifikasi`. Ditolak 409 sebelum rentang penilaian atau setelah sertifikat terbit. Audit `penilaian` |
| `POST /evaluations/:participantId/return` | admin, hrd | Body `{ alasan }`. `menunggu_verifikasi` → `perlu_perbaikan`; email `nilai-perlu-perbaikan` ke PIC divisi |
| `POST /evaluations/:participantId/verify` | admin, hrd | Hanya setelah tanggal selesai. Membuat PDF sertifikat (nomor dari `companies.format_nomor.sertifikat`), status `siap_diunduh`, tautan status baru, lalu email (dan DBIS bila didukung) `sertifikat-siap` ke peserta. Audit `sertifikat_terbit` |
| `GET /public/status/:token/certificate` | publik | Unduh PDF sertifikat bila sudah terbit (404 bila belum). `GET /public/status/:token` membawa `sertifikat: { nomor } \| null` |
| `GET /attendance/recap` | admin, hrd, divisi (divisinya) | Query `periode` (`YYYY-MM`, bawaan periode cut-off berjalan), `divisionId`, `search`, `page`, `limit` (≤50). `data`: `periode, dari, sampai` (26 bulan sebelumnya sampai 25, dari `settings`), `dates`, `items` (per peserta: `days` kode per tanggal `hadir/terlambat/pulang_awal/sakit/izin/kegiatan_sekolah/alfa/libur/luar/belum/kosong`, `worktimeMenit`, `lostTimeMenit`, `totalMenit`), `validation` (selalu `null` untuk pemohon), `bisaDivalidasi`, `available`. Untuk admin dan hrd saja: `uangSaku: { maksimal, worktimePeriodeMenit }` dan `uangSaku` per item = `totalMenit ÷ worktimePeriodeMenit × maksimal` sampai sen, tanpa pembulatan lain (`maksimal` dari `settings.uang_saku_maksimal`, `worktimePeriodeMenit` = worktime terjadwal seluruh periode cut-off). `divisionId` diabaikan untuk divisi dan pemohon. Dibaca dari DBIS dan tidak disimpan |
| `GET /attendance/pending-validations` | admin, hrd | Antrean beranda: tiga periode cut-off terakhir yang sudah berakhir, punya peserta, dan belum divalidasi: `[{ periode, dari, sampai, peserta }]` |
| `POST /attendance/recap/:periode/validate` | admin, hrd | Hanya periode yang sudah berakhir. Menyimpan total per peserta di `worktime_validations` beserta `worktimePeriodeMenit`, `uangSakuMaksimal`, dan `uangSaku` (boleh validasi ulang). Audit `validate`/`validasi_ulang` dengan total uang saku |
| `GET /attendance/recap/:periode/uang-saku` | admin, hrd | Excel `Uang-saku-YYYY-MM.xlsx` untuk diinput ke Tutup Buku DBIS: kode, nama, sekolah, divisi, bank, nomor rekening lengkap, worktime, lost time, total, worktime periode, dan uang saku tersimpan saat validasi, ditutup baris total. 409 bila periode belum divalidasi. Audit `unduh_uang_saku` |
| `GET /attendance/participants/:id` | admin, hrd, divisi (divisinya) | Sama dengan `GET /my/students/:id/activity` untuk staf: rekap bulan, absensi harian, izin, penilaian berkala DBIS, dan `nilaiAkhir` E-PKL (setelah sertifikat terbit) |
| `GET /placement-changes` | admin, hrd, divisi (asal atau tujuan) | Query `page, limit, sort, status, jenis, search, menunggu` (`true`: hanya yang menunggu akun ini, yaitu `diajukan` untuk divisi tertuju dan `disetujui_divisi` untuk HRD). `meta.statusCounts`. Item membawa `divisiTertujuId` (tujuan untuk rolling, asal peserta untuk perbantuan) |
| `GET /placement-changes/candidates` | admin, hrd, divisi | Query `jenis, search`. Peserta Aktif/Siap Mulai: rolling dari divisi sendiri, perbantuan dari divisi lain (HRD semua) |
| `POST /placement-changes` | admin, hrd, divisi | Body `{ participantId, jenis, toDivisionId?, toWorkshopId?, alasan, tanggalMulai, tanggalSelesai? }`. Divisi: rolling hanya peserta divisinya; perbantuan ke divisinya sendiri. Tanggal di dalam periode PKL dan tidak sebelum hari ini; perbantuan wajib tanggal akhir. Satu usulan aktif per peserta. Email `rolling-perbantuan` ke PIC divisi tertuju |
| `POST /placement-changes/:id/approve` | divisi tertuju (langkah 1), admin, hrd | `diajukan` → `disetujui_divisi` (email ke HRD) → `disetujui`. Peserta yang tidak lagi Aktif atau Siap Mulai → 409 `INVALID_STATE`, usulannya hanya bisa ditolak. Rolling yang tanggal efektifnya sudah tiba langsung mengubah penempatan peserta (audit `update_penempatan` dengan alasan); sisanya diterapkan job harian `rolling-apply` |
| `POST /placement-changes/:id/reject` | divisi tertuju (langkah 1), admin, hrd | Body `{ alasan }`. Status `ditolak`; email ke pengusul |
| `GET /nurturings` | admin, hrd, divisi (divisinya) | Query `page, limit, sort` (`-createdAt` bawaan, `tanggal`), `status` (`dilaporkan`/`dijadwalkan`/`selesai`/`dibatalkan`), `search` (nama, kode peserta), `participantId`. `meta.statusCounts`. Item membawa `participant`, `reporter`, `scheduler`, `completer` |
| `GET /nurturings/candidates` | admin, hrd, divisi | Query `search`. Peserta Aktif yang bisa dilaporkan (Divisi hanya divisinya), paling banyak 50 |
| `POST /nurturings` | admin, hrd, divisi | Body `{ participantId, kategori, tanggalKejadian, kronologi }`. Peserta harus Aktif; Divisi hanya divisinya; tanggal tidak setelah hari ini. Status `dilaporkan`; email `laporan-nurturing` ke HRD aktif. Audit `create` |
| `GET /nurturings/:id` | admin, hrd, divisi (divisinya) | Detail termasuk kronologi |
| `POST /nurturings/:id/schedule` | admin, hrd | Body `{ tanggal, waktu (HH:mm), lokasi, kontakHrd }`. Dari `dilaporkan` atau `dijadwalkan` (ubah jadwal); tanggal tidak lewat. Status `dijadwalkan`; email `panggilan-nurturing` ke siswa setiap disimpan. Audit `schedule` |
| `POST /nurturings/:id/complete` | admin, hrd | Body `{ hasil: pembinaan|sp1|sp2|sp3|dikembalikan, catatan }`. Hanya dari `dijadwalkan`. Status `selesai`. Audit `complete` |
| `POST /nurturings/:id/cancel` | admin, hrd | Body `{ alasan }`. Dari `dilaporkan` atau `dijadwalkan`; bila dijadwalkan, email `pembatalan-nurturing` ke siswa. Audit `cancel` |
| `GET /my/messages` | pemohon | Chat instansi akun ini: `{ id, status, lastMessageAt, hrdReadAt, instansiReadAt, school, handler, messages [{ id, deletedAt, isi, createdAt, author { id, name, role }, file { id, originalName, mime, size } }] }`, `file` null bila tanpa lampiran, pesan urut terlama. Pesan dengan `createdAt` tidak lebih baru dari `hrdReadAt` atau `instansiReadAt` sudah terbaca oleh pihak itu. Membuka chat ini memperbarui `instansiReadAt`. Sebelum pesan pertama `id: null` dan `messages: []`. Akun tanpa instansi → 409 |
| `GET /my/messages/stream` | pemohon | Stream SSE (`text/event-stream`). Mengirim `data: {"threadId":1}` setiap chat instansi ini berubah: pesan baru, balasan, ditangani, atau tanda baca. Tanpa isi pesan; ambil datanya lewat `GET /my/messages`. Baris komentar setiap 25 detik sebagai heartbeat. Akun tanpa instansi → 409 |
| `GET /my/messages/unread` | pemohon | Chat belum dibaca: `{ count, latest { id, threadId, schoolName, authorName, isi, fileName, fileMime } }`, `latest` null bila kosong. `count` menghitung pengirim, bukan pesan, jadi paling banyak 1. Akun tanpa instansi mendapat 0 |
| `POST /my/messages` | pemohon | JSON `{ isi }`, atau multipart `isi` dan `file`. Teks sampai 4.000 karakter, wajib ada teks atau file. Jenis file mengikuti `upload_allowed_mimes` ditambah WEBP, Word, dan Excel; salah jenis → 415, terlalu besar → 413. Membuat chat instansi bila belum ada (audit `create`), lalu status `menunggu_hrd`. Akun tanpa instansi → 409 |
| `POST /my/messages/typing` | pemohon | Sinyal mengetik `{ active }`, jawaban 204. Tidak disimpan. Hanya sampai ke stream HRD dan admin sebagai `data: {"threadId":1,"typing":{"id":2,"name":"...","active":true}}`. Instansi yang belum punya chat tidak mengumumkan apa pun. |
| `DELETE /my/messages/:id` | pemohon | Hapus pesan sendiri. Isi dan file dihapus permanen; baris tersisa dengan `isi: ''`, `file: null`, dan `deletedAt`. Pesan orang lain → 403, pesan instansi lain → 404, sudah dihapus → 200 tanpa perubahan. Mengembalikan chat seperti `GET /my/messages` dan mengumumkan event SSE. Audit `hapus` pada `messages`, tanpa isi pesan. |
| `GET /institution-messages` | admin, hrd | Satu item per instansi. Query `page, limit, search` (nama instansi), `sort` (`-lastMessageAt` bawaan), `status` (`menunggu_hrd`, `ditangani`). Item: `school, status, lastMessageAt, pesanTerakhir { isi, createdAt, author }`. `meta.statusCounts` |
| `GET /institution-messages/unread` | admin, hrd | Sama dengan `GET /my/messages/unread`, dengan `count` jumlah instansi yang pesannya belum dibaca HRD. Admin menghitung sendiri, jadi dibuka admin tidak mengubah milik HRD |
| `GET /institution-messages/stream` | admin, hrd | Stream SSE yang sama untuk semua instansi |
| `GET /institution-messages/:id` | admin, hrd | Sama dengan `GET /my/messages` untuk chat instansi itu. Dibuka HRD memperbarui `hrdReadAt`; dibuka admin memperbarui `adminReadAt` |
| `POST /institution-messages/:id/replies` | admin, hrd | Sama dengan `POST /my/messages`. Status `ditangani`. |
| `POST /institution-messages/:id/typing` | admin, hrd | Sama dengan `POST /my/messages/typing`, hanya sampai ke stream akun instansi itu. Chat tidak ada → 404. |
| `DELETE /institution-messages/messages/:id` | admin, hrd | Sama dengan `DELETE /my/messages/:id`, untuk pesan yang ditulis akun ini. |
| `POST /institution-messages/:id/handled` | admin, hrd | Tandai ditangani tanpa membalas (mis. ucapan terima kasih); sudah ditangani → 409. Audit `tandai_ditangani` |
| `GET /settings`, `PATCH /settings/:key` | admin (hrd membaca) | Kunci baru: `evaluation_aspects` (daftar aspek nilai akhir umum), `evaluation_personality` (unsur kepribadian, sama untuk semua divisi), `evaluation_predicates` (baris "nilai_minimal huruf nama", mis. `90 A Sangat Baik`; wajib ada baris bernilai minimal 0), dan `uang_saku_maksimal`. `letter_number_format` dan `certificate_number_format` dihapus 2026-11-10 (format nomor kini per perusahaan). Halaman Pengaturan sistem (admin) mengubah semua kunci |

Job harian baru: `evaluation-reminder` (07.10) dan `rolling-apply` (00.15).

## Kode error

| Kode | Status | Arti |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Isian tidak valid, rincian per field di `error.details` |
| `UNAUTHORIZED` | 401 | Token tidak ada, tidak valid, atau sesi berakhir |
| `INVALID_CREDENTIALS` | 401 | Email atau kata sandi salah |
| `ACCOUNT_PENDING` | 403 | Akun belum disetujui |
| `MOU_INACTIVE` | 409 | Sekolah belum memiliki MOU aktif (saat menerima peserta) |
| `INSTITUTION_REQUIRED` | 409 | Akun pemohon belum menautkan instansi |
| `LOOKUP_UNAVAILABLE` | 503 | Sumber data sekolah/kampus tidak bisa dihubungi; isi manual |
| `QUOTA_CLOSED`, `QUOTA_FULL` | 409 | Kuota tidak menerima pendaftaran |
| `FORBIDDEN` | 403 | Peran tidak berhak |
| `NOT_FOUND` | 404 | Data atau alamat tidak ada |
| `INVALID_STATE` | 409 | Aksi tidak sesuai status data saat ini |
| `INVALID_TRANSITION` | 409 | Perpindahan status tidak diizinkan state machine |
| `CONFLICT` | 409 | Nama atau email sudah dipakai |
| `MOU_INCOMPLETE` | 400 | Data MOU belum lengkap untuk divalidasi |
| `DATA_INCOMPLETE` | 409 | Data peserta belum memenuhi syarat Data Lengkap |
| `NO_RECIPIENT` | 409 | Surat tidak punya alamat email penerima |
| `INVALID_REFERENCE` | 400 | Data yang dirujuk tidak ada atau nonaktif |
| `TOKEN_INVALID` | 400 | Tautan token kedaluwarsa atau sudah dipakai |
| `FILE_REQUIRED`, `BAD_UPLOAD` | 400 | File tidak dikirim atau field salah |
| `FILE_TOO_LARGE` | 413 | Melebihi batas ukuran |
| `UNSUPPORTED_FILE_TYPE` | 415 | Jenis file tidak diterima |
| `TOO_MANY_REQUESTS` | 429 | Terkena rate limit |

## Worker outbox

Cron tiap menit (`backend/src/jobs/index.js`) mengambil baris `pending` yang sudah jatuh tempo dengan `FOR UPDATE SKIP LOCKED`, mengirim, lalu menandai `sent`. Gagal dicoba ulang setelah 1 lalu 5 menit, dan menjadi `failed` setelah 3 percobaan. Tanpa `SMTP_HOST` (hanya di luar produksi) email tidak dikirim ke mana pun, isinya dicetak di log.
