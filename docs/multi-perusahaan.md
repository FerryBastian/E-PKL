# Rancangan: DIIP (dulu E-PKL) untuk dua perusahaan (DTECH dan BMI)

Status: disetujui pengguna 2026-11-09. **Tahap 1 sampai 5 selesai.** Impor tahap 5 sudah dijalankan di database lokal, belum di server.

### Catatan pelaksanaan tahap 5

- Skrip `backend/scripts/impor-sheet-pkl.js` membaca sheet DTECH dan BMI yang diunduh sebagai `.xlsx`. Tanpa `--terapkan` skrip hanya melaporkan ringkasan; dengan `--terapkan` peserta ditulis. Jalan ulang melewati peserta yang sudah ada.
- Yang diimpor hanya peserta yang masih berjalan (tanggal selesai hari ini atau nanti). Hasil di database lokal: 141 peserta (DTECH 100, BMI 41), 33 divisi, 38 workshop, 26 sekolah, dan 5 jurusan baru.
- "Kampus" di sheet adalah jenis instansi, sama seperti sekolah, bukan perusahaan.
- Peserta impor tidak punya pengajuan, kuota, dan sering tanpa jurusan, NISN, atau email. Kolom `application_student_id`, `request_id`, `major_id`, `nisn_nim`, dan `email` di `participants` karena itu boleh kosong. Kolom baru: `nik` (terenkripsi), `nama_ktp`, `status_bpjs`, `surat_pernyataan`, `pic`, dan `imported_at`.
- Notifikasi ke alamat kosong dilewati. Surat untuk sekolah tetap tertahan (`NO_RECIPIENT`) sampai email kontak sekolah diisi; dari 27 sekolah peserta impor, baru 1 yang punya email kontak.
- `status_bpjs` disimpan apa adanya dari sheet (mis. DTECH, SUDAH, MANDIRI, atau nama sekolah penanggung).
- Dokumen peserta (KTP, KK, kartu pelajar) tidak ikut diimpor.
- Sebelum impor di server, cadangkan database dengan `pg_dump`. Berkas sheet berisi data pribadi siswa, jadi simpan di luar repo dan hapus setelah impor.

### Catatan pelaksanaan tahap 4

- Kop, "Hormat Kami", dan penanda tangan surat serta sertifikat memakai identitas perusahaan pemilik surat dari tabel `companies`. Pengaturan `company_profile` dihapus dari daftar parameter.
- Superadmin mengisi identitas di Pengaturan, bagian Identitas, untuk perusahaan yang sedang dipilih (`PATCH /companies/active`).
- Format nomor surat dan sertifikat mengenal `{perusahaan}`. Format bawaan belum diubah, karena arti kode 11 dan 15 di nomor surat klien belum dikonfirmasi.
- Logo perusahaan belum dipakai di kop; kop masih berupa teks nama dan alamat.

### Catatan pelaksanaan tahap 3

- Portal: `/` pilih perusahaan, lalu `/dtech` dan `/bmi`. Alamat lama dialihkan. Foto beranda hanya untuk DTECH karena asetnya milik DTECH. (Diganti kemudian oleh portal gabungan, lihat bagian Portal publik.)
- Akun instansi: MOU dan Chat HRD per perusahaan lewat header `X-Company`, menggantikan perusahaan bawaan sementara dari tahap 1. Tab Lowongan dan dialog Daftarkan siswa menyebut perusahaan setiap lowongan.
- Kode perusahaan untuk rute portal ada di `frontend/src/lib/companies.js`; perusahaan baru perlu ditambahkan di sana.

### Catatan pelaksanaan tahap 2

- Pemilih perusahaan untuk superadmin di kepala aplikasi; tema merah BMI terang dan gelap (warna.md bagian 7); nama perusahaan aktif di sidebar; keterangan perusahaan di menu Pengguna.
- Saat diperiksa di browser, ditemukan bahwa outbox notifikasi dan audit log belum dipisah per perusahaan (HRD BMI melihat email DTECH). Keduanya kini memakai `company_id` yang boleh kosong; unduh berkas lewat id juga dibatasi ke berkas milik perusahaan aktif.

