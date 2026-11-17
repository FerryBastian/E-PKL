# Warna

Palet DIIP mengikuti warna paten DTECH (permintaan pengguna 2026-11-15): biru proses `#00AEEE` dan hitam `#0F1319`, diukur dari website DTECH Engineering. Netralnya abu bersuhu dingin tanpa rona biru, supaya biru merek hanya muncul di titik aksi dan aplikasi tetap nyaman dipakai HRD seharian di depan tabel dan formulir.

Sumber nilai di kode: `frontend/src/assets/main.css` (variabel `--color-<token>` di blok `@theme` Tailwind). Dokumen ini dan file CSS tersebut harus selalu sama. Aturan tipografi, jarak, dan kesan visual ada di [DESIGN.md](DESIGN.md).

---

## 1. Identitas

| Peran | Nama | Terang | Gelap | Alasan |
|---|---|---|---|---|
| Primer | DTECH Blue | `#00AEEE` | `#00AEEE` | Latar tombol utama bertulisan hitam, seperti tombol website DTECH. Satu warna aksi, supaya pengguna selalu tahu tombol mana yang menggerakkan proses. |
| Tautan | Deep Process Blue | `#0072A3` | `#00AEEE` | Biru merek hanya 2.53:1 di atas putih, jadi teks tautan di mode terang memakai biru yang lebih gelap dari keluarga yang sama. |
| Navigasi | DTECH Black | `#0F1319` | `#0A0D11` | Sidebar, header, dan footer hitam seperti website DTECH. Di mode gelap sedikit lebih pekat supaya tetap terpisah dari latar halaman. |
| Dasar | Cool Grey | `#F3F5F7` | `#0F1319` | Latar halaman abu dingin, jadi kartu putih terlihat terpisah tanpa bayangan. |
| Permukaan | White / Graphite | `#FFFFFF` | `#161B21` | Kartu, tabel, formulir, dialog. |

Palet aktif dibatasi menjadi biru merek, hitam navigasi, dan netral abu. Warna status (bagian 3) tidak dihitung, karena fungsinya memberi makna, bukan identitas.

Mode gelap memakai hitam merek `#0F1319` sebagai latar dan grafit `#161B21` untuk permukaan, bukan hitam pekat, supaya tidak terlalu kontras untuk dipakai berjam-jam.

---

## 2. Token

Nama token dipakai langsung sebagai kelas Tailwind, misalnya `bg-permukaan`, `text-teks-samar`, `border-garis-kuat`.

### Latar dan teks

| Token | Terang | Gelap | Dipakai untuk |
|---|---|---|---|
| `dasar` | `#F3F5F7` | `#0F1319` | Latar halaman |
| `permukaan` | `#FFFFFF` | `#161B21` | Kartu, tabel, formulir, dialog |
| `permukaan-2` | `#EBEFF2` | `#20272F` | Kepala tabel, baris saat di-hover, area isian yang dinonaktifkan, wadah segmen |
| `teks` | `#0F1319` | `#EEF2F5` | Teks utama, judul |
| `teks-lembut` | `#3A4450` | `#C3CAD2` | Label field, kepala kolom tabel, teks pendukung |
| `teks-samar` | `#55606C` | `#98A2AD` | Keterangan, petunjuk di bawah field, waktu, nomor halaman |

### Garis

| Token | Terang | Gelap | Dipakai untuk |
|---|---|---|---|
| `garis` | `#DCE1E6` | `#303842` | Pemisah dekoratif saja: antarbaris tabel, antarbagian di dalam kartu, tepi kartu lowongan |
| `garis-kuat` | `#737E8A` | `#66717D` | Batas komponen yang harus terlihat: input, select, checkbox, tombol sekunder, wadah segmen |

`garis` sengaja tipis (1.32:1) dan **tidak boleh** dipakai sebagai satu-satunya batas input atau tombol. Batas komponen wajib `garis-kuat`.

**Mode gelap dipertajam (2026-11-17, laporan pengguna: kepala tabel Data Diri PKL kurang terlihat).** `garis` gelap `#262D35` → `#303842` (1.46:1 di atas `permukaan`, sebelumnya 1.24:1) dan `permukaan-2` gelap `#1E242B` → `#20272F` (1.15:1 di atas `permukaan`, sebelumnya 1.11:1); tema BMI gelap `garis` `#2B2D31` → `#33363B` dan `permukaan-2` `#212226` → `#25262A`. Mode gelap butuh selisih sedikit lebih besar dari mode terang (1.32:1 dan 1.16:1) supaya terlihat sama tegasnya. `garis-kuat` di atas `permukaan-2` gelap tetap ≥ 3:1. Sejak tanggal yang sama, baris terakhir **kepala tabel** dibatasi `garis-kuat` dari isinya di semua tabel (aturan dasar di `main.css`; tabel yang memberi warna garis sendiri di kepalanya memakai `border-b-garis-kuat`).

