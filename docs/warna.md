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

E-PKL dipakai DTECH dan BMI (docs/multi-perusahaan.md). Akun BMI, dan superadmin yang memilih BMI, memakai tema merah lewat atribut `data-perusahaan="bmi"` di `<html>`; blok tokennya ada di `frontend/src/assets/main.css` tepat sebelum `@layer base`. Hanya token identitas dan netral yang diganti. **Warna status (bagian 3) sama untuk kedua perusahaan.** Kode warna resmi BMI belum diterima; palet ini dipilih sendiri dan perlu dicocokkan dengan logo BMI.

Di portal publik halaman tetap bertema bawaan; hanya penanda perusahaan (`CompanyTag`) yang memakai token perusahaannya: `tautan` di atas `primer-lembut` (BMI 6.45 terang, 6.64 gelap; DTECH 5.19 terang, 6.28 gelap) dan `nav-teks` di atas `nav-panel` untuk penanda di atas latar nav (BMI 10.24, DTECH 7.19). Semuanya PASS.

| Token | Terang | Gelap |
|---|---|---|
| `dasar` | `#F8F4F4` | `#221619` |
| `permukaan` | `#FFFFFF` | `#2D1D21` |
| `permukaan-2` | `#F4EAEB` | `#3A262B` |
| `teks` | `#2B1A1E` | `#F7ECEE` |
| `teks-lembut` | `#5B4246` | `#E3CBCF` |
| `teks-samar` | `#6E5559` | `#CBAFB4` |
| `garis` | `#E8D8DA` | `#4A3237` |
| `garis-kuat` | `#977479` | `#A0797F` |
| `primer`, `tautan` | `#A31D35` | `#FF8FA0` |
| `primer-hover` | `#86172B` | `#FFABB7` |
| `di-primer` | `#FFFFFF` | `#221619` |
| `primer-lembut` | `#FBE9EC` | `#40202A` |
| `nav` | `#4A1520` | `#4A1520` |
| `nav-teks` | `#FBE4E8` | `#FBE4E8` |
| `aksen-nav` | `#FF8B9C` | `#FF8B9C` |
| `nav-lembut` | `#E5BDC3` | `#E5BDC3` |
| `nav-panel` | `#5F1D2A` | `#5F1D2A` |

**Merah BMI dan `bahaya`.** `primer` BMI (`#A31D35`, merah anggur) dan `bahaya` (`#B42332`) hanya berbeda 1.16:1 dalam terang-gelap; pembedanya rona dan aturan yang sudah ada: tombol bahaya selalu lewat dialog konfirmasi dan berlabel kata kerja, dan status selalu punya label teks (aturan 3).

### Verifikasi kontras BMI, mode terang

| Pasangan | Rasio | Hasil |
|---|---:|:---:|
| `teks #2B1A1E` / `permukaan #FFFFFF` | 16.55 | PASS |
| `teks #2B1A1E` / `dasar #F8F4F4` | 15.16 | PASS |
| `teks #2B1A1E` / `permukaan-2 #F4EAEB` | 14.04 | PASS |
| `teks #2B1A1E` / `primer-lembut #FBE9EC` | 14.16 | PASS |
| `teks-lembut #5B4246` / `permukaan #FFFFFF` | 9.08 | PASS |
| `teks-lembut #5B4246` / `dasar #F8F4F4` | 8.32 | PASS |
| `teks-lembut #5B4246` / `permukaan-2 #F4EAEB` | 7.70 | PASS |
| `teks-samar #6E5559` / `permukaan #FFFFFF` | 6.76 | PASS |
| `teks-samar #6E5559` / `dasar #F8F4F4` | 6.19 | PASS |
| `teks-samar #6E5559` / `permukaan-2 #F4EAEB` | 5.73 | PASS |
| `tautan #A31D35` / `permukaan #FFFFFF` | 7.54 | PASS |
| `tautan #A31D35` / `dasar #F8F4F4` | 6.91 | PASS |
| `tautan #A31D35` / `permukaan-2 #F4EAEB` | 6.40 | PASS |
| `tautan #A31D35` / `primer-lembut #FBE9EC` | 6.45 | PASS |
| `di-primer #FFFFFF` / `primer #A31D35` | 7.54 | PASS |
| `di-primer #FFFFFF` / `primer-hover #86172B` | 9.67 | PASS |
| `nav-teks #FBE4E8` / `nav #4A1520` | 12.23 | PASS |
| `aksen-nav #FF8B9C` / `nav #4A1520` | 6.64 | PASS |
| `nav #4A1520` / `nav-teks #FBE4E8` | 12.23 | PASS |
| `nav-teks #FBE4E8` / `nav-panel #5F1D2A` | 10.24 | PASS |
| `nav-lembut #E5BDC3` / `nav #4A1520` | 8.74 | PASS |
| `nav-lembut #E5BDC3` / `nav-panel #5F1D2A` | 7.31 | PASS |
| `nav-sorot #F2C66D` / `nav #4A1520` | 9.21 | PASS |
| `nav-sorot #F2C66D` / `nav-panel #5F1D2A` | 7.71 | PASS |
| `sukses #176B43` / `permukaan #FFFFFF` | 6.52 | PASS |
| `warn #8A5700` / `permukaan #FFFFFF` | 6.10 | PASS |
| `info #245FC7` / `permukaan #FFFFFF` | 5.94 | PASS |
| `bahaya #B42332` / `permukaan #FFFFFF` | 6.51 | PASS |
| `garis-kuat #977479` / `permukaan #FFFFFF` (3:1) | 4.13 | PASS |
| `garis-kuat #977479` / `dasar #F8F4F4` (3:1) | 3.78 | PASS |
| `garis-kuat #977479` / `permukaan-2 #F4EAEB` (3:1) | 3.50 | PASS |
| `tautan #A31D35` / `permukaan #FFFFFF` (3:1) | 7.54 | PASS |
| `aksen-nav #FF8B9C` / `nav #4A1520` (3:1) | 6.64 | PASS |
| `aksen-nav #FF8B9C` / `nav-panel #5F1D2A` (3:1) | 5.56 | PASS |

