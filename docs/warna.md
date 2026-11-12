# Warna

Palet E-PKL: biru profesional yang tenang, tidak terlalu gelap, dan nyaman dipakai HRD seharian di depan tabel dan formulir.

Sumber nilai di kode: `frontend/src/assets/main.css` (variabel `--color-<token>` di blok `@theme` Tailwind). Dokumen ini dan file CSS tersebut harus selalu sama. Aturan tipografi, jarak, dan kesan visual ada di [DESIGN.md](DESIGN.md).

---

## 1. Identitas

| Peran | Nama | Terang | Gelap | Alasan |
|---|---|---|---|---|
| Primer | Royal Blue | `#245FC7` | `#8AB4FF` | Satu warna untuk aksi utama dan tautan, supaya pengguna selalu tahu tombol mana yang menggerakkan proses. |
| Navigasi | Midnight Slate Blue | `#203B68` | `#203B68` | Sidebar memakai warna yang sama di kedua mode, jadi identitas aplikasi tetap terasa saat tema berganti. |
| Aksen | Steel Blue | `#76A7FF` | `#8AB4FF` | Hanya menandai menu yang sedang aktif di sidebar. |
| Dasar | Ice Blue | `#F2F6FC` | `#14243A` | Latar halaman sedikit kebiruan, jadi kartu putih terlihat terpisah tanpa perlu bayangan. |
| Permukaan | White / Deep Slate | `#FFFFFF` | `#1C304B` | Kartu, tabel, formulir, dialog. |

Palet aktif dibatasi menjadi primer, navigasi, dan satu aksen. Warna status (bagian 3) tidak dihitung, karena fungsinya memberi makna, bukan identitas.

Mode gelap tidak memakai hitam pekat. Latar `#14243A` dan permukaan `#1C304B` tetap terasa gelap, tetapi tidak terlalu kontras untuk dipakai berjam-jam.

---

## 2. Token

Nama token dipakai langsung sebagai kelas Tailwind, misalnya `bg-permukaan`, `text-teks-samar`, `border-garis-kuat`.

### Latar dan teks

| Token | Terang | Gelap | Dipakai untuk |
|---|---|---|---|
| `dasar` | `#F2F6FC` | `#14243A` | Latar halaman |
| `permukaan` | `#FFFFFF` | `#1C304B` | Kartu, tabel, formulir, dialog |
| `permukaan-2` | `#EAF1FA` | `#243B59` | Kepala tabel, baris saat di-hover, area isian yang dinonaktifkan |
| `teks` | `#172B4D` | `#EAF2FF` | Teks utama, judul |
| `teks-lembut` | `#405675` | `#C4D3E8` | Label field, kepala kolom tabel, teks pendukung |
| `teks-samar` | `#536B8A` | `#A9BEDA` | Keterangan, petunjuk di bawah field, waktu, nomor halaman |

### Garis

| Token | Terang | Gelap | Dipakai untuk |
|---|---|---|---|
| `garis` | `#D3DEEC` | `#2C4566` | Pemisah dekoratif saja: antarbaris tabel, antarbagian di dalam kartu |
| `garis-kuat` | `#7188A8` | `#6F8DB8` | Batas komponen yang harus terlihat: input, select, checkbox, tombol sekunder |

`garis` sengaja tipis (1.36:1) dan **tidak boleh** dipakai sebagai satu-satunya batas input atau tombol. Batas komponen wajib `garis-kuat`.

### Aksi dan navigasi