### Aksi dan navigasi

| Token | Terang | Gelap | Dipakai untuk |
|---|---|---|---|
| `primer` | `#00AEEE` | `#00AEEE` | Latar tombol utama, gelembung chat sendiri, pilihan segmen yang aktif. Hanya sebagai latar (aturan 9) |
| `primer-hover` | `#0099D4` | `#3DC2F2` | Tombol utama saat di-hover atau ditekan |
| `di-primer` | `#0F1319` | `#0F1319` | Teks dan ikon di atas `primer` dan `primer-hover` (hitam di atas biru, pilihan pengguna) |
| `di-bahaya` | `#FFFFFF` | `#0F1319` | Teks dan ikon di atas `bahaya` |
| `tautan` | `#0072A3` | `#00AEEE` | Teks tautan dan tombol sekunder, penanda fokus, isi bar dan meter, garis tab aktif, checkbox, bingkai segmen aktif, tepi kartu lowongan saat di-hover |
| `primer-lembut` | `#E0F4FC` | `#0E2A37` | Latar baris terpilih, latar tombol sekunder saat aktif |
| `nav` | `#0F1319` | `#0A0D11` | Latar sidebar, header, dan footer situs |
| `nav-teks` | `#E3E8ED` | `#E3E8ED` | Teks menu sidebar dan teks lain di atas `nav` |
| `aksen-nav` | `#00AEEE` | `#00AEEE` | Garis bawah menu aktif di header, penanda fokus di atas `nav`, isi meter kursi di panel hero |
| `nav-lembut` | `#9BA5B0` | `#9BA5B0` | Teks pendukung dan garis tipis di atas `nav` (kepala dan kaki portal publik), meter kursi kosong di panel hero (25%) |
| `nav-panel` | `#1A2129` | `#1A2129` | Panel di atas `nav` (panel "Segera ditutup" di hero), garis bawah header situs, penanda perusahaan di atas nav |
| `nav-sorot` | `#F2C66D` | `#F2C66D` | Lencana jumlah chat, hanya di atas `nav` |
| `nav-aktif` | `#00AEEE` | `#00AEEE` | Latar menu aktif di sidebar, sidebar kecil, dan kapsul bilah bawah HP |
| `di-nav-aktif` | `#0F1319` | `#0F1319` | Teks menu aktif di atas `nav-aktif` |
| `ikon-nav-aktif` | `#0F1319` | `#0F1319` | Ikon menu aktif di atas `nav-aktif` (BMI memakai merah, bagian 7) |

Logo DIIP (`BrandLogo.vue`, `public/favicon.svg`) memakai warna tetap, bukan token: huruf putih `#FFFFFF` dan toga `#00AEEE`, karena logo selalu tampil di atas `nav`.

---

## 3. Warna status

Status di DIIP banyak (pengajuan Divisi, seleksi, peserta, MOU, surat), jadi warna status dibatasi empat makna saja:

| Token | Terang (teks / latar) | Gelap (teks / latar) | Makna | Contoh status |
|---|---|---|---|---|
| `sukses` | `#176B43` / `#E2F5E9` | `#65D69A` / `#173B2A` | Tahap tuntas dengan hasil positif | Terpenuhi, Diterima, Data Lengkap, Terverifikasi |
| `warn` | `#8A5700` / `#FFF3D6` | `#F2C66D` / `#3A2D16` | Menunggu tindakan seseorang | Diajukan, Perlu Revisi, Menunggu Data |
| `info` | `#0072A3` / `#E0F4FC` | `#00AEEE` / `#0E2A37` | Sedang berjalan, tidak ada yang tertunda | Disetujui, Dibuka, Interview, Aktif |
| `bahaya` | `#B42332` / `#FDEBEC` | `#FF8D96` / `#451F2A` | Berhenti atau gagal | Ditolak, Kedaluwarsa, Gagal |

Status yang belum dimulai atau sudah diarsipkan (Draft, Selesai, Arsip) memakai `teks-lembut` di atas `permukaan-2`, tanpa warna status.

