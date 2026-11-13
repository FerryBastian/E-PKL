# DESIGN.md

Arah desain E-PKL: tipografi, jarak, tata letak, komponen, dan kesan visual. Nilai warna ada di [warna.md](warna.md). Proses bisnis ada di `Workflow_Digitalisasi_PKL.docx` dan [instruksi-alur-pengeerjaan.md](instruksi-alur-pengeerjaan.md).

> **Dasar visual (keputusan pengguna dan client, 2026-11-04):** bentuk dan tipografi mengambil bahasa desain Wise dari koleksi [awesome-design-md](https://github.com/VoltAgent/awesome-design-md): tombol kapsul, judul tebal, dan sudut lembut. Warna tetap biru perusahaan, karena tema perusahaan berwarna biru. Logo, nama, foto, dan isi tetap milik E-PKL, dan pola kerja di dokumen ini tetap berlaku. Bagian yang masih kosong ditandai **[BELUM DIPUTUSKAN]**.

---

## 1. Siapa yang memakai dan di mana

| Pengguna | Perangkat utama | Pekerjaan utama di sistem |
|---|---|---|
| HRD | Laptop/desktop, berjam-jam | Review kuota, seleksi, verifikasi dokumen, Master Data, surat, monitoring |
| Divisi/Atasan | Laptop, kadang HP | Mengajukan kebutuhan, melihat peserta divisinya, menyetujui perpanjangan |
| Sekolah/Kampus | Laptop | Melihat kuota, mendaftarkan banyak siswa sekaligus, memantau status |
| Siswa/Mahasiswa | **HP**, lewat tautan email | Mengisi data diri, rekening, unggah dokumen, cek status |
| Admin | Desktop | Pengguna, template, parameter |
| Publik | HP dan laptop | Melihat kuota yang dibuka |

Akibatnya:

- **Aplikasi internal** (HRD, Divisi, Admin) dirancang untuk kepadatan informasi: tabel, filter, antrean persetujuan.
- **Halaman publik dan tautan siswa** dirancang dari HP lebih dulu: satu kolom, field besar, langkah jelas. Pengisinya sering berusia di bawah 18 tahun dan baru pertama kali berurusan dengan HRD.

---

## 2. Kesan visual

**Segar, ramah, dan jelas, tanpa kehilangan kerapian.** Biru perusahaan dengan judul tebal dan bentuk yang lembut membuat E-PKL terasa muda dan terbuka bagi siswa dan sekolah, sementara tabel dan formulirnya tetap tertib karena sistem ini menyimpan KK, KTP, dan rekening anak sekolah. Warna ramai hanya di titik aksi; area kerja tetap netral.

Dial (sesuai antislop):

| Area | ENERGY | RHYTHM | MOTION | Alasan |
|---|:---:|:---:|:---:|---|
| Aplikasi internal | 2 | 1 | 1 | Alat kerja harian. Kecepatan membaca dan konsistensi tetap utama; kesegaran datang dari sidebar biru, menu aktif yang terang, dan judul tebal, bukan dari tabel. |
| Portal publik dan tautan siswa | 3 | 2 | 1 | Wajah perusahaan bagi sekolah. Judul besar, biru navigasi, dan panel biru membawa energi; isinya tetap formulir yang lurus. |

Design Read: *aplikasi administrasi PKL untuk HRD perusahaan dan sekolah mitra, gaya segar dan ramah dengan identitas biru perusahaan, dial ENERGY 2 / RHYTHM 1 / MOTION 1 (portal publik ENERGY 3 / RHYTHM 2).*

### Motif identitas: Jejak Tahap

Seluruh proses PKL adalah rangkaian status (Draft sampai Dibuka, Pengajuan Masuk sampai Diterima, Menunggu Data sampai Selesai). Motif yang diulang di seluruh aplikasi adalah **Jejak Tahap**: deretan tahap yang memperlihatkan posisi sebuah berkas di alurnya.

- Muncul di halaman detail pengajuan kebutuhan, pelamar, peserta, proposal MOU, di halaman cek status publik, dan di setiap kartu Lamaran saya mahasiswa (2026-11-11: alur gabungan Pengajuan Masuk, Interview, Diterima, Data Lengkap, Siap Mulai, Aktif, Selesai; Menunggu Data digabung ke Diterima, cabang berhenti Tidak diterima, Mengundurkan Diri, atau Dikembalikan; satu kalimat langkah berikutnya di bawahnya).
- Tahap selesai: ikon centang dan label `teks-lembut`. Tahap sekarang: label tebal, penanda `primer` bergaris `tautan`. Tahap berikutnya: label `teks-samar`. Cabang berhenti (Ditolak, Kedaluwarsa): penanda `bahaya` dengan alasan tertulis di bawahnya.
- Mendatar di layar ≥768px, menurun (vertikal) di HP.
- Tahap diambil dari state machine di instruksi bagian 6, bukan dibuat ulang per halaman.

Motif kedua, lebih kecil: **nomor dokumen** (`REQ-2026-0001`, `REG-2026-0001`, `PKL-2026-0001`, nomor surat) selalu tampil dengan huruf mono dan bisa disalin. Nomor inilah yang dipakai HRD, sekolah, dan siswa saat saling menghubungi.

---

## 3. Tipografi

### Huruf

| Peran | Huruf | Alasan |
|---|---|---|
| Semua teks antarmuka | **Plus Jakarta Sans** (variabel, 400–800) | Dirancang untuk kota Jakarta, jadi punya akar lokal yang pas untuk perusahaan dan sekolah Indonesia. Bentuknya bulat dan ramah, tetap tegas pada tebal 800 untuk judul besar. Dipilih karena huruf Wise berbayar. |
| Nomor dokumen dan kode | **IBM Plex Mono** (400, 500) | Hanya untuk pengenal (nomor pengajuan, registrasi, peserta, surat, NISN/NIM). Lebar karakter sama, jadi mudah dibaca dan dibandingkan per digit. Bukan untuk judul atau hiasan. |

- Dipasang dari npm (`@fontsource-variable/plus-jakarta-sans`, `@fontsource/ibm-plex-mono`), tidak dari CDN. Halaman tetap jalan di jaringan internal dan tidak ada permintaan ke pihak luar dari halaman yang memuat data pribadi.
- Cadangan: `ui-sans-serif, system-ui, sans-serif` dan `ui-monospace, monospace`.

### Skala

Memakai skala bawaan Tailwind, jadi tidak perlu ukuran khusus.

| Kelas | Ukuran / tinggi baris | Tebal | Dipakai untuk |
|---|---|---|---|
| `text-xs` | 12 / 16px | 400–500 | Keterangan kecil: ukuran file, nomor halaman, waktu relatif. Batas terkecil. |
| `text-sm` | 14 / 20px | 400–500 | Isi tabel, label field, chip status, teks tombol, menu sidebar |
| `text-base` | 16 / 24px | 400 | Paragraf, **nilai di dalam input** (16px mencegah HP memperbesar layar otomatis saat field disentuh) |
| `text-lg` | 18 / 28px | 600 | Judul kartu, judul bagian formulir |
| `text-xl` | 20 / 28px | 600 | Judul halaman di HP |
| `text-2xl` | 24 / 32px | 700 | Judul halaman di layar ≥768px, judul bagian beranda publik di HP |
| `text-3xl` | 30 / 36px | 800 | Judul bagian beranda publik di tablet, judul utama beranda publik di HP |
| `text-5xl` | 48px | 800 | Judul bagian beranda publik di layar ≥1024px |
| `text-6xl` | 60px | 800 | Judul utama beranda publik di layar ≥1024px (640–767px `text-5xl`, di bawah 640px `text-3xl`) |

Aturan:

- Ketebalan: 400 isi, 500 label, 600 tombol dan judul kartu, 700 judul halaman, 800 hanya untuk judul besar portal publik.
- Judul memakai jarak huruf -0.015em. Spasi kata ditambah 0.06em di seluruh teks dan 0.16em pada `tabular-nums`, karena spasi bawaan huruf ini terlalu rapat.
- **Huruf kalimat di mana-mana**: judul, tombol, kepala tabel. Tanpa label kapital semua dengan jarak huruf lebar.
- Kepala kolom tabel: `text-sm`, tebal 500, warna `teks-lembut`.
- Panjang baris paragraf maksimal `max-w-prose` (sekitar 65 karakter).
- **Angka tabular** (`tabular-nums`) di tabel, tanggal, jumlah kuota, dan semua kolom angka, supaya digit sejajar.

### Format angka dan tanggal

| Jenis | Format | Contoh |
|---|---|---|
| Tanggal di tabel | `D MMM YYYY` | 26 Jan 2026 |
| Tanggal di detail dan surat | `EEEE, D MMMM YYYY` | Senin, 26 Januari 2026 |
| Jam | `HH.mm` + zona | 08.00 WIB |
| Periode cut-off | nama bulan akhir + rentang | Februari 2026 (26 Jan – 25 Feb) |
| Angka | pemisah ribuan titik | 1.250 |
| Rekening di daftar | 4 digit terakhir | •••• 1234 |

Semua format memakai locale `id-ID` dan zona `Asia/Jakarta`.

---

## 4. Jarak

Satuan dasar 4px (skala bawaan Tailwind). Jarak dipakai untuk mengelompokkan: makin dekat, makin berhubungan.

| Hubungan | Jarak | Kelas |
|---|---|---|
| Label ke field | 6px | `gap-1.5` |
| Field ke teks bantuan/error di bawahnya | 4px | `mt-1` |
| Antarfield dalam satu bagian | 16px | `gap-4` |
| Antarbagian formulir (Identitas, Kontak, Rekening, Dokumen) | 32px | `gap-8` |
| Isi kartu | 16px di HP, 24px di ≥768px | `p-4 md:p-6` |
| Antarkartu atau antarblok halaman | 16px di HP, 24px di ≥1024px | `gap-4 lg:gap-6` |
| Tepi halaman | 16px HP, 24px tablet, 32px desktop | `px-4 md:px-6 lg:px-8` |
| Sel tabel padat (HRD) | 8px × 12px | `py-2 px-3` |
| Sel tabel lega (instansi, Pengajuan PKL) | 16px × 16px, teks `text-base`, tepi kiri dan kanan 24px | `py-4 px-4` |
| Antarbagian portal publik | 40px HP, 64px tablet, 80px desktop | `py-10 md:py-16 lg:py-20` |

Lebar konten:

- Formulir halaman (form publik siswa): maksimal 768px (`max-w-3xl`), satu kolom. Field pendek yang berpasangan (tempat dan tanggal lahir, tanggal masuk dan selesai) boleh berdampingan mulai 768px.
- Formulir di dialog (keputusan pengguna, 2026-11-10: isian tidak perlu digulir): lihat **Ukuran dialog** di bagian 6. Field pendek disusun dua kolom, atau tiga sampai empat bila isinya sangat pendek (NISN, tanggal); teks panjang dan catatan tetap selebar penuh.
- Tabel daftar: selebar area konten.
- Halaman daftar, detail, dan beranda memakai seluruh lebar area konten, tidak dibatasi lalu dibiarkan kosong di kanan.
- Halaman detail mulai 1280px dibagi dua kolom: isi utama di kiri dan kolom pendukung 24rem di kanan (penempatan, data pengajuan, riwayat, data sekolah). Di bawah 1280px kartu kembali satu kolom dengan urutan baca semula. Tabel label–nilai di dalam kartu memakai container query: label di samping nilai bila kartunya ≥448px, di atas nilai bila lebih sempit.
- Teks panjang (persyaratan kuota, isi pemberitahuan): `max-w-prose`.

---

## 5. Tata letak

### Aplikasi internal

- **Sidebar** `nav` lebar 256px, tampil tetap mulai 1024px. Di bawah 1024px menjadi laci yang dibuka dari tombol berlabel **Menu** (bukan ikon garis tiga tanpa teks). Di bawah 768px tombol itu pindah ke bilah bawah.
- **Sidebar kecil** (keputusan pengguna, 2026-11-04): mulai 1024px, menekan logo E-PKL menyusutkan sidebar menjadi 72px dan menekannya lagi melebarkannya; pilihan diingat per browser. Logo memakai huruf E dan P dari logo yang sama. Menu tanpa grup tampil sebagai ikon langsung, dan tiap grup satu ikon 48px (Rekrutmen `user--follow`, Peserta `group`, Mitra sekolah `partnership`, Pengaturan `settings`), jadi tidak semua halaman berderet. Peran tanpa grup (instansi) melihat semua menunya sebagai ikon. Panel grup `nav` selebar 256px berisi judul grup dan halamannya, dengan panah ke ikonnya: muncul saat kursor di atas ikon, tetap terbuka bila ikon ditekan, dan tertutup oleh Escape, klik di luar, atau pindah halaman. Lewat keyboard, Enter langsung memindahkan fokus ke tautan pertama di panel. Grup halaman yang sedang dibuka ditandai seperti menu aktif. Lencana hanya untuk chat belum dibaca, pada ikon grupnya. Laci di bawah 1024px selalu berisi menu lengkap.
- **Bilah atas** setinggi 56px hanya berisi kontrol yang berfungsi (permintaan klien 2026-11-10): Menu (768–1023px), Kembali, chat, pilih perusahaan, Ganti akun, tombol tema, dan menu pengguna (nama, peran, keluar). Judul tidak lagi di bilah atas.
- **Kepala halaman** di awal isi (`AppLayout`): judul `h1` 24px (28px mulai 768px, tebal 800) **di baris sendiri, tanpa tombol atau navigasi** (keputusan klien 2026-11-10). Aksi halaman dari slot `PageIntro` dipindah ke ujung kanan toolbar daftar (`#aksi-daftar` di `ListToolbar` atau baris toolbar Rolling), seperti toolbar tabel IBM Carbon; halaman tanpa toolbar daftar menampilkan aksinya di baris sendiri di bawah judul, rata kanan. Kalimat keterangan `PageIntro` 14px tepat di bawah judul. Halaman dengan sambutan sendiri (`meta.hideTitle`, Beranda) menyimpan judul hanya untuk pembaca layar.
- **Bilah bawah** (`MobileTabBar`, keputusan pengguna, 2026-11-07: pengalaman di HP diperbaiki tanpa mengubah tampilan desktop) hanya di bawah 768px, setinggi 56px ditambah area aman layar, berlatar `nav` seperti sidebar, dan tanda aktifnya kapsul terang pada ikon. Isinya paling banyak empat tujuan harian per peran dengan label pendek (`tabsFor` di `lib/navigation.js`), lalu Menu yang membuka laci berisi menu lengkap. HRD dan admin: Beranda, Seleksi, Peserta, Pesan. Divisi: Beranda, Kebutuhan, Peserta, Penilaian. Instansi: Pengajuan, Monitoring, Instansi, Chat, tanpa Menu karena keempat menunya sudah muat. Halaman di luar tab menandai Menu. Angka chat ada di tab Pesan atau Chat.
  - `.bilah-bawah` mengaktifkan variabel `--bilah-bawah` di `main.css`, bernilai 0 di luar HP dan di halaman tanpa bilah. `main`, `SelectionBar`, toast, dan tinggi chat memakainya, jadi tidak ada yang tertutup dan layar lebar tidak berubah.
  - Bilah disembunyikan selama isian teks difokus, karena keyboard sudah memakan layar.
  - Rute dengan `meta.noTabBar` tidak punya bilah: chat instansi yang terbuka (kolom ketik di dasar layar, pulang lewat Kembali) dan detail lowongan (punya bilah aksi sendiri).
- **Penanda chat** (`ChatAlert`, HRD, admin, dan instansi) di bilah atas mulai 1024px, karena menu chat bisa berada di bawah sidebar yang terpotong; di 768–1023px jumlahnya ada di tombol **Menu**, dan di bawah 768px di bilah bawah. Hanya tampil bila ada chat belum dibaca, dan angkanya juga ada di menu Chat HRD atau Pesan instansi serta di judul tab. Pesan keluar yang gagal tidak punya penanda di bilah atas (keputusan pengguna, 2026-11-04); antreannya ada di Beranda dan halaman Pesan keluar.
- Menu **Pesan keluar** (`/pesan-keluar`, dulu Notifikasi; `/notifikasi` dialihkan ke sana) adalah pemantauan antrean email, WhatsApp, dan DBIS dari `notification_outbox`: status, alasan gagal, kirim ulang, serta email dan WhatsApp uji coba. Setiap baris menyebut jalurnya di depan tujuan ("WhatsApp, 6281234567890"). Namanya sengaja bukan "Notifikasi" supaya tidak dikira kotak masuk pengguna.
- **Tombol Kembali** (`BackButton`) di kiri judul mengikuti cara pengguna tiba, bukan halamannya (keputusan pengguna, 2026-11-04; `lib/back-navigation.js`). Halaman menu yang dibuka dari sidebar, dibuka langsung, atau dimuat ulang tidak punya tombol; halaman yang sama lewat tautan di halaman lain punya. Halaman detail yang bukan menu selalu punya, karena tidak ada jalan lain untuk pulang. Beranda peran dan tab Pengajuan PKL tidak pernah punya. Filter dan modal tidak mengubah keadaan. Chat yang dibuka dari daftarnya di Pesan instansi hanya punya tombol di bawah 1024px, karena mulai lebar itu daftar dan chat tampil berdampingan. Di bawah 768px hanya ikon panah dengan `aria-label`. Tombol mundur ke halaman sebelumnya bila masih di dalam aplikasi; bila halaman dibuka langsung (tautan email, muat ulang), halaman detail ke daftar induknya (`meta.menu`, bila peran boleh membukanya) dan lainnya ke Beranda. Tautan "Kembali ke …" di dalam isi halaman detail tidak dipakai lagi; yang tersisa hanya di keadaan data tidak ditemukan.
- Isi menu sidebar mengikuti peran. Menu untuk fitur yang belum dibangun tidak ditampilkan. Bila menunya lebih dari enam (HRD, admin), menu dikelompokkan per alur kerja dengan judul kecil: Rekrutmen, Peserta, Mitra sekolah, Pengaturan.

### Prinsip kemudahan pakai

Keluhan client: satu halaman menuntut terlalu banyak hal dicerna sebelum sampai ke data. Aturannya berlaku di semua halaman daftar:

- **Data tampil lebih dulu.** Hal yang tidak dipakai setiap kali dilipat, bukan dihapus. Semua filter dan aksi tetap ada.
- **`ListToolbar`** (riset 2026-11-10: [GitLab Pajamas Filtering](https://design.gitlab.com/patterns/filtering/), [PatternFly Filters](https://www.patternfly.org/patterns/filters/design-guidelines/), IBM Carbon data table, Polaris resource index). Satu baris: pencarian berlebar terbatas (240px, 256px mulai 1280px, 320px mulai 1536px; selebar penuh di HP) yang berjalan sendiri 350ms setelah berhenti mengetik, **filter utama** yang menampilkan nilainya sendiri (slot `inline`; dropdown biasa selebar pilihan terpanjang minimal 176px, combobox 176px atau 224px mulai 1536px; label hanya untuk pembaca layar lewat `BaseField hide-label`), tombol **Filter** untuk sisanya (panel dilipat; lencana menghitung filter panel), jumlah hasil tebal di kanan ("117 peserta", `aria-live`), slot `end` untuk kontrol tampilan, lalu aksi halaman. Chip hanya untuk filter di panel: filter utama tidak dibuatkan chip karena isiannya sudah menunjukkan nilainya (PatternFly; `inlineKeys`), dengan **Hapus filter** setelah chip terakhir. Di bawah 768px filter utama ikut masuk panel Filter, chip menampilkan semua filter aktif, dan jumlah hasil di baris sendiri. Satu deret tab hanya untuk satu dimensi (status); dimensi lain (mis. asal surat) berupa dropdown filter utama dengan jumlah di labelnya. Filter utama per halaman: PKL Berjalan/Data Diri (Area workshop, Divisi), Seleksi pelamar (Kuota), Surat (Asal surat), Audit log (Jenis data), Rekap absensi (Divisi), Sekolah dan MOU (Status MOU), Pengguna (Peran), Lowongan publik (Jurusan, Divisi); Rolling memakai baris toolbar sendiri (Jenis, jumlah usulan, aksi).
- **Tombol (`BaseButton`, `buttonClasses`; permintaan klien 2026-11-10: setiap tombol harus langsung terlihat sebagai tombol).** Lima varian, semuanya berbentuk kapsul 44px (32px mulai 1024px bila `compact`): **primary** solid `primer` dengan bayangan tipis, satu per area sebagai aksi utama; **secondary** berbingkai `tautan` setengah transparan di atas `permukaan`, untuk aksi pendamping yang sejajar; **text** tonal (latar `tautan` 10%, hover 20%) untuk aksi ringan, Batal/Tutup, dan tautan aksi di kaki kartu atau ringkasan (Lihat semua, Buka di …); **danger** solid `bahaya` hanya untuk aksi akhir di dialog konfirmasi; **danger-soft** tonal `bahaya` untuk pembuka aksi berisiko (Tolak, Akhiri PKL, Arsipkan, Hapus). Tidak ada lagi aksi yang hanya berupa tulisan berwarna; tautan bergaris bawah hanya untuk nama data, nama file, tautan di dalam kalimat, dan remah navigasi.
- **Kontrol pilihan** (`segmentedGroup`/`segmentedItem`, `chipGroup`/`chipItem` di `button-classes.js`; permintaan klien 2026-11-10: tab dan pilihan harus jelas terlihat sebagai tombol, menggantikan tab bergaris bawah dan pilihan berlatar tipis). **Segmented** untuk pindah sub-halaman atau tampilan: item kapsul 44px bersambung di wadah `permukaan-2` berbingkai `garis`, yang aktif solid `primer` bertulisan `di-primer` dengan bayangan tipis; dipakai tab Pengajuan PKL instansi, tab divisi/workshop di dialog Kompetensi penilaian, Per divisi/Semua peserta, Asal data, dan jenis Periode PKL (sudut `rounded-xl` karena labelnya dua baris). Kelompok di kolom sempit memakai `dense` (jarak tepi 12px); di panel filter Master Data, Asal data dan Dokumen selebar dua kolom pada 1024–1279px. **Tab status** (`StatusTabs`, revisi 2026-11-10 mengikuti daftar GitHub/GitLab): tulisan 44px menempel di tepi atas kartu, latar tipis saat disentuh, yang aktif tebal `tautan` dengan garis bawah 3px; jumlah dalam lencana bulat (aktif solid `primer`). Lebih ringan dari segmented supaya pindah bagian (segmented) dan saring status (tab) tidak tertukar. **Chip** berbingkai tetap dipakai saringan status Pesan instansi. Pindah bagian halaman yang setara dan butuh penjelasan (Data Diri PKL) memakai kartu bagian, bukan segmented, supaya tidak tertukar dengan chip saringan. Kartu filter perusahaan (`CompanyFilter`) berbingkai `garis-kuat` 60%, yang aktif bercincin `tautan`. Baris yang lebih lebar dari layar digeser ke samping di dalam wadahnya.
- **`FilterCombobox`:** pilihan satu nilai di panel filter yang bisa dicari dengan mengetik (pola combobox WCAG, panah atas/bawah, Enter, Escape), untuk daftar panjang seperti divisi, workshop, sekolah, dan jurusan. Isian kosong bertuliskan **Semua {nama}**, pilihan aktif bergaris `tautan` dengan tombol hapus, dan opsi boleh membawa keterangan di kanan (mis. nama divisi untuk workshop, kota untuk sekolah). Di Master Data panelnya berisi **Periode PKL** selebar panel di baris pertama, lalu **Area workshop**, Divisi, Sekolah atau kampus, dan Jurusan (urutan sama dengan kolom tabel). Area workshop berisi nama area yang unik (satu area tercatat sebagai workshop terpisah di tiap divisi), tanpa nama divisi, dan menyaring menurut nama (query `area`). Area dan Divisi saling mempersempit; bila area dipilih, Divisi berketerangan "Hanya divisi di {area}." (permintaan klien 2026-11-10). Chip filter aktif menyebut jenisnya ("Area: …", "Divisi: …", "Sekolah: …", "Jurusan: …"); Tanggal masuk (dari sampai, bertumpuk di HP), Asal data (Semua, Pengajuan, Impor), dan Dokumen menunggu verifikasi sebagai tombol pilih di baris terakhir. **Mode pilih satu yang wajib** (`all-option` false, 2026-11-11): tanpa baris Semua, placeholder sendiri, garis `bahaya` saat invalid, ketikan dikirim lewat event `search` untuk pencarian di server, dan pilihan tetap tertulis walau hasil pencarian berganti. Dipakai di isian **Peserta** dialog Laporkan pelanggaran (nurturing), menggantikan isian Cari peserta dan `<select>` terpisah: ketik nama atau kode, hasil tampil dengan divisi di kanan. **Mode ketik dulu** (`type-to-search`, permintaan pengguna 2026-11-12): isian tampil sebagai kolom cari berikon kaca pembesar tanpa panah dropdown; menekan isian atau panah bawah tidak membuka daftar, dan hasil baru muncul begitu huruf pertama diketik (dikosongkan lagi, daftar tertutup). Dipakai di isian Peserta dialog Laporkan pelanggaran dan dialog **Ajukan rolling atau perbantuan** (hasil dengan penempatan di kanan; setelah dipilih, penempatan dan periode PKL tertulis di bawah isian). Pencarian di semua `FilterCombobox` dan di kandidat nurturing di server mencocokkan **per kata dengan urutan bebas** ("ida jaya" menemukan "Ida Bagus Made Jaya").
- **`SelectionBar`:** aksi massal muncul hanya saat ada baris dicentang, sebagai bilah `nav` yang mengambang di bawah layar, jadi tetap terjangkau saat daftar digulir. Tanpa kalimat instruksi: kotak centang sudah menjelaskan dirinya.
- **Seluruh baris bisa diklik** (`openRow`) untuk membuka detail. Kontrol di dalam baris tetap bekerja sendiri, menyorot teks tidak membuka detail, dan tautan nama tetap menjadi jalan keyboard.

### Pola halaman daftar

Semua halaman daftar memakai susunan yang sama supaya kiri dan kanannya sejajar:

1. `PageIntro` hanya bila ada aksi utama di kanan. Halaman tidak dibuka dengan paragraf penjelasan: pengguna harus langsung melihat data (keputusan pengguna dan client, 2026-11-04). Kalimat pendek hanya untuk informasi penting yang tidak ada di tempat lain.
2. Satu kartu berisi, berurutan: `StatusTabs` (tab status beserta jumlahnya dari `meta.statusCounts`, menggantikan dropdown status), `ListToolbar`, tabel atau daftar, lalu paginasi. Aksi massal memakai `SelectionBar` setelah daftar.
3. Paginasi (`ListPager`, mengikuti contoh klien 2026-11-10): rentang baris di kiri ("1–20 dari 72 peserta"); di kanan pilihan baris per halaman bila daftar menyediakannya, tombol panah kiri dan kanan 44px berbentuk lingkaran (label "Halaman sebelumnya/berikutnya"), dan "Hal. x / y" di antara keduanya. Panah dan nomor halaman selalu sebaris; di HP pilihan baris per halaman boleh turun ke baris sendiri. Kaki daftar disembunyikan bila hanya satu halaman dan tidak ada pilihan ukuran yang mengubah isi. Pilihan **20 / 50 / 100 per halaman** tersedia di setiap daftar halaman yang ukuran bawaannya salah satu dari ketiganya (query `per`; Audit log bawaan 50, Master Data 100, lainnya 20); grid lowongan publik (12), kartu siswa instansi (24), kotak pesan (30), dan daftar per kelompok di dalam halaman (pelamar per kuota, peserta per tahap, nilai per divisi) tidak memakai pilihan ini.

### Tiga keadaan lebar

| Lebar | Keadaan |
|---|---|
| < 768px | Satu kolom, bilah bawah untuk tujuan utama. Daftar tampil sebagai kartu per baris. Tombol aksi formulir ada di bawah, selebar layar. |
| 768–1023px | Sidebar menjadi laci. Tabel tetap tabel, hanya dengan kolom prioritas. Kolom lain bisa dilihat di detail. |
| ≥ 1024px | Sidebar tetap tampil, tabel lengkap. |

- **Nomor baris** di semua daftar, baik tabel maupun daftar baris (Kebutuhan, Pengajuan PKL instansi, Seleksi pelamar, PKL Berjalan, Data Diri PKL, Peserta divisi, Monitoring, Pengguna, Pesan keluar, Sekolah dan MOU, Proposal MOU, Pembekalan, Perpanjangan, Surat, Audit log).
  - Nomor berlanjut antarhalaman (baris pertama halaman 2 bernomor 21) dan dihitung dari `offset` di `useUrlList`.
  - Di tabel, nomor menjadi kolom pertama "No" selebar 48px, rata kanan, angka tabular berwarna `teks-lembut`.
  - Di daftar baris dan kartu HP, nomor `text-sm teks-samar` diletakkan di kiri baris (posisi absolut, isi baris bergeser 48px, 64px mulai 768px), sehingga tata letak isinya tidak berubah. Untuk pembaca layar nomor ini disembunyikan, karena urutan daftar sudah dibacakan.
- **Sel tabel sebaris** (2026-11-10, panduan tabel data): teks panjang (sekolah, area, divisi, keterangan, subjek, penerima) dipotong dengan elipsis dan teks lengkapnya di tooltip, supaya satu teks panjang tidak menaikkan tinggi baris; baris berisi nama dan kode setinggi sekitar 53px. Di Data Diri PKL setiap kategori **diawali** identitas dan tempat PKL (No, Nama, Asal sekolah, Mulai, Selesai, Area workshop, Divisi), lalu kolom kategorinya, dengan dua baris judul seperti sheet (kelompok "Identitas dan tempat PKL" dan nama kategori berlatar `primer-lembut` bertulisan `tautan`); kolom kategori **hanya kolom sheet DATA DIRI PKL** dengan nama yang sama (kesepakatan klien 2026-11-10). Wadah gulir tabel dan baris tombol yang bisa digeser ber-`relative`, supaya teks pembaca layar absolut di dalamnya tidak melebarkan halaman. Label tombol tidak pernah patah (`whitespace-nowrap`). Tabel HRD yang lebar (Master List Pengajuan, PKL Berjalan, Data Diri PKL) boleh digulir ke samping **di dalam wadahnya sendiri**, dengan kolom nama tetap terlihat. Halaman tidak boleh ikut bergeser ke samping.
- **Periode PKL di Master Data** (halaman Data PKL digabung ke Master Data, keputusan pengguna 2026-11-10): tiga tombol pilih Semua, Tahunan, dan Cut-off, masing-masing dengan keterangan kecil di bawah labelnya (Semua waktu, PKL Berjalan, PKL Kunci) supaya nama laporan klien tetap dikenali. Tahunan dan Cut-off membuka pemilih yang sama dengan Rekap absensi: tombol sebelum/sesudah 44px dan select ("2026" atau "Cut-off Oktober 2026"), lalu rentang tanggal dari server ditebalkan dan kalimat "Termasuk peserta yang masuk sebelum atau selesai sesudah rentang ini." Mulai 1024px tombol jenis dan pemilihnya berdampingan; di bawahnya bertumpuk. Periode aktif tampil sebagai chip "PKL Kunci periode Oktober 2026" atau "PKL Berjalan 2026", dan tab status menghitung peserta di dalam periode itu. Menu Data PKL dihapus; `/laporan` dialihkan ke Master Data dengan saringannya.
- **Master Data dibagi dua menu seperti sheet klien** (permintaan klien 2026-11-10): **PKL Berjalan** (`/peserta`, gabungan tab Data PKL dan PKL Berjalan di sheet; Periode PKL Semua = Data PKL, Tahunan/Cut-off = blok bulanan PKL Berjalan) dan **Data Diri PKL** (`/peserta/data-diri`, tab DATA DIRI PKL). Keduanya di bagian Peserta sidebar, satu halaman (`ParticipantsView`, `mode`) dengan pencarian, panel filter, dan pilihan baris per halaman yang sama, tetapi **isinya berbeda** (koreksi klien 2026-11-11): PKL Berjalan hanya peserta Aktif dan Siap Mulai (`lingkup=berjalan`; tab status Semua, Aktif, Siap Mulai), tanpa tombol bagian Data Diri, dan Unduh Excel berkolom tab PKL Berjalan; Data Diri PKL semua status dengan tombol bagian dan Excel per bagian. Detail peserta dibuka sebagai modal di atas menunya masing-masing.
- **Data Diri PKL per kategori** (permintaan klien 2026-11-10, menggantikan satu tabel berkelompok): di baris sendiri di bawah judul ada **tombol bagian** (segmented berikon: dompet, palang kesehatan, sertifikat, dokumen; keterangan isi di tooltip dan untuk pembaca layar; revisi 2026-11-10 menggantikan kartu bagian yang terlalu tinggi) berupa tautan (`aria-current`, query `kategori`; koreksi klien 2026-11-10: tab kapsul tertukar dengan chip status). Setiap kartu berisi ikon dalam lingkaran, judul, dan keterangan isi (Rekening dan pilihan uang saku; NIK, tanggal lahir, dan HP untuk BPJS; NISN, jurusan, tempat dan tanggal lahir; Berkas peserta dan kontak darurat). Kartu aktif berbingkai 2px `tautan`, berlatar `primer-lembut`, ikon solid `primer`; lainnya berbingkai `garis` dan menebal saat disentuh. Empat kolom mulai 1280px, dua kolom di bawahnya, keterangan disembunyikan di bawah 640px. Bagiannya: **Uang saku** (bawaan; No rekening, Bank, A.n), **BPJS** (NIK, Nama (sesuai KTP/KK), Tanggal lahir, Nomor HP, Email; data yang ditarik petugas BPJS), **Identitas sertifikat** (NISN, Tanggal lahir), dan **Dokumen dan kontak** (Kartu pelajar, Kartu keluarga (KK), KTP, BPJS Ketenagakerjaan: Terverifikasi `sukses`, Menunggu `warn`, Ditolak `bahaya`, Belum `teks-lembut`; Alamat, Nomor HP ortu). Setiap tab memakai tabel `DataDiriRows` dua baris judul: No dan Nama setinggi dua baris, kelompok **Identitas dan tempat PKL** (Asal sekolah, Mulai, Selesai, Area workshop, Divisi), lalu kelompok kategori bergaris kiri. Pindah tab membawa saringan dan kembali ke halaman 1; Hapus semua tidak melepas tab. **Unduh Excel** mengunduh tab yang dibuka saja (`data-diri-pkl-{kategori}-…xlsx`); Excel BPJS menulis tanggal lahir DD-MM-YYYY dan HP diawali 08 seperti template BPJS klien. NIK dan rekening tersamar `•••• 1234` dari server; nilai lengkap di detail (Tampilkan) dan Excel. Isian kosong "–". Di HP satu kartu: nama, sekolah, periode, area dan divisi, lalu daftar label dan isi kolom kategori. Kolom kategori, di layar dan di Excel per kategori, hanya kolom sheet DATA DIRI PKL dengan nama yang sama (kesepakatan klien 2026-11-10).
- **Modal tidak menimpa sidebar** (koreksi klien 2026-11-10): mulai 1024px setiap `BaseDialog` berada di tengah area isi; `AppLayout` memberi `--lebar-sidebar` (16rem, 4.5rem bila sidebar diciutkan) dan dialog memakai `left` sebesar itu serta lebar maksimal layar − sidebar − 48px.
- **Login karyawan dan Pemetaan jabatan** (2026-11-13): bila login DBIS tersedia, isian pertama halaman Masuk berlabel "Email atau username karyawan" dengan petunjuk "Karyawan memakai username dan kata sandi DBIS" (tipe teks, tanpa huruf kapital otomatis); bila tidak, tetap "Email". Halaman **Pemetaan jabatan** (superadmin, grup Pengaturan, ikon `user--role`): form satu baris (Jabatan di DBIS, Role di E-PKL, tombol Tambah jabatan), lalu kartu Jabatan berisi satu baris per jabatan dengan chip warn `Belum diberi akses`, jumlah akun dan waktu terakhir mencoba masuk, pilihan role yang langsung tersimpan saat diganti, dan tombol `danger-soft` Hapus hanya untuk jabatan tanpa akun. Bila login DBIS belum tersedia tampil `InlineAlert` warn. Di menu Pengguna, akun karyawan menulis "Karyawan DBIS, <jabatan>" di bawah email, dan dialog Ubah akun menampilkan `InlineAlert` info tentang sumber datanya serta tombol Ikuti Pemetaan jabatan untuk akun yang rolenya diatur manual.
- **Detail peserta lebar** (permintaan klien 2026-11-10, supaya data terlihat tanpa menggulir): rute detail peserta memakai `meta.modalSize: 'wide'` (`BaseDialog` ukuran `wide`: seperti `xl`, lalu mengisi area isi sampai 1600px mulai 1536px). Susunan dua kolom kartu kiri mengikuti lebar modal lewat container query `@container/detail` (minimal 80rem), bukan lebar layar. Kepala detail: identitas (status, kode, nama, sekolah, dan satu baris keterangan impor bila data dari sheet, menggantikan kotak info) di kiri dan alur tahap dalam bingkai di kanan mulai 1280px. Kartu tindakan "Lengkapi data peserta" (Tandai data lengkap, Kirim tautan data diri baru) hanya untuk Menunggu Data. Bila isi modal minimal 80rem kartu kiri mengalir ke dua kolom (CSS columns): Lengkapi data peserta bila ada dan Data diri dan rekening di kolom pertama, Dokumen, Surat dan tindakan lanjut, Nurturing di kolom kedua; Penempatan dan Riwayat di kanan (26rem). Setiap kartu kiri adalah container sendiri; daftar data diri memakai label 9rem di samping isi mulai lebar kartu 24rem. Di 1920×1080 dan 1536×864 seluruh kartu data diri terlihat tanpa menggulir.
- **Minta lengkapi data** (2026-11-13): di kartu Data diri dan rekening, tombol `text` compact **Minta lengkapi data** di samping Ubah data diri untuk peserta Data Lengkap sampai Aktif; peserta Menunggu Data memakai tombol `secondary` dengan label sama di kartu Lengkapi data peserta (menggantikan Kirim tautan data diri baru). Hasilnya tampil di dialog **Tautan data diri**: `InlineAlert` sukses (dikirim ke WhatsApp/email) atau warn (tanpa kontak), daftar tujuan, lalu kolom tautan hanya-baca dengan tombol `secondary` **Salin tautan** dan catatan bahwa tautan lama batal. Form data diri publik dalam mode pembaruan memakai kalimat pembuka sendiri, dan bagian Identitas memuat NISN atau NIM serta NIK (opsional; NIK tersimpan disebut tersamar di petunjuknya). Kontak tanpa email menulis "Belum ada email yang tercatat".
- **Ubah data diri** (HRD, 2026-11-10): tombol sekunder di judul bagian "Data diri dan rekening" pada detail peserta membuka dialog `DataDiriDialog` (ukuran `lg`) berisi persis kolom sheet DATA DIRI PKL, dikelompokkan seperti sheet: **Data BPJS** (NIK, Nama (sesuai KTP/KK), Tanggal lahir, Nomor HP, Email) di kiri; **Uang saku** (No rekening, Bank, A.n), **Identitas sertifikat** (NISN), dan **Kontak darurat** (Alamat, Nomor HP ortu) di kanan; satu kolom di bawah 1024px. Hanya isian yang berubah yang dikirim; mengosongkan isian menghapus datanya. Galat tampil di isiannya. Detail yang dibuka dari Data Diri PKL (query `bagian=data-diri`) langsung menggulir ke bagian itu dan fokus berada di tombol Ubah data diri.
- **Keterangan** di detail peserta (bagian Penempatan dan periode, di bawah garis): teks catatan HRD atau "Belum ada…", tombol tonal **Tambah keterangan**/**Ubah keterangan** membuka `TextArea` (maks. 500 karakter) dengan Batal dan **Simpan keterangan**; kosong menghapus. Tidak butuh alasan; tercatat di riwayat. Rolling yang diterapkan dan perbantuan yang disetujui HRD menambah baris otomatis di bawah catatan HRD (2026-11-12); di riwayat, perubahannya tampil sebagai Penempatan atau tanggal diubah dan **Perbantuan disetujui**. Baris perubahan dalam satu catatan riwayat diurutkan tanggal, divisi, workshop, lalu kolom lain.
- **Riwayat perubahan** di detail peserta (permintaan pengguna 2026-11-12, supaya kolom kanan tidak memanjang jauh melewati kolom kiri): garis waktu dengan titik `teks-samar` dan garis `garis-kuat` yang menyambung antarcatatan. Tiap catatan: judul, perubahan "lama → baru" (nama kolom tidak diulang bila judul sudah menyebutnya, mis. Status diubah lalu "Siap Mulai → Aktif"; "menjadi" dibacakan pembaca layar), alasan berwarna `teks-lembut`, lalu pelaku dan waktu kecil. Empat catatan terbaru tampil; sisanya lewat tombol teks **Tampilkan n riwayat lebih lama** / **Sembunyikan riwayat lama** di kaki kartu (`aria-expanded`), dan lipatan kembali tertutup saat berpindah peserta.
- **Catat hasil nurturing** (dialog di detail nurturing, 2026-11-12): pilihan hasil Dikembalikan berketerangan "PKL peserta langsung diakhiri dan draft surat pengembalian dibuat." Bila dipilih, di bawah Catatan untuk instansi muncul peringatan `warn` bahwa menyimpan mengakhiri PKL peserta dan tidak bisa dibatalkan, beserta kalimat surat sesuai kategori laporan ("mengenai pelanggaran kedisiplinan yang dilakukan oleh siswa"; isian pelanggaran tambahan dihapus 2026-11-12 karena tabel surat hanya NAMA dan DIVISI). Dialog **Akhiri PKL** di detail peserta: jenis Dikembalikan karena pelanggaran dan Dikeluarkan menampilkan select **Jenis pelanggaran** (kategori nurturing) dengan petunjuk kalimat yang akan ditulis di surat; isian teks untuk Dikeluarkan berlabel Pelanggaran yang ditulis di surat (kolom Kategori Pelanggaran surat pemberhentian); tombol simpan menjadi `danger` **Simpan dan akhiri PKL**. Setelahnya kartu Tindak lanjut menyebut PKL diakhiri dan memberi tautan ke draft surat di menu Surat.
- **PKL Berjalan seperti spreadsheet klien** (permintaan klien 2026-11-10, menggantikan tampilan per angkatan): satu tabel datar tanpa kelompok, supaya HRD langsung melihat semua informasi kerja tanpa membuka angkatan atau detail. Kolom (koreksi klien 2026-11-11: sama dengan tab "PKL Berjalan 2026 (new)" di sheet, tanpa kolom Status): No, Nama (kode peserta di bawahnya, dan "N dokumen menunggu verifikasi" `warn` bila ada), Asal sekolah, Mulai magang, Selesai magang, Area workshop, Divisi, Keterangan (catatan HRD), Sertifikat (status penilaian akhir; "Belum Dinilai" `teks-lembut`), Jurusan, PIC (PIC dari sheet impor, atau PIC Divisi yang mengajukan kebutuhan; "–" bila tidak ada). Status disaring lewat tab di atas tabel. Bawaan urut tanggal mulai naik lalu nama, seperti sheet; kepala kolom Nama, Mulai, dan Selesai bisa ditekan untuk mengurutkan naik atau turun (`aria-sort`, query `urut`). Kolom Nama tetap terlihat saat digulir ke samping. Tanpa warna baris. Di HP satu kartu per peserta dengan isi yang sama. Pilihan 20, 50, atau 100 baris per halaman di kaki daftar, bawaan 100 (permintaan klien 2026-11-10); pilihan selain bawaan tersimpan di query `per`, dan berganti ukuran tetap membuka halaman yang memuat baris teratas sebelumnya. Daftar lain memakai pilihan yang sama dengan bawaannya sendiri (lihat susunan halaman daftar).
- **Seleksi pelamar per kuota** (bawaan; "Semua pelamar" untuk daftar datar, query `tampilan=semua`):
  - Satu kelompok per kuota yang bisa dilipat. Kepala kelompok dua baris: penempatan dan chip `warn` "N perlu diputuskan", lalu nomor kuota dan periode, dengan "Terisi X dari Y kursi" dan `SeatMeter` di kanan. Kuota penuh yang masih punya pelamar menunggu ditulis `warn` dan diberi peringatan di dalam kelompok.
  - Kuota dengan pelamar menunggu keputusan di atas, urut pelamar terlama menunggu. Kelompok pertama terbuka; pelamar dimuat saat kelompok dibuka, 20 per halaman di dalam kelompok.
  - Kotak centang hanya untuk Pengajuan Masuk dan Interview. `SelectionBar` muncul saat ada pilihan, berisi "Jadwalkan interview N" (hanya Pengajuan Masuk), "Tolak N", dan "Batal pilih". Pelamar yang gagal diproses ditulis di peringatan `warn` dalam kelompok.
- **Daftar berkelompok** memakai `GroupSection` (kepala berupa tombol selebar kartu dengan chevron, isi dimuat saat pertama dibuka lalu tetap terpasang) dan `ViewToggle` (pilihan tampilan sebaris dengan tab status, rata kanan bila turun baris; tampilan datar lewat query `tampilan=semua`). Kepala kelompok berisi angka yang menentukan langkah berikutnya, bukan ringkasan umum:
  - **Penilaian per divisi** (HRD/admin; akun Divisi tetap daftar biasa): jumlah per status (Menunggu Verifikasi ditebalkan), peserta yang terlambat dinilai Divisi (`warn`), dan "Sertifikat terbit X dari Y". Nilai Menunggu Verifikasi yang pesertanya sudah selesai bisa dicentang lalu "Verifikasi dan terbitkan N sertifikat" lewat dialog yang menyebut nama dan nilai akhir tiap peserta.
  - **Peserta divisi** (akun Divisi, menggantikan Data PKL di menunya): kelompok per tahap kerja, bukan status: Selesai dalam 30 hari dan Sedang PKL terbuka, lalu Akan masuk dan Sudah selesai atau berhenti. Kolom periode menyebut "Selesai N hari lagi" atau "Masuk N hari lagi". Detail (modal) hanya berisi data kerja dan "Tindakan Divisi": Nilai akhir (tombol utama hanya saat nilai sudah bisa diisi), Lihat absensi, Ajukan perpanjangan (langsung ke HRD), dan Usulkan rolling (membuka formulir rolling dengan peserta terpilih, query `usul`).
- **Asal surat** (keputusan pengguna, 2026-11-05): setiap jenis surat punya satu asal, jadi halaman Surat memakai deret filter Asal surat dengan jumlahnya (Pendaftaran, Perpanjangan, Pengembalian peserta, Detail peserta, Permohonan HRD) menggantikan dropdown Jenis surat. Mulai 768px deret ini turun baris supaya semua asal langsung terlihat; di bawahnya digeser seperti tab lain supaya daftar tidak terdorong. Setiap baris juga menyebut asalnya, dan surat dari pendaftaran menyertakan nomor registrasinya. Sejak penataan `ListToolbar` (2026-11-10) saringan ini sempat menjadi dropdown "Semua asal surat"; atas permintaan pengguna 2026-11-12 kembali menjadi deretan tombol pilih (`chipItem`, `aria-pressed`) di bawah toolbar: **Semua jenis** lalu jenis surat berlabel sama dengan judul baris (Balasan, Perpanjangan, Pengembalian, Pengembalian (pelanggaran), Pemberhentian, Keterangan PKL, Permohonan) beserta jumlahnya. Mulai 768px tombolnya turun baris, di HP digeser ke samping.
- **Urutan Surat** (keputusan pengguna, 2026-11-05): Draft di atas, lalu Disetujui, lalu Terkirim, dan terbaru lebih dulu di tiap status, supaya surat yang perlu ditindak langsung terlihat di halaman pertama.
- **Cetak ulang draft** (2026-11-13): surat Draft di halaman Surat dan di kartu Surat detail peserta punya tombol `secondary` **Cetak ulang** di samping Setujui, dengan tooltip yang menyebut sumber datanya. Hasilnya diberitahukan lewat toast "Surat dicetak ulang dari data terbaru."; penolakan server tampil di peringatan halaman seperti aksi surat lain.
- **Aksi massal tanpa kelompok** di Surat: kotak centang di kiri baris (sebelum nomor) untuk Draft dan Disetujui, bilah "Pilih semua" di atas daftar, lalu "Setujui dan kirim N surat" lewat dialog konfirmasi berisi nomor surat. Surat yang gagal dikirim ditulis di peringatan `warn`.
- **Sebelumnya/Berikutnya di modal detail** (`DetailOutlet`, berlaku di semua halaman yang membuka detail sebagai modal): "N dari M" dan dua tombol ikon chevron berlabel di kepala modal, di kiri tombol tutup, supaya tetap terlihat saat isi detail digulir. Urutannya diambil dari tautan detail yang terlihat di daftar di belakang modal (filter, halaman, dan kelompok yang terbuka), jadi tidak perlu kode di halaman daftar. Pindah memakai `replace` sehingga menutup modal tetap kembali ke daftar.
- Kolom tabel dipilih dari keputusan yang diambil di tabel itu. Contoh Master List Pengajuan: status dan tanggal masuk diletakkan di awal, karena HRD memilih pelamar mana yang diproses lebih dulu.

### Halaman beranda per peran

Bukan deretan kartu angka. Beranda menjawab satu pertanyaan: **apa yang menunggu saya?**

- HRD: antrean pengajuan Diajukan, pelamar yang perlu dijadwalkan interview, dokumen yang menunggu verifikasi, laporan nurturing yang menunggu dijadwalkan (yang terlama di atas), MOU hampir habis, notifikasi gagal. Setiap baris langsung bisa dibuka.
- Divisi: pengajuan yang Perlu Revisi, peserta yang akan selesai dalam 14 hari, perpanjangan yang menunggu persetujuan, peserta menunggu nilai akhir, dan nilai yang perlu diperbaiki. Di atas antrean ada pita ringkasan seperti HRD (keputusan pengguna, 2026-11-05) berisi tiga angka divisinya: Sedang PKL, Akan masuk, dan Kebutuhan berjalan. Pita ini tetap tampil saat antrean kosong, karena Divisi perlu melihat keadaan divisinya walau tidak ada tugas. Angkanya memakai hitungan dari daftar yang dituju, dan kartu Akan masuk membuka kelompok itu di Peserta divisi (`tahap=akan_masuk`).
- HRD juga: nilai akhir menunggu verifikasi dan MOU dari instansi menunggu validasi. Halaman Monitoring punya kartu Penilaian dan sertifikat (belum dinilai, menunggu verifikasi, perlu perbaikan, siap diunduh).
- Pemohon (instansi): tidak punya beranda antrean; berandanya halaman Pengajuan PKL berisi semua pengajuan instansinya. Akun yang belum menautkan instansi selalu diarahkan ke halaman Identitas instansi.

Semua angka berasal dari data asli. Jika antrean kosong, tampilkan kalimat yang menjelaskan artinya (lihat bagian 7).
- **Jalur mahasiswa** (keputusan klien 2026-11-11):
  - **Pilih jenis akun** (`/jenis-akun`): akun Google baru tanpa instansi diarahkan ke sini sebelum halaman lain. Dua kartu berdampingan mulai 768px (bertumpuk di HP): Sekolah atau kampus (tombol `secondary` ke Identitas instansi) dan Mahasiswa (tombol `primary` Lanjut sebagai mahasiswa). Pilihan membawa `redirect` tujuan semula.
  - **Profil mahasiswa** (`/profil-mahasiswa`): kartu formulir selebar `max-w-3xl` dengan tiga bagian bergaris pemisah: Data diri (nama, email akun terkunci, HP), Kampus dan studi (nama kampus dengan saran `InstitutionNameInput`; kampus dari saran menampilkan alamatnya di bawah isian, kampus manual memunculkan jenis, alamat, kota, provinsi; NIM, program studi, jenjang, semester, IPK opsional), dan Berkas lamaran (CV dan KTM wajib, transkrip dan portofolio opsional, centang pernyataan mahasiswa aktif). Mahasiswa tanpa profil diarahkan ke sini sebelum halaman lain.
  - **Lamar magang** (`StudentApplicationDialog`, ukuran `lg`): kotak `permukaan-2` "Dari profil Anda" (nama, NIM, prodi, jenjang, semester, kampus, berkas yang ikut, tautan Ubah profil), lalu surat pengantar kampus (wajib), jenis magang (radio), periode mulai dan selesai (bawaan periode lowongan), motivasi opsional. Profil belum lengkap menampilkan pesan kosong dengan tombol Lengkapi profil.
  - **Lamaran saya** (`/lamaran-saya`, beranda mahasiswa): satu kartu per lamaran (perusahaan, penempatan sebagai judul, nomor registrasi, chip status seleksi atau status peserta setelah diterima), daftar jenis magang, periode, tanggal kirim, kode peserta; kotak `info` jadwal interview dengan tautan, `bahaya` alasan ditolak, `warn` kampus belum ber-MOU; tombol Unduh sertifikat bila sudah terbit.
  - Menu mahasiswa: Lamaran saya, Cari lowongan, Profil (bilah bawah HP: Lamaran, Lowongan, Profil). Cari lowongan memakai halaman lowongan aplikasi tanpa tab Pengajuan PKL, berjudul Cari lowongan, hanya kuota bersasaran mahasiswa atau semua; tombol kartu **Lamar**. Kartu lowongan menampilkan baris "Untuk" bila kuota bukan untuk semua. Detail lowongan untuk tamu menampilkan pilihan jalur Sekolah/kampus dan Mahasiswa di kartu Cara mendaftar bila keduanya terbuka.
  - Form kebutuhan Divisi punya pilihan **Peserta yang dicari** (SMK/SMA dan mahasiswa, SMK/SMA sederajat, Mahasiswa), tampil di detail kebutuhan. Detail pelamar HRD untuk lamaran mahasiswa memberi label Surat pengantar kampus dan menambah Studi, Jenis magang, Periode diminta, Berkas (CV, KTM, transkrip), Portofolio, dan Motivasi.
- Detail kebutuhan PKL (HRD, 2026-11-11, alur umum tahap 2 dan 3): dialog Setujui membatasi Jumlah yang disahkan pada usulan Divisi (`max`, petunjuk "Diajukan N peserta. Boleh dikurangi, tidak bisa melebihi usulan."; server juga menolak). Kuota Dibuka punya tombol **Tutup pendaftaran** (`danger-soft`) setelah Lihat di portal lowongan. Dialognya menyebut dampak (tidak tampil di portal, status Terpenuhi, "Sudah diterima X dari N peserta"), peringatan `warn` bila ada pelamar yang belum diputuskan, Alasan wajib, dan tombol `danger`. Setelah ditutup, kotak info "Pendaftaran ditutup HRD" menyebut siapa, kapan, jumlah diterima, dan alasan; tahap terakhir di alur berlabel Ditutup HRD.
- Form kebutuhan PKL (Divisi): bagian Penempatan menulis divisi dari akun ("Divisi **Produksi**, sesuai akun Anda."). Workshop terisi dari akun PIC bila ada, dengan petunjuk "Terisi WS Perakitan sesuai akun Anda. Ganti bila …"; PIC masih bisa memilih workshop lain atau Semua workshop. Kelak keduanya diisi dari data karyawan DBIS.
- Form pengguna (admin): Nomor HP (opsional) untuk pemberitahuan WhatsApp, hanya menerima nomor HP Indonesia. Untuk peran Divisi, setelah divisi dipilih muncul **Workshop (opsional)** berisi workshop divisi itu dan "Tidak terikat workshop". Mengganti divisi melepas workshop yang tidak cocok. Kolom penempatan di daftar pengguna menulis "Produksi, WS Perakitan".
- Hapus akun (admin, 2026-11-11): tombol **Hapus akun** (`danger-soft`) di kiri bawah dialog Ubah akun (di HP paling bawah, di bawah Batal), tidak tampil untuk akun sendiri. Tombol membuka dialog kecil **Hapus akun permanen** yang menyebut email akun, akibatnya (data pribadi hilang, masuk lagi dengan Google berarti mulai dari awal), dan batasnya (akun berdata PKL hanya bisa dinonaktifkan), dengan tombol `danger` **Hapus permanen**. Penolakan server tampil sebagai `InlineAlert` bahaya di dialog itu, berisi jenis data yang membuat akun tidak bisa dihapus dan saran menonaktifkan.
- Detail pelamar (HRD, 2026-11-11): kartu **Data pelamar** (NISN/NIM, kontak, dan untuk mahasiswa: studi, jenis magang, periode diminta, berkas, portofolio, motivasi) ada di kolom utama setelah Tahap seleksi, supaya label tampil di samping isi. Kolom kanan 24rem hanya berisi **Data pengajuan** (kuota, pengajuan, pemohon, surat) dan menempel di atas saat kolom kiri digulir mulai 1280px. Setiap nilai menulis nama dulu, lalu nomor dokumen dan tanggal sebagai baris kecil di bawahnya. Email dan nomor HP di baris sendiri, dan email boleh patah di mana saja tanpa memotong kata lain. Pemohon hanya tampil untuk pengajuan sekolah/kampus. Bila label menumpuk di atas isi (kartu < 448px), jarak antarpasangan 12px dan jarak label ke isinya 4px.
- MOU setelah bergabung (keputusan klien 2026-11-11): Detail pelamar menandai instansi tanpa MOU aktif dengan `InlineAlert` warn "Pelamar tetap bisa diterima...", dan dialog Terima pelamar mengulanginya sebagai peringatan, bukan galat. Monitoring punya kartu **Peserta tanpa MOU instansi** di bawah MOU berakhir: satu baris per instansi (nama, "N peserta berjalan" berwarna warn), urut peserta terbanyak, 10 teratas, tautan ke detail sekolah.
- Di bawah 768px pita ringkasan tidak menampilkan keterangan kecil tiap angka, dan kartu Divisi menjadi baris label dan angka, supaya antrean terlihat di layar pertama.
- Antrean beranda tersusun dua kolom mulai 1280px. Kalimat pembuka menjumlahkan isi antrean ("Ada 17 hal yang perlu Anda tangani di 9 antrean di bawah.").
- Kartu antrean (`QueueCard`):
  - Kepala berwarna menurut makna antreannya, memakai pasangan warna status (warna.md bagian 3): `warn` untuk yang menunggu tindakan, `info` untuk yang sedang berjalan (Tahap interview, Disetujui kuota belum dibuka, Peserta selesai dalam 14 hari), `bahaya` untuk Pesan keluar gagal, dan netral `permukaan-2` untuk Draft. Selama memuat atau gagal, kepala netral.
  - Kepala berisi ikon menu tujuan antrean (sama dengan sidebar) di kotak `permukaan`, judul, dan jumlah besar `text-3xl` berwarna status. Jumlah dibacakan pembaca layar lewat judul.
  - Isi berupa baris yang bisa dibuka; kaki menempel di dasar kartu berisi "5 dari 12 ditampilkan" (bila ada sisa) dan tautan ke daftar lengkap.
  - Kartu sebaris sama tinggi, sehingga tautan di kaki sejajar.
  - **Antrean kosong tidak ditampilkan** (keputusan pengguna 2026-11-03: beranda hanya berisi yang perlu ditangani).
    - Daftar baru muncul setelah semua antrean selesai dimuat ("Memuat antrean…" sebelumnya), supaya kartu tidak muncul lalu hilang. Antrean yang gagal dimuat tetap tampil dengan Coba lagi.
    - Bila semua kosong, beranda menampilkan satu kartu `sukses-latar` "Semua beres" dan kalimat pembuka tidak mengulanginya.
  - Antrean per peran:
    - HRD/admin (14): perpanjangan menunggu HRD, pelamar baru, tahap interview, dokumen menunggu verifikasi, data lengkap belum diundang pembekalan, kebutuhan menunggu review, disetujui belum dibuka, nilai akhir menunggu verifikasi, rolling/perbantuan menunggu HRD, rekap absensi belum divalidasi (tiga periode terakhir), MOU dari instansi menunggu validasi, pesan instansi menunggu balasan, MOU berakhir dalam 90 hari, dan pesan keluar gagal.
    - Divisi (7): perpanjangan menunggu persetujuan, rolling/perbantuan menunggu persetujuan divisinya, peserta selesai dalam 14 hari, peserta menunggu nilai akhir, nilai perlu diperbaiki, kebutuhan perlu revisi, dan draft belum diajukan.
    - Pemohon tetap tanpa beranda antrean (berandanya Pengajuan PKL).
- Pengajuan PKL untuk pemohon: satu menu dengan dua tab (`ApplicationTabs`), yaitu **Pengajuan** dan **Lowongan dibuka** (keputusan pengguna, 2026-11-04). Tab berupa tautan, jadi tiap tab punya alamat dan filternya sendiri. Tab Pengajuan berisi tabel pengajuan instansi mulai 768px dan kartu di HP (nomor baris, nomor registrasi, penempatan, jumlah siswa, status siswa, serta tanggal dengan nama pengaju di bawahnya), dibagi oleh semua akun dari instansi yang sama. Tab Lowongan dibuka berisi kartu lowongan dengan tombol Daftar; setelah pengajuan terkirim, instansi dibawa ke tab Pengajuan supaya pengajuan barunya langsung terlihat.
- **Penilaian dan sertifikat** (`/penilaian`, Divisi dan HRD):
  - Daftar memakai tab status, tabel bernomor, dan kolom nilai akhir.
  - Detail berupa modal dua kolom (3:2):
    - Kiri: form nilai per aspek (angka 0–100 rata kanan di kolom 128px), kotak rata-rata yang langsung terhitung, catatan, lalu "Kirim ke HRD". Bagi HRD, bagian ini menjadi daftar aspek dengan batang nilai.
    - Kanan: verifikasi dan sertifikat. Tombol "Verifikasi dan terbitkan sertifikat" nonaktif sampai PKL selesai; ada juga "Kembalikan ke Divisi" (dialog alasan) dan Unduh sertifikat.
  - Halaman status siswa menampilkan kartu `sukses-latar` "Sertifikat PKL siap diunduh" dengan tautan unduh PDF.
  - Form nilai (template daftar nilai klien): dua `fieldset`, **Kompetensi/sub kompetensi** (legend menyebut kompetensi keahlian) dan **Unsur kepribadian**, masing-masing dengan baris rata-rata; kotak "Nilai akhir (rata-rata kedua kelompok)". Tampilan nilai untuk HRD mengikuti dua kelompok yang sama.
  - Sertifikat PDF mengikuti template klien (lihat `docs/api.md`): depan dengan hiasan dua lengkung tipis dan bingkai kiri berwarna aksen lembut, belakang berupa dua tabel bergaris. Aksen biru `#1A9BD7` untuk DTECH (warna template klien), merah anggur `#A31D35` untuk BMI.
  - Kompetensi per divisi (review klien butir 11; sejak 2026-11-10 akun Divisi ikut mengatur divisinya sendiri): tombol **Kompetensi penilaian** di toolbar Penilaian membuka dialog. Disederhanakan 2026-11-10 atas permintaan klien: dialog satu kolom (ukuran `md`, lembar bawah di HP). HRD/admin memilih divisi (`FilterCombobox`); Divisi langsung melihat divisinya dan judul dialog menyebut namanya. Satu kalimat keterangan, lalu tab (pola WAI-ARIA, panah kiri/kanan, Home, End): **Divisi {nama}** dan satu tab per workshop. Tab divisi berisi **Judul di sertifikat** (opsional, kosong = nama divisi; nama divisi disebut di keterangan, bukan placeholder) dan **Kompetensi yang dinilai**. Daftar selalu terisi kompetensi yang berlaku: divisi tanpa daftar sendiri langsung menampilkan kompetensi umum, dan bila disimpan tanpa diubah divisi itu tetap ikut kompetensi umum. Tab workshop berisi centang **Sama dengan divisi {nama}** (tercentang bila workshop belum punya daftar dan judul sendiri) yang menampilkan daftar divisi bernomor; dilepas, muncul judul dan daftar workshop yang diisi dari daftar divisi. Daftar (`AspectListEditor`) bernomor, satu isian per baris dengan tombol ikon naikkan, turunkan, dan hapus (44px, 36px mulai 1024px, berlabel nama kompetensinya; di bawah 640px tombolnya turun ke baris kedua), penghitung "n dari 12" di samping judul daftar, dan tombol teks **Tambah kompetensi**. Nama kembar ditandai `bahaya` di barisnya ("Sama dengan nomor N."). Simpan ditolak bila daftar kosong, nama kembar, atau nama kurang dari 2 huruf, dan tab yang bermasalah dibuka. Koreksi HRD saat finalisasi (2026-11-10): di bagian Verifikasi dan sertifikat, nilai yang menunggu verifikasi punya tombol sekunder **Koreksi nilai** di antara Verifikasi dan Kembalikan ke Divisi. Ringkasan nilai berganti menjadi form koreksi (`EvaluationCorrectionForm`): kompetensi keahlian, baris kompetensi bernomor (nama, nilai 6rem rata kanan, tombol naikkan/turunkan/hapus; di HP tombolnya turun ke baris kedua), Tambah kompetensi, nilai unsur kepribadian (nama tetap), nilai akhir yang dihitung ulang, lalu Batal dan **Simpan koreksi**. Galat per baris tampil setelah mencoba menyimpan. Selama koreksi terbuka, tombol Verifikasi nonaktif dengan keterangan dan Kembalikan ke Divisi nonaktif. Riwayat menyebut "Dikoreksi HRD" beserta nama dan waktunya; ringkasan nilai menyebut kompetensi keahlian yang tersimpan. Form nilai Divisi menyebut asal kompetensinya (workshop, divisi, atau umum) di bawah judul Nilai akhir dengan tombol teks **Atur kompetensi** yang membuka dialog yang sama; setelah disimpan, form memuat kompetensi baru dan nilai yang sudah diketik untuk nama yang sama tetap terisi. Predikat tampil di samping nilai akhir.
- **Rekap absensi** (`/absensi`, HRD dan Divisi):
  - Kontrol: pemilih periode cut-off (tombol sebelum/sesudah dan select "Cut-off November 2026"), filter divisi (HRD), dan pencarian.
  - Status validasi tampil sebagai pita berwarna: `sukses-latar` bila sudah divalidasi (dengan "Validasi ulang"), `warn-latar` bila periode sudah berakhir dan belum divalidasi (dengan tombol Validasi).
  - Tabel mendatar digulir di dalam wadahnya (`relative min-w-0 overflow-x-auto`, supaya halaman tidak ikut bergeser).
    - Kolom No dan Nama menempel di kiri, lalu asal sekolah, masuk, dan selesai. Di bawah 768px kolom No tidak tampil dan Nama selebar 144px, supaya tanggal tidak tertutup kolom yang menempel; keterangan kode dilipat di balik tombol Lihat keterangan kode.
    - Satu kolom 36px per tanggal (angka dan hari); sel kode berupa huruf di atas latar warna status (H, T, PA, S, I, K, A; Minggu `permukaan-2`), dengan keterangan kode di atas tabel dan teks pembaca layar per sel.
    - Kolom terakhir: Worktime, Lost time, dan Total dalam jam satu desimal.
  - Nama peserta membuka modal Absensi peserta (komponen yang sama dengan Monitoring siswa).
  - Akun instansi tidak punya menu ini (keputusan pengguna, 2026-11-04): absensi siswanya ada di Monitoring siswa, dan alamat lama `/absensi` dialihkan ke sana.
  - Kalender di Monitoring siswa dan Absensi peserta: Sabtu hari kerja, hanya Minggu yang libur. Kotak rekap: Kehadiran, Hadir tepat waktu, Terlambat/pulang awal, Izin/sakit/kegiatan, Alfa, dan Worktime (terjadwal − lost time).
- **Rolling dan perbantuan** (`/rolling`, Divisi dan HRD):
  - Daftar memakai tab status, filter jenis, dan tabel bernomor. Penanda "Menunggu Anda" muncul pada usulan yang perlu tindakan akun ini.
  - Dialog pengajuan: pilihan Rolling atau Perbantuan dengan penjelasan siapa yang menyetujui, peserta (daftar sesuai jenis), divisi tujuan (perbantuan oleh Divisi otomatis ke divisinya), workshop, tanggal efektif atau rentang perbantuan, dan alasan.
  - Detail berupa modal dengan Jejak Tahap tiga langkah (Diajukan, Disetujui divisi tertuju, Disetujui HRD), isi usulan, dan tombol Setujui/Tolak sesuai langkah.
- **Pengaturan sistem** (`/pengaturan`, admin), dua tab:
  - Parameter: dikelompokkan (Periode cut-off, Pengingat, Penilaian dan sertifikat, Dokumen dan unggahan, Kuota dan data, Masa berlaku tautan, Surat dan perusahaan). Setiap baris berisi label, deskripsi, waktu diubah, editor sesuai bentuk nilai, dan tombol Simpan yang aktif bila ada perubahan.
  - Template surat: perihal dan isi per jenis, dengan daftar variabel; disimpan sebagai versi baru.
- **MOU di Identitas instansi** (`InstitutionMouSection`), kartu di bawah ringkasan instansi:
  - Status teratas, satu InlineAlert: Menunggu pemeriksaan HRD (`warn`, dengan nomor dan masa berlaku), MOU ditolak HRD (`bahaya`, dengan alasan dan ajakan unggah ulang), MOU aktif (`sukses`, berlaku sampai), atau Belum ada MOU (`info`).
  - Form unggah: file MOU yang sudah ditandatangani, nomor (huruf mono, "tulis persis seperti di dokumen"), berlaku mulai dan sampai (berdampingan mulai 640px), dan tombol Kirim ke HRD.
  - Form disembunyikan selama MOU menunggu pemeriksaan. Bila MOU aktif, form ada di balik tombol "Unggah MOU perpanjangan".
  - Riwayat MOU: chip status (draft unggahan instansi tampil "Menunggu Validasi"), nomor, masa berlaku, pengunggah dan pemeriksa, alasan penolakan, dan tautan unduh file.
- **Pemeriksaan MOU oleh HRD** (detail sekolah):
  - MOU unggahan instansi diberi keterangan "Diunggah: Instansi, oleh …" dan chip Menunggu Validasi, dengan tombol Validasi MOU, Betulkan data, dan Tolak.
  - Tolak membuka dialog kecil dengan alasan wajib yang dikirim ke instansi. MOU ditolak menampilkan pemeriksa dan alasannya, tanpa tombol aksi.
  - Daftar sekolah memakai status ringkas `menunggu_validasi`.
  - Beranda HRD punya antrean "MOU dari instansi menunggu validasi" (`warn`).
- **Chat instansi dengan HRD**, seperti aplikasi chat pada umumnya (permintaan pengguna 2026-11-03), sehingga berbeda dari pola halaman daftar dan modal detail:
  - Di bawah 768px chat selebar layar tanpa bingkai kartu, dan tingginya mengikuti keyboard lewat `dvh` serta `interactive-widget=resizes-content` di `index.html`, supaya kolom ketik tidak tertutup.
  - Instansi: menu terakhir **Chat HRD** (`/pesan-hrd`) langsung membuka satu chat dengan HRD dalam kartu setinggi layar (dikurangi bilah atas dan jarak `main`, lebar maksimal 1024px). Tanpa daftar, formulir, topik, atau subjek. Kepala berisi "HRD" dan keterangan bahwa semua akun instansi melihat chat ini. Chat kosong berisi ajakan menulis.
  - HRD: menu **Pesan instansi** (`/pesan-instansi`, kelompok Mitra sekolah). Dua panel yang menggulir isinya sendiri: daftar instansi 384px di kiri dan chat terbuka di kanan (rute anak `/pesan-instansi/:id`, bukan modal). Di bawah 1024px hanya satu panel tampil, dan kembali ke daftar lewat tombol Kembali di bilah atas. Panel kanan tanpa chat berisi ikon chat dan penjelasan singkat.
  - Daftar instansi: pencarian nama instansi dan tombol filter (Semua, Perlu dibalas, Ditangani) dengan jumlahnya. Tanpa nomor baris. Satu baris per instansi berisi avatar inisial, nama instansi, waktu pesan terakhir (jam untuk hari ini, "Kemarin", lalu tanggal), dan cuplikan pesan terakhir dengan pengirimnya. Chat yang perlu dibalas ditebalkan dengan titik `primer`; yang terbuka berlatar `primer-lembut`.
  - Kepala chat HRD: nama instansi (tautan ke detail sekolah). Tombol Tandai ditangani dihapus 2026-11-13: chat yang dibuka HRD langsung ditangani, dan di bawah pesan terakhir tampil catatan kecil "Dibaca oleh <nama HRD> pada <waktu>". Instansi melihat catatan yang sama dengan "(HRD)" di belakang nama, supaya tahu pesannya sudah dibaca walau belum dibalas. Catatan hilang saat HRD membalas atau instansi mengirim pesan baru. Pesan dikelompokkan per hari dengan label tengah (Hari ini, Kemarin, tanggal panjang).
  - Gelembung: pihak akun ini di kanan berlatar `primer` dengan teks `di-primer`, pihak lain di kiri berlatar `permukaan` bergaris. Lebar maksimal 85% (70% mulai 768px), sudut 16px dengan sudut 6px di sisi penulis pada pesan pertama tiap rangkaian. Nama penulis ditulis di awal rangkaian kecuali pesan sendiri (satu pihak bisa terdiri dari beberapa akun), dan jam di kanan bawah. Di sebelah jam, setiap pesan pihak akun ini memakai ikon Carbon 16px berwarna sama dengan jam: `checkmark` (satu centang) untuk Terkirim dan `checkmark--double` (dua centang) untuk Terbaca, jadi bedanya bentuk, bukan warna. Teks statusnya ada di `aria-label` dan tooltip.
  - **Pemberitahuan pesan masuk** (`useChatNotifications`, dipasang di `AppLayout`, untuk HRD, admin termasuk superadmin, dan instansi). Admin menghitung sendiri lewat `admin_read_at`, jadi penandanya hilang saat admin membuka chat, tanpa mengubah milik HRD atau centang instansi. Angkanya menghitung pengirim, bukan pesan (keputusan pengguna, 2026-11-04): dua instansi dengan sepuluh pesan tetap 2, dan bagi instansi paling banyak 1. Toast "Pesan baru dari …" berisi cuplikan pesan dan Buka chat, hilang sendiri setelah 10 detik, dan pesan beruntun dari chat yang sama memperbarui satu toast. Toast tidak muncul bila chat itu sedang terbuka, saat halaman baru dibuka, atau saat hanya ada tanda baca.
  - **Lampiran:** tombol ikon `attachment` 44px di kiri kolom ketik; file juga bisa diseret ke chat (tampil petunjuk "Lepas file untuk melampirkan") atau ditempel dari clipboard. Paling banyak lima file sekali kirim, tampil di atas kolom ketik dan bisa dibatalkan; masing-masing menjadi satu pesan, dengan keterangan ikut file pertama. File yang gagal tetap menunggu bersama pesan galatnya, dan berpindah instansi membuang file yang menunggu supaya tidak terkirim ke instansi yang salah. Di gelembung, gambar tampil sebagai pratinjau setinggi maksimal 288px yang membesar di dialog dengan Unduh; PDF tampil sebagai kartu yang membuka modal berisi penampil PDF bawaan browser dengan tombol Unduh; browser tanpa penampil mendapat penjelasan dan Unduh. Word dan Excel tampil sebagai kartu yang langsung mengunduh. Daftar instansi dan toast menulis "Mengirim gambar" atau "Mengirim nama-file" bila pesannya tanpa teks.
  - **Sedang mengetik** (keputusan pengguna, 2026-11-04): gelembung di bawah pesan terakhir, di sisi kiri, berisi nama pengetik dan tiga titik bergerak; dua pengetik digabung dalam satu gelembung. Nama perlu karena satu pihak bisa terdiri dari beberapa akun. Hanya pihak lawan bicara yang melihatnya, bukan rekan satu pihak. Gelembung hilang saat pesannya tiba, saat teks dihapus, atau 6 detik tanpa sinyal, dan chat tetap di bawah bila pengguna sedang di bawah. Pembaca layar mendengar "sedang mengetik".
  - **Emoji:** tombol ikon `face--satisfied` 44px di dalam kolom ketik, sebelah kiri (keputusan pengguna, 2026-11-04). Panel 288px berisi emoji pilihan dalam kelompok Wajah, Gestur, dan Simbol, enam kolom dengan kotak 44px, dan tiap emoji punya nama Bahasa Indonesia untuk pembaca layar. Panel tetap terbuka setelah emoji dipilih, supaya beberapa emoji bisa dipilih berurutan; panel tertutup oleh Escape, klik di luar, tombol yang sama, atau mengirim pesan. Emoji masuk di posisi kursor dan menggantikan teks yang dipilih. Dengan kursor, fokus tetap di kolom ketik; dengan keyboard, panah berpindah antaremoji dan Enter memilih. Di bawah 360px kolom ketik mendapat barisnya sendiri.
  - **Kamera:** tombol ikon `camera` 44px di sebelah Lampirkan, di kedua sisi chat, untuk memfoto dokumen dan mengirimnya (keputusan pengguna, 2026-11-04; saat ini hanya foto). Layar sentuh membuka aplikasi kamera bawaan lewat `input capture`, karena lebih tajam dan fokusnya lebih baik. Perangkat lain membuka `CameraDialog`: tampilan kamera, Ambil foto, lalu Periksa foto dengan Ulangi dan Gunakan foto. Kamera belakang diutamakan, tanpa mikrofon, dan kamera mati begitu dialog tertutup. Bila kamera gagal terbuka, dialog menjelaskan sebabnya dan menawarkan Coba lagi serta Pilih file. Foto masuk ke file yang menunggu seperti lampiran lain, jadi bisa diberi keterangan atau dibatalkan sebelum terkirim. Sebelum dikirim foto dikecilkan menjadi JPEG dengan sisi terpanjang 2.000px, karena foto HP sering melebihi batas unggahan.
  - **Hapus pesan:** tombol ikon `trash-can` di samping pesan milik akun ini. Dengan kursor tampil saat pesan disentuh kursor atau difokus lewat Tab (32px); di layar sentuh selalu terlihat (44px) karena tidak ada hover. Dialog konfirmasinya cukup satu kalimat, Yakin ingin menghapus pesan ini? (keputusan pengguna, 2026-11-04). Yang tersisa adalah gelembung netral `permukaan-2` bertuliskan Pesan dihapus dengan huruf miring dan jam, tanpa centang, sama untuk kedua pihak. Cuplikan daftar chat dan antrean beranda ikut menulis Pesan dihapus, dan toast pesan itu ditarik dari layar penerima. Sesudah menghapus, fokus pindah ke kolom ketik, kecuali di layar sentuh supaya keyboard tidak muncul tiba-tiba.
  - Kolom ketik di bawah: textarea satu baris yang tumbuh sampai 160px dan tombol Kirim berikon 44px. Dengan keyboard fisik Enter mengirim dan Shift+Enter baris baru; di layar sentuh Enter tetap baris baru. Chat turun ke pesan terbaru saat dibuka dan setelah mengirim. Pesan baru, centang, dan daftar instansi diperbarui langsung lewat SSE selama tab terlihat; tab di latar belakang menyusul saat terlihat lagi.
- **Monitoring siswa (instansi)**, `/monitoring-siswa`, menu kedua akun pemohon:
  - Daftar: tab Sedang PKL / Selesai dengan jumlah, pencarian nama atau kode, lalu grid kartu (satu kolom di HP, dua mulai 768px, tiga mulai 1280px). Kartu berisi nama, kode peserta, penempatan, periode, dan batang kemajuan "Hari ke-76 dari 86" (`primer`; `sukses` bila selesai). Seluruh kartu adalah tautan ke detail. Sejak 2026-11-12 tab menjadi **Sedang PKL / Selesai / Berhenti / Semua**, dan kartu memuat lencana status di kanan nama. Siswa yang dikembalikan atau mengundurkan diri ditandai batang `bahaya` sampai hari berhentinya, dengan baris `bahaya` berisi cara berhenti dan tanggalnya, misalnya "Dikembalikan karena pelanggaran kedisiplinan, 12 Nov 2026", "Dikeluarkan dari PKL karena pelanggaran absensi, …", "Dikembalikan, ditarik instansi, …", atau "Berhenti 2 Nov 2026" untuk mengundurkan diri, karena lencana sudah menyebutnya. Alasan bebas dari HRD tidak ditampilkan.
  - Detail (`/monitoring-siswa/:id?bulan=YYYY-MM`):
    - Kepala: nama, chip status, kode, penempatan, periode, dan batang kemajuan. Siswa yang berhenti: baris `bahaya` dengan cara berhenti dan tanggalnya, lalu "Hari ke-41 dari 181" (hari terakhir). Pilihan bulan tidak melewati bulan berhenti.
    - Pemilih bulan: tombol sebelum/sesudah 44px dan select bulan dalam periode, dengan baris sumber "Sumber: DBIS, diambil … Data ini tidak disimpan di E-PKL."
    - Enam kotak rekap: Kehadiran %, Hadir tepat waktu, Terlambat, Tidak hadir, Izin/sakit/cuti, dan Lost time. Angka berwarna teks status, tanpa latar.
    - Di bawahnya dua kolom mulai 1280px (3:2). Kiri: Kalender kehadiran dan Absensi harian. Kanan: Penilaian dan Izin dan sakit.
  - Kalender kehadiran:
    - Tabel bulan dengan minggu mulai Senin. Sel hari berlatar pasangan warna status (hadir `sukses`, terlambat `warn`, tidak hadir `bahaya`, izin/sakit/cuti `info`) dan selalu memuat singkatan teks (Hadir, Telat, Absen, Izin, Sakit, Cuti), jadi warna bukan satu-satunya penanda.
    - Akhir pekan `permukaan-2`; hari ini diberi cincin `tautan`. Setiap tanggal berupa tombol; tanggal terpilih diberi cincin `teks` 3px.
    - Setiap sel punya teks pembaca layar lengkap ("Senin, 3 November: Terlambat, masuk 08.25, pulang 16.10").
    - Keterangan warna di bawah tabel.
  - Absensi harian (keputusan pengguna, 2026-11-05): kalender sudah menunjukkan status semua hari, jadi kartu ini hanya berisi rincian satu hari yang ditekan: tanggal, status, jam masuk, jam pulang, dan lost time. Tanggal tanpa catatan menjelaskan sebabnya. Sebelum ada yang ditekan, kartu berisi petunjuk. Menekan tanggal yang sama menutupnya, dan pilihan dilepas saat bulan atau siswa berganti. Saat tanggal ditekan, kartu dibawa ke layar seperlunya, karena bisa berada di bawah batas modal. Kartu rekap di atasnya juga bisa ditekan (keputusan pengguna, 2026-11-05): kartu ini menampilkan tabel hari yang dihitung kartu itu, terbaru di atas, digulir di dalam kartu (maks. 448px), dan di HP kolom Masuk/Pulang dilipat ke bawah tanggal. Tanggal yang dihitung kartu itu ikut tertandai di kalender dengan cincin yang sama seperti tanggal terpilih, dan kalender dibawa ke layar. Menekan salah satu tanggal itu membuka rincian hari tersebut. Kartu rekap dan tanggal saling menggantikan. Kartu Worktime menampilkan hari yang punya lost time. Berlaku juga di Rekap absensi untuk HRD, admin, dan Divisi.
  - Penilaian: nilai akhir di kotak `permukaan-2` ("Keluar setelah PKL selesai" bila belum ada), aspek penilaian terakhir dengan batang nilai, lalu rata-rata tiap penilaian sebelumnya.
  - Izin dan sakit: daftar tanggal, alasan, status persetujuan, dan chip jenis.
  - Keadaan: memuat ("Mengambil data siswa dari DBIS…"), DBIS gagal (pesan dan Coba lagi; data bulan sebelumnya tetap terlihat), belum tersambung di mode manual (InlineAlert info), dan siswa tidak ditemukan.
- Identitas instansi: kolom tunggal 672px yang ditengahkan. Kartu form dibagi dua bagian berjudul (Instansi, Alamat instansi) dengan garis pemisah dan footer tombol. **Jenis instansi** ditanyakan sekali sebagai dua pilihan radio berbingkai, **SMK sederajat** dan **Perguruan tinggi**. Pilihan ini menentukan sumber saran nama (sekolah atau kampus), label isian nama ("Nama sekolah" atau "Nama kampus"), dan NPSN yang hanya tampil untuk SMK sederajat. Jenis rinci yang disimpan untuk HRD (smk, sma, universitas, politeknik, lainnya) disimpulkan dari saran yang dipilih atau dari nama. Isian nama adalah combobox: setelah 3 huruf (ditunda 350 ms) muncul daftar **nama saja**, diurutkan menurut relevansi, bisa dipilih dengan klik atau panah dan Enter, ditutup dengan Escape. Memilih saran hanya mengisi nama, dan nama di luar daftar tetap bisa diketik. Alamat lengkap memakai textarea dua baris, kab/kota diketik, dan provinsi dipilih dari 38 provinsi. Ringkasan galat menyebut nama isiannya sesuai urutan form, dan galat sebuah isian hilang begitu isian itu diubah. Setelah tersimpan, halaman menampilkan ringkasan instansi dengan status MOU dan tombol Ganti instansi yang nonaktif setelah akun mengirim pengajuan.
  - Persetujuan bergabung (2026-11-13): akun yang menunggu melihat `InlineAlert` warn **Menunggu persetujuan** di bawah ringkasan instansi (siapa yang menyetujui, dan apa yang tetap bisa dilakukan), tanpa bagian MOU; menu dan tab Monitoring siswa dan Chat HRD disembunyikan. Akun yang sudah disetujui melihat kartu **Akun instansi** (`InstitutionAccountsSection`) di bawah MOU: satu baris per akun berisi nama, chip `Menunggu persetujuan` (warn) atau tanggal bergabung, dan email; permintaan yang menunggu di atas dengan tombol `secondary` Setujui dan `danger-soft` Tolak (langsung, tanpa dialog, karena akun yang ditolak bisa meminta lagi). Kartu yang sama tampil di kolom kanan detail sekolah untuk HRD, dengan kalimat pengantar untuk HRD.

### Portal publik dan tautan siswa

**Portal gabungan** (docs/multi-perusahaan.md, keputusan pengguna 2026-11-09, mengikuti pola portal rekrutmen grup). `/` adalah satu beranda untuk DTECH dan BMI dengan tema bawaan; tema perusahaan hanya ada di aplikasi setelah masuk. Judul hero menyebut nama singkat semua perusahaan. Setiap lowongan (kartu, baris daftar HP, "Segera ditutup", detail) dan setiap tab divisi memakai `CompanyTag`: label kecil nama singkat perusahaan (`data-perusahaan` di label itu sendiri). **Aksen perusahaan per lowongan** (permintaan pengguna 2026-11-11, mengikuti portal rekrutmen grup Nala Dinamika): kartu lowongan (`QuotaCard`, juga di slider beranda), baris `QuotaList` di HP, dan isi detail lowongan di bawah hero memakai `data-aksen` berisi kode perusahaan. Atribut ini hanya mengganti token merek (`primer`, `primer-hover`, `di-primer`, `primer-lembut`, `tautan`), jadi tombol utama, meter kursi, tautan judul, panah baris, kartu Cara mendaftar, dan Jejak Tahap berwarna biru DTECH atau merah BMI, sedangkan latar dan teks tetap netral halaman. Bingkai kartu `tautan` 30% (70% saat disentuh). Hero portal dan panel Segera ditutup tetap biru navigasi. Di atas penyaring lowongan (beranda, `/lowongan`, dan tab Lowongan instansi) ada `CompanyFilter`: deretan tombol **Semua**, **DTECH**, **BMI** dengan jumlah lowongan masing-masing (`aria-pressed`, grup berlabel Perusahaan), meniru cara portal rekrutmen grup memilih perusahaan. Tombol perusahaan memakai warna perusahaannya sendiri; yang terpilih berlatar `primer-lembut` dengan teks dan garis `tautan`. Di HP tiga tombol sebaris dan tidak ikut dilipat ke panel Filter. Pilihan Divisi mengikuti perusahaan terpilih; tanpa pilihan, nama divisi yang sama di dua perusahaan disertai nama perusahaannya. Beranda dan kaki halaman tidak memuat daftar perusahaan; nama PT, alamat, dan peta hanya ada di detail lowongan (blok Lokasi PKL, dari perusahaan pemilik lowongan). Foto latar beranda tetap dipakai. Alamat `/dtech`, `/bmi`, dan turunannya dialihkan ke portal gabungan.

Akun instansi: tab Lowongan memuat lowongan semua perusahaan, setiap kartu menyebut perusahaannya, dan panel Filter punya pilihan Perusahaan. Chat HRD punya tab per perusahaan (HRD DTECH, HRD BMI; `?perusahaan=` di alamat), dan Identitas instansi menampilkan satu bagian "MOU dengan …" per perusahaan.

**Beranda publik (`/`)** untuk pengunjung yang belum masuk; pengguna yang sudah masuk diarahkan ke `/beranda`. Header menempel berisi merek, tautan ke bagian halaman, tombol ikon tema yang sama dengan aplikasi (bulan saat terang, matahari saat gelap; sekali tekan berganti ke kebalikannya, label tujuan ada di `aria-label` dan tooltip; di HP tampil di samping tombol Menu), dan Masuk (tidak ada lagi Daftar akun sekolah; semua pemohon masuk dengan Google). Urutan bagian:

1. Hero berlatar `nav`: judul, kalimat ringkasan yang dihitung dari lowongan yang dibuka, dan panel "Segera ditutup" (tiga lowongan dengan batas terdekat, sisa hari, meter kursi). Daya tarik datang dari data, bukan gambar.
2. **Siapa yang bisa mendaftar** (`#jalur`, tautan menu Siapa mendaftar; diperbarui 2026-11-11 setelah mahasiswa boleh melamar sendiri): bagian ini tepat setelah hero karena menentukan apakah pengunjung bisa bertindak. Dua panel setara lebar mulai 1024px: panel `primer` Sekolah atau kampus (masuk dengan akun Google, satu pendaftaran banyak siswa, MOU dijelaskan sebagai perjanjian kerja sama, pantau di Pengajuan PKL) dengan tombol Masuk sebagai sekolah/kampus, dan panel netral Siswa atau mahasiswa yang membedakan siswa SMK/SMA (kirim tautan lowongan ke guru pembimbing atau BKK) dan mahasiswa aktif (melamar sendiri dengan CV, KTM, dan surat pengantar kampus) dengan tombol Masuk sebagai mahasiswa dan Lihat lowongan. Teks publik memakai bahasa umum: "sekolah atau kampus" dan "data sekolah atau kampus", bukan "instansi" atau "identitas instansi". Hero, Alur pendaftaran, dan Tanya jawab mengulang pesan yang sama.
3. Lowongan yang dibuka: filter divisi, jurusan, dan pencarian; kartu dengan meter kursi, jurusan, periode, batas dan sisa hari (`warn` bila tujuh hari atau kurang), lalu Lihat detail (pengunjung tidak mendapat tombol mendaftar; akun instansi yang sudah masuk mendapat Daftar sebagai aksi utama dan Lihat detail sebagai aksi kedua). Mulai 768px kartu tampil sebagai **slider** (`QuotaCarousel`): 2 kartu per tampilan, 3 mulai 1280px, sehingga bagian ini tetap sekitar satu layar berapa pun jumlah lowongannya. Ada tombol sebelumnya/berikutnya, titik halaman (hanya bila paling banyak 7 halaman), penanda "1–3 dari 20", dan geser jari lewat scroll-snap. Di bawah 768px bagian ini memakai daftar, bukan slider.
4. Divisi dan kegiatan PKL: tab per divisi dari `GET /public/divisions`, deskripsi divisi dan kegiatan per workshop (dari impor sheet atau isian HRD; kelak dari data DBIS, karena halaman Referensi sudah dihapus). **Ukuran tetap**: daftar divisi dan kartu panel setinggi 30rem (480px) berapa pun isinya, supaya tidak meloncat saat berpindah divisi. Kepala panel (nama, jumlah workshop, deskripsi maksimal 2 baris) dan kaki panel (jumlah lowongan dan tombolnya) selalu terlihat; daftar workshop di tengah digulir di dalam kartu. Daftar divisi menggulir vertikal di layar lebar dan mendatar di HP, dan tab terpilih digeser ke dalam pandangan tanpa menggulir halaman. Tepi wadah gulir memudar ke arah isi yang tersembunyi (`.fade-tepi`, atribut `data-tepi`).
5. Alur pendaftaran memakai Jejak Tahap, dengan tahap pertama (sekolah, kampus, atau mahasiswa mengajukan pendaftaran) berwarna penuh karena di situlah alur berawal; ketentuan PKL (waktu kerja dan shift, dokumen, rekening); tanya jawab yang dibuka dengan "Bisakah saya mendaftar sendiri?" (mahasiswa aktif bisa, siswa SMK/SMA lewat sekolah).

**Beranda publik di bawah 768px** (keputusan pengguna, 2026-11-07: halaman publik diprioritaskan karena siswa dan pengunjung datang dari HP). Layar pertama menjawab "ada lowongan atau tidak" dan langsung memberi langkah:

- Hero mengikuti tinggi isi. Kalimat ringkasan diganti dua angka (lowongan dibuka, kursi tersisa), dan Lihat lowongan serta Cara mendaftar sebaris. Panel Segera ditutup tidak tampil (keputusan pengguna 2026-11-12), karena bagian Lowongan tepat di bawahnya menampilkan lowongan terdekat yang sama.
- Bilah bawah berisi Beranda, Lowongan, Alur, Tanya, dan Masuk. Tab menyala mengikuti bagian yang sedang terbaca; menekan Beranda saat di beranda kembali ke puncak. Tombol Menu di kepala tetap berisi semua bagian.
- Siapa mendaftar: dua pilihan Sekolah atau kampus dan Siswa atau mahasiswa menampilkan satu panel, supaya siswa tidak perlu melewati panel instansi. Setiap panel cukup dua butir inti dan tombolnya (2026-11-12); butir MOU dan pemantauan hanya mulai 768px karena juga dijawab di Tanya jawab.
- Lowongan: pencarian di atas, Divisi dan Jurusan dilipat di balik tombol Filter yang menyebut jumlah filter aktif. **Tanpa slider** (keputusan pengguna, 2026-11-07: slider tidak cocok di HP): `QuotaList` menampilkan tiga lowongan terdekat sebagai daftar bergaris dalam satu kartu, supaya bisa dibandingkan tanpa digeser. Satu baris berisi divisi, workshop, sisa hari, meter kursi, jumlah kursi, jurusan, dan periode; seluruh baris adalah tautan ke detail dengan chevron di kanan. Tombol sekunder Tampilkan N lowongan lainnya membuka sisanya di tempat, dan sesudah semua tampil tombolnya menjadi Lihat semua lowongan. Mengubah filter kembali ke tiga lowongan.
- Divisi: bagian ini tidak tampil (keputusan pengguna 2026-11-12, menggantikan kartu panel setinggi isi), begitu pula tautan Divisi di menu dan kaki halaman. Isinya tumpang tindih dengan detail lowongan.
- Alur pendaftaran: hanya pelaku dan judul langkah, tanpa paragraf keterangan (2026-11-12).
- Ketentuan: tabel waktu kerja menjadi blok per hari dengan label Jam kerja dan Shift.
- Bagian tidak lagi setinggi layar.
- **Kaki halaman** (2026-11-12, permintaan pengguna: kaki halaman di HP terlalu besar): di semua lebar ada **Hubungi HRD** (email `mailto:` dan telepon `tel:` dari `GET /public/contact`, ikon di depannya; hilang bila kontak belum diatur) dan, di baris sendiri bergaris atas, kalimat "Pendaftaran PKL tidak dipungut biaya apa pun.". Mulai 768px empat kolom: merek dengan tagline, Informasi, Akun, Hubungi HRD. Di bawah 768px daftar Informasi dan Akun tidak tampil (sudah ada di bilah bawah dan menu), logo 28px tanpa tagline, lalu keterangan, kontak, dan catatan biaya.

**Detail lowongan (`/lowongan/:id`)** bisa dibagikan ke sekolah, kampus, dan mahasiswa (desain ulang 2026-11-11, permintaan pengguna):
- **Hero biru navigasi** selebar layar seperti beranda publik (di dalam aplikasi menjadi panel `rounded-xl`): Semua lowongan, `CompanyTag` dan kalimat sasaran ("Untuk siswa SMK/SMA dan mahasiswa"), nama divisi `font-extrabold` 30/36/48px sebagai satu titik fokus, workshop, dan jurusan sebagai label `nav-panel`. Mulai 1024px aksi utama (Cara mendaftar ke `#cara-daftar` untuk tamu, Daftar PKL ini atau Lamar magang untuk akun yang bisa mendaftar) dan Salin tautan sebaris dengan judul, rata kanan bawah. Di bawahnya **pita fakta** selebar hero (revisi 2026-11-11, menggantikan panel samping yang menyisakan celah di tengah bila nama divisi pendek): tiga sel `nav-panel` bergaris tipis, satu kolom di HP: Kursi tersedia dengan angka 30px dan meter kursi, Daftar sampai dengan sisa hari (`nav-sorot` bila tujuh hari atau kurang), Periode PKL dengan lamanya ("sekitar 6 bulan").
- **Isi utama** (diperbarui 2026-11-11 setelah riset isi lowongan magang: panduan lowongan magang, standar magang NACE, contoh lowongan magang Indonesia, MSIB, dan Permendikbud 50/2020), berurutan:
  1. **Yang akan dikerjakan**: deskripsi divisi bila ada, lalu daftar tugas dari kebutuhan (penanda butir `tautan`); lowongan lama tanpa tugas memakai kegiatan workshop, dan bagian ini hilang bila keduanya kosong.
  2. **Yang akan dipelajari**: kompetensi dari kebutuhan sebagai label `primer-lembut` bertulisan `tautan`, lalu kalimat pembimbing ("dibimbing instruktur dari divisi X, yang juga memberi nilai akhir untuk sertifikat", Permendikbud 50/2020 Pasal 12 dan 13).
  3. Persyaratan peserta.
  4. **Fasilitas**: ikon centang `tautan` per butir; butir pertama selalu sertifikat (dengan kompetensi keahlian bila diatur), lalu fasilitas PKL perusahaan dari Pengaturan.
  5. Selama PKL (data bersama `lib/ketentuan-pkl.js` dengan bagian Ketentuan beranda): kartu Waktu kerja dan shift serta kartu Dokumen setelah diterima berdampingan mulai 768px, lalu satu kalimat Rekening uang saku.
  6. Kartu **Tentang {perusahaan}**: profil singkat dari Pengaturan bila ada, lalu Lokasi PKL (nama PT, alamat, workshop, Buka di Google Maps).
  Kartu Cara mendaftar ditutup garis tipis berisi kontak HRD (email bertautan `mailto:` dan telepon, dari pengaturan `hrd_contact`) dan kalimat "Pendaftaran PKL tidak dipungut biaya apa pun."
- Form kebutuhan Divisi (ditata ulang 2026-11-12 supaya muat tanpa digulir di layar 1920×960): kiri **Penempatan dan kebutuhan** (Workshop; **Jenis kebutuhan** dan **Peserta yang dicari** sebagai tombol pilih `segmented` selebar kolom dengan keterangan satu baris untuk pilihan aktif; Jumlah peserta dan Usulan batas daftar sebaris, Tanggal mulai dan selesai sebaris; Alasan kebutuhan 2 baris), kanan **Isi lowongan** (Jurusan, **Persyaratan peserta**, **Tugas selama PKL**, **Yang akan dipelajari**). Ketiga daftar memakai isian yang sama (`ListItemsInput`: satu kotak per butir, contoh isi di kotak pertama, Enter menambah kotak di bawahnya, Backspace pada kotak kosong menghapusnya, tombol hapus per kotak dan Tambah; barisnya 44px, 36px mulai 1024px). Persyaratan opsional, tugas dan yang dipelajari **wajib saat diajukan**. Persyaratan di detail kebutuhan dan detail lowongan publik tampil sebagai daftar berpoin, dan dialog buka kuota HRD memakai isian yang sama. Nilainya tetap teks satu butir per baris. Selama keduanya kosong, tautan **Salin dari REQ-…** di baris judul Tugas mengisi keduanya dari pengajuan terakhir divisi itu untuk workshop yang sama. Pengaturan, Identitas perusahaan: **Tentang perusahaan** dan **Fasilitas peserta PKL** berupa area teks selebar dua kolom.
- **Cara mendaftar** (kanan, menempel mulai 1024px, `rounded-xl` `primer-lembut`): Jejak Tahap menurun empat langkah dengan langkah pertama berwarna penuh. Bila dua jalur terbuka, segmented Sekolah/kampus dan Mahasiswa memilih jalur yang ditampilkan (lowongan khusus mahasiswa: Kampus dan Mahasiswa; khusus SMK/SMA: tanpa pilihan). Satu tombol utama per jalur (Masuk sebagai sekolah/kampus atau Masuk sebagai mahasiswa untuk tamu; label dibuat pendek supaya muat satu baris di layar 320px), catatan MOU, dan Lihat alur lengkap. Akun yang sudah masuk hanya melihat jalurnya; mahasiswa di lowongan khusus SMK/SMA mendapat penjelasan tanpa tombol. Langkah dan catatan memakai bahasa umum (pelaku "Sekolah atau kampus", MOU dijelaskan sebagai perjanjian kerja sama).
- Di bawah 768px bilah bawah diganti bilah aksi yang menempel: Bagikan (lembar bagikan bawaan HP; browser tanpa fitur itu menyalin tautan) dan aksi utama (Cara mendaftar untuk tamu, atau Daftar PKL ini atau Lamar magang).
- Halaman publik di HP (keputusan pengguna 2026-11-12; di dalam aplikasi tidak berubah): di bawah 640px pita fakta menjadi baris rapat label kiri dan nilai kanan tanpa meter kursi; di bawah 768px kartu Waktu kerja dan shift serta Dokumen setelah diterima dilipat (`details`, tertutup saat awal). Mulai 768px keduanya selalu terbuka dan judulnya tidak bisa ditekan.
- **Halaman Lowongan publik (`/lowongan`) di bawah 768px** (2026-11-12): daftar ringkas `QuotaList` seperti beranda, bukan kartu, dan jumlah hasil cukup di bilah pencarian. Tab Lowongan di dalam aplikasi tetap memakai kartu karena membawa tombol Daftar atau Lamar.

Meter kursi: satu kotak per kursi, **kotak berwarna = kursi sudah terisi peserta**, kotak kosong = masih tersedia; satu batang bila lebih dari 12 kursi. Lowongan baru tampil kosong dan makin berwarna saat terisi. (Diubah 2026-11-02 atas keputusan pengguna: aturan lama "terisi = masih tersedia" membuat lowongan kosong terlihat penuh.)

Mulai 1024px setiap bagian beranda publik setinggi layar, sehingga isi yang sedikit tampak tenggelam. Di lebar itu isinya dibuat satu tingkat lebih besar tanpa mengubah isi: judul bagian `text-4xl` (tetap di bawah judul hero 40px), kalimat pembuka dan isi kartu `text-lg`, judul kartu `text-2xl`, padding kartu 32–40px, dan jarak judul ke isi 40px. Jejak Tahap memakai lingkaran 48px. Di bawah 1024px ukurannya tetap seperti skala di bagian 3.


- Bagian atas: nama perusahaan, tombol Kembali, dan judul halaman di atas latar `nav`. Di sinilah ENERGY 2 dipakai, dan hanya di sini. Tombol Kembali mundur ke halaman publik sebelumnya, atau ke beranda publik bila halaman dibuka langsung dari tautan email.
- Halaman akun (`/masuk`, `/lupa-kata-sandi`, `/atur-ulang-kata-sandi`, `meta.layout: 'auth'`, `AuthLayout`): dua kolom mulai 1024px (5:6). Kolom kiri berlatar `nav`: logo, Kembali, judul "Pendaftaran PKL dalam satu tempat.", dan satu kalimat siapa penggunanya, di tengah kolom. Tidak ada angka lowongan atau daftar fitur: pengunjung halaman ini sudah datang untuk masuk, jadi kolom kiri cukup menegaskan tempatnya. Kolom kanan: judul halaman (h1) dan formulir selebar 448px, ditengahkan. Di bawah 1024px kolom kiri menyusut menjadi kepala berisi logo dan Kembali, lalu judul dan formulir. Di bawah 768px kepala itu satu baris: ikon Kembali lalu logo (nama perusahaan hilang di bawah 352px). Kepala halaman formulir publik mengikuti susunan yang sama. Isian kata sandi (`PasswordInput`) punya tombol mata di HP, karena salah ketik sulit terlihat. Struktur dua kolom ini meniru pola halaman login yang disukai pengguna (contoh dari dashboard API Indonesia), tetapi warna, huruf, dan nada tetap milik E-PKL.
- Halaman masuk (`/masuk`): di bawah judul satu kalimat "Masuk untuk mendaftarkan dan memantau PKL.", lalu satu kartu berurutan: Email, Kata sandi, "Lupa kata sandi?" rata kanan, tombol Masuk selebar kartu, pemisah "atau", dan tombol Masuk dengan Google selebar kartu (hanya bila Google aktif). Tanpa bagian lipat dan tanpa judul per peran; pesan alasan (sesi berakhir, Google gagal, akun staf mencoba Google) tampil di atas kartu.
- Halaman formulir publik menentukan lebarnya lewat `meta.width` (`sm` 448px untuk masuk dan kata sandi, `md` 576px untuk pendaftaran, status, dan data diri). Kepala dan isi memakai lebar yang sama dan ditengahkan, jadi judul selalu sejajar dengan kartu formulir.
- Daftar semua lowongan (`/lowongan`, tanpa login, `meta.layout: 'public-home'`, lebar 1152px; `/kuota` dialihkan ke sini beserta filternya): dibuka dari tombol **Lihat semua lowongan** di bagian Lowongan beranda dan tautan Semua lowongan di detail. Berisi judul, kalimat "Siswa SMK/SMA didaftarkan oleh sekolahnya, mahasiswa aktif bisa melamar sendiri." dengan tautan Masuk dengan akun Google untuk tamu, `ListToolbar` (pencarian, dengan Jurusan dan Divisi di panel Filter), lalu grid `QuotaCard` yang sama dengan beranda publik: satu kolom di HP, dua mulai 768px, tiga mulai 1280px, 12 per halaman. Kartu berisi divisi/area, jurusan, kursi tersedia, periode, dan batas pendaftaran; Lihat detail dan daftar membuka `/lowongan/:id`. Pengunjung hanya melihat Lihat detail dan daftar; akun instansi juga mendapat tombol Daftar yang membuka dialog. Hanya field yang aman untuk publik (instruksi bagian 4).
- Pemohon yang sudah masuk melihat lowongan di dalam layout aplikasi (`/cari-lowongan` dan `/cari-lowongan/:id`, tab Lowongan dibuka di menu Pengajuan PKL) supaya sidebar tetap ada. Isinya sama dengan `/lowongan` dan `/lowongan/:id`; kedua halaman publik itu dialihkan ke sana untuk pemohon. Salin tautan tetap menyalin tautan publik.
- Dialog Daftarkan siswa (`SchoolApplicationDialog`) untuk akun instansi: kuota terpilih dari lowongan, nama instansi dari akun (tanpa pilihan sekolah), catatan info bila instansi belum ber-MOU, isian banyak siswa, pemohon, dan surat resmi. Detail lowongan untuk pengunjung menampilkan tombol masuk per jalur (kembali ke dialog setelah masuk); mahasiswa melamar lewat `StudentApplicationDialog`.
- Formulir data diri dibagi per bagian (Identitas, Kontak, Rekening, Dokumen) dalam satu halaman. Tombol kirim ada di akhir. Halaman diberi ruang bawah yang cukup supaya keyboard HP tidak menutupi field yang sedang diisi. Di bawah 768px penanda empat bagian menempel di atas layar saat digulir, memakai keadaan Jejak Tahap: bagian lengkap bercentang, bagian pertama yang belum lengkap penanda `primer`, sisanya kosong. Menekannya membawa ke bagian itu. Penanda hanya panduan; syarat wajib tetap diperiksa server saat dikirim.

---

## 6. Komponen

### Sudut, garis, bayangan

| Unsur | Nilai | Dipakai untuk |
|---|---|---|
| Sudut kecil | 6px (`rounded-sm`) | Label kecil, checkbox |
| Sudut sedang | 10px (`rounded-md`) | Input, select, tombol ikon |
| Sudut besar | 16px (`rounded-lg`) | Kartu, dialog, panel laci, gelembung chat |
| Sudut sangat besar | 20px (`rounded-xl`) | Panel sorotan di portal publik |
| Kapsul | `rounded-full` | Tombol, chip status, menu sidebar |
| Bayangan | tidak ada | Kartu dan tabel. Pemisahnya garis `garis` dan beda warna `dasar` dengan `permukaan`. |
| Bayangan sedang | `shadow-md` | Dropdown, popover |
| Bayangan besar | `shadow-xl` + lapisan gelap di belakang | Dialog, laci |

Bayangan hanya untuk benda yang mengambang di atas halaman. Kapsul hanya untuk hal yang bisa ditekan dan chip status; input dan kartu tetap bersudut supaya bentuknya membedakan fungsinya. Nilai sudut ditetapkan di `@theme` pada `main.css`.

### Tombol

| Jenis | Tampilan | Contoh |
|---|---|---|
| Utama | Kapsul, latar `primer`, teks `di-primer`. Di atas `nav` otomatis terang (warna.md aturan 7). **Satu per area kerja.** | Ajukan kebutuhan, Terima peserta, Kirim data |
| Sekunder | Kapsul, garis `garis-kuat`, teks `tautan`, latar `permukaan` | Simpan draf, Minta revisi, Unduh |
| Bahaya | Kapsul, latar `bahaya`, teks `di-bahaya`. Selalu lewat dialog konfirmasi. | Tolak pengajuan, Tolak pelamar |
| Teks | Tanpa garis, teks `tautan` | Batal, Lihat detail |

- Tinggi tombol dan input **44px** di semua ukuran layar. Tombol aksi di baris tabel boleh 32px hanya di layar ≥1024px.
- Teks tombol berupa kata kerja dan objeknya. Hindari "OK", "Submit", atau "Proses".
- Saat menyimpan, tombol menampilkan teks proses ("Menyimpan…") dan tidak bisa diklik dua kali.

### Field formulir

- Label selalu di atas field. Placeholder bukan pengganti label.
- Field opsional ditandai "(opsional)" di labelnya. Sebagian besar field wajib, jadi tanda yang perlu ditulis adalah yang opsional.
- Error ditulis sebagai kalimat di bawah field, warna `bahaya` dengan ikon, menyebut masalah dan cara memperbaikinya. Contoh: "Rekening e-wallet tidak diterima. Gunakan rekening bank atas nama sendiri atau orang tua."
- Formulir panjang menampilkan ringkasan error di atas setelah dikirim, dengan tautan ke setiap field yang bermasalah.
- Unggah dokumen menampilkan jenis file yang diterima dan ukuran maksimal (dari `settings`), lalu nama dan ukuran file setelah dipilih.
- **Pilih-banyak yang bisa ditambah** (`MultiCombobox`, dipakai untuk jurusan di form kebutuhan):
  - Tampil seperti isian biasa (setinggi 44px, garis `garis-kuat`). Pilihan tampil sebagai chip `primer-lembut` dengan garis tipis `tautan` 30% dan tombol hapus 32px; nilai baru diberi keterangan "(baru)".
  - Mengetik menyaring daftar (cocok di bagian mana pun nama, tanpa memandang huruf besar/kecil). Nilai yang sudah dipilih tidak ditawarkan lagi.
  - Bila ketikan (minimal 2 huruf) belum ada di daftar, baris terakhir menawarkan "Tambah **X** sebagai jurusan baru" berwarna `tautan` dengan ikon tambah.
  - Keyboard: panah atas/bawah dan Enter memilih; Enter tanpa sorotan memilih nilai yang persis sama dengan ketikan atau menambahkannya; Escape menutup; Backspace di isian kosong menghapus chip terakhir.
  - Setiap pilihan, tambahan, dan hapus dibacakan lewat wilayah `aria-live`. Di dalam dialog, daftar yang dibuka digeser ke dalam pandangan supaya tidak tertutup footer.

### Chip status

Teks status selalu ditulis, warna hanya pendukung. Berbentuk kapsul, `text-sm`, tebal 600.

| Kelompok | Warna | Status |
|---|---|---|
| Netral | `teks-lembut` di `permukaan-2` | Draft, Selesai, Arsip, Belum |
| Menunggu tindakan | `warn` | Diajukan, Perlu Revisi, Menunggu Data, Dijadwal Ulang, Review Internal |
| Berjalan | `info` | Disetujui, Dibuka, Interview, Dijadwalkan, Siap Mulai, Aktif, Dikirim |
| Tuntas positif | `sukses` | Terpenuhi, Diterima, Data Lengkap, Terverifikasi, Hadir, Ditandatangani |
| Berhenti | `bahaya` | Ditolak, Kedaluwarsa, Tidak Hadir, Mengundurkan Diri, Dikembalikan, Gagal |

Label status ditulis sama persis dengan dokumen workflow. Nilai di database (`perlu_revisi`) diubah menjadi label tampilan (Perlu Revisi) di satu tempat saja di frontend.

### Dialog, laci, notifikasi

- **Penampil file** (`FilePreviewDialog`, dipasang sekali di `App.vue`; keputusan pengguna, 2026-11-04): menekan file di halaman mana pun membukanya di modal, bukan mengunduh atau membuka tab baru. Berlaku untuk dokumen peserta, surat, MOU, proposal, surat pengajuan, sertifikat, lampiran chat, dan sertifikat di halaman status publik. Tombolnya berbunyi Lihat dan memakai ikon `view`, dan Unduh ada di kaki modal. PDF memakai penampil bawaan browser, gambar tampil langsung, dan modalnya bisa bertumpuk di atas modal detail; Escape hanya menutup modal teratas. Browser tanpa penampil PDF mendapat penjelasan dan tombol Unduh, bukan kotak kosong. Word dan Excel di chat, serta ekspor CSV dan Excel, tetap langsung terunduh karena tidak bisa ditampilkan.
- Dialog untuk konfirmasi, isian singkat (alasan penolakan, catatan revisi), dan **semua formulir tambah/ubah di aplikasi internal**. Formulir tidak membuka halaman baru: dialog muncul di atas halaman daftar atau detail, lalu setelah disimpan dialog tertutup dan data di halaman itu dimuat ulang. Detail data juga tidak membuka halaman baru (lihat **Modal detail** di bawah). Formulir publik (form data diri siswa) tetap halaman karena dibuka dari tautan. Akun instansi mendaftarkan siswa lewat dialog (`SchoolApplicationDialog`) dari tab Lowongan dibuka atau detail lowongan; tautan lama `/daftar/:id` diarahkan ke detail lowongan.
- **Modal detail** (`DetailOutlet`, keputusan pengguna 2026-11-02): detail pengajuan kebutuhan, pelamar, pendaftaran, peserta, sesi pembekalan, sekolah dan MOU, proposal MOU, dan aktivitas siswa (instansi) dibuka sebagai dialog `xl` di atas daftarnya.
  - Ukuran: lebar 1152px setinggi layar dikurangi 64px, layar penuh di bawah 768px. Isi berlatar `dasar` supaya kartu detail tetap terbaca seperti di halaman, dan judul dialog menyebut jenis datanya ("Detail peserta").
  - Alamat: tetap alamat detail lama (`/peserta/12`, `/pendaftaran/5`) sebagai rute anak dari daftarnya. Tautan email, muat ulang, dan tombol back browser membuka daftar dengan modal terbuka.
  - Staf yang membuka `/pendaftaran/:id` dialihkan ke `/seleksi/pendaftaran/:id`, di atas Seleksi pelamar.
  - Daftar di belakang modal tidak dimuat ulang dan posisi gulirnya tetap; filternya dibekukan selama modal terbuka.
  - Menutup modal (tombol tutup, Escape, atau back) kembali ke halaman sebelum modal dibuka: daftar beserta filternya, Beranda, atau Audit log. Bila detail dibuka langsung dari tautan, modal kembali ke daftarnya. Setelah tertutup, daftar dimuat ulang supaya perubahan dari detail terlihat.
  - Aksi di dalam detail (Setujui, Tolak, Ubah) tetap memakai dialog biasa, yang muncul di atas modal detail.
  - Isian di dalam modal detail memakai lebarnya. Penilaian akhir oleh Divisi: formulir selebar modal, kompetensi dan unsur kepribadian berdampingan mulai 1024px, catatan di kiri bawah, nilai akhir dan tombol kirim di kanan bawah, kartu sertifikat di bawah formulir. Kotak nilai (angka 0–100) di samping labelnya di semua lebar layar. Setelah nilai terkirim, modal tertutup.
  - Tautan ke detail data lain dari dalam modal membuka daftar milik data itu dengan modalnya; menutupnya kembali ke detail sebelumnya.
- Dialog bisa ditutup dengan Escape, fokus kembali ke tombol pemicunya.
- `ErrorSummary` memindahkan fokus ke dirinya hanya bila muncul galat baru (biasanya setelah kirim). Galat yang berkurang karena isian sedang diperbaiki tidak memindahkan fokus, supaya ketikan tidak terputus.
- Ukuran dialog: kecil (512px) untuk konfirmasi dan isian singkat; lebar (`lg`) untuk formulir dan untuk dialog kecil yang berisi lebih dari empat field. Dialog lebar 768px di 768–1023px dan 1024px mulai 1024px (keputusan pengguna, 2026-11-10), supaya formulir terlihat utuh tanpa digulir: field pendek berdampingan, dan formulir dengan dua bagian menampilkan bagiannya berdampingan dengan garis `garis` tegak di antaranya (Kebutuhan PKL, Daftarkan siswa: kuota dan pemohon di atas, daftar siswa yang bisa bertambah di bawah). Kamera memakai ukuran `media` yang tetap 768px karena gambar tidak bertambah berguna bila dilebarkan. Di bawah 768px dialog kecil menempel di dasar layar selebar penuh dan naik 200ms, supaya tombolnya sejangkauan jempol, sedangkan dialog formulir tampil layar penuh. Judul dan footer tetap di tempat, hanya isi yang digulir. Tombol aksi formulir ada di footer: Batal (tonal, disembunyikan di HP karena ada tombol tutup di judul), aksi sekunder, lalu satu tombol utama.
- Di dalam dialog, bagian formulir dipisah dengan judul bagian dan garis `garis`, tanpa kartu bergaris di dalam dialog.
- Formulir yang sudah diisi tidak langsung tertutup oleh Escape atau tombol tutup. Muncul baris konfirmasi di bawah judul ("Isian belum disimpan. Tutup dan buang isian ini?") dengan pilihan **Lanjut mengisi** dan **Tutup tanpa menyimpan**.
- Tautan lama ke halaman formulir (mis. `/kebutuhan/baru` di email pengingat) dialihkan ke halaman daftarnya dengan dialog langsung terbuka.
- Alasan wajib (tolak, revisi, ubah tanggal PKL, ubah penempatan) ditulis di dialog sebelum aksi dijalankan, sesuai aturan audit log.
- Notifikasi singkat (toast) hanya untuk konfirmasi berhasil. Kesalahan yang perlu ditindaklanjuti ditampilkan di halaman, bukan di toast yang hilang sendiri.

### Ikon

Ikon dipakai seperlunya: menu sidebar, jenis file, centang di Jejak Tahap, dan pendamping teks error. Ikon tidak berdiri sendiri tanpa label, kecuali tombol yang punya `aria-label` dan tooltip.

Pustaka ikon: **Carbon** (`@carbon/icons`, Apache-2.0), diputuskan di Fase 0. Garisnya tipis dan bersih, jadi tetap serasi dengan huruf antarmuka. Paket Vue resminya belum mendukung Vue 3, sehingga data ikon diimpor per file (`@carbon/icons/es/<nama>/<ukuran>`) dan dirender oleh komponen `AppIcon`. Ukuran 16px di dalam teks dan chip, 20px di menu dan tombol.

---

## 7. Keadaan layar

Setiap daftar dan halaman data punya empat keadaan. Masing-masing menyebut penyebab dan langkah berikutnya.

| Keadaan | Contoh |
|---|---|
| Kosong pertama kali | "Belum ada pengajuan kebutuhan. Buat pengajuan pertama untuk divisi Anda." + tombol **Ajukan kebutuhan** |
| Kosong karena filter | "Tidak ada pelamar dengan status Interview pada periode ini." + tombol **Hapus filter** |
| Memuat | Teks "Memuat daftar pelamar…" di area tabel, tanpa kerangka palsu |
| Gagal | "Daftar tidak dapat dimuat. Periksa koneksi lalu coba lagi." + tombol **Coba lagi** |
| Tanpa akses | "Halaman ini hanya untuk HRD." + tautan ke beranda |
| Tautan siswa kedaluwarsa | "Tautan ini sudah tidak berlaku. Hubungi HRD untuk meminta tautan baru." + kontak HRD |

---

## 8. Gerak

MOTION 1: hanya umpan balik dari tindakan pengguna.

| Unsur | Gerak |
|---|---|
| Hover, fokus, tekan | Perubahan warna 150ms. Di layar sentuh di bawah 768px tautan dan tombol meredup saat ditekan, karena tidak ada hover. |
| Dialog, dropdown | Muncul memudar 150ms. Dialog kecil di HP naik dari bawah 200ms. |
| Laci sidebar | Bergeser 200ms |
| Menyimpan | Teks tombol berubah, tanpa animasi berulang |

Tidak ada animasi berulang, animasi saat menggulir, atau gerak dekoratif. Semua gerak dimatikan jika pengguna memilih `prefers-reduced-motion`.

**Pengecualian (keputusan pengguna, 2026-11-04):** tiga titik sedang mengetik di chat bergerak berulang, hanya selama lawan bicara mengetik, karena gerak itulah yang menandakan keadaan langsung. Dengan `prefers-reduced-motion` titiknya diam.

**Pengecualian (keputusan pengguna, 2026-11-02):** slider lowongan di beranda publik (mulai 768px) berpindah sendiri tiap 4 detik. Pengamannya mengikuti WCAG 2.2.2: tombol Jeda/Putar, berhenti selama kursor di atas slider atau fokus keyboard di dalamnya, dan tidak bergerak sendiri bila `prefers-reduced-motion` aktif (tombolnya menjadi Putar). Selama berputar, wilayah slide memakai `aria-live="off"`; saat berhenti, `polite`. Gerak otomatis lain tetap tidak diizinkan.

---

## 9. Tema

- Satu tombol ikon di bilah atas, di kiri menu pengguna (permintaan klien 2026-11-10, menggantikan tiga pilihan Terang/Gelap/Ikuti sistem di menu pengguna). Ikonnya menunjukkan mode tujuan: bulan saat terang, matahari saat gelap. Tidak ada pilihan "Ikuti sistem": sebelum tombol ditekan, tema otomatis mengikuti mode sistem perangkat. HRD memakai aplikasi seharian, dan warna.md sudah menyiapkan kedua mode.
- Kedua mode wajib lolos kontras (warna.md bagian 5) dan diuji pada setiap layar.
- Setelah tombol ditekan, pilihan Terang atau Gelap disimpan di perangkat pengguna dan tidak lagi mengikuti sistem.
- **Tema per perusahaan** (docs/multi-perusahaan.md): DTECH biru, BMI merah (warna.md bagian 7). Aplikasi internal memakai tema perusahaan akun; superadmin memakai tema perusahaan yang sedang dipilih. Mode terang dan gelap berlaku untuk keduanya, dan nama perusahaan aktif tampil di bawah logo sidebar.
- **Identitas perusahaan** di halaman Pengaturan (bagian pertama, "Identitas DTECH" atau "Identitas BMI"): nama, nama singkat, alamat, kota, tautan peta, penanda tangan dan jabatannya, untuk perusahaan yang sedang dipilih. Isian sementara bertanda kurung siku memunculkan peringatan `warn`. Kode dan tema perusahaan tidak bisa diubah dari sini.
  - Isian sertifikat (opsional): nama dan jabatan penanda tangan sertifikat (kosong = penanda tangan surat) dan kode formulir. Di bawah formulir, bagian **Gambar sertifikat** berisi tiga kotak (`CompanyImageField`): Logo, Cap perusahaan, Tanda tangan; masing-masing pratinjau setinggi 96px atau "Belum diunggah", tombol Unggah/Ganti (PNG atau JPG) dan Hapus, dan galat tampil di kotaknya. Gambar disimpan langsung per kotak, terpisah dari tombol Simpan identitas.
- **Pemilih perusahaan** hanya untuk superadmin, berupa select bertanda "Perusahaan aktif" di kepala aplikasi sebelum menu akun, berisi nama singkat perusahaan (DTECH, BMI). Memilih perusahaan lain memuat ulang halaman, karena semua data di layar milik perusahaan sebelumnya. Pilihannya disimpan di perangkat.

---

## 10. Bahasa antarmuka

- Bahasa Indonesia baku yang ramah, sapaan "Anda".
- Istilah mengikuti dokumen workflow: kuota, pengajuan, pelamar, peserta, pembekalan, Master Data, cut-off, WS (Workshop).
- Kalimat pendek. Pesan menyebut apa yang terjadi dan apa yang bisa dilakukan.
- Tidak memakai emoji dan tanda pisah panjang di teks antarmuka. Emoji yang dikirim pengguna di chat adalah isi pesan, bukan teks antarmuka.

---

## 11. Yang belum ada

| Hal | Sikap sementara |
|---|---|
| Logo | Sudah diberikan pemilik: logo E-PKL (huruf putih, P biru `#009FE3` dengan lengan bawah terpisah, tagline "Praktik \| Kerja \| Lapangan"). Digambar ulang sebagai SVG di `BrandLogo.vue`, dipakai di atas latar `nav` (header situs, footer, layout publik, sidebar). Ikon tab browser memakai huruf P-nya (`public/favicon.svg`). Biru logo hanya untuk logo, bukan warna antarmuka. |
| Nama perusahaan di portal dan surat | Per perusahaan di tabel `companies`, diubah superadmin di Pengaturan, bagian Identitas (docs/multi-perusahaan.md). Identitas BMI dan penanda tangan surat masih isian sementara bertanda kurung siku. |
| Pustaka ikon | Sudah diputuskan: Carbon (bagian 6) |
| Foto atau ilustrasi | Foto asli perusahaan dari pemilik (workshop, mesin CNC, desain CAD, kegiatan) dipakai sebagai latar transparan section beranda publik lewat `SectionPhoto` (berkas di `frontend/public/foto/`). Foto ditutup gradasi warna latar dari sudut judul; kontras teks diuji dengan gambar garis hitam-putih terburuk (terendah 5,38:1). Tidak memakai foto stok atau ilustrasi buatan. |

---

## 12. Alasan setiap keputusan

| Keputusan | Alasan |
|---|---|
| Biru perusahaan | Tema perusahaan berwarna biru. Identitas ada di sidebar, perhatian pengguna ada di satu tombol utama. |
| `primer` dipisah dari `tautan` | Latar dan teks punya kebutuhan kontras yang berbeda, terutama di atas `nav`. |
| Plus Jakarta Sans | Ramah, berakar lokal, dan kuat sebagai judul besar. Nomor dokumen tetap IBM Plex Mono supaya karakternya tidak tertukar. |
| Tombol kapsul | Bahasa Wise yang paling dikenali, dan membedakan hal yang bisa ditekan dari kartu dan input. |
| Mono hanya untuk nomor | Nomor dokumen adalah alat komunikasi antarpihak, jadi harus mudah dibaca per karakter. |
| Skala jarak 4px bawaan Tailwind | Satu skala yang sudah dikenal developer, jarak dipakai untuk mengelompokkan. |
| Input dan tombol 44px | Siswa mengisi formulir di HP, dan ukuran yang sama di desktop menjaga konsistensi. |
| Kartu tanpa bayangan | Halaman padat tabel tetap tenang. Bayangan hanya menandai benda yang mengambang. |
| Jejak Tahap | Pekerjaan utama di sistem ini adalah memindahkan berkas antarstatus. |
| Beranda berupa antrean | Keputusan harian HRD dan Divisi adalah "apa yang saya kerjakan berikutnya". |
| Warna hanya di titik aksi | Alat administrasi berisi data pribadi: tabel dan formulir tetap netral, kesegaran di sidebar, tombol, dan portal publik. |