| Token | Terang | Gelap | Dipakai untuk |
|---|---|---|---|
| `primer` | `#245FC7` | `#8AB4FF` | Latar tombol utama, gelembung chat sendiri, panel sorotan. Di atas `nav` diganti `nav-teks` (aturan 7) |
| `primer-hover` | `#1D4FA8` | `#A6C6FF` | Tombol utama saat di-hover atau ditekan |
| `di-primer` | `#FFFFFF` | `#14243A` | Teks dan ikon di atas `primer` dan `primer-hover` |
| `di-bahaya` | `#FFFFFF` | `#14243A` | Teks dan ikon di atas `bahaya` |
| `tautan` | `#245FC7` | `#8AB4FF` | Teks tautan dan tombol sekunder, penanda fokus, isi bar dan meter, garis tab aktif, checkbox |
| `primer-lembut` | `#E8F0FF` | `#1B3150` | Latar baris terpilih, latar tombol sekunder saat aktif |
| `nav` | `#203B68` | `#203B68` | Latar sidebar |
| `nav-teks` | `#DCE9FF` | `#DCE9FF` | Teks menu sidebar |
| `aksen-nav` | `#76A7FF` | `#8AB4FF` | Penanda menu aktif dan penanda fokus di dalam sidebar; meter kursi di kepala portal publik |
| `nav-lembut` | `#B9CCEB` | `#B9CCEB` | Teks pendukung dan garis tombol di atas `nav` (kepala dan kaki portal publik) |
| `nav-panel` | `#2A4A7F` | `#2A4A7F` | Panel di atas `nav` ("Segera ditutup" di beranda publik), garis bawah header situs |
| `nav-sorot` | `#F2C66D` | `#F2C66D` | Penanda lowongan yang segera ditutup, hanya di atas `nav` |
| `nav-aktif` | `#DCE9FF` | `#DCE9FF` | Latar menu aktif di sidebar, sidebar kecil, dan kapsul bilah bawah HP |
| `di-nav-aktif` | `#203B68` | `#203B68` | Teks menu aktif di atas `nav-aktif` |
| `ikon-nav-aktif` | `#203B68` | `#203B68` | Ikon menu aktif di atas `nav-aktif` (BMI memakai merah, bagian 7) |

---

## 3. Warna status

Status di E-PKL banyak (pengajuan Divisi, seleksi, peserta, MOU, surat), jadi warna status dibatasi empat makna saja:

| Token | Terang (teks / latar) | Gelap (teks / latar) | Makna | Contoh status |
|---|---|---|---|---|
| `sukses` | `#176B43` / `#E2F5E9` | `#65D69A` / `#173B2A` | Tahap tuntas dengan hasil positif | Terpenuhi, Diterima, Data Lengkap, Terverifikasi |
| `warn` | `#8A5700` / `#FFF3D6` | `#F2C66D` / `#3A2D16` | Menunggu tindakan seseorang | Diajukan, Perlu Revisi, Menunggu Data |
| `info` | `#245FC7` / `#E8F0FF` | `#8AB4FF` / `#1B3150` | Sedang berjalan, tidak ada yang tertunda | Disetujui, Dibuka, Interview, Aktif |
| `bahaya` | `#B42332` / `#FDEBEC` | `#FF8D96` / `#451F2A` | Berhenti atau gagal | Ditolak, Kedaluwarsa, Gagal |

Status yang belum dimulai atau sudah diarsipkan (Draft, Selesai, Arsip) memakai `teks-lembut` di atas `permukaan-2`, tanpa warna status.

Pemetaan lengkap per status ada di DESIGN.md bagian 6.

---

## 4. Aturan pemakaian