### Catatan pelaksanaan tahap 1

- Penyaringan dilakukan terpusat oleh ekstensi Prisma (`backend/src/config/prisma.js`) berdasarkan perusahaan aktif per request (`backend/src/utils/company-context.js`), bukan di setiap kueri. Tabel turunan disaring lewat induknya.
- Alur tanpa perusahaan aktif yang membuat data menentukan perusahaannya sendiri: pengajuan instansi mengikuti lowongan; chat HRD dan MOU dari instansi memakai DTECH sampai tahap 3; job harian dijalankan sekali per perusahaan, kecuali pengiriman outbox.
- Kop surat dan sertifikat memakai pengaturan `company_profile` sampai tahap 4 (sekarang sudah per perusahaan).
- Pengaturan (format nomor, aspek penilaian, dan lainnya) masih berlaku untuk kedua perusahaan.

## Latar

Keputusan pengguna 2026-11-09: E-PKL (sejak 2026-11-15 bernama DIIP) dipakai dua perusahaan, DTECH dan BMI, dengan data terpisah. Alurnya mirip portal rekrutmen Nala Dinamika: pengunjung memilih perusahaan, melihat lowongan perusahaan itu, lalu pengajuannya masuk ke HRD perusahaan tersebut. Tema BMI berwarna merah.

Jawaban pengguna yang menjadi dasar rancangan ini:

| Topik | Keputusan |
|---|---|
| Superadmin | Satu superadmin mengatur seluruh perusahaan. |
| Akun instansi | Satu akun bisa mengajukan ke DTECH maupun BMI. |
| Portal publik | Satu portal untuk semua perusahaan, setiap lowongan bertanda perusahaannya (diubah dari "pilih perusahaan dulu"). |
| Impor sheet | Peserta yang masih berjalan beserta data diri; perusahaan diambil dari kolom Keterangan. |
| Area workshop di sheet | Menjadi Workshop di bawah divisi. |
| Kolom tambahan | NIK dan nama sesuai KTP/KK, status BPJS, status surat pernyataan, PIC atau penanggung jawab. |

## Prinsip

1. **Satu aplikasi, satu database.** Setiap data milik perusahaan diberi `company_id`. Tidak ada dua instalasi terpisah, supaya superadmin dan akun instansi cukup satu.
2. **Perusahaan melekat pada akun.** HRD dan Divisi terikat ke satu perusahaan; semua daftar, angka, dan aksi mereka otomatis hanya untuk perusahaan itu. Superadmin memilih perusahaan aktif di kepala aplikasi.
3. **Yang dipakai bersama:** data sekolah/kampus (identitas instansi), jurusan, akun instansi, dan akun superadmin.
4. **Data lama menjadi milik DTECH** lewat migration, karena sistem sejauh ini dibangun untuk DTECH.

## Model data

Tabel baru `companies`: `id`, `kode` (`dtech`, `bmi`, dipakai di alamat portal), `nama`, `nama_singkat`, `alamat`, `kota`, `maps_url`, `logo_file_id`, `tema` (`biru`, `merah`), `penanda_tangan`, `jabatan_penanda_tangan`, `is_active`. Isinya menggantikan pengaturan `company_profile`.

Kolom `company_id` ditambahkan ke:

| Tabel | Catatan |
|---|---|
| `users` | Wajib untuk HRD dan Divisi; kosong untuk superadmin dan akun instansi. |
| `divisions` | Divisi milik satu perusahaan. Workshop ikut divisinya. |
| `placement_requests` | Lowongan/kuota; diturunkan dari divisi, disimpan untuk penyaringan cepat. |
| `applications` | Pengajuan instansi ke lowongan; ikut lowongannya. |
| `participants` | Ikut pengajuannya; peserta hasil impor diisi dari kolom Keterangan. |
| `letters`, `document_sequences` | Kop, penanda tangan, dan urutan nomor per perusahaan. |
| `mou`, `mou_proposals` | MOU adalah hubungan satu sekolah dengan satu perusahaan. |
| `message_threads` | Chat HRD: satu percakapan per instansi per perusahaan. |
| `orientation_sessions`, `worktime_validations` | Pembekalan dan validasi rekap per perusahaan. |
| `settings` | Dikerjakan 2026-11-16 (keputusan pengguna: aturan DTECH dan BMI dibedakan, tidak ada aturan perusahaan yang dipakai bersama). Empat belas kunci mendapat satu baris per perusahaan (`company_id`): cut-off, uang saku, pengingat, pengingat MOU, dokumen peserta, batas per bulan, masa simpan data, tautan status, tautan data diri, kompetensi umum, unsur kepribadian, predikat, dan kontak HRD. Yang tetap global (`company_id` kosong) hanya aturan akun dan unggahan: ukuran dan jenis unggahan serta masa berlaku tautan atur ulang kata sandi dan undangan akun, karena akun superadmin dan instansi tidak terikat ke satu perusahaan. Format nomor sudah lebih dulu pindah ke `companies.format_nomor`. Migration `20261116100000_pengaturan_per_perusahaan` menyalin nilai lama ke setiap perusahaan, kecuali kontak HRD yang hanya menjadi milik DTECH. Membaca kunci per perusahaan tanpa perusahaan sengaja gagal; alur tanpa perusahaan aktif memberi perusahaannya sendiri (form data diri dan tautan status mengikuti pesertanya, rekap Monitoring siswa instansi dibaca per perusahaan, kaki halaman publik memuat kontak setiap perusahaan). |

Tabel yang perusahaannya ikut induknya (misalnya dokumen peserta, penilaian, nurturing, perpanjangan, rolling) tidak diberi kolom baru; penyaringannya lewat peserta.

**Perbantuan lintas perusahaan.** Sheet DTECH mencatat peserta DTECH yang diperbantukan ke BMI. Rolling dan perbantuan tetap di dalam satu perusahaan pada tahap ini; perbantuan lintas perusahaan dicatat sebagai pertanyaan terbuka.

## Hak akses

- Middleware menentukan perusahaan aktif: dari akun untuk HRD dan Divisi, dari pilihan superadmin (`X-Company`) untuk superadmin. Setiap layanan menyaring dengan perusahaan aktif, dan test memastikan HRD DTECH tidak bisa membuka data BMI (404, bukan 403, supaya keberadaan datanya tidak bocor).
- Akun instansi melihat pengajuan, MOU, chat, dan siswanya di kedua perusahaan, dikelompokkan per perusahaan.

## Portal publik

Diubah 2026-11-09 atas permintaan pengguna: halaman pilih perusahaan dihapus, portal disamakan dengan portal rekrutmen grup (rekrutmen.naladinamika.com).

- `/`: satu beranda untuk semua perusahaan. Lowongan DTECH dan BMI tampil bersama, masing-masing dengan penanda perusahaan. Beranda tidak punya bagian daftar perusahaan; nama PT, alamat, dan peta hanya tampil di detail lowongan (blok Lokasi PKL).
- `/lowongan`: semua lowongan, dengan penyaring Perusahaan (`?perusahaan=dtech|bmi`). `/lowongan/:id`: detail dan pendaftaran.
- Alamat yang sempat dipakai (`/dtech`, `/bmi`, `/dtech/lowongan`, `/bmi/lowongan/:id`) dialihkan ke alamat di atas.
- Tema perusahaan **hanya berlaku di aplikasi setelah masuk**. Halaman publik, termasuk status pengajuan dan form data diri siswa, selalu bertema bawaan (DTECH). Sejak 2026-11-15 halaman publik netral: kartu lowongan, pilihan perusahaan, dan penanda perusahaan tidak memakai warna perusahaan, dan perusahaan dibedakan lewat namanya (warna.md bagian 7).
- Identitas BMI (nama, alamat, kota, tautan peta) diambil dari direktori perusahaan di portal rekrutmen grup lewat migration `20261109100000_identitas_bmi`. Penanda tangan surat BMI masih isian sementara.