Pemetaan lengkap per status ada di DESIGN.md bagian 6.

---

## 4. Aturan pemakaian

1. **Satu tombol `primer` per area kerja.** Aksi lain memakai tombol sekunder (garis `garis-kuat`, teks `tautan`). Kalau semua tombol biru, pengguna kehilangan petunjuk langkah berikutnya.
2. **`aksen-nav` hanya di atas `nav` dan `nav-panel`** (sidebar, header, footer, panel hero). Di atas putih biru merek hanya 2.53:1, jadi warna ini tidak dipakai sebagai teks, ikon, atau garis di permukaan terang.
3. **Warna tidak boleh jadi satu-satunya pembawa makna.** Setiap status wajib punya label teks. Pesan error di bawah field wajib berupa kalimat, bukan hanya garis merah.
4. **Tanpa gradien dekoratif, glow, dan latar bermotif.** Identitas datang dari hitam navigasi, biru merek di titik aksi, dan susunan informasi. Satu-satunya gradasi adalah tirai warna di atas foto (`SectionPhoto`) supaya teks terbaca.
5. **Penanda fokus:** garis 2px dengan offset 2px, warna `tautan` di area konten dan `aksen-nav` di atas `nav`.
6. **`teks-samar` hanya untuk informasi tambahan.** Jangan dipakai untuk isi tabel atau nilai field yang harus dibaca.
7. **Di atas `nav`, tombol utama tetap biru merek bertulisan hitam.** Kelas `.on-nav` mengunci `primer` `#00AEEE`, `primer-hover` `#3DC2F2` (lebih terang karena latarnya gelap di kedua mode), dan `di-primer` `#0F1319`. Tepi tombol 7.35:1 terhadap `nav`.
8. **Pisahkan `primer` dan `tautan`.** `primer` untuk latar, `tautan` untuk teks dan penanda. Di mode terang nilainya memang berbeda (`#00AEEE` dan `#0072A3`), karena biru merek terlalu terang untuk teks di atas putih.
9. **Pilihan aktif berlatar `primer` di atas permukaan terang wajib berbingkai `tautan`** (`ring-1 ring-inset ring-tautan`), misalnya segmen aktif di `CompanyFilter`, `segmentedItem`, dan filter periode peserta. Biru merek hanya 2.19 sampai 2.53:1 terhadap latar terang, jadi tepinya sendiri tidak cukup sebagai batas komponen; bingkai `tautan` memberi 4.61:1 ke atas. Tombol utama tidak memerlukan bingkai, karena label hitamnya (7.35:1) sudah menandai tombol.

---

## 5. Verifikasi kontras

Dihitung dengan formula WCAG 2.x (skrip `contrast-check.py`), bukan diperkirakan dengan mata. Ambang:

- **4.5:1** untuk teks normal.
- **3:1** untuk teks besar (24px ke atas, atau 18.66px tebal) serta batas komponen dan penanda fokus.

### Teks, mode terang