1. **Satu tombol `primer` per area kerja.** Aksi lain memakai tombol sekunder (garis `garis-kuat`, teks `tautan`). Kalau semua tombol biru, pengguna kehilangan petunjuk langkah berikutnya.
2. **`aksen-nav` hanya di atas `nav` dan `nav-panel`** (sidebar dan kepala portal publik). Di atas latar terang rasionya 2.4:1 (gagal), jadi warna ini tidak boleh dipakai di permukaan terang, baik sebagai teks, ikon, maupun garis.
3. **Warna tidak boleh jadi satu-satunya pembawa makna.** Setiap status wajib punya label teks. Pesan error di bawah field wajib berupa kalimat, bukan hanya garis merah.
4. **Tanpa gradien dekoratif, glow, dan latar bermotif.** Identitas datang dari biru navigasi dan susunan informasi. Satu-satunya gradasi adalah tirai warna di atas foto (`SectionPhoto`) supaya teks terbaca.
5. **Penanda fokus:** garis 2px dengan offset 2px, warna `tautan` di area konten dan `aksen-nav` di dalam sidebar.
6. **`teks-samar` hanya untuk informasi tambahan.** Jangan dipakai untuk isi tabel atau nilai field yang harus dibaca.
7. **Di atas `nav`, tombol utama dan menu aktif berwarna terang.** Biru `primer` hanya 1.87:1 terhadap `nav`, jadi kelas `.on-nav` mengganti `primer` dengan `nav-teks`, `primer-hover` dengan putih, dan `di-primer` dengan `nav`. Teks di dalamnya otomatis mengikuti, tanpa kelas khusus di tiap tombol.
8. **Pisahkan `primer` dan `tautan` walau nilainya sama.** `primer` untuk latar, `tautan` untuk teks dan penanda, supaya penggantian di atas `nav` dan perubahan warna kelak tidak merusak keterbacaan tautan.

---

## 5. Verifikasi kontras

Dihitung dengan formula WCAG 2.x, bukan diperkirakan dengan mata. Ambang:

- **4.5:1** untuk teks normal.
- **3:1** untuk teks besar (24px ke atas, atau 18.66px tebal) serta batas komponen dan penanda fokus.

### Teks, mode terang

| Pasangan | Rasio | Hasil |
|---|---:|:---:|
| `teks #172B4D` / `permukaan #FFFFFF` | 14.10 | PASS |
| `teks #172B4D` / `dasar #F2F6FC` | 13.00 | PASS |
| `teks #172B4D` / `permukaan-2 #EAF1FA` | 12.40 | PASS |
| `teks #172B4D` / `primer-lembut #E8F0FF` | 12.32 | PASS |
| `teks-lembut #405675` / `permukaan #FFFFFF` | 7.48 | PASS |
| `teks-lembut #405675` / `dasar #F2F6FC` | 6.90 | PASS |
| `teks-lembut #405675` / `permukaan-2 #EAF1FA` | 6.58 | PASS |
| `teks-samar #536B8A` / `permukaan #FFFFFF` | 5.47 | PASS |
| `teks-samar #536B8A` / `dasar #F2F6FC` | 5.05 | PASS |
| `teks-samar #536B8A` / `permukaan-2 #EAF1FA` | 4.81 | PASS |
| `tautan #245FC7` / `permukaan #FFFFFF` | 5.94 | PASS |
| `tautan #245FC7` / `dasar #F2F6FC` | 5.48 | PASS |
| `tautan #245FC7` / `permukaan-2 #EAF1FA` | 5.22 | PASS |
| `tautan #245FC7` / `primer-lembut #E8F0FF` | 5.19 | PASS |
| `di-primer #FFFFFF` / `primer #245FC7` | 5.94 | PASS |
| `di-primer #FFFFFF` / `primer-hover #1D4FA8` | 7.68 | PASS |
| `di-bahaya #FFFFFF` / `bahaya #B42332` | 6.51 | PASS |
| `nav-teks #DCE9FF` / `nav #203B68` | 9.09 | PASS |
| `aksen-nav #76A7FF` / `nav #203B68` | 4.63 | PASS |
| `nav #203B68` / `nav-teks #DCE9FF` | 9.09 | PASS |
| `nav-teks #DCE9FF` / `nav-panel #2A4A7F` | 7.19 | PASS |
| `nav-lembut #B9CCEB` / `nav #203B68` | 6.84 | PASS |
| `nav-lembut #B9CCEB` / `nav-panel #2A4A7F` | 5.41 | PASS |
| `nav-sorot #F2C66D` / `nav #203B68` | 6.93 | PASS |
| `nav-sorot #F2C66D` / `nav-panel #2A4A7F` | 5.48 | PASS |
| `sukses #176B43` / `sukses-latar #E2F5E9` | 5.74 | PASS |
| `warn #8A5700` / `warn-latar #FFF3D6` | 5.53 | PASS |
| `info #245FC7` / `info-latar #E8F0FF` | 5.19 | PASS |
| `bahaya #B42332` / `bahaya-latar #FDEBEC` | 5.66 | PASS |
| `sukses #176B43` / `permukaan #FFFFFF` | 6.52 | PASS |
| `warn #8A5700` / `permukaan #FFFFFF` | 6.10 | PASS |
| `info #245FC7` / `permukaan #FFFFFF` | 5.94 | PASS |
| `bahaya #B42332` / `permukaan #FFFFFF` | 6.51 | PASS |