## Tema

- DTECH memakai warna patennya, biru `#00AEEE` dan hitam `#0F1319` (sejak 2026-11-15; warna.md bagian 1 sampai 5).
- BMI memakai palet sistem internal BMI (E-PROC, sejak 2026-11-12): sidebar maroon gelap, latar krem di mode terang, abu-hitam di mode gelap, dan tombol merah `#DF161E`; rinciannya di warna.md bagian 7. Token warna `primer`, `tautan`, `nav`, dan turunannya didefinisikan ulang di bawah `[data-perusahaan="bmi"]`, untuk mode terang dan gelap, dan diuji kontrasnya seperti palet DTECH (warna.md bagian 5). Warna status (sukses, warn, bahaya) tetap sama di kedua perusahaan, dan `info` di tema BMI dikunci ke biru lama `#245FC7` supaya tidak ikut berubah bersama tema DTECH; karena merah juga warna `bahaya`, palet BMI memakai merah yang dibedakan jelas dari merah bahaya dan tombol bahaya tetap memakai teks dan ikon.
- Aplikasi internal memakai tema perusahaan akun. Superadmin melihat tema perusahaan yang sedang dipilih.

## Surat dan sertifikat

Kop, nama perusahaan di "Hormat Kami", penanda tangan, logo, dan urutan nomor diambil dari perusahaan pemilik surat. Isi template tetap sama untuk kedua perusahaan sampai klien mengirim template BMI yang berbeda.

## Notifikasi

Email memakai nama perusahaan pemilik data di subjek dan isi. Nomor WhatsApp pengirim tetap satu untuk saat ini; nomor per perusahaan menunggu keputusan.

## Tahapan

1. **Fondasi backend:** tabel `companies`, kolom `company_id`, isi data lama sebagai DTECH, middleware perusahaan aktif, penyaringan di semua modul, dan test pemisahan data.
2. **Aplikasi internal:** pilihan perusahaan untuk superadmin, tema per perusahaan, perusahaan di menu Pengguna dan divisi.
3. **Portal publik dan akun instansi:** beranda pilih perusahaan, lowongan per perusahaan, MOU dan chat per perusahaan.
4. **Surat dan sertifikat per perusahaan.**
5. **Impor data sheet:** peserta berjalan DTECH dan BMI beserta data diri, field baru (NIK, nama sesuai KTP/KK, BPJS, surat pernyataan, PIC), divisi dan workshop dari sheet. Hasilnya dicek di database lokal sebelum dijalankan di server.

Setiap tahap selesai dengan test lulus, dicatat di riwayat, dan bisa dicoba sebelum tahap berikutnya.

## Yang masih dibutuhkan dari pengguna atau klien

1. Identitas BMI: penanda tangan surat dan jabatannya, dan alamat yang benar. Kop BMI sudah diterima (berkas "KOP SURAT_PT BMI", 2026-11-12) dan dipasang di database lokal; alamat di kop (Nobowetan RT 02 RW 06, Kel. Noborejo, Kec. Argomulyo, Kota Salatiga) berbeda dengan alamat di tabel `companies` dari direktori portal rekrutmen grup (Jl. Hasanudin Gang Mangga, Mangunsari, Kec. Sidomukti).
2. Kode warna merah BMI, bila ada. Bila tidak, warna dipilih dari logo BMI dan diuji kontrasnya.
3. Perbantuan peserta lintas perusahaan: perlu dicatat di sistem atau cukup di catatan.
4. Nomor WhatsApp pengirim terpisah untuk BMI atau tetap satu.