### Verifikasi kontras BMI, mode gelap

| Pasangan | Rasio | Hasil |
|---|---:|:---:|
| `teks #F7ECEE` / `permukaan #2D1D21` | 13.89 | PASS |
| `teks #F7ECEE` / `dasar #221619` | 15.20 | PASS |
| `teks #F7ECEE` / `permukaan-2 #3A262B` | 12.19 | PASS |
| `teks #F7ECEE` / `primer-lembut #40202A` | 12.47 | PASS |
| `teks-lembut #E3CBCF` / `permukaan #2D1D21` | 10.47 | PASS |
| `teks-lembut #E3CBCF` / `dasar #221619` | 11.46 | PASS |
| `teks-lembut #E3CBCF` / `permukaan-2 #3A262B` | 9.19 | PASS |
| `teks-samar #CBAFB4` / `permukaan #2D1D21` | 7.89 | PASS |
| `teks-samar #CBAFB4` / `dasar #221619` | 8.63 | PASS |
| `teks-samar #CBAFB4` / `permukaan-2 #3A262B` | 6.92 | PASS |
| `tautan #FF8FA0` / `permukaan #2D1D21` | 7.40 | PASS |
| `tautan #FF8FA0` / `dasar #221619` | 8.10 | PASS |
| `tautan #FF8FA0` / `permukaan-2 #3A262B` | 6.49 | PASS |
| `tautan #FF8FA0` / `primer-lembut #40202A` | 6.64 | PASS |
| `di-primer #221619` / `primer #FF8FA0` | 8.10 | PASS |
| `di-primer #221619` / `primer-hover #FFABB7` | 9.83 | PASS |
| `nav-teks #FBE4E8` / `nav #4A1520` | 12.23 | PASS |
| `aksen-nav #FF8B9C` / `nav #4A1520` | 6.64 | PASS |
| `nav #4A1520` / `nav-teks #FBE4E8` | 12.23 | PASS |
| `nav-teks #FBE4E8` / `nav-panel #5F1D2A` | 10.24 | PASS |
| `nav-lembut #E5BDC3` / `nav #4A1520` | 8.74 | PASS |
| `nav-lembut #E5BDC3` / `nav-panel #5F1D2A` | 7.31 | PASS |
| `nav-sorot #F2C66D` / `nav #4A1520` | 9.21 | PASS |
| `nav-sorot #F2C66D` / `nav-panel #5F1D2A` | 7.71 | PASS |
| `sukses #65D69A` / `permukaan #2D1D21` | 8.89 | PASS |
| `warn #F2C66D` / `permukaan #2D1D21` | 9.99 | PASS |
| `info #8AB4FF` / `permukaan #2D1D21` | 7.68 | PASS |
| `bahaya #FF8D96` / `permukaan #2D1D21` | 7.26 | PASS |
| `garis-kuat #A0797F` / `permukaan #2D1D21` (3:1) | 4.23 | PASS |
| `garis-kuat #A0797F` / `dasar #221619` (3:1) | 4.63 | PASS |
| `garis-kuat #A0797F` / `permukaan-2 #3A262B` (3:1) | 3.71 | PASS |
| `tautan #FF8FA0` / `permukaan #2D1D21` (3:1) | 7.40 | PASS |
| `aksen-nav #FF8B9C` / `nav #4A1520` (3:1) | 6.64 | PASS |
| `aksen-nav #FF8B9C` / `nav-panel #5F1D2A` (3:1) | 5.56 | PASS |
