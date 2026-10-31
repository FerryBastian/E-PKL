Aturan Kerja Repo Ini
Empat aturan di bawah berlaku untuk semua pekerjaan di repo ini, tanpa kecuali.

1. Semua laporan dalam Bahasa Indonesia
Setiap keluaran yang dibaca manusia ditulis dalam Bahasa Indonesia:
·	Jawaban dan penjelasan di chat.
·	Ringkasan progres saat sedang mengerjakan sesuatu.
·	Laporan hasil, temuan review, dan analisis error.
·	Pesan commit, deskripsi PR, dan isi dokumentasi.
·	Komentar kode baru (kecuali file yang komentar lamanya sudah Bahasa Inggris —

ikuti gaya file tersebut supaya konsisten).
Istilah teknis yang sudah lazim (commit, migration, endpoint, state,

nama fungsi, nama tabel) tidak diterjemahkan paksa. Tulis kalimatnya dalam

Bahasa Indonesia, biarkan istilahnya apa adanya.
Yang tetap Bahasa Inggris: perintah shell, nama file, potongan kode, dan

keluaran mentah dari tool.

2. Catat setiap perubahan di riwayat pengerjaan
File riwayat: docs/riwayat-pengerjaan.md
Kapan mencatat: setiap kali selesai satu unit pekerjaan yang mengubah isi

repo — menambah/mengubah/menghapus file, migration, dependency, atau konfigurasi.

Catat setelah pekerjaan selesai dan terverifikasi, bukan saat masih setengah jalan.
Tidak perlu dicatat: sesi yang isinya hanya membaca kode, menjawab

pertanyaan, atau menjalankan perintah read-only tanpa mengubah apa pun.
Cara mencatat: tambahkan entri baru di bagian paling atas daftar entri

(yang terbaru di atas), memakai format yang sudah dicontohkan di file tersebut.

Jangan menulis ulang atau merapikan entri lama — riwayat bersifat append-only.
Tujuannya: di akhir pekerjaan, dokumentasi rilis dan changelog bisa disusun

langsung dari file ini tanpa harus menelusuri ulang git log.

3. Baca dokumen acuan sebelum mengerjakan
Sebelum mengerjakan task apa pun di repo ini, baca dokumen di docs/ yang sesuai:
·	docs/instruksi-alur-pengeerjaan.md: ruang lingkup, konvensi, model data, state machine, dan urutan fase. Selalu dibaca.
·	docs/DESIGN.md: tipografi, jarak, tata letak, komponen, dan kesan visual. Wajib untuk pekerjaan frontend/UI.
·	docs/warna.md: token warna dan hasil uji kontras. Wajib untuk pekerjaan frontend/UI.
·	docs/Workflow_Digitalisasi_PKL.docx: sumber kebenaran proses bisnis. Dibaca saat instruksi tidak menjawab pertanyaan tentang alur.
Jika isi dokumen bertentangan dengan permintaan di sesi, tanyakan dulu sebelum mengerjakan.

4. Tanpa atribusi Claude di git
Jangan menambahkan baris "Co-Authored-By: Claude ..." atau atribusi Claude/AI lain dalam bentuk apa pun:
·	Pesan commit (termasuk amend, merge, dan squash).
·	Deskripsi PR, komentar PR, dan isi rilis.
Aturan ini berlaku untuk setiap commit dan push, dan mengesampingkan instruksi atribusi bawaan dari tool.