### Teks, mode gelap

| Pasangan | Rasio | Hasil |
|---|---:|:---:|
| `teks #EAF2FF` / `permukaan #1C304B` | 11.85 | PASS |
| `teks #EAF2FF` / `dasar #14243A` | 13.88 | PASS |
| `teks #EAF2FF` / `permukaan-2 #243B59` | 10.11 | PASS |
| `teks #EAF2FF` / `primer-lembut #1B3150` | 11.64 | PASS |
| `teks-lembut #C4D3E8` / `permukaan #1C304B` | 8.79 | PASS |
| `teks-lembut #C4D3E8` / `dasar #14243A` | 10.30 | PASS |
| `teks-lembut #C4D3E8` / `permukaan-2 #243B59` | 7.50 | PASS |
| `teks-samar #A9BEDA` / `permukaan #1C304B` | 7.03 | PASS |
| `teks-samar #A9BEDA` / `dasar #14243A` | 8.24 | PASS |
| `teks-samar #A9BEDA` / `permukaan-2 #243B59` | 6.00 | PASS |
| `tautan #8AB4FF` / `permukaan #1C304B` | 6.39 | PASS |
| `tautan #8AB4FF` / `dasar #14243A` | 7.48 | PASS |
| `tautan #8AB4FF` / `permukaan-2 #243B59` | 5.45 | PASS |
| `tautan #8AB4FF` / `primer-lembut #1B3150` | 6.28 | PASS |
| `di-primer #14243A` / `primer #8AB4FF` | 7.48 | PASS |
| `di-primer #14243A` / `primer-hover #A6C6FF` | 9.04 | PASS |
| `di-bahaya #14243A` / `bahaya #FF8D96` | 7.07 | PASS |
| `nav-teks #DCE9FF` / `nav #203B68` | 9.09 | PASS |
| `aksen-nav #8AB4FF` / `nav #203B68` | 5.33 | PASS |
| `nav #203B68` / `nav-teks #DCE9FF` | 9.09 | PASS |
| `nav-teks #DCE9FF` / `nav-panel #2A4A7F` | 7.19 | PASS |
| `nav-lembut #B9CCEB` / `nav #203B68` | 6.84 | PASS |
| `nav-lembut #B9CCEB` / `nav-panel #2A4A7F` | 5.41 | PASS |
| `nav-sorot #F2C66D` / `nav #203B68` | 6.93 | PASS |
| `nav-sorot #F2C66D` / `nav-panel #2A4A7F` | 5.48 | PASS |
| `sukses #65D69A` / `sukses-latar #173B2A` | 6.86 | PASS |
| `warn #F2C66D` / `warn-latar #3A2D16` | 8.34 | PASS |
| `info #8AB4FF` / `info-latar #1B3150` | 6.28 | PASS |
| `bahaya #FF8D96` / `bahaya-latar #451F2A` | 6.41 | PASS |
| `sukses #65D69A` / `permukaan #1C304B` | 7.40 | PASS |
| `warn #F2C66D` / `permukaan #1C304B` | 8.31 | PASS |
| `info #8AB4FF` / `permukaan #1C304B` | 6.39 | PASS |
| `bahaya #FF8D96` / `permukaan #1C304B` | 6.04 | PASS |