| Pasangan | Rasio | Hasil |
|---|---:|:---:|
| `teks #0F1319` / `permukaan #FFFFFF` | 18.63 | PASS |
| `teks #0F1319` / `dasar #F3F5F7` | 17.04 | PASS |
| `teks #0F1319` / `permukaan-2 #EBEFF2` | 16.11 | PASS |
| `teks #0F1319` / `primer-lembut #E0F4FC` | 16.42 | PASS |
| `teks-lembut #3A4450` / `permukaan #FFFFFF` | 9.89 | PASS |
| `teks-lembut #3A4450` / `dasar #F3F5F7` | 9.05 | PASS |
| `teks-lembut #3A4450` / `permukaan-2 #EBEFF2` | 8.56 | PASS |
| `teks-samar #55606C` / `permukaan #FFFFFF` | 6.41 | PASS |
| `teks-samar #55606C` / `dasar #F3F5F7` | 5.87 | PASS |
| `teks-samar #55606C` / `permukaan-2 #EBEFF2` | 5.54 | PASS |
| `tautan #0072A3` / `permukaan #FFFFFF` | 5.34 | PASS |
| `tautan #0072A3` / `dasar #F3F5F7` | 4.88 | PASS |
| `tautan #0072A3` / `permukaan-2 #EBEFF2` | 4.61 | PASS |
| `tautan #0072A3` / `primer-lembut #E0F4FC` | 4.70 | PASS |
| `di-primer #0F1319` / `primer #00AEEE` | 7.35 | PASS |
| `di-primer #0F1319` / `primer-hover #0099D4` | 5.77 | PASS |
| `di-bahaya #FFFFFF` / `bahaya #B42332` | 6.51 | PASS |
| `nav-teks #E3E8ED` / `nav #0F1319` | 15.11 | PASS |
| `nav-teks #E3E8ED` / `nav-panel #1A2129` | 13.17 | PASS |
| `nav-lembut #9BA5B0` / `nav #0F1319` | 7.45 | PASS |
| `nav-lembut #9BA5B0` / `nav-panel #1A2129` | 6.50 | PASS |
| `aksen-nav #00AEEE` / `nav #0F1319` | 7.35 | PASS |
| `aksen-nav #00AEEE` / `nav-panel #1A2129` | 6.41 | PASS |
| `di-nav-aktif #0F1319` / `nav-aktif #00AEEE` | 7.35 | PASS |
| `nav-sorot #F2C66D` / `nav #0F1319` | 11.60 | PASS |
| `nav-sorot #F2C66D` / `nav-panel #1A2129` | 10.11 | PASS |
| `sukses #176B43` / `sukses-latar #E2F5E9` | 5.74 | PASS |
| `warn #8A5700` / `warn-latar #FFF3D6` | 5.53 | PASS |
| `info #0072A3` / `info-latar #E0F4FC` | 4.70 | PASS |
| `bahaya #B42332` / `bahaya-latar #FDEBEC` | 5.66 | PASS |
| `sukses #176B43` / `permukaan #FFFFFF` | 6.52 | PASS |
| `warn #8A5700` / `permukaan #FFFFFF` | 6.10 | PASS |
| `info #0072A3` / `permukaan #FFFFFF` | 5.34 | PASS |
| `bahaya #B42332` / `permukaan #FFFFFF` | 6.51 | PASS |

### Teks, mode gelap

| Pasangan | Rasio | Hasil |
|---|---:|:---:|
| `teks #EEF2F5` / `permukaan #161B21` | 15.38 | PASS |
| `teks #EEF2F5` / `dasar #0F1319` | 16.55 | PASS |
| `teks #EEF2F5` / `permukaan-2 #20272F` | 13.39 | PASS |
| `teks #EEF2F5` / `primer-lembut #0E2A37` | 13.28 | PASS |
| `teks-lembut #C3CAD2` / `permukaan #161B21` | 10.47 | PASS |
| `teks-lembut #C3CAD2` / `dasar #0F1319` | 11.26 | PASS |
| `teks-lembut #C3CAD2` / `permukaan-2 #20272F` | 9.12 | PASS |
| `teks-samar #98A2AD` / `permukaan #161B21` | 6.68 | PASS |
| `teks-samar #98A2AD` / `dasar #0F1319` | 7.19 | PASS |
| `teks-samar #98A2AD` / `permukaan-2 #20272F` | 5.82 | PASS |
| `tautan #00AEEE` / `permukaan #161B21` | 6.83 | PASS |
| `tautan #00AEEE` / `dasar #0F1319` | 7.35 | PASS |
| `tautan #00AEEE` / `permukaan-2 #20272F` | 5.95 | PASS |
| `tautan #00AEEE` / `primer-lembut #0E2A37` | 5.90 | PASS |
| `di-primer #0F1319` / `primer #00AEEE` | 7.35 | PASS |
| `di-primer #0F1319` / `primer-hover #3DC2F2` | 9.04 | PASS |
| `di-bahaya #0F1319` / `bahaya #FF8D96` | 8.43 | PASS |
| `nav-teks #E3E8ED` / `nav #0A0D11` | 15.79 | PASS |
| `nav-teks #E3E8ED` / `nav-panel #1A2129` | 13.17 | PASS |
| `nav-lembut #9BA5B0` / `nav #0A0D11` | 7.79 | PASS |
| `nav-lembut #9BA5B0` / `nav-panel #1A2129` | 6.50 | PASS |
| `aksen-nav #00AEEE` / `nav #0A0D11` | 7.69 | PASS |
| `aksen-nav #00AEEE` / `nav-panel #1A2129` | 6.41 | PASS |
| `di-nav-aktif #0F1319` / `nav-aktif #00AEEE` | 7.35 | PASS |
| `nav-sorot #F2C66D` / `nav #0A0D11` | 12.12 | PASS |
| `nav-sorot #F2C66D` / `nav-panel #1A2129` | 10.11 | PASS |
| `sukses #65D69A` / `sukses-latar #173B2A` | 6.86 | PASS |
| `warn #F2C66D` / `warn-latar #3A2D16` | 8.34 | PASS |
| `info #00AEEE` / `info-latar #0E2A37` | 5.90 | PASS |
| `bahaya #FF8D96` / `bahaya-latar #451F2A` | 6.41 | PASS |
| `sukses #65D69A` / `permukaan #161B21` | 9.60 | PASS |
| `warn #F2C66D` / `permukaan #161B21` | 10.78 | PASS |
| `info #00AEEE` / `permukaan #161B21` | 6.83 | PASS |
| `bahaya #FF8D96` / `permukaan #161B21` | 7.83 | PASS |

