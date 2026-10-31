# Riwayat Pengerjaan

Catatan kronologis setiap perubahan pada repo ini. Entri terbaru selalu di atas.

Sumber utama untuk menyusun dokumentasi rilis dan changelog di akhir pekerjaan. Aturan pengisian ada di `CLAUDE.md`.

## Format entri

```md
## YYYY-MM-DD: Judul singkat perubahan

**Ruang lingkup:** backend | frontend | docs | infra (boleh lebih dari satu)

**Alasan:** kenapa perubahan ini dikerjakan, yaitu masalah atau permintaan yang mendasarinya.

**Perubahan:**

- `path/ke/file.js`: apa yang berubah di file ini.
- `path/ke/file-lain.vue`: dst.

**Verifikasi:** perintah yang dijalankan dan hasilnya (mis. `npm test`: 42 lulus, 0 gagal),
atau "belum diverifikasi" beserta alasannya.

**Catatan:** hal yang perlu diingat, misalnya utang teknis, langkah manual, atau dampak ke bagian lain.
```

Bagian Catatan opsional. Bagian lainnya wajib diisi.

---

# Entri

## 2026-10-31: Penunjuk dokumen acuan di CLAUDE.md

**Ruang lingkup:** docs

**Alasan:** sesi berikutnya perlu langsung membaca instruksi, DESIGN.md, dan warna.md tanpa diingatkan.

**Perubahan:**

- `CLAUDE.md`: aturan ketiga ditambahkan, yaitu daftar dokumen di `docs/` yang wajib dibaca dan kapan masing-masing dipakai. Kalimat pembuka diubah dari "Dua aturan" menjadi "Tiga aturan".

**Verifikasi:** belum diverifikasi. Aturan baru baru berlaku setelah sesi baru dibuka.

## 2026-10-31: Dokumen desain, warna, dan penyesuaian instruksi

**Ruang lingkup:** docs

**Alasan:** warna.md disalin dari proyek lain sehingga ada token ganda, path yang salah, dan pasangan warna yang belum diuji. Proyek belum punya arah tipografi, jarak, dan tata letak. Instruksi pengerjaan perlu disesuaikan dengan kerangka kode yang sudah ada (Prisma, struktur per modul, prefix API, format error).

**Perubahan:**

- `docs/warna.md`: ditulis ulang. Nilai palet tetap. Token `aksen` yang punya dua nilai dipecah menjadi `primer` dan `aksen-nav`, ditambah token `garis`, `primer-hover`, `primer-lembut`, pemetaan warna status, aturan pemakaian, daftar pasangan yang gagal, dan path CSS diganti ke `frontend/src/assets/main.css`.
- `docs/DESIGN.md`: baru. Kesan visual dan dial, motif Jejak Tahap, tipografi IBM Plex, skala jarak, tata letak per lebar layar, komponen, keadaan layar, gerak, tema, dan alasan setiap keputusan.
- `docs/instruksi-alur-pengeerjaan.md`: Prisma menggantikan knex, struktur per modul ditetapkan beserta isi file per modul, format respons dan error disamakan dengan helper yang ada, `APP_TIMEZONE` menggantikan `TZ`, langkah Fase 0 disesuaikan dengan kerangka awal, rujukan ke DESIGN.md dan warna.md.
- `docs/riwayat-pengerjaan.md`: template entri dibungkus blok kode, tanda pisah panjang diganti titik dua, ruang lingkup memakai `backend`/`frontend`.

**Verifikasi:** seluruh pasangan di warna.md bagian 5 (56 pasangan, kedua mode) dihitung ulang dengan formula WCAG 2.x. Semua pasangan teks lolos 4.5:1, semua batas komponen lolos 3:1, dan 4 pasangan yang gagal dicatat sebagai larangan. Tidak ada perubahan kode, jadi tidak ada test yang dijalankan.

**Catatan:** DESIGN.md masih berstatus usulan dan belum disetujui. Pustaka ikon, logo, dan nama perusahaan belum diputuskan.