### Batas komponen dan penanda fokus (ambang 3:1)

| Pasangan | Terang | Gelap | Hasil |
|---|---:|---:|:---:|
| `garis-kuat` / `permukaan` | 3.63 | 3.93 | PASS |
| `garis-kuat` / `dasar` | 3.34 | 4.60 | PASS |
| `garis-kuat` / `permukaan-2` | 3.19 | 3.35 | PASS |
| `tautan` (fokus, isi bar) / `permukaan` | 5.94 | 6.39 | PASS |
| `aksen-nav` / `nav` | 4.63 | 5.33 | PASS |
| `aksen-nav` / `nav-panel` | 3.67 | 4.22 | PASS |

### Pasangan yang gagal (jangan dipakai)

| Pasangan | Rasio | Keterangan |
|---|---:|---|
| `primer #245FC7` / `nav #203B68` | 1.87 | Karena itu di dalam `.on-nav` token `primer` diganti `nav-teks` |
| `aksen-nav #76A7FF` / `permukaan #FFFFFF` | 2.40 | Aksen tidak boleh keluar dari area `nav` |
| `garis #D3DEEC` / `permukaan #FFFFFF` | 1.36 | Hanya untuk pemisah dekoratif, bukan batas input |

---

## 6. Mengubah warna

1. Ubah nilai di `frontend/src/assets/main.css` dan di tabel bagian 2 sekaligus.
2. Hitung ulang setiap pasangan yang memakai token tersebut, misalnya dengan `python3 ~/.claude/skills/antislop-human/contrast-check.py <hex1> <hex2>`.
3. Perbarui tabel bagian 5. Jika ada pasangan teks di bawah 4.5:1 atau batas komponen di bawah 3:1, cari nilai lain. Jangan menurunkan ambang.

---

## 7. Tema BMI

E-PKL dipakai DTECH dan BMI (docs/multi-perusahaan.md). Akun BMI, dan superadmin yang memilih BMI, memakai tema BMI lewat atribut `data-perusahaan="bmi"` di `<html>`; blok tokennya ada di `frontend/src/assets/main.css` tepat sebelum `@layer base`. Hanya token identitas dan netral yang diganti. **Warna status (bagian 3) sama untuk kedua perusahaan**, kecuali `di-bahaya` mode gelap yang memakai abu-hitam latar.

**Sumber warna (permintaan pengguna 2026-11-12):** disamakan dengan sistem internal BMI (E-PROC), menggantikan palet dari logo (2026-11-10). Warna diambil dari tangkapan layar E-PROC mode terang dan gelap:

- **Sidebar maroon gelap di kedua mode**: `#301213` terang, `#210D0D` gelap. Teks menu abu terang `#D9D2D2`, label kelompok dan nama perusahaan abu `#A0A3AA`.
- **Menu aktif**: latar maroon yang sedikit lebih terang (`#461B1C` / `#371516`) bertulisan putih tebal dengan ikon merah `#FF5A60`, bukan pil terang seperti DTECH. Tokennya `nav-aktif`, `di-nav-aktif`, dan `ikon-nav-aktif` (bagian 2), dipakai juga di sidebar kecil dan kapsul bilah bawah HP.
- **Mode terang**: latar krem `#F4F1E8`, kartu `#FDFCF9`, kepala tabel `#F1ECE0`, teks biru tua `#131C33`.
- **Mode gelap**: abu-hitam netral (`#111214`, kartu `#18191C`), tanpa rona merah di halaman.
- **Merah tombol `#DF161E`** dengan teks putih di kedua mode (4.92:1). Di atas sidebar dan kartu sambutan (`.on-nav`) tombol utama tetap merah, tidak berubah terang seperti DTECH. Teks dan tautan memakai `#C0141B` di mode terang karena `#DF161E` hanya 4.35:1 di atas `dasar`, dan `#FF7A80` di mode gelap.
- **Lencana jumlah chat** (`nav-sorot`) memakai merah terang `#FF5A60` bertulisan `nav`. Angka lencana memakai warna `nav`, dan maroon di atas merah `#DF161E` hanya 3.50:1, jadi lencana memakai merah yang lebih terang. Lencana merah bertulisan putih seperti E-PROC butuh token teks lencana tersendiri.
- Warna bilah browser di HP (`theme-color`) mengikuti `nav` terang, `#301213` (`frontend/src/lib/active-company.js`).