### Batas komponen dan penanda fokus (ambang 3:1)

| Pasangan | Terang | Gelap | Hasil |
|---|---:|---:|:---:|
| `garis-kuat` / `permukaan` | 4.13 | 3.48 | PASS |
| `garis-kuat` / `dasar` | 3.78 | 3.75 | PASS |
| `garis-kuat` / `permukaan-2` | 3.57 | 3.03 | PASS |
| `tautan` (fokus, isi bar, bingkai segmen aktif) / `permukaan` | 5.34 | 6.83 | PASS |
| `tautan` (bingkai segmen aktif) / `permukaan-2` | 4.61 | 5.95 | PASS |
| `aksen-nav` / `nav` | 7.35 | 7.69 | PASS |
| `aksen-nav` / `nav-panel` | 6.41 | 6.41 | PASS |
| `primer` (tombol di atas nav) / `nav` | 7.35 | 7.69 | PASS |

### Pasangan yang gagal (jangan dipakai)

| Pasangan | Rasio | Keterangan |
|---|---:|---|
| `primer #00AEEE` / `permukaan #FFFFFF` | 2.53 | Biru merek tidak dipakai sebagai teks atau satu-satunya batas di permukaan terang; pilihan aktif diberi bingkai `tautan` (aturan 9) |
| `primer #00AEEE` / `permukaan-2 #EBEFF2` | 2.19 | Sama: segmen aktif di atas wadah abu wajib berbingkai `tautan` |
| `tautan #0072A3` / `nav #0F1319` | 3.49 | Tautan mode terang tidak dipakai di atas `nav`; di sana pakai `nav-teks` atau `aksen-nav` |
| `garis #DCE1E6` / `permukaan #FFFFFF` | 1.32 | Hanya untuk pemisah dekoratif, bukan batas input |

---

## 6. Mengubah warna

1. Ubah nilai di `frontend/src/assets/main.css` dan di tabel bagian 2 sekaligus.
2. Hitung ulang setiap pasangan yang memakai token tersebut, misalnya dengan `python3 ~/.claude/skills/antislop-human/contrast-check.py <hex1> <hex2>`.
3. Perbarui tabel bagian 5. Jika ada pasangan teks di bawah 4.5:1 atau batas komponen di bawah 3:1, cari nilai lain. Jangan menurunkan ambang.

---

## 7. Tema BMI

DIIP dipakai DTECH dan BMI (docs/multi-perusahaan.md). Akun BMI, dan superadmin yang memilih BMI, memakai tema BMI lewat atribut `data-perusahaan="bmi"` di `<html>`; blok tokennya ada di `frontend/src/assets/main.css` tepat sebelum `@layer base`. Hanya token identitas dan netral yang diganti. **Warna status (bagian 3) sama untuk kedua perusahaan**, kecuali `di-bahaya` mode gelap yang memakai abu-hitam latar.

**Sumber warna (permintaan pengguna 2026-11-12):** disamakan dengan sistem internal BMI (E-PROC), menggantikan palet dari logo (2026-11-10). Warna diambil dari tangkapan layar E-PROC mode terang dan gelap:

- **Sidebar maroon gelap di kedua mode**: `#301213` terang, `#210D0D` gelap. Teks menu abu terang `#D9D2D2`, label kelompok dan nama perusahaan abu `#A0A3AA`.
- **Menu aktif**: latar maroon yang sedikit lebih terang (`#461B1C` / `#371516`) bertulisan putih tebal dengan ikon merah `#FF5A60`, bukan pil terang seperti DTECH. Tokennya `nav-aktif`, `di-nav-aktif`, dan `ikon-nav-aktif` (bagian 2), dipakai juga di sidebar kecil dan kapsul bilah bawah HP.
- **Mode terang**: latar krem `#F4F1E8`, kartu `#FDFCF9`, kepala tabel `#F1ECE0`, teks biru tua `#131C33`.
- **Mode gelap**: abu-hitam netral (`#111214`, kartu `#18191C`), tanpa rona merah di halaman.
- **Merah tombol `#DF161E`** dengan teks putih di kedua mode (4.92:1). Di atas sidebar dan kartu sambutan (`.on-nav`) tombol utama tetap merah, tidak berubah terang seperti DTECH. Teks dan tautan memakai `#C0141B` di mode terang karena `#DF161E` hanya 4.35:1 di atas `dasar`, dan `#FF7A80` di mode gelap.
- **Lencana jumlah chat** (`nav-sorot`) memakai merah terang `#FF5A60` bertulisan `nav`. Angka lencana memakai warna `nav`, dan maroon di atas merah `#DF161E` hanya 3.50:1, jadi lencana memakai merah yang lebih terang. Lencana merah bertulisan putih seperti E-PROC butuh token teks lencana tersendiri.
- Warna bilah browser di HP (`theme-color`) mengikuti `nav` terang, `#301213` (`frontend/src/lib/active-company.js`).

**Portal publik netral (2026-11-15).** Beranda publik, daftar lowongan, dan detail lowongan tidak lagi memakai warna perusahaan: kartu, tombol filter, dan penanda perusahaan (`CompanyTag`) bergaya sama untuk DTECH dan BMI, dan perusahaan dibedakan lewat namanya. Atribut `data-aksen` beserta blok `[data-aksen="dtech"]` dan `[data-aksen="bmi"]` dihapus dari `main.css`. Penanda perusahaan memakai `teks-lembut` di atas `permukaan-2` (8.56:1 terang, 9.46:1 gelap) dan `nav-teks` di atas `nav-panel` untuk penanda di atas latar nav (13.17:1).

**`info` di tema BMI.** Sejak tema DTECH berganti biru `#00AEEE`, blok BMI mengunci `info` ke nilai lamanya (`#245FC7` / `#E8F0FF` terang, `#8AB4FF` / `#1B3150` gelap), supaya status "sedang berjalan" di aplikasi BMI tidak berubah. Pasangannya ada di tabel verifikasi di bawah.

| Token | Terang | Gelap |
|---|---|---|
| `dasar` | `#F4F1E8` | `#111214` |
| `permukaan` | `#FDFCF9` | `#18191C` |
| `permukaan-2` | `#F1ECE0` | `#25262A` |
| `teks` | `#131C33` | `#ECECEE` |
| `teks-lembut` | `#454E66` | `#C4C6CB` |
| `teks-samar` | `#5D6680` | `#A0A3AA` |
| `garis` | `#E6E1D4` | `#33363B` |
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
| `teks #ECECEE` / `permukaan-2 #25262A` | 12.81 | PASS |
| `teks #ECECEE` / `primer-lembut #3A1517` | 13.70 | PASS |
| `teks-lembut #C4C6CB` / `permukaan #18191C` | 10.29 | PASS |
| `teks-lembut #C4C6CB` / `dasar #111214` | 10.97 | PASS |
| `teks-lembut #C4C6CB` / `permukaan-2 #25262A` | 8.84 | PASS |
| `teks-samar #A0A3AA` / `permukaan #18191C` | 6.96 | PASS |
| `teks-samar #A0A3AA` / `dasar #111214` | 7.42 | PASS |
| `teks-samar #A0A3AA` / `permukaan-2 #25262A` | 5.98 | PASS |
| `tautan #FF7A80` / `permukaan #18191C` | 6.99 | PASS |
| `tautan #FF7A80` / `dasar #111214` | 7.45 | PASS |
| `tautan #FF7A80` / `permukaan-2 #25262A` | 6.01 | PASS |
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
| `garis-kuat #73767E` / `permukaan-2 #25262A` (3:1) | 3.33 | PASS |
| `primer #DF161E` / `permukaan #18191C` (3:1, meter dan tombol) | 3.58 | PASS |
| `primer #DF161E` / `nav #210D0D` (3:1, tombol di atas nav) | 3.79 | PASS |
| `aksen-nav #FF5A60` / `nav #210D0D` (3:1) | 6.10 | PASS |
| `ikon-nav-aktif #FF5A60` / `nav-aktif #371516` (3:1) | 5.37 | PASS |