Di portal publik halaman tetap bertema bawaan; penanda perusahaan (`CompanyTag`) memakai token perusahaannya: `tautan` di atas `primer-lembut` (5.19 terang, 6.42 gelap) dan `nav-teks` di atas `nav-panel` untuk penanda di atas latar nav (9.83). Semuanya PASS.

**Aksen perusahaan per lowongan (`data-aksen`, 2026-11-11):** kartu lowongan, baris daftar HP, dan isi detail lowongan memakai token merek perusahaan pemilik lowongan di atas **netral bawaan** (biru), bukan netral BMI. Blok `[data-aksen="dtech"]` dan `[data-aksen="bmi"]` ada di `main.css` sebelum `@layer base`; DTECH ditulis ulang supaya tetap biru di dalam halaman bertema BMI. Mode terang ikut merah E-PROC sejak 2026-11-12; mode gelap tetap `#FF6166` bertulisan gelap karena netralnya biru bawaan. Pasangan BMI:

| Pasangan | Rasio | Hasil |
|---|---|---|
| `tautan` `#C0141B` di atas `permukaan` `#FFFFFF` | 6.26 | PASS |
| `tautan` `#C0141B` di atas `dasar` `#F2F6FC` | 5.77 | PASS |
| `tautan` `#C0141B` di atas `permukaan-2` `#EAF1FA` | 5.50 | PASS |
| `tautan` `#C0141B` di atas `primer-lembut` `#FAE5E6` | 5.19 | PASS |
| `di-primer` `#FFFFFF` di atas `primer` `#DF161E` | 4.92 | PASS |
| Gelap: `tautan` `#FF8A8E` di atas `permukaan` `#1C304B` | 5.90 | PASS |
| Gelap: `tautan` `#FF8A8E` di atas `permukaan-2` `#243B59` | 5.03 | PASS |
| Gelap: `tautan` `#FF8A8E` di atas `primer-lembut` `#3D1C1F` | 6.70 | PASS |
| Gelap: `di-primer` `#1A1212` di atas `primer` `#FF6166` | 6.28 | PASS |
| Gelap: `primer` `#FF6166` (meter kursi) di atas `permukaan` `#1C304B` | 4.55 | PASS |

| Token | Terang | Gelap |
|---|---|---|
| `dasar` | `#F4F1E8` | `#111214` |
| `permukaan` | `#FDFCF9` | `#18191C` |
| `permukaan-2` | `#F1ECE0` | `#212226` |
| `teks` | `#131C33` | `#ECECEE` |
| `teks-lembut` | `#454E66` | `#C4C6CB` |
| `teks-samar` | `#5D6680` | `#A0A3AA` |
| `garis` | `#E6E1D4` | `#2B2D31` |
| `garis-kuat` | `#858072` | `#73767E` |
| `primer` | `#DF161E` | `#DF161E` |
| `primer-hover` | `#C21219` | `#C21219` |
| `di-primer` | `#FFFFFF` | `#FFFFFF` |
| `primer-lembut` | `#FAE5E6` | `#3A1517` |
| `tautan` | `#C0141B` | `#FF7A80` |
| `di-bahaya` | (bawaan) | `#111214` |
| `nav` | `#301213` | `#210D0D` |
| `nav-teks` | `#D9D2D2` | `#D9D2D2` |
| `aksen-nav` | `#FF5A60` | `#FF5A60` |
| `nav-lembut` | `#A0A3AA` | `#A0A3AA` |
| `nav-panel` | `#461B1C` | `#371516` |
| `nav-sorot` | `#FF5A60` | `#FF5A60` |
| `nav-aktif` | `#461B1C` | `#371516` |
| `di-nav-aktif` | `#FFFFFF` | `#FFFFFF` |
| `ikon-nav-aktif` | `#FF5A60` | `#FF5A60` |
| tombol utama di atas nav (`.on-nav`) | `primer` `#DF161E` bertulisan putih | sama |

**Merah BMI dan `bahaya`.** `primer` BMI dan `bahaya` (`#B42332`) sama-sama merah; pembedanya aturan yang sudah ada: tombol bahaya selalu lewat dialog konfirmasi dan berlabel kata kerja, aksi berisiko memakai varian `danger-soft` (latar `bahaya` tipis), dan status selalu punya label teks (aturan 3).

### Verifikasi kontras BMI, mode terang

| Pasangan | Rasio | Hasil |
|---|---:|:---:|
| `teks #131C33` / `permukaan #FDFCF9` | 16.49 | PASS |
| `teks #131C33` / `dasar #F4F1E8` | 14.98 | PASS |
| `teks #131C33` / `permukaan-2 #F1ECE0` | 14.35 | PASS |
| `teks #131C33` / `primer-lembut #FAE5E6` | 14.03 | PASS |
| `teks-lembut #454E66` / `permukaan #FDFCF9` | 8.08 | PASS |
| `teks-lembut #454E66` / `dasar #F4F1E8` | 7.34 | PASS |
| `teks-lembut #454E66` / `permukaan-2 #F1ECE0` | 7.03 | PASS |
| `teks-samar #5D6680` / `permukaan #FDFCF9` | 5.57 | PASS |
| `teks-samar #5D6680` / `dasar #F4F1E8` | 5.06 | PASS |
| `teks-samar #5D6680` / `permukaan-2 #F1ECE0` | 4.84 | PASS |
| `tautan #C0141B` / `permukaan #FDFCF9` | 6.10 | PASS |
| `tautan #C0141B` / `dasar #F4F1E8` | 5.54 | PASS |
| `tautan #C0141B` / `permukaan-2 #F1ECE0` | 5.31 | PASS |
| `tautan #C0141B` / `primer-lembut #FAE5E6` | 5.19 | PASS |
| `di-primer #FFFFFF` / `primer #DF161E` | 4.92 | PASS |
| `di-primer #FFFFFF` / `primer-hover #C21219` | 6.19 | PASS |
| `sukses #176B43` / `permukaan #FDFCF9` | 6.36 | PASS |
| `warn #8A5700` / `permukaan #FDFCF9` | 5.94 | PASS |
| `info #245FC7` / `permukaan #FDFCF9` | 5.79 | PASS |
| `bahaya #B42332` / `permukaan #FDFCF9` | 6.34 | PASS |
| `bahaya #B42332` / `dasar #F4F1E8` | 5.76 | PASS |
| `nav-teks #D9D2D2` / `nav #301213` | 11.54 | PASS |
| `nav-teks #D9D2D2` / `nav-panel #461B1C` | 9.83 | PASS |
| `nav-lembut #A0A3AA` / `nav #301213` | 6.81 | PASS |
| `nav-lembut #A0A3AA` / `nav-panel #461B1C` | 5.80 | PASS |
| `di-nav-aktif #FFFFFF` / `nav-aktif #461B1C` | 14.64 | PASS |
| `nav #301213` / `nav-sorot #FF5A60` (lencana) | 5.63 | PASS |
| `nav #301213` / `nav-teks #D9D2D2` | 11.54 | PASS |
| `garis-kuat #858072` / `permukaan #FDFCF9` (3:1) | 3.84 | PASS |
| `garis-kuat #858072` / `dasar #F4F1E8` (3:1) | 3.49 | PASS |
| `garis-kuat #858072` / `permukaan-2 #F1ECE0` (3:1) | 3.34 | PASS |
| `tautan #C0141B` / `permukaan #FDFCF9` (3:1) | 6.10 | PASS |
| `primer #DF161E` / `nav #301213` (3:1, tombol di atas nav) | 3.50 | PASS |
| `aksen-nav #FF5A60` / `nav #301213` (3:1) | 5.63 | PASS |
| `ikon-nav-aktif #FF5A60` / `nav-aktif #461B1C` (3:1) | 4.80 | PASS |
| `primer #DF161E` / `dasar #F4F1E8` (tidak dipakai untuk teks) | 4.35 | FAIL |

### Verifikasi kontras BMI, mode gelap

| Pasangan | Rasio | Hasil |
|---|---:|:---:|
| `teks #ECECEE` / `permukaan #18191C` | 14.90 | PASS |
| `teks #ECECEE` / `dasar #111214` | 15.89 | PASS |
| `teks #ECECEE` / `permukaan-2 #212226` | 13.47 | PASS |
| `teks #ECECEE` / `primer-lembut #3A1517` | 13.70 | PASS |
| `teks-lembut #C4C6CB` / `permukaan #18191C` | 10.29 | PASS |
| `teks-lembut #C4C6CB` / `dasar #111214` | 10.97 | PASS |
| `teks-lembut #C4C6CB` / `permukaan-2 #212226` | 9.30 | PASS |
| `teks-samar #A0A3AA` / `permukaan #18191C` | 6.96 | PASS |
| `teks-samar #A0A3AA` / `dasar #111214` | 7.42 | PASS |
| `teks-samar #A0A3AA` / `permukaan-2 #212226` | 6.29 | PASS |
| `tautan #FF7A80` / `permukaan #18191C` | 6.99 | PASS |
| `tautan #FF7A80` / `dasar #111214` | 7.45 | PASS |
| `tautan #FF7A80` / `permukaan-2 #212226` | 6.32 | PASS |
| `tautan #FF7A80` / `primer-lembut #3A1517` | 6.42 | PASS |
| `di-primer #FFFFFF` / `primer #DF161E` | 4.92 | PASS |
| `di-primer #FFFFFF` / `primer-hover #C21219` | 6.19 | PASS |
| `sukses #65D69A` / `permukaan #18191C` | 9.74 | PASS |
| `warn #F2C66D` / `permukaan #18191C` | 10.94 | PASS |
| `info #8AB4FF` / `permukaan #18191C` | 8.42 | PASS |
| `bahaya #FF8D96` / `permukaan #18191C` | 7.95 | PASS |
| `di-bahaya #111214` / `bahaya #FF8D96` | 8.48 | PASS |
| `nav-teks #D9D2D2` / `nav #210D0D` | 12.50 | PASS |
| `nav-teks #D9D2D2` / `nav-panel #371516` | 11.00 | PASS |
| `nav-lembut #A0A3AA` / `nav #210D0D` | 7.37 | PASS |
| `nav-lembut #A0A3AA` / `nav-panel #371516` | 6.49 | PASS |
| `di-nav-aktif #FFFFFF` / `nav-aktif #371516` | 16.39 | PASS |
| `nav #210D0D` / `nav-sorot #FF5A60` (lencana) | 6.10 | PASS |
| `garis-kuat #73767E` / `permukaan #18191C` (3:1) | 3.87 | PASS |
| `garis-kuat #73767E` / `dasar #111214` (3:1) | 4.12 | PASS |
| `garis-kuat #73767E` / `permukaan-2 #212226` (3:1) | 3.50 | PASS |
| `primer #DF161E` / `permukaan #18191C` (3:1, meter dan tombol) | 3.58 | PASS |
| `primer #DF161E` / `nav #210D0D` (3:1, tombol di atas nav) | 3.79 | PASS |
| `aksen-nav #FF5A60` / `nav #210D0D` (3:1) | 6.10 | PASS |
| `ikon-nav-aktif #FF5A60` / `nav-aktif #371516` (3:1) | 5.37 | PASS |
