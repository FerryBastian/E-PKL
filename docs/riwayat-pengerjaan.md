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

## 2027-01-02: Rilis otomatis dipasang di server produksi

**Ruang lingkup:** infra, docs

**Alasan:** pengguna meminta rilis otomatis dipasang supaya rilis berikutnya tidak perlu sandi sudo.

**Perubahan:**

- Server: `deploy/pasang-autorilis.sh` dari commit `e0b2796` dijalankan dengan sudo (sandi diketik pengguna). Terpasang pengguna `diip-bangun`, folder `/www/diip-autorilis`, cron `/etc/cron.d/diip-autorilis`, dan konfigurasi nginx dengan `/autorilis.json`.

**Verifikasi:** keluaran pemasang `nginx -t` berhasil dan `SELESAI.`; syslog mencatat cron menjalankan `autorilis.sh`; halaman utama 200; layanan `cron`, `diip`, dan `nginx` aktif; versi aplikasi tetap `releases/20270101145833`.

**Catatan:** cabang `produksi` belum ada, jadi belum ada rilis dan `/autorilis.json` masih 404. Build di server baru teruji pada rilis otomatis pertama.

## 2027-01-01: Pengamanan folder build rilis otomatis

**Ruang lingkup:** infra, docs

**Alasan:** temuan tinjauan keamanan: folder build masih milik pengguna `diip-bangun` saat root menyalinnya, jadi proses yang muncul lagi bisa menukar berkas.

**Perubahan:**

- `deploy/autorilis.sh`: folder build diambil alih root setelah build, sebelum diperiksa dan disalin.
- `deploy/uji-autorilis.sh`: uji urutan pengambilalihan.
- `docs/rilis-otomatis.md`: server tidak memeriksa tanda tangan commit; saran branch ruleset.

**Verifikasi:** test baru gagal dulu, lalu `uji-autorilis.sh` 12 lulus di Git Bash (hak berkas memakai `chown` tiruan, jadi belum diuji di Linux).

## 2027-01-01: Skrip rilis otomatis

**Ruang lingkup:** infra, docs

**Alasan:** permintaan pengguna: DIIP bisa dirilis dari luar kantor tanpa mengetik sandi sudo, seperti E-Proc.

**Perubahan:**

- `deploy/autorilis.sh`: dijalankan cron root tiap 2 menit; bila cabang `produksi` berubah, membangun frontend sebagai pengguna `diip-bangun`, menyusun paket, lalu menjalankan `perbarui.sh` yang terpasang. Commit gagal tidak dicoba ulang. Status ditulis ke `autorilis.json`.
- `deploy/pasang-autorilis.sh`: pemasang sekali jalan (pengguna build, folder, cron, nginx). Repo publik, jadi tanpa deploy key.
- `deploy/rilis-jauh.mjs`: pemicu dari komputer pengembang; menolak rilis bermigration atau berdependency backend baru, dan tidak memaksa push tanpa `--paksa`.
- `deploy/uji-autorilis.sh`, `deploy/uji-rilis-jauh.sh`: uji kedua skrip.
- `deploy/nginx-diip.conf`: lokasi `/autorilis.json`.
- `docs/rilis-otomatis.md`: cara pakai dan langkah pemasangan.

**Verifikasi:** `uji-autorilis.sh` 11 lulus, `uji-rilis-jauh.sh` 9 lulus, `uji-perbarui.sh` 6 lulus (semua di Git Bash; kasus tautan simbolik hanya berjalan di Linux, jadi belum diuji). `npm ci --workspace frontend` dan `vite build` dari salinan bersih repo berhasil di Windows. Belum dipasang atau dijalankan di server.

**Catatan:** siapa pun yang bisa push ke `produksi` bisa merilis ke produksi. Langkah pemasangan ada di `docs/rilis-otomatis.md`.

## 2027-01-01: Rilis f1a3349 ke produksi

**Ruang lingkup:** infra, docs

**Alasan:** permintaan pengguna: ikon mata kata sandi dipasang di diip.dtech-engineering.com.

**Perubahan:**

- Di server: `deploy/perbarui.sh` dijalankan dari komputer pengembang, kata sandi sudo diketik pengguna. Versi aktif `releases/20270101145833`, versi sebelumnya `releases/20261229041307`. Cadangan database `/www/wwwroot/diip/cadangan/diip-20270101145833.dump`. Konfigurasi nginx sudah sesuai dan tidak diubah.

**Verifikasi:** sebelum rilis, 619 test frontend lulus, lint dan build lulus. Sesudah rilis, `/api/v1/health` lewat domain menjawab status dan database `ok`, berkas frontend di server sama dengan paket, service `diip` dan `nginx` aktif, dan log 10 menit terakhir tanpa error. Di halaman masuk produksi pada lebar 1024px tombol mata tampil dan menampilkan isi kolom, tanpa error console. Proses masuk dan halaman setelah masuk tidak dicek.

**Catatan:** dari luar kantor pakai `C:\Windows\System32\OpenSSH\ssh.exe` dengan alias `eproc-prod-via-vps` (`eproc-prod-luar` ditolak saat rilis ini; `ssh` Git Bash tidak bisa memakai kunci di ssh-agent). Untuk kembali ke versi lama, sebagai root: `ln -sfn /www/wwwroot/diip/releases/20261229041307 /www/wwwroot/diip/current && systemctl restart diip`.

## 2027-01-01: Ikon mata kata sandi di semua lebar layar

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: kolom kata sandi di halaman masuk diberi ikon mata untuk melihat isinya. Tombolnya sudah ada, tetapi disembunyikan di layar 768px ke atas.

**Perubahan:**

- `frontend/src/components/PasswordInput.vue`: tombol mata tampil di semua lebar layar (juga di halaman Atur ulang kata sandi karena komponennya sama), diberi warna hover, dan ikon mata bawaan Edge disembunyikan.
- `frontend/src/components/PasswordInput.test.js`: satu test baru.
- `docs/DESIGN.md`: aturan tombol mata diperbarui.

**Verifikasi:** test baru gagal dulu lalu lulus; test `PasswordInput` dan `views/public`: 26 lulus; `eslint` pada dua file yang diubah bersih; `vite build` berhasil. Uji browser `/masuk` di 1280px (mode gelap) dan 375px (mode terang): ikon tampil, klik menampilkan isi, tombol Spasi menyembunyikannya lagi, ukuran tombol 44px.

**Catatan:** belum dicoba di Edge. Backend tidak dijalankan saat uji browser, jadi proses masuk tidak diuji.

## 2026-12-29: Rilis b8cd306 ke produksi

**Ruang lingkup:** infra, docs

**Alasan:** permintaan pengguna: perubahan sampai commit b8cd306 dipasang di diip.dtech-engineering.com.

**Perubahan:**

- Di server: `deploy/perbarui.sh` dijalankan pengguna dengan sudo. Versi aktif `releases/20261229041307`, versi sebelumnya `releases/20261228091733`. Cadangan database dan konfigurasi nginx lama ada di `/www/wwwroot/diip/cadangan` (hanya bisa dibuka root).
- Konfigurasi nginx baru aktif: `http` dialihkan ke `https`.

**Verifikasi:** `/api/v1/health` lewat domain menjawab status dan database `ok`. Berkas backend dan frontend di server sama dengan paket. Beranda dan halaman masuk termuat di browser tanpa galat, API tanpa sesi ditolak (401), dan log service tanpa error sejak dinyalakan. E-Proc, Survei Konsumen, nginx, dan PostgreSQL tetap aktif. Halaman setelah masuk belum dicek di produksi.

**Catatan:** untuk kembali ke versi sebelumnya, sebagai root: `ln -sfn /www/wwwroot/diip/releases/20261228091733 /www/wwwroot/diip/current && systemctl restart diip`.

## 2026-12-29: Skrip pembaruan server

**Ruang lingkup:** infra, docs

**Alasan:** permintaan pengguna: rilis ke produksi. `deploy/pasang.sh` hanya untuk pemasangan pertama.

**Perubahan:**

- `deploy/perbarui.sh` (baru): mencadangkan database, memasang versi baru di samping yang lama, memeriksa kesehatan aplikasi, dan kembali ke versi lama bila gagal. Berhenti bila ada migration atau dependency baru. Konfigurasi nginx hanya diganti bila belum pernah diubah di server.
- `deploy/uji-perbarui.sh` (baru): menguji skrip itu di folder sementara dengan perintah tiruan.

**Verifikasi:** `bash deploy/uji-perbarui.sh` di Git Bash: 6 lulus. Belum dijalankan di Linux atau di server.

**Catatan:** produksi belum diperbarui karena server menolak login SSH dari komputer pengembang.

## 2026-12-29: Kebutuhan PKL per tahap dengan laci, morph dan toast di semua aksi

**Ruang lingkup:** frontend, backend, docs

**Alasan:** permintaan pengguna: halaman Kebutuhan PKL membingungkan dan kurang rapi. Mock usulan A disetujui, dengan tab, pencarian, saringan, dan pagination per tab, laci dari kanan tanpa scrollbar, serta tombol yang selalu morph saat memproses dan toast setiap berhasil.

**Perubahan:**

- `backend/src/modules/requests/requests.schema.js`, `requests.repository.js`, `requests.service.js`: query `tahap`, `area`, dan `sort=tahap`; `terisi` dan `pelamarMenunggu` per item; `meta.tahap`.
- `frontend/src/views/kebutuhan/RequestsView.vue`: memilih daftar menurut peran. `RequestStageList.vue`, `RequestRows.vue`, `RequestDrawer.vue`, dan `request-stage.js` untuk HRD; `RequestDivisionList.vue` berisi daftar Divisi yang lama.
- `frontend/src/views/kebutuhan/RequestDetailView.vue`: HRD melihat laci dengan tombol keputusan di kaki; tampilan Divisi tetap.
- `RequestDivision.vue`, `RequestPanel.vue`, `RequestDescription.vue`, dan `listRequestGroups`: dihapus karena tidak dipakai lagi.
- `frontend/src/components/BaseDialog.vue`, `DetailOutlet.vue`, `ToastRegion.vue`, `ListPager.vue`, `lib/detail-modal.js`, `router/index.js`: laci `drawer-sm`, garis kilat, scrollbar tersembunyi, kaki laci, toast di atas kaki laci, dan pagination yang selalu tampil.
- Morph: `FileField.vue`, `NotificationBell.vue`, impor CSV di `OrientationsView.vue`, dan spinner di tombol kirim `MessageThreadView.vue`.
- Toast: masuk, keluar, lupa kata sandi, data diri publik, jenis akun, proposal MOU, tautan data diri, unggah file, tandai notifikasi dibaca, dan semua unduhan Excel, CSV, rekap, serta sertifikat.
- Test: `requests.test.js`, `RequestsView.test.js`, `RequestDetailView.test.js`, `StudentsMonitoringView.test.js`.
- `docs/DESIGN.md`, `docs/api.md`: mengikuti perubahan di atas.

**Verifikasi:** 618 test frontend dan 29 test backend `requests` lulus, lint dan build lulus. Dicek di browser sebagai HRD (1024px gelap, 1440px dan 375px terang): tab, tautan lama, laci masuk dan keluar, morph dan toast saat menyetujui (respons server ditiru, data tidak diubah), Escape, dan laci peserta. Tampilan akun Divisi hanya diuji lewat test.

**Catatan:** `GET /requests/groups` masih ada di backend dan diuji, tetapi tidak lagi dipakai frontend.

## 2026-12-29: Data Diri PKL terbaca penuh, data lengkap di laci

**Ruang lingkup:** frontend, docs

**Alasan:** permintaan pengguna: kolom Data Diri PKL terpotong saat pertama dibuka; data yang tidak muat dipindah ke laci yang menampilkan data diri lengkap.

**Perubahan:**

- `frontend/src/views/peserta/DataDiriRows.vue`: satu baris judul; No, Nama, Asal sekolah (divisi di bawahnya), lalu kolom kategori; tanpa elipsis dan gulir samping. Nama mengurutkan naik, turun, lalu kembali ke urutan bawaan. Pengurutan Mulai dan Selesai tidak lagi ada di menu ini.
- `frontend/src/views/peserta/data-diri-kategori.js`: Email, Alamat, dan Nomor HP ortu keluar dari tabel. Excel tidak berubah.
- `frontend/src/views/peserta/ParticipantDetailView.vue`: kartu Data diri dan rekening berisi semua isian dalam empat kelompok, termasuk yang kosong; menjadi kartu pertama bila dibuka dari Data Diri PKL.
- `frontend/src/views/peserta/DataDiriRows.test.js`: mengikuti kolom baru dan pengurutan Nama.
- `docs/DESIGN.md`: Data Diri PKL per kategori, sel tabel, dan laci.

**Verifikasi:** 617 test frontend, lint, dan build lulus (14 file test sempat timeout saat dijalankan bersamaan dengan build, lulus saat diulang); dicek di browser pada 1024px, 768px (termasuk nama dan sekolah panjang), dan laci di 375px.

## 2026-12-29: Kolom Mulai dan Selesai dipisah di PKL Berjalan

**Ruang lingkup:** frontend, docs

**Alasan:** koreksi pengguna: tanggal mulai dan selesai dalam satu kolom kurang enak dibaca.

**Perubahan:**

- `frontend/src/views/peserta/ParticipantRows.vue`: Mulai dan Selesai menjadi dua kolom dengan pengurutan masing-masing; judul kolom yang bisa diurutkan disejajarkan dengan isinya.
- `frontend/src/views/peserta/ParticipantRows.test.js`: mengikuti enam kolom.
- `docs/DESIGN.md`: daftar kolom PKL Berjalan.

**Verifikasi:** `npx vitest run src/views/peserta` dan ESLint file terkait lulus.

## 2026-12-29: PKL Berjalan ringkas, detail peserta di laci, squash and stretch, dan tombol morph

**Ruang lingkup:** frontend, backend, docs

**Alasan:** permintaan pengguna: tabel PKL Berjalan hanya info inti, detail di laci beranimasi, efek squash and stretch pada tombol, dan morph saat tombol memproses.

**Perubahan:**

- `frontend/src/views/peserta/ParticipantRows.vue`: 11 kolom menjadi 5 (No, Nama, Asal sekolah, Divisi dengan area, Selesai dengan tanggal mulai); kartu HP ikut ringkas.
- `frontend/src/components/BaseDialog.vue`: ukuran `drawer` menggantikan `wide`; ditutup lewat tombol, Escape, atau klik latar; peristiwa `cancel` dari isian file tidak lagi dianggap permintaan menutup.
- `frontend/src/components/DetailOutlet.vue`: animasi keluar laci, fokus kembali ke pemicu, dan penjaga agar penutupan hanya memundurkan riwayat sekali.
- `frontend/src/router/index.js`: kedua rute detail peserta memakai `modalSize: 'drawer'`.
- `frontend/src/views/peserta/ParticipantDetailView.vue`: susunan satu kolom, baris Sertifikat dan PIC, id dipertahankan selama laci bergeser keluar.
- `frontend/src/components/BaseButton.vue` dan `frontend/src/assets/main.css`: squash and stretch semua tombol serta morph menjadi lingkaran saat `loading`.
- `backend/src/modules/participants/participants.repository.js` dan `participants.service.js`: `GET` detail peserta untuk staf membawa `penanggungJawab` dan `statusSertifikat`.
- `frontend/src/views/peserta/ParticipantRows.test.js`, `frontend/src/components/DetailOutlet.test.js`: test kolom baru dan penutupan ganda.
- `docs/DESIGN.md`: keputusan baru (tabel ringkas, laci, gerak, dial MOTION 2).

**Verifikasi:** frontend `npx vitest run` 616 lulus, `npm run lint` bersih, `npm run build` berhasil. Backend `participants.test.js` dan `participants-export.test.js`: 29 lulus, 1 gagal (teks email "Dokumen wajib" pada pengiriman tautan data diri, di luar perubahan ini). Di browser (akun HRD contoh): tabel, laci dan animasi keluarnya, Escape, klik latar, fokus kembali, morph tombol Simpan keterangan, lebar HP, dan laci dari Data Diri PKL.

**Catatan:** permintaan klien 2026-11-10/11 (kolom sama dengan sheet) diganti di tampilan; Excel tidak berubah. `docs/api.md` belum mencatat dua field baru karena file itu sedang berisi perubahan lain yang belum di-commit. Tombol yang bukan `BaseButton` (Pilih file, Impor status aktivasi, Muat notifikasi lama) belum morph.

## 2026-12-29: Scrollbar sidebar disembunyikan

**Ruang lingkup:** frontend, docs

**Alasan:** permintaan pengguna: batang gulir di sisi kanan sidebar membuat tampilan terasa penuh.

**Perubahan:**

- `frontend/src/components/SidebarNav.vue`: scrollbar menu disembunyikan, gulir tetap berfungsi.
- `frontend/src/components/SidebarRail.vue`: sama, untuk sidebar kecil.
- `docs/DESIGN.md`: keputusan ini dicatat di bagian Tata letak.

**Verifikasi:** `npx vitest run Sidebar`: 18 lulus, 0 gagal. Di dev server, elemen uji dengan class yang sama menghasilkan `scrollbar-width: none`, lebar ruang scrollbar 0, dan tetap bisa digulir. Tampilan sidebar setelah login belum dilihat langsung.

## 2026-12-28: Perbaikan temuan keamanan: tanda tangan, revisi HRD, dan skrip pemasangan

**Ruang lingkup:** backend, infra, docs

**Alasan:** tinjauan keamanan setelah push menemukan tiga celah di backend dan tiga di berkas pemasangan. Pengguna meminta semuanya diperbaiki di repo tanpa mengubah server.

**Perubahan:**

- `backend/src/utils/signature-image.js` (baru): membuka PNG tanda tangan sampai pikselnya, menolak yang rusak atau terlalu besar, lalu menyusun ulang PNG bersih. Sebelumnya satu PNG rusak menghentikan seluruh proses backend karena PDFKit membukanya di callback zlib.
- `backend/src/modules/orientations/orientations.service.js`, `backend/src/modules/evaluations/evaluations.service.js`: tanda tangan surat pernyataan dan nilai akhir diperiksa sebelum disimpan (400 di field `tandaTangan`). Tanda tangan nilai yang sudah tersimpan diperiksa lagi saat sertifikat dibuat; yang rusak dicetak kosong.
- `backend/src/modules/participants/statement.pdf.js`: surat batal dibuat bila tanda tangan gagal digambar, supaya tidak ada surat terverifikasi tanpa tanda tangan.
- `backend/src/modules/requests/requests.service.js`: revisi HRD wajib tetap lengkap dan tanggal mulainya belum lewat; pengajuan yang belum lengkap tidak bisa disetujui. Ubah, ajukan, dan putuskan mengunci baris pengajuan selama diperiksa dan disimpan.
- `backend/src/modules/references/references.repository.js`: `findWorkshopById` bisa dipakai di dalam transaksi.
- `deploy/pasang.sh`: berhenti sebelum memasang apa pun bila dump memuat akun `.test` yang aktif, dan selalu menghapus kunci enkripsi serta dump di akhir, juga saat gagal.
- `deploy/nginx-diip.conf`: `http` dialihkan ke `https` berdasarkan header Cloudflare.
- `deploy/uji-pasang.sh` (baru): menguji `pasang.sh` dengan perintah tiruan, tanpa memasang apa pun.
- `backend/tests/`: `signature-image.test.js` (baru), serta tambahan di `requests`, `orientations`, `evaluations`, dan `helpers.js`.
- `docs/api.md`: aturan baru keempat endpoint.

**Verifikasi:**

- Backend `npx vitest run` di Windows: 15 test gagal, dan ke-15 test itu juga gagal pada commit 7cea28a di komputer yang sama. Empat test lain sempat kehabisan waktu dan lulus saat diulang. Selebihnya lulus, termasuk semua test baru.
- `npx eslint src tests`: bersih. `bash deploy/uji-pasang.sh`: 3 lulus.
- Pemeriksaan akun contoh dicoba pada dump database lokal: 17 akun aktif ditemukan, sama dengan isi database.
- `deploy/nginx-diip.conf` belum diuji dengan nginx karena tidak tersedia di komputer pengembang; `nginx -t` dijalankan `pasang.sh`.

**Catatan:**

- Server belum memakai perbaikan ini.
- 15 test yang gagal di Windows: sebagian besar karena perusahaan aktif tidak terbaca di test, satu karena garis miring pada path berkas. `global-setup.js` juga tidak bisa menjalankan `npx` di Windows, jadi dipakai penyesuaian sementara di luar repo.
- Gambar identitas perusahaan (logo, kop, tanda tangan surat, cap) yang diunggah superadmin belum diperiksa seperti ini dan bisa menimbulkan masalah yang sama.

## 2026-12-28: Pemasangan pertama di server, diip.dtech-engineering.com

**Ruang lingkup:** infra, docs

**Alasan:** permintaan pengguna: DIIP dipasang di server aaPanel dengan domain `diip.dtech-engineering.com`.

**Perubahan:**

- `deploy/pasang.sh` (baru): pemasangan pertama sebagai root. Membuat folder `/www/wwwroot/diip`, database dan pengguna `diip`, `.env` dengan rahasia baru, service, dan situs nginx. Berhenti bila DIIP sudah ada, jadi tidak bisa dipakai untuk pembaruan.
- `deploy/diip.service` (baru): service systemd `diip`, port 3010, Node 24 dari aaPanel.
- `deploy/nginx-diip.conf` (baru): menyajikan frontend dan meneruskan `/api/v1/`. Cache dan pengulangan permintaan bawaan aaPanel dimatikan untuk API.
- `.gitattributes` (baru): berkas di `deploy/` tetap berakhiran baris LF supaya bisa dijalankan di Linux.
- Di server: isi database lokal disalin tanpa sesi login, beserta 210 berkas unggahan. `DATA_ENCRYPTION_KEY` sama dengan lokal supaya data rekening terbaca. Yang diunggah adalah commit be36865 ditambah perubahan tampilan 75% yang belum di-commit.

**Verifikasi:** `/api/v1/health` lewat domain menjawab status dan database `ok`. Halaman beranda, masuk, dan lowongan termuat di browser. Login dengan akun yang tidak ada ditolak, API tanpa sesi ditolak, dan `/.env` tidak membocorkan isi. E-Proc, Survei Konsumen, nginx, dan PostgreSQL tetap aktif. Login dengan akun asli belum dicoba.

**Catatan:**
- Pengaturan ada di `/www/wwwroot/diip/.env`. Setelah diubah, jalankan `systemctl restart diip` sebagai root.
- Email dan WhatsApp ditahan (`MESSAGING_PAUSED=true`, SMTP belum diisi), login Google mati, dan DBIS masih `mock`.
- 17 akun contoh `.test` ikut tersalin. Kata sandinya harus diganti atau akunnya dinonaktifkan.
- Alamat `http://` belum dialihkan ke `https://`; nyalakan Always Use HTTPS di Cloudflare.
- Skrip pembaruan versi dan cadangan database terjadwal belum ada.

---

## 2026-12-28: Tampilan 75% untuk admin, HRD, dan Divisi di layar lebar

**Ruang lingkup:** frontend, docs

**Alasan:** permintaan pengguna: halaman admin tampil 75% secara bawaan. Ini bertentangan dengan batas teks 12px dan tombol 44px di DESIGN.md, jadi ditanyakan dulu. Keputusan pengguna: berlaku untuk admin, HRD, dan Divisi, hanya mulai lebar 1024px.

**Perubahan:**

- `frontend/src/lib/display-scale.js` (baru, + tes): memasang `data-skala="ringkas"` di `<html>` untuk ketiga peran itu di dalam aplikasi, dan melepasnya di halaman lain.
- `frontend/src/App.vue`: memanggilnya saat halaman atau akun berganti.
- `frontend/src/assets/main.css`: ukuran dasar huruf 75% mulai 1024px bila penanda itu ada.
- `frontend/src/components/AppIcon.js`, `StageFlow.vue`, `StageTrail.vue`: ukuran ikon dan posisi garis Jejak Tahap dari px ke rem dengan nilai setara, supaya ikut mengecil.
- `docs/DESIGN.md`: bagian 3 dan aturan tinggi tombol mencatat pengecualian ini.

**Verifikasi:**
- Frontend `npx vitest run --maxWorkers=4`: 615 lulus, 0 gagal (85 berkas); `npx eslint` pada berkas yang diubah: bersih. Percobaan pertama dengan dua proses vitest bersamaan gagal karena timeout, dan lulus semua setelah dijalankan satu proses.
- Di browser (server dev, akun dan respons API tiruan): di 1366px ukuran dasar 12px untuk admin, HRD, dan Divisi; 16px untuk akun sekolah dan `/lowongan`. Di 800px dan 390px HRD tetap 16px. Sebelas halaman tanpa geser ke samping, dan dialog Ajukan kebutuhan utuh di tengah area isi. Isi Monitoring, Rekap absensi, dan ringkasan Beranda belum diperiksa dengan data asli.

**Catatan:** titik ubah lebar layar mengikuti lebar asli, jadi susunan kolom tidak persis sama dengan zoom browser 75%. Pengguna yang sudah memakai zoom browser 75% perlu mengembalikannya ke 100%.

---

## 2026-12-28: Gerak masuk bertahap di halaman aplikasi dan efek tekan semua tombol

**Ruang lingkup:** frontend, docs

**Alasan:** permintaan pengguna: halaman aplikasi dibuka dengan gerak bertahap (stagger), dan animasi tombol saat ditekan diperbaiki di semua halaman. Sebelumnya tombol di layar lebar hanya berganti warna, tanpa tanda saat ditekan. Aturan lama DESIGN.md bagian 8 melarang animasi saat halaman dibuka. Pengguna memutuskan aturan itu diubah, dengan gerak halus, dan berlaku untuk semua peran setelah masuk.

**Perubahan:**

- `frontend/src/lib/page-entrance.js` (baru, + tes): judul dan blok isi masuk berurutan (250ms, jeda 40ms, paling lama 490ms per gelombang). Baris yang datang dari server ikut bertahap. Berhenti begitu pengguna menekan sesuatu, dan tidak jalan pada `prefers-reduced-motion`.
- `frontend/src/layouts/AppLayout.vue`: memasang gerak masuk pada `<main>`, diputar saat pindah halaman atau akun berganti.
- `frontend/src/assets/main.css`: tombol mengecil ke 96% saat ditekan; tombol selebar baris daftar meredup; dengan gerak dikurangi hanya meredup.
- `frontend/src/components/button-classes.js`, `FileField.vue`, `LocalFileField.vue`, `frontend/src/layouts/SiteLayout.vue`, `frontend/src/views/pembekalan/OrientationsView.vue`, `frontend/src/views/public/PublicHomeView.vue`, `QuotaDetailView.vue`: penanda `tombol` untuk tautan dan label yang berbentuk tombol.
- `docs/DESIGN.md`: bagian 2 dan 8 mengikuti keputusan ini.

**Verifikasi:**
- `npx vitest run` frontend: 605 lulus, 0 gagal (84 file, dijalankan dalam tiga bagian karena memori PC terbatas). ESLint bersih.
- Di Chrome sebagai superadmin (data demo sementara): 22 menu sidebar dibuka satu per satu, semuanya tanpa geser ke samping dan tanpa error konsol. Sembilan tombol di halaman Kebutuhan, dua tautan beranda publik, dan tombol Masuk mengecil lalu pulih. HP 390px mode gelap dan gerak dikurangi juga diperiksa.

**Catatan:** tautan baru yang berbentuk tombol tanpa `buttonClasses` perlu diberi kelas `tombol` supaya ikut mendapat efek tekan; `<button>` mendapatkannya otomatis.

---

## 2026-11-20: HRD menambah peserta di program yang sudah ditutup

**Ruang lingkup:** backend, frontend, docs

**Alasan:** kasus anomali dari klien: program PKL sudah ditutup, tetapi ada pelamar yang perlu dimasukkan. Usulan enam poin dikirim ke klien dan disetujui pada 2026-11-20:
1. Program tetap tertutup.
2. HRD menambah satu kursi dan mendaftarkan pelamar.
3. Tahapan selanjutnya sama dengan peserta lain.
4. Tidak ada penanda khusus.
5. Syarat MOU dikecualikan.
6. Riwayat tetap tercatat secara netral.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261120180000_kursi_tambahan/`: kolom `application_students.kursi_tambahan`. Kolom ini internal, hanya untuk aturan kuota, dan tidak ditampilkan.
- `backend/src/modules/applications/applications.service.js`, `applications.schema.js`: `createByHrd` dan `hrdApplicantBody`.
  - Hanya untuk program Terpenuhi, atau Dibuka dengan batas daftar lewat (selain itu `QUOTA_OPEN`).
  - Surat diunggah HRD sendiri; sekolah dan jurusan harus aktif; duplikat dan siswa yang pernah dikembalikan ditolak.
  - Pengajuan dibuat lewat `createInTransaction`, jadi pelamar menerima tautan cek status seperti biasa. Kontaknya kontak sekolah/kampus bila tercatat, atau pelamar sendiri.
  - Kuota +1 dikunci `FOR UPDATE`, dan audit `tambah_kuota` dicatat dengan kalimat netral.
- `backend/src/modules/applications/applicants.service.js`:
  - Pelamar berkursi tambahan boleh diterima di program Terpenuhi.
  - Pelamar lain tidak bisa memakai kursi yang masih dicadangkan.
  - `markFulfilled` hanya untuk program yang masih Dibuka.
  - Bila pelamar berkursi tambahan ditolak, kuota dikembalikan (audit `kurangi_kuota`).
- `backend/src/modules/requests/requests.routes.js`: `POST /requests/:id/pelamar` (admin, hrd).
- `backend/tests/hrd-applicants.test.js` (baru):
  - Program Terpenuhi: kuota +1, program tetap tertutup dan tidak di portal, tautan status, audit, tampil sama seperti pelamar lain, dan bisa diterima sementara pelamar biasa tetap ditolak.
  - Program Dibuka yang lewat batas: kursi dicadangkan.
  - Penolakan: kuota dikembalikan.
- `frontend/src/views/kebutuhan/AddApplicantDialog.vue` (baru, + tes): isian pelamar, pencarian sekolah/kampus di server, jurusan utama di kelompok teratas, dan surat pengajuan.
- `frontend/src/views/kebutuhan/RequestDetailView.vue` (+ tes): tombol **Tambah peserta** untuk HRD di program yang sudah ditutup. `frontend/src/api/requests.js`: `addApplicantByHrd`.
- `frontend/src/views/audit/AuditLogView.vue`: label aksi baru hari ini (kuota ditambah/dikembalikan, rolling koreksi, temuan penempatan, surat pernyataan pembekalan, divisi digabung/diganti nama) dan entitas "Penempatan tidak sesuai absensi".
- `docs/openapi.json` (dibuat ulang), `docs/api.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`.

**Verifikasi:**
- `npx vitest run` backend: 528 lulus. Frontend: 600 lulus. ESLint bersih.
- Migration diterapkan di dev; `prisma migrate diff`: tidak ada perbedaan.
- Di browser sebagai superadmin pada REQ-2026-0005 (Terpenuhi): tombol Tambah peserta tampil; dialog menyebut kuota 4 menjadi 5 dan pencarian sekolah berjalan. Pelamar sengaja tidak didaftarkan.

**Catatan:** poin 5 (syarat MOU dikecualikan) tidak memerlukan perubahan, karena sejak 2026-11-11 penerimaan peserta memang tidak lagi mensyaratkan MOU aktif.

---

## 2026-11-20: Rolling koreksi dan deteksi penempatan tidak sesuai absensi

**Ruang lingkup:** backend, frontend, docs

**Alasan:** anomali dari klien: peserta sudah dirolling di lapangan, tetapi atasan tidak mencatatnya di sistem, dan peserta sudah bekerja beberapa lama di tempat baru. Absensi lewat DBIS bisa menunjukkan peserta absen di wilayah lain. Keputusan pengguna: kerjakan rolling koreksi sekarang, dan siapkan deteksi dari lokasi absen DBIS sejauh yang tidak bergantung pada API DBIS asli. Ambang 3 hari kerja (bisa diubah); HRD menindaklanjuti dan PIC asal diberi tahu.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261120160000_anomali_penempatan/`:
  - Kolom `placement_changes.koreksi`.
  - Tabel `placement_anomalies` (enum status `terbuka`, `ditindaklanjuti`, `diabaikan`, `selesai`) dengan indeks parsial "satu temuan terbuka per peserta".
- `backend/src/config/prisma.js`: `placementAnomaly` tersaring perusahaan lewat pesertanya.
- `backend/src/config/settings-definitions.js`: pengaturan `anomali_lokasi_hari` (bawaan 3).
- `backend/src/modules/placement-changes/placement-changes.service.js`, `placement-changes.schema.js`: rolling koreksi (`koreksi: true`, HRD saja).
  - Tanggal mulai boleh mundur, paling lambat hari ini, dan tidak boleh mendahului rolling yang sudah berlaku.
  - Langsung disetujui di kedua langkah dan diterapkan; audit `koreksi`.
  - PIC asal dan tujuan diberi tahu, dan temuan terbuka peserta ditandai ditindaklanjuti (`anomaliId`).
- `backend/src/modules/placement-changes/anomalies.service.js` (baru):
  - `findStreak` menghitung deretan hari absen terbaru di lokasi lain; hari tanpa lokasi dilewati, dan perbantuan yang disetujui tidak dihitung.
  - `detectPlacementAnomalies` (job harian) membuat atau memperbarui temuan, memberi tahu HRD dan PIC asal, tidak memunculkan lagi deretan yang sudah diabaikan, dan menyelesaikan temuan bila peserta kembali ke penempatannya.
  - `list` dan `dismiss`.
- `backend/src/modules/placement-changes/placement-changes.routes.js`, `backend/src/routes.js`: `GET /placement-anomalies` dan `POST /placement-anomalies/:id/abaikan`, serta pesan sukses rolling koreksi.
- `backend/src/jobs/index.js`: job `anomali-penempatan` pukul 06.30 per perusahaan.
- `backend/src/modules/dashboard/tasks.service.js`: badge Rolling dan perbantuan HRD ikut menghitung temuan terbuka.
- `backend/src/modules/dbis/dbis.adapter.js`, `dbis.client.js`, `dbis.mock-activity.js`:
  - Baris absensi DBIS boleh membawa `lokasi: { id, nama }`, divalidasi dan dirapikan klien.
  - Mode mock mengisi lokasi = workshop penempatan, dan sekitar 3% peserta disimulasikan absen di workshop lain 6 hari terakhir.
- `backend/tests/placement-anomalies.test.js` (baru), `backend/tests/dbis-client.test.js`: deretan hari, temuan dan notifikasi, rolling koreksi (HRD saja, tanggal masa depan dan di luar periode ditolak, tidak boleh mendahului rolling lain), abaikan, dan selesai sendiri.
- `frontend/src/views/rolling/PlacementChangesView.vue` (+ tes baru): kartu **Penempatan tidak sesuai absensi** untuk HRD dengan **Catat rolling koreksi** (form terisi dari temuan) dan **Abaikan** (dialog alasan), centang **Rolling koreksi** di form, dan label "koreksi" di daftar.
- `frontend/src/views/rolling/PlacementChangeDetailView.vue`: label dan keterangan rolling koreksi.
- `frontend/src/api/placement-changes.js`, `frontend/src/views/admin/SettingsView.vue`: API temuan dan isian pengaturan "Absen di lokasi lain sebelum ditandai".
- `docs/openapi.json` (dibuat ulang), `docs/api.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`.

**Verifikasi:**
- `npx vitest run` backend: 525 lulus. Frontend: 598 lulus. ESLint bersih.
- Migration diterapkan di dev; `prisma migrate diff` terhadap schema: tidak ada perbedaan.
- Job deteksi dijalankan sekali di dev (mode DBIS mock): 99 peserta aktif diperiksa dan 4 temuan simulasi muncul (3 DTECH, 1 BMI).
- Di browser sebagai superadmin: kartu temuan tampil di atas daftar usulan, dan Catat rolling koreksi membuka form dengan peserta, tanggal pindah, dan alasan terisi. Koreksi sengaja tidak disimpan.

**Catatan:**
- Bentuk `lokasi` dari DBIS masih asumsi dan menunggu dokumentasi API DBIS. Di mode manual tidak ada deteksi.
- Lokasi absen hanya membedakan tempat fisik, jadi pindah divisi di workshop yang sama tetap dicatat manual lewat rolling koreksi.
- Empat temuan simulasi di database dev berasal dari data mock, bukan kejadian nyata.

---

## 2026-11-20: Surat pernyataan ditandatangani peserta saat pembekalan

**Ruang lingkup:** backend, frontend, docs

**Alasan:** permintaan klien untuk alur data diri sampai PKL berjalan:
- Form data diri tidak lagi punya tombol unduh surat pernyataan dan unggah scan. Data yang dikirim langsung terverifikasi seperti perubahan sebelumnya.
- Saat pembekalan, setiap peserta di daftar punya tombol tanda tangan. Tombol itu membuka surat pernyataan untuk dibaca dulu, lalu di bagian paling bawah ada tombol untuk membubuhkan tanda tangan langsung di sistem.
- Surat yang sudah ditandatangani masuk ke data diri peserta.
- Tanda tangan orang tua dan sekolah dihapus dari surat.

Keputusan pengguna: surat pernyataan bukan syarat Data Lengkap, materai dihapus, tombol hanya untuk peserta yang hadir, isian orang tua dan uang saku tetap di form, tanggal surat otomatis, dan surat bisa ditandatangani ulang.

**Perubahan:**

- `backend/src/modules/participants/statement.pdf.js`:
  - Tempat tanda tangan orang tua/wali, guru pembimbing, dan tulisan "Materai 10.000" dihapus.
  - Tanda tangan peserta (gambar) dan tanggal dicetak di kolom "Yang membuat pernyataan".
- `backend/src/modules/participants/participants.service.js`:
  - Surat pernyataan dikeluarkan dari dokumen form dan dari syarat Data Lengkap (`documentRules`, `missingForComplete`).
  - Tautan data diri selalu sekali pakai.
  - `statementContent` (keterangan untuk modal), `statementPreviewPdf` (PDF untuk dibaca), dan `signStatement` (PDF bertanda tangan disimpan sebagai dokumen `surat_pernyataan` terverifikasi dan dicatat di audit log) ditambahkan.
  - `previewStatement` dihapus.
  - Label dokumen menjadi "Surat pernyataan".
- `backend/src/modules/participants/participants.routes.js`, `participants.controller.js`, `participants.schema.js`: `POST /public/participant-form/:token/surat-pernyataan` dihapus, dan pesan sukses form menjadi "Data diri terkirim. Surat pernyataan PKL ditandatangani saat pembekalan."
- `backend/src/modules/orientations/`:
  - `GET /orientations/:id/peserta/:participantId/surat-pernyataan` (keterangan), `GET …/surat-pernyataan.pdf` (PDF bertanggal yang belum bertanda tangan, untuk dibaca), dan `POST …/surat-pernyataan` (tanda tangan; hanya peserta hadir, PNG diperiksa dari isinya).
  - Detail sesi membawa dokumen surat pernyataan setiap peserta.
- `backend/prisma/seed-demo.js`: peserta demo tidak lagi mengunggah surat pernyataan lewat form.
- `backend/tests/participants.test.js`, `students.test.js`, `orientations.test.js`, `openapi.test.js`: alur form baru, syarat Data Lengkap, dan tes tanda tangan di pembekalan (belum hadir 409, bukan PNG 400, tersimpan terverifikasi, tanda tangan ulang mengganti, peserta lain 404).
- `frontend/src/views/public/DataFormView.vue`, `frontend/src/api/public.js`: tombol unduh surat dan unggah scan dihapus, dan bagian Surat pernyataan hanya berisi isian orang tua dan uang saku dengan penjelasan baru.
- `frontend/src/views/pembekalan/StatementSignDialog.vue` (baru, + tes): surat ditampilkan sebagai PDF di penampil PDF browser, sama seperti Lihat surat. Koreksi pengguna: tiruan surat yang disusun dari kode terlihat jelek. Di bawah PDF ada kartu Tanda tangan peserta dengan kotak tanda tangan dan tombol **Bubuhkan tanda tangan**.
- `frontend/src/views/pembekalan/OrientationDetailView.vue`, `frontend/src/api/orientations.js`: tombol **Tanda tangan**, **Lihat surat**, dan **Tanda tangan ulang** untuk peserta yang hadir, ditambah baris status surat pernyataan.
- `frontend/src/lib/status.js`, `frontend/src/lib/ketentuan-pkl.js`: label "Surat pernyataan", dan Ketentuan publik menyebut "ditandatangani saat pembekalan".
- `docs/openapi.json` (dibuat ulang), `docs/api.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`.

**Verifikasi:**
- `npx vitest run` backend: 522 lulus setelah daftar endpoint publik di `openapi.test.js` disesuaikan. Frontend: 595 lulus. ESLint bersih.
- Di browser sebagai superadmin pada sesi pembekalan 6 (peserta SAPI, hadir): baris status menampilkan "Surat pernyataan Belum" beserta tombol Tanda tangan. Setelah koreksi, modal (dibuka lewat Tanda tangan ulang karena pengguna sudah menandatangani SAPI) menampilkan PDF surat di penampil PDF, dan di bawahnya kotak tanda tangan serta tombol Bubuhkan tanda tangan. Tanda tangan sengaja tidak dikirim supaya data tidak berubah.
- PDF surat bertanda tangan dicetak (`pdftoppm`): satu halaman, tanpa materai, orang tua, dan guru pembimbing.

**Catatan:** surat pernyataan yang sudah diunggah sebelum perubahan ini tetap tersimpan. HRD masih bisa mengunduh surat kosong dan mengunggah scan surat kertas dari detail peserta.

---

## 2026-11-20: Nama divisi dan workshop tidak ditulis huruf besar semua

**Ruang lingkup:** backend, docs

**Alasan:** permintaan pengguna setelah daftar divisi dirapikan: ejaan nama perlu diperhatikan, jangan semua huruf besar.

**Perubahan:**

- `backend/prisma/migrations/20261120140000_nama_divisi_huruf_wajar/` (baru, data):
  - Divisi dari daftar klien yang ditulis huruf besar semua menjadi Arsitek, Design, Instalasi Property, IT Support, dan Rubber. "Marketing mekanikcontent" menjadi Marketing Mekanikcontent. Perubahan ini tercatat di audit log.
  - Nama divisi lain dan workshop yang seluruhnya huruf besar ditulis berhuruf awal kapital per kata, mis. Workshop Bener, Kantor Canden, Workshop NP. Kata sampai tiga huruf tetap kapital sebagai singkatan (CAM, CDI, GA, HRD, QC, R&D, NP), dan nama berhuruf campuran seperti CCMedia tidak diubah.
- `backend/src/modules/references/division-names.js`: ejaan nama resmi disesuaikan. `properCase` baru dengan aturan yang sama dengan migration; nama divisi yang tidak dikenal juga melewatinya.
- `backend/scripts/impor-sheet-pkl.js`, `backend/src/modules/employees/employees.service.js`: nama workshop baru dari sheet PKL dan dari DBIS melewati `properCase`.
- `backend/prisma/seed.js`, `backend/prisma/seed-demo.js`, `backend/src/modules/dbis/dbis.mock-employees.js`: nama workshop dan divisi contoh memakai ejaan baru.
- `backend/tests/division-names.test.js`, `backend/tests/employees.test.js`: ejaan baru dan tes `properCase`.

**Verifikasi:**
- Database dev dicadangkan dulu dengan `pg_dump`, dan migration diuji di salinan sebelum diterapkan di dev. Hasilnya: 47 divisi dan 8 nama workshop berejaan baru; yang tetap huruf besar hanya CAM, CDI, GA, HRD, QC, dan R&D.
- Halaman PKL Berjalan dicek di browser sebagai superadmin: area workshop dan divisi tampil dengan ejaan baru (Kantor Canden, Workshop Noborejo, Design).
- `npx vitest run` backend: 523 lulus. Frontend: 592 lulus. ESLint bersih.

**Catatan:** nama di sertifikat yang memang dicetak huruf besar oleh template (nama peserta, kompetensi keahlian) tidak berubah. Kompetensi per divisi tetap ditulis seperti di file klien (sebagian besar huruf besar).

---

## 2026-11-20: Daftar divisi mengikuti file klien, nama divisi unik

**Ruang lingkup:** backend, docs

**Alasan:** permintaan pengguna: daftar divisi yang dipakai adalah daftar di file kompetensi klien (`docs/Kompetensi_Sertifikat_PKL_per_Divisi.xlsx`, 46 nama termasuk semua varian Marketing). Nama dalam kurung di data lama, mis. "ASSEMBLY (Imam)", adalah nama pengawas dan dibuang. Master data dirapikan ke nama di file, dan nama divisi dibuat unik.

**Perubahan:**

- `backend/prisma/migrations/20261120130000_divisi_dari_daftar_klien/` (baru, data):
  - Fungsi `pg_temp.gabung_divisi` menggabungkan divisi dan workshop bernama sama, lalu memindahkan peserta, kebutuhan, akun, serta rolling/perbantuan. Kompetensi dan deskripsi diisi dari divisi asal bila tujuan kosong. Divisi asal dihapus, dan setiap penggabungan dan penggantian nama dicatat di audit log. PIC aktif yang bentrok penempatannya dinonaktifkan dan dicatat, supaya migration tidak gagal di server.
  - Nama pengawas dalam kurung dipindah ke kolom PIC peserta yang PIC-nya kosong.
  - Pemetaan ke nama file:
    - Assembly ← ASSEMBLY PART, ASSEMBLY (Imam), ASSEMBLY TS (ILHAM)
    - Cutting ← CUTTING, CUTTING - PROCUREMENT (RADEN)
    - Inventory & Logistic ← INVENTORY PF, AU, WELDING (DTECH) dan INVENTORY (BMI)
    - Operator CNC ← OP CNC; Laser ← Laser Cutting; Setting ← Setting Assembly; DESIGN ← Design
    - Marketing mekanikcontent ← Marketing - Content dan MARKETING DTECH
    - Marketing Retur ← MARKETING RETURN dan Marketing BMI
    - Inj. Molding ← MOLDING
    - Operator CNC Muhasa ← PRODUKSI BMI beserta ketiga workshopnya; kompetensi Workshop Muhasa dipindah ke tingkat divisi
    - sisanya penyesuaian ejaan (PUNCH → Punch, dll.)
  - Aturan umum untuk data server yang belum dikenal: nama berkurung lain dibuang kurungnya, dan nama yang hanya beda huruf besar kecil digabung.
  - Indeks unik `divisions_nama_unik_per_perusahaan` pada `(company_id, lower(name))`.
- `backend/src/modules/references/division-names.js` (baru): daftar nama resmi per perusahaan, nama lama, `canonicalDivisionName`, dan `supervisorOf`.
- `backend/scripts/impor-sheet-pkl.js`: nama divisi dari sheet diubah ke nama resmi, dan nama pengawas dalam kurung menjadi PIC bila PIC kosong.
- `backend/src/modules/employees/employees.service.js`: nama divisi dari DBIS diubah ke nama resmi sebelum dicocokkan.
- `backend/scripts/impor-kompetensi.js`: `PEMETAAN` disesuaikan dengan nama baru.
- `backend/prisma/seed.js`, `backend/prisma/seed-demo.js`, `backend/src/modules/dbis/dbis.mock-employees.js`: nama divisi contoh memakai nama resmi.
- `backend/tests/division-names.test.js` (baru): daftar resmi, nama lama dan berkurung, serta indeks unik.
- `docs/instruksi-alur-pengeerjaan.md`: aturan nama divisi.

**Verifikasi:**
- Database dev dicadangkan dulu dengan `pg_dump`.
- Migration diuji di salinan database: peserta (164), kebutuhan (24), akun PIC (8, semua tetap aktif), dan rolling (8) sama sebelum dan sesudah. Divisi berkurang dari 54 ke 47 (40 DTECH dan 7 BMI, sama dengan file) dan workshop dari 38 ke 35. Audit log mencatat 7 penggabungan dan 20 penggantian nama, dan tidak ada nama berkurung tersisa.
- Setelah itu migration diterapkan di dev. `prisma migrate diff`: tidak ada perbedaan. PIC peserta terisi Imam (2), Ilham (1), dan Raden (4).
- `node scripts/impor-kompetensi.js` (mode laporan): 46 sheet ke 47 penempatan, divisi baru 0, dan semua divisi aktif punya daftar dari file.
- `npx vitest run` backend: 522 lulus. Frontend: 592 lulus. ESLint bersih.

**Catatan:**
- Keputusan pengguna 2026-11-20 untuk divisi yang tidak ada di file: MARKETING DTECH ke Marketing mekanikcontent (pesertanya di Workshop Bener), Marketing BMI ke Marketing Retur, dan PRODUKSI BMI menjadi Operator CNC Muhasa.
- Teks lama di kolom Keterangan peserta (mis. "Rolling dari INVENTORY PF") dan di audit log tidak diubah, karena itu catatan riwayat.
- Di server, migration berjalan otomatis saat backend dinyalakan setelah `git pull`.

---

## 2026-11-20: Divisi menandatangani saat mengirim nilai akhir

**Ruang lingkup:** backend, frontend, docs

**Alasan:** permintaan klien untuk nilai pada sertifikat: Divisi menandatangani ketika mengirim nilai PKL. Tanda tangan itu dicetak di daftar nilai sertifikat (halaman belakang), di atas nama penanggung jawab.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261120090000_tanda_tangan_nilai/`: kolom `signature_file_id` di `participant_evaluations` (boleh kosong untuk nilai lama, FK ke `files`, `ON DELETE SET NULL`). Relasi sertifikat dan tanda tangan ke `File` diberi nama.
- `backend/src/modules/evaluations/evaluations.schema.js`: `tandaTangan` wajib di `PUT /evaluations/:participantId`, berupa data URL PNG (maksimal sekitar 1,5 MB teks).
- `backend/src/modules/evaluations/evaluations.service.js`: tanda tangan disimpan lewat `files.store` (kategori `tanda_tangan_nilai`, jenis dipastikan PNG dari isinya) setelah nilai lolos validasi, lalu ditautkan ke nilai. Kiriman ulang menyimpan tanda tangan baru. `certificateInput` membawa gambarnya ke PDF.
- `backend/src/modules/evaluations/certificate.pdf.js`: tanda tangan penanggung jawab dicetak di antara label PENANGGUNG JAWAB dan nama (maksimal 150×42 pt, rata bawah); jarak label ke nama menjadi 58 pt.
- `backend/src/modules/files/files.service.js`: berkas tanda tangan nilai termasuk berkas milik perusahaan aktif, sehingga HRD bisa membukanya.
- `backend/tests/helpers.js` (`TTD`), `evaluations.test.js`, `imported-participants.test.js`, `form-input.test.js`: kiriman nilai memuat tanda tangan, ditambah tes tanda tangan wajib, harus PNG, tersimpan, bisa dibuka HRD, dan diganti saat dikirim ulang.
- `frontend/src/components/SignaturePad.vue` (baru): kotak tanda tangan berbasis kanvas (mouse, jari, pena) dengan tombol Ulangi dan Unggah gambar tanda tangan. Latar terang gambar unggahan dibuang, dan hasilnya PNG transparan yang dipotong ke goresan.
- `frontend/src/views/penilaian/EvaluationDetailView.vue` (+ tes): isian wajib **Tanda tangan penanggung jawab** di form nilai, kosong ditolak sebelum dikirim, dan ringkasan nilai menampilkan tanda tangan tersimpan.
- `docs/openapi.json` (dibuat ulang), `docs/api.md`, `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md`.

**Verifikasi:**
- Backend `npx vitest run`: 518 dari 519 lulus pada jalan penuh. Satu-satunya yang gagal, `form-input.test.js` (body contoh belum memuat tanda tangan), dibetulkan lalu lulus bersama tes OpenAPI (11 lulus).
- Frontend `npx vitest run`: 592 lulus. ESLint backend dan frontend bersih.
- Migration diterapkan di database dev, dan `prisma migrate diff` terhadap schema: tidak ada perbedaan.
- Di browser sebagai Divisi BMI pada form nilai Alfhas Praditya Arifin: goresan mouse tergambar dan kotak berstatus "Tanda tangan sudah dibuat", Ulangi mengosongkannya, dan di HP 390px bertema gelap kotaknya tetap putih tanpa luapan. Nilai sengaja tidak dikirim supaya data demo tidak berubah.
- Halaman belakang sertifikat contoh dengan tanda tangan dicetak (`pdftoppm`): tanda tangan berada di antara label dan nama.

**Catatan:** nilai yang dikirim sebelum fitur ini tidak punya tanda tangan; sertifikatnya tercetak tanpa gambar di atas nama. Divisi menandatangani ulang setiap kali mengirim nilai, karena tanda tangan tidak diingat antarpengiriman.

---

## 2026-11-20: Halaman belakang sertifikat persis template klien

**Ruang lingkup:** backend, docs

**Alasan:** pengguna mengirim tangkapan layar halaman belakang sertifikat klien (daftar nilai) dan meminta hasil PDF dibuat persis sama. Kompetensi dan unsur kepribadian harus mengikuti divisi masing-masing sesuai data klien (`docs/Kompetensi_Sertifikat_PKL_per_Divisi.xlsx`).

**Perubahan:**

- `backend/src/modules/evaluations/certificate.pdf.js`:
  - Tabel kompetensi dan tabel unsur kepribadian menyambung tanpa jarak, dalam satu bingkai tebal.
  - Garis tebal di bawah kepala tabel dan di atas baris RATA-RATA; garis sel lain tipis.
  - Isian identitas ditulis biasa, kecuali NISN yang tebal; titik dua diberi kolom sendiri.
  - Angka dan predikat rata-rata ditulis biasa.
  - Label PENANGGUNG JAWAB ditulis biasa, nama tetap tebal.
  - Kolom ANGKA dan PREDIKAT dilebarkan menjadi 122 pt.
- `docs/api.md`: tata letak halaman belakang.

**Verifikasi:** `npx vitest run` backend: 518 lulus, 0 gagal. ESLint bersih. Sertifikat contoh dengan data yang sama seperti tangkapan layar (6 kompetensi, 5 unsur kepribadian) dicetak lalu diubah ke gambar (`pdftoppm`), dan susunannya cocok dengan template. Data kompetensi di database dev diperiksa: 52 penempatan memakai daftar dari file klien yang diimpor 2026-11-16, dan 5 divisi memakai unsur kepribadian sendiri (KEAKTIFAN, AWARENESS, KEPEDULIAN, KETELITIAN, KEJUJURAN). Nilai tersimpan milik Hendra Gunawan (OP CNC) dan Alfhas Praditya Arifin (PRODUKSI) sudah memakai daftar divisinya.

**Catatan:**
- Tidak ada perubahan data. Kompetensi dan unsur kepribadian per divisi sudah mengikuti file klien sejak 2026-11-16, dan sertifikat mencetak daftar yang tersimpan bersama nilai.
- Nilai Fajar Nugroho (Integrator Electrical, Perlu Perbaikan) masih memakai daftar umum karena diisi sebelum impor. Saat Divisi memperbaikinya, form memakai daftar divisinya.
- File klien tidak memuat kompetensi keahlian, sehingga sertifikat menulis nama divisi (mis. "OP CNC", bukan "CNC OPERATOR" seperti contoh). Isiannya bisa diatur di dialog Kompetensi penilaian (Judul di sertifikat).
- Nama kompetensi tercetak seperti di file klien, yaitu huruf besar dan ringkas (mis. "MENYIAPKAN"). Contoh template memakai kalimat lebih panjang.
- Divisi Marketing (BMI), MARKETING (DTECH), dan PRODUKSI BMI tingkat divisi belum punya daftar di file klien; ketiganya memakai daftar umum.

---

## 2026-11-20: Penanda tangan sertifikat ditetapkan di kode

**Ruang lingkup:** backend, frontend, docs

**Alasan:** permintaan klien: identitas penanda tangan di halaman depan sertifikat di-hardcode dan tidak lagi diisi dari menu pengaturan. Pengguna memilih nama dan jabatan yang sama untuk DTECH dan BMI (Fajar Budi Laksono, M.Eng, Direktur Operasional), dan gambar tanda tangan ikut ditetapkan; tanda tangan diambil dari tangkapan layar template sertifikat klien yang dikirim pengguna. Pengguna juga menegaskan sertifikat tidak memakai cap.

**Perubahan:**

- `backend/src/modules/evaluations/certificate-signer.js` (baru): nama dan jabatan penanda tangan tetap; gambar tanda tangan dibaca dari `backend/assets/sertifikat/tanda-tangan.png`.
- `backend/assets/sertifikat/tanda-tangan.png` (baru): tanda tangan dipotong dari tangkapan layar template klien, garis lengkung biru dan latarnya dibuang (PNG transparan).
- `backend/src/modules/evaluations/evaluations.service.js`: data sertifikat memakai `certificateSigner()`, bukan isian perusahaan.
- `backend/src/modules/evaluations/certificate.pdf.js`: cap tidak lagi dicetak; tanda tangan diperbesar (maksimal 180×96 pt) dan menempel di garis, seperti template klien.
- `backend/src/modules/companies/companies.service.js`, `companies.routes.js`: `penandaTanganSertifikat`, `jabatanPenandaTanganSertifikat`, serta gambar `cap` dan `tanda_tangan` tidak lagi diterima atau dikembalikan.
- `backend/src/modules/files/files.service.js`: akses berkas perusahaan hanya untuk logo.
- `backend/tests/evaluations.test.js`: tes identitas perusahaan disesuaikan dan tes `certificateSigner` ditambah.
- `frontend/src/views/admin/CompanyProfileSection.vue` (+ `CompanyImageField.test.js`): isian nama dan jabatan penanda tangan sertifikat serta kotak Cap perusahaan dan Tanda tangan dihapus; keterangan bagian gambar menyebut penanda tangan yang ditetapkan.
- `docs/openapi.json` (dibuat ulang), `docs/api.md`, `docs/DESIGN.md`.

**Verifikasi:** `npx vitest run` backend: 518 lulus, 0 gagal. `npx vitest run` frontend: 591 lulus, 0 gagal. ESLint bersih. Sertifikat contoh dicetak dengan `renderCertificatePdf` lalu diubah ke gambar (`pdftoppm`, 80 dan 200 dpi): tanda tangan tampil di atas garis, di atas nama dan jabatan, tanpa cap. Halaman belakang dibandingkan dengan tangkapan layar template klien dan sudah sesuai susunannya.

**Catatan:** tanda tangan berasal dari tangkapan layar sehingga sedikit lembut; ganti `tanda-tangan.png` dengan hasil pindai asli bila tersedia. Kolom database `penanda_tangan_sertifikat`, `jabatan_penanda_tangan_sertifikat`, `cap_file_id`, dan `tanda_tangan_file_id` di tabel perusahaan dibiarkan (tanpa migration) dan tidak dipakai lagi.

---

## 2026-11-20: HRD merevisi pengajuan kebutuhan, Minta revisi dihapus

**Ruang lingkup:** backend, frontend, docs

**Alasan:** permintaan klien: HRD bisa ikut merevisi pengajuan kebutuhan PKL, sehingga fitur mengembalikan pengajuan ke Divisi (Minta revisi, status Perlu Revisi) dihilangkan.

**Perubahan:**

- `backend/src/modules/requests/requests.service.js`: transisi `diajukan → perlu_revisi` dihapus dari `TRANSITIONS`, dan `review` tidak lagi menerima keputusan itu. `update` kini juga untuk HRD dan admin, hanya pada pengajuan berstatus Diajukan (status lain 409): workshop bebas dipilih di divisi pengajuan, isian yang berubah tercatat di audit log (`revisi_hrd`), dan PIC pengaju mendapat notifikasi aplikasi "Kebutuhan PKL … direvisi HRD" yang menyebut isian yang diubah. Simpan tanpa perubahan tidak mencatat apa pun. `perlu_revisi → diajukan` tetap ada untuk pengajuan lama.
- `backend/src/modules/requests/requests.routes.js`, `requests.schema.js`: `PATCH /requests/:id` terbuka untuk HRD dan admin; `keputusan` review hanya `disetujui` atau `ditolak`.
- `backend/tests/requests.test.js`: tabel transisi dan alur utama disesuaikan (revisi HRD, audit log, notifikasi PIC, 409 setelah disetujui).
- `frontend/src/views/kebutuhan/RequestDetailView.vue` (+ tes): tombol Minta revisi diganti **Ubah pengajuan** untuk HRD pada pengajuan Diajukan, dan dialog review tidak lagi punya pilihan revisi.
- `frontend/src/views/kebutuhan/RequestFormDialog.vue`: mode revisi HRD dengan judul "Revisi pengajuan kebutuhan", divisi diambil dari pengajuan, workshop selalu bisa dipilih, serta tombol Batal dan Simpan revisi.
- `frontend/src/views/audit/AuditLogView.vue`: label aksi `revisi_hrd` "Direvisi HRD".
- `docs/openapi.json`: dibuat ulang (`npm run docs:openapi`).
- `docs/instruksi-alur-pengeerjaan.md` (6.1), `docs/api.md`, `docs/DESIGN.md`: aturan baru dicatat.

**Verifikasi:** `npx vitest run` backend: 517 lulus setelah `docs/openapi.json` dibuat ulang (sebelumnya hanya tes OpenAPI yang gagal). `npx vitest run` frontend: 591 lulus, 0 gagal. ESLint backend dan frontend bersih. Dicek di browser sebagai HRD BMI pada REQ-2026-0022 (Diajukan): tombol Setujui, Ubah pengajuan, dan Tolak tampil tanpa Minta revisi, dan form Revisi pengajuan kebutuhan terbuka dengan data pengajuan. Revisinya sengaja tidak disimpan supaya data demo dan notifikasi PIC tidak berubah.

**Catatan:** status Perlu Revisi beserta tampilannya (filter, tugas Divisi di Beranda, alur tahap) tetap ada untuk pengajuan lama yang sudah dikembalikan sebelum perubahan ini.

---

## 2026-11-20: Ketentuan shift per jenis kelamin dan periode PKL 4 sampai 6 bulan di halaman publik

**Ruang lingkup:** frontend, docs

**Alasan:** permintaan klien: Ketentuan PKL di halaman publik menyebut peserta perempuan non-shift (masuk 08.00 sampai 16.00) dan peserta laki-laki ikut shift, dan periode PKL menjadi 4 sampai 6 bulan. Rumusan awal "perempuan wajib shift, laki-laki non-shift" dikonfirmasi ulang ke pengguna karena shift 16.00-00.00 melewati jam 23.00, yang dilarang untuk pekerja perempuan di bawah 18 tahun (UU Ketenagakerjaan Pasal 76); pengguna menegaskan perempuan non-shift dan laki-laki shift.

**Perubahan:**

- `frontend/src/lib/ketentuan-pkl.js`: `workHours` memisahkan jam non-shift (perempuan) dan jam shift (laki-laki); tambah `shiftRule` dan `periodRule`.
- `frontend/src/views/public/PublicHomeView.vue`: kartu Ketentuan menjadi "Periode dan waktu kerja" dengan kalimat periode dan aturan shift, tabel berkolom Perempuan dan Laki-laki (jam shift bertumpuk, jam tidak terpotong, teks lain baru sebaris mulai 1280px). Tanya jawab "Berapa lama periode PKL?" dijawab 4 sampai 6 bulan, dan ada pertanyaan baru "Apakah peserta PKL bekerja shift?".
- `frontend/src/views/public/QuotaDetailView.vue`: kartu Waktu kerja dan shift memuat aturan shift dan jam per jenis kelamin.
- `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md` (butir A9): aturan baru dicatat.

**Verifikasi:** `npx vitest run src/views/public src/lib` (frontend): 147 lulus, 0 gagal. ESLint `src` bersih. Dicek di browser: tabel Ketentuan muat tanpa digulir di 1440, 1280, 1024, 768, dan 390px; tampilan HP dan 1024px diperiksa lewat tangkapan layar; Tanya jawab dan kartu waktu kerja di detail lowongan memuat teks baru.

**Catatan:** jam Sabtu untuk perempuan (08.00-14.00) diambil dari shift pagi Sabtu di workflow klien; pengguna hanya menyebut 08.00 sampai 16.00 untuk hari kerja. Aturan shift belum ditegakkan sistem (misalnya jadwal atau absensi), baru tertulis di halaman publik. Persyaratan contoh di data demo masih menyebut "bersedia mengikuti shift pagi atau siang".

---

## 2026-11-20: Semua jurusan bisa mendaftar, jurusan kuota menjadi jurusan utama

**Ruang lingkup:** backend, frontend, docs

**Alasan:** permintaan klien: semua jurusan bisa mendaftar ke semua program PKL, tetapi jurusan utama setiap program tetap ditonjolkan. Sebelumnya pendaftaran ditolak bila jurusan siswa tidak termasuk jurusan kuota, dan tombol Lamar disembunyikan untuk pendaftar mandiri yang jurusannya tidak cocok.

**Perubahan:**

- `backend/src/modules/applications/applications.service.js`: `validateApplication` tidak lagi mencocokkan jurusan dengan jurusan kuota; jurusan hanya harus aktif dan ada di daftar ("Pilih jurusan dari daftar."). Berlaku untuk pendaftaran sekolah dan lamaran mandiri.
- `backend/src/modules/applications/applicants.repository.js`: baris pelamar membawa `jurusanUtama` (jurusan pelamar termasuk jurusan kuota atau tidak); daftar jurusan kuota tidak ikut dikirim.
- `backend/tests/applications.test.js`, `backend/tests/students.test.js`: tes jurusan disesuaikan (jurusan nonaktif ditolak, jurusan di luar kuota diterima dan ditandai).
- `frontend/src/components/SelectInput.vue`: opsi boleh berkelompok (`{ group, options }` menjadi `optgroup`).
- `frontend/src/components/SchoolApplicationDialog.vue` (+ tes baru): pilihan jurusan siswa memuat semua jurusan aktif; setelah program dipilih, "Jurusan utama program ini" di atas lalu "Jurusan lain". Rincian program menyebut "Jurusan utama".
- `frontend/src/components/QuotaCard.vue`, `frontend/src/views/public/QuotaDetailView.vue`, `frontend/src/lib/public-quota.js` (+ tes): `majorMismatch` dihapus, tombol Lamar tidak lagi disembunyikan karena jurusan, label menjadi "Jurusan utama", dan detail lowongan menambah kalimat "Jurusan utama program ini. Jurusan lain tetap bisa mendaftar."
- `frontend/src/lib/status.js`, `frontend/src/views/seleksi/ApplicantsView.vue`, `ApplicantGroup.vue`, `IndividualApplicantsView.vue`, `ApplicantDetailView.vue`: `majorLabel` menulis "(di luar jurusan utama)" di samping jurusan pelamar yang tidak termasuk jurusan kuota.
- `frontend/src/views/mahasiswa/StudentProfileView.vue`: petunjuk jurusan di profil disesuaikan.
- `frontend/src/views/kebutuhan/RequestFormDialog.vue`: isian jurusan berlabel "Jurusan utama" dengan petunjuk bahwa jurusan lain tetap bisa mendaftar.
- `docs/instruksi-alur-pengeerjaan.md`, `docs/api.md`, `docs/DESIGN.md`: aturan jurusan utama.

**Verifikasi:** `npx vitest run` backend: 517 lulus, 0 gagal. `npx vitest run` frontend: 587 lulus, 0 gagal, ditambah 2 tes baru `SchoolApplicationDialog.test.js` yang lulus. ESLint backend dan frontend bersih. Dicek di browser (1440×900) sebagai akun sekolah contoh: detail lowongan menampilkan jurusan utama beserta kalimatnya, dan dialog Daftarkan siswa memuat kelompok "Jurusan utama program ini" (1 jurusan) dan "Jurusan lain" (13 jurusan).

**Catatan:** saringan Jurusan di beranda publik dan daftar lowongan tetap menyaring menurut jurusan utama program. Kolom JURUSAN di surat permohonan mengikuti template klien dan tidak diubah.

---

## 2026-11-20: Peserta rolling dinilai divisi yang paling lama diikuti

**Ruang lingkup:** backend, frontend, docs

**Alasan:** permintaan klien: nilai sertifikat peserta yang pernah dirolling diisi oleh divisi yang paling lama diikuti peserta, bukan oleh penempatan terakhirnya. Sebelumnya penilaian selalu mengikuti penempatan sekarang, jadi divisi tujuan rolling yang menilai.

**Perubahan:**

- `backend/src/modules/evaluations/evaluator.js` (baru): `longestUnit` menghitung hari per divisi dari rolling yang sudah diterapkan (penempatan sekarang dihitung sampai tanggal selesai). Divisi terlama menang, dan bila seri, divisi yang diikuti lebih akhir yang menang. Workshop penilai adalah workshop terlama di divisi itu. Perbantuan tidak dihitung. Ada juga `rolledEvaluators`, `evaluatorFilter` (filter Prisma menurut satuan penilai), dan `withEvaluator` (mengganti `division`/`workshop` baris dengan satuan penilai dan menambah `penempatanSekarang` bila berbeda).
- `backend/src/modules/evaluations/evaluations.service.js`: daftar, kelompok per divisi, detail, isi nilai, kembalikan nilai, dan pengingat penilaian mengikuti satuan penilai. Akses akun Divisi dan saringan `divisionId` HRD juga mengikutinya. Kompetensi, unsur kepribadian, kompetensi keahlian, dan PIC yang diberi tahu ikut berpindah ke divisi penilai.
- `backend/tests/evaluations.test.js`: tes `longestUnit` (terlama, seri, kembali ke divisi lama, pindah workshop) dan dua tes alur: peserta yang lebih lama di divisi asal dinilai divisi asal (daftar, detail, kompetensi, kelompok, pengingat, pemberitahuan), dan sebaliknya.
- `frontend/src/views/penilaian/EvaluationRows.vue`: kolom Penempatan menjadi Divisi penilai, dengan baris "Rolling, sekarang di …" bila berbeda.
- `frontend/src/views/penilaian/EvaluationDetailView.vue`, `EvaluationDetailView.test.js`: kalimat "Peserta ini dirolling dan sekarang di …. Nilai diisi … karena paling lama diikuti peserta." beserta tesnya.
- `docs/instruksi-alur-pengeerjaan.md`, `docs/api.md`, `docs/DESIGN.md`: aturan divisi penilai.

**Verifikasi:** `npx vitest run` backend: 516 lulus, 0 gagal. `npx vitest run` frontend: 588 lulus, 0 gagal. ESLint `src` dan `tests` backend serta `src` frontend: bersih. Tampilan belum dicek di browser karena data demo tidak punya peserta rolling yang sudah masuk masa penilaian.

**Catatan:** nilai yang sudah diisi sebelum perubahan ini tidak dipindahkan. Bila divisi tujuan rolling sudah menilai peserta yang ternyata lebih lama di divisi asal, nilainya tetap tersimpan, tetapi kini hanya divisi asal yang bisa melihat dan memperbaikinya. Rolling yang disetujui tetapi belum mulai tidak dihitung.

---

## 2026-11-20: HRD bisa menolak dokumen yang sudah terverifikasi

**Ruang lingkup:** frontend, backend (tes), docs

**Alasan:** setelah dokumen dari form langsung terverifikasi, tombol Tolak tidak pernah muncul untuk dokumen baru, sehingga HRD tidak bisa meminta unggah ulang dokumen yang tidak sesuai (mis. foto KK buram). Pengguna menyetujui penambahan tombol Tolak.

**Perubahan:**

- `frontend/src/views/peserta/ParticipantDetailView.vue`: di kartu Dokumen, tombol Tolak tampil untuk setiap dokumen yang belum ditolak selama PKL berjalan (Menunggu Data sampai Aktif), termasuk yang sudah Terverifikasi. Verifikasi tetap hanya untuk dokumen berstatus diunggah.
- `backend/tests/participants.test.js`: tes dokumen ditolak memeriksa bahwa dokumen terverifikasi bisa ditolak dan status Data Lengkap tidak mundur.
- `docs/DESIGN.md`: aturan tombol Tolak dan Verifikasi di kartu Dokumen.

**Verifikasi:** `npx vitest run tests/participants.test.js` (backend): 21 lulus, 0 gagal. ESLint bersih. Dicek di browser (1920×1080) pada detail peserta PKL-2026-0013: keterangan syarat yang kurang tampil, kartu Lengkapi data peserta hilang, Tolak tampil di dokumen Terverifikasi dan tidak tampil di dokumen Ditolak.

**Catatan:** penolakan dokumen tidak memundurkan status peserta. Peserta Data Lengkap yang dokumennya ditolak tetap Data Lengkap; HRD mengirim tautan lewat Minta lengkapi data, dan form mewajibkan unggah ulang dokumen yang ditolak.

---

## 2026-11-20: Dokumen dari form data diri langsung terverifikasi

**Ruang lingkup:** backend, docs

**Alasan:** lanjutan entri di bawah. Pengguna meminta persetujuan dokumen oleh HRD ikut dihapus, supaya peserta langsung Data Lengkap begitu mengirim form data diri yang lengkap.

**Perubahan:**

- `backend/src/modules/participants/participants.service.js`: `submitForm` menandai setiap dokumen yang diunggah lewat form sebagai `terverifikasi` (`verifiedBy` kosong), lalu `completeIfReady` memindahkan peserta ke Data Lengkap pada transaksi yang sama. Alasan di audit log menjadi "Data diri dan dokumen wajib lengkap (otomatis)."
- `backend/src/modules/notifications/templates/tautan-data-diri.txt`: kalimat penutup tidak lagi menyebut verifikasi ("Jika ada dokumen yang tidak sesuai, HRD akan mengirim tautan baru.").
- `backend/tests/participants.test.js`: tiga tes disesuaikan (dokumen dari form berstatus terverifikasi, peserta langsung Data Lengkap setelah kiriman lengkap).
- `docs/openapi.json`: dibuat ulang dengan `npm run docs:openapi`; operasi `POST /participants/:id/data-complete` yang dihapus di entri bawah ikut hilang.
- `docs/api.md`, `docs/instruksi-alur-pengeerjaan.md`: disesuaikan.

**Verifikasi:** `npx vitest run` (backend, seluruh suite): 513 lulus, 0 gagal. `npx vitest run src/views/peserta` (frontend): 23 lulus. ESLint bersih. Tampilan belum dicek di browser.

**Catatan:** tombol Verifikasi dan Tolak di detail peserta hanya muncul untuk dokumen berstatus diunggah, jadi kini tinggal untuk dokumen lama. Dokumen dari form tidak bisa ditolak lewat UI. Peserta yang mengirim form tanpa surat pernyataan tetap Menunggu Data sampai surat diunggah lewat tautan yang sama. Entri di bawah melaporkan tes backend lulus tanpa menjalankan `tests/openapi.test.js`, yang sebenarnya gagal karena endpoint dihapus; sudah dibetulkan di entri ini.

---

## 2026-11-20: Data Lengkap otomatis, tombol Tandai data lengkap dihapus

**Ruang lingkup:** backend, frontend, docs

**Alasan:** permintaan pengguna (review klien): verifikasi data diri di modal detail peserta dihilangkan. Peserta otomatis berstatus Data Lengkap setelah mengisi data lewat tautan data diri dan dokumennya disetujui HRD.

**Perubahan:**

- `backend/src/modules/participants/participants.service.js`: `markDataComplete` diganti `completeIfReady(tx, participantId, userId)`, yang memindahkan Menunggu Data ke Data Lengkap bila `missingForComplete` kosong dan mencatatnya di audit log dengan alasan "(otomatis)". Dipanggil di transaksi `submitForm`, `verifyDocument` (status terverifikasi), `uploadDocument`, dan `update`. Transisi `menunggu_data -> data_lengkap` di `TRANSITIONS` kini milik `sistem`. `get` menambahkan `kekuranganData` untuk staf bila peserta masih Menunggu Data.
- `backend/src/modules/participants/participants.routes.js`, `participants.controller.js`: endpoint `POST /participants/:id/data-complete` dihapus.
- `backend/prisma/seed-demo.js`: `completeData` cukup memverifikasi dokumen; status pindah sendiri.
- `backend/tests/participants.test.js`: dua tes disesuaikan (status pindah pada verifikasi dokumen terakhir, endpoint lama 404, `kekuranganData` berisi syarat yang kurang).
- `frontend/src/api/participants.js`: `markDataComplete` dihapus.
- `frontend/src/views/peserta/ParticipantDetailView.vue`: kartu "Lengkapi data peserta" beserta tombol Tandai data lengkap dihapus. Minta lengkapi data kini tampil di kartu Data diri dan rekening untuk Menunggu Data juga. `InlineAlert` info menyebut syarat yang masih kurang. Toast verifikasi menyebut perpindahan ke Data Lengkap. Teks peserta di bawah 18 tahun menyebut tombol Minta lengkapi data, bukan nama tombol lama.
- `docs/api.md`, `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md`: disesuaikan dengan alur otomatis.

**Verifikasi:** `npx vitest run tests/participants.test.js tests/students.test.js tests/orientations.test.js` (backend): 52 lulus, 0 gagal. `npx vitest run src/views/peserta` (frontend): 23 lulus, 0 gagal. ESLint backend dan frontend untuk file yang diubah: bersih. Tampilan modal belum dicek di browser.

**Catatan:** peserta yang saat ini sudah memenuhi syarat tetapi masih Menunggu Data tidak pindah sendiri sampai ada salah satu pemicu di atas (mis. HRD memverifikasi ulang satu dokumen atau mengubah data diri).

---

## 2026-11-19: Halaman publik memakai nama lengkap perusahaan

**Ruang lingkup:** backend, frontend, docs

**Alasan:** permintaan klien: identitas perusahaan di halaman publik ditulis dengan nama panjang dari Identitas perusahaan (mis. "PT DTech Inovasi Indonesia"), bukan singkatan DTECH dan BMI.

**Perubahan:**

- `backend/src/modules/public/public.service.js`: pilihan divisi di `GET /public/quotas/filters` membawa nama lengkap perusahaan (`company`) dan kodenya (`companyKode`), bukan nama singkat.
- `frontend/src/components/CompanyTag.vue`: prop `lengkap` untuk menampilkan nama lengkap; tanpa prop tetap nama singkat (lonceng notifikasi, ganti peran).
- `frontend/src/components/CompanyFilter.vue`: tombol memakai nama lengkap dan menjadi tombol bulat terpisah yang boleh turun baris (nama lengkap tidak muat dalam satu segmen di HP); di HP padding sisi 12px.
- `frontend/src/components/QuotaCard.vue`, `frontend/src/components/QuotaList.vue`: baris perusahaan di kartu dan daftar HP memakai nama lengkap; baris kartu tidak lagi dipotong.
- `frontend/src/views/public/PublicHomeView.vue`: judul hero, panel Segera ditutup, pilihan perusahaan, pilihan divisi, dan tab divisi memakai nama lengkap; spasi pertama nama tidak dipatah supaya "PT" tidak tertinggal di ujung baris; pilihan perusahaan di baris sendiri di atas Divisi, Jurusan, dan pencarian.
- `frontend/src/views/public/QuotasView.vue`: judul "Program PKL PT …", pilihan perusahaan, dan pilihan divisi memakai nama lengkap; penyaringan divisi per perusahaan memakai kode, bukan nama.
- `frontend/src/views/public/QuotaDetailView.vue`: label perusahaan di hero dan judul "Tentang PT …" memakai nama lengkap.
- `frontend/src/layouts/SiteLayout.vue`: kaki halaman Hubungi HRD menulis nama lengkap perusahaan, termasuk di label tautan untuk pembaca layar.
- `backend/src/modules/references/hrd-contact.js`: kalimat "Hubungi HRD perusahaan tempat Anda mendaftar: …" (pesan tautan kedaluwarsa di halaman status dan data diri tanpa login) menulis nama lengkap tiap perusahaan.
- Tes: `backend/tests/requests.test.js`, `frontend/src/components/CompanyFilter.test.js`, `frontend/src/views/public/PublicHomeView.test.js`, `frontend/src/views/public/QuotaDetailView.test.js` disesuaikan ke nama lengkap.
- `docs/DESIGN.md`: portal gabungan, penyaring lowongan, dan kaki halaman diperbarui ke nama lengkap.

**Verifikasi:** `npx vitest run` frontend: 586 lulus, 0 gagal. Backend `npx vitest run tests/applications.test.js tests/participants.test.js tests/requests.test.js`: 48 lulus. ESLint berkas yang diubah bersih. Dicek di browser (server uji 3011/5174): beranda 1256×590 (hero dan bagian Program PKL tetap muat satu layar), beranda dan `/lowongan` di HP 360px tanpa gulir mendatar, detail lowongan, dan `/lowongan?perusahaan=dtech` (judul dan pilihan divisi).

**Catatan:** nama singkat tetap dipakai di dalam aplikasi (pemilih perusahaan superadmin, tab chat HRD, format nomor surat, lonceng). Dialog pendaftaran instansi (`SchoolApplicationDialog`) masih memakai nama singkat karena hanya tampil setelah masuk.

# Entri

## 2026-11-19: Perbaikan hasil pemeriksaan menyeluruh, nomor 19 sampai 28

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: lanjutkan temuan prioritas rendah nomor 19 sampai 28 dari laporan pemeriksaan menyeluruh.

**Perubahan:**

- No. 19, teks "dikirim" saat pengiriman dimatikan:
  - `backend/src/utils/delivery.js` (`sentOrHeld`, baru), `frontend/src/lib/delivery.js` (baru).
  - Pesan server di `users.controller.js`, `participants.controller.js`, `nurturings.routes.js`, `orientations.routes.js`, `applicants.controller.js`, dan notifikasi hasil seleksi di `applicants.service.js` menyebut pesannya ditahan selama `MESSAGING_PAUSED`.
  - Toast dan keterangan di `UsersView.vue`, `NurturingDetailView.vue`, `ApplicantDetailView.vue`, `OrientationDetailView.vue` ikut menyesuaikan.
  - `ParticipantDetailView.vue` memakai pesan server saat mengirim surat.
- No. 20, angka Monitoring dan daftar tujuannya:
  - `participants.schema.js` dan `participants.service.js`: saringan `dokumen=belum_unggah` dan `dokumen=ditolak`.
  - `schools.schema.js` dan `schools.service.js`: saringan `peserta=berjalan`. `mou.service.js` menghitung tanpa peserta terhapus.
  - `MonitoringView.vue`, `SchoolsView.vue`, `ParticipantsView.vue`: tautan dan chip saringan.
- No. 21: `public.service.js`, `public.routes.js`, `api/public.js`, `QuotasView.vue`: jumlah lowongan per perusahaan memakai saringan sasaran yang sama dengan daftarnya.
- No. 22: `schools.schema.js`: telepon kontak sekolah hanya angka dan tanda pemisah.
- No. 23: `ApplicationStatusView.vue`, `DataFormView.vue`: tautan terpotong (400) mendapat pesan "Tautan ini tidak lengkap", bukan pesan koneksi.
- No. 24: `users.repository.js`, `students.service.js`: pendaftar mandiri melihat nomor per orang (REG-…-01), sama dengan HRD dan email undangan.
- No. 25: `inbox.service.js` merapikan titik ganda di isi notifikasi. `mou.service.js`: judul hasil pemeriksaan MOU tidak lagi menyebut "HRD".
- No. 26: `components/button-classes.js`: tombol tonal berlatar padat `primer-lembut` dengan hover berbingkai (4,70:1 terang, 5,90:1 gelap; BMI 5,19 dan 6,42).
- No. 27, teks terpotong:
  - `QuotaDetailView.vue`: tab "Sekolah/kampus" boleh dua baris di HP.
  - `ListToolbar.vue`: kotak cari 288/320px dengan titik-titik.
  - `SchoolApplicationDialog.vue`: baris Jurusan di rincian program.
  - `AttendanceRecapView.vue`: pilihan periode cukup nama bulan.
  - `whitespace-nowrap` pada nomor registrasi dan kode peserta (17 tempat dan `DocNumber.vue`).
  - `DetailOutlet.vue`: penghitung modal hanya untuk pembaca layar di HP.
- No. 28, hal kecil:
  - `ApplicantBulkDialog.vue`: spasi sebelum koma.
  - `evaluations.service.js`: nama berkas sertifikat tanpa "PKL" ganda.
  - `ApplicantDetailView.vue`: label status "ditahan".
  - `AuditLogView.vue`: pesan rentang tanggal terbalik, tanpa tombol Coba lagi.
  - `student-monitoring.service.js` dan `StudentsMonitoringView.vue`: periode unduhan rekap berhenti di periode terakhir yang punya siswa.
  - `TextInput.vue`: menerima angka, sehingga peringatan Vue hilang.
  - `auth.controller.js` dan `stores/auth.js`: refresh tanpa cookie menjawab 204, sehingga tidak ada lagi error 401 di konsol halaman publik.
- Tes:
  - `backend/tests/monitoring-filters.test.js` (baru) dan `auth.test.js` (tes lama "menolak refresh tanpa cookie" diganti tes 204/401).
  - Frontend: `MonitoringView.test.js`, `QuotaDetailView.test.js`.
- `docs/api.md`, `docs/DESIGN.md` (varian tombol text), `docs/openapi.json`.

**Verifikasi:** `npx vitest run` backend: 513 lulus, 0 gagal; frontend: 586 lulus, 0 gagal. `npx eslint` backend dan frontend bersih, `npx vite build` berhasil. Dicoba di browser dengan database tes berisi data demo:
- Halaman publik tanpa error di konsol.
- Tab jalur pendaftaran muat di 360px tanpa geser samping.
- Judul dialog detail di HP dua baris.
- Tautan Monitoring membawa `peserta=berjalan`, `dokumen=belum_unggah`, dan `dokumen=ditolak`; daftar Sekolah menampilkan chip "Punya peserta berjalan".
- Pilihan periode "November 2026" muat di HP.
- Audit log dengan rentang terbalik menyebut penyebabnya.
- Tombol tonal berwarna `#0072A3` di atas `#E0F4FC`.

**Catatan:**
- Gulir otomatis detail peserta saat dibuka dari Data Diri PKL tidak diubah, karena memang dirancang begitu (kode dan komentar 2026-11-13): HRD di halaman itu sedang melengkapi data diri.
- Tes backend memakai database tes yang sama dengan pengujian browser, jadi data demo perlu diisi ulang setelah tes dijalankan.

## 2026-11-19: Perbaikan hasil pemeriksaan menyeluruh, nomor 1 sampai 18

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna setelah pemeriksaan menyeluruh (semua menu, kontras mode terang dan gelap, dan klik semua tombol aksi oleh empat agen penguji): kerjakan temuan nomor 1 sampai 18 dari laporan.

**Perubahan:**

- `backend/src/config/zod.js`: helper `formNumber`, `formId`, dan `formDate`. Isian kosong berarti belum diisi, bukan angka 0 (no. 1, 16); pesan "Isi tanggal.", "Wajib diisi." untuk email kosong, "Nilai harus lebih dari 0." untuk batas eksklusif. Dipakai di skema applicants, applications, students, requests, placement-changes, participants, nurturings, schools, orientations, evaluations, users, references, letters, audit; nomor HP, NISN, dan email kosong cukup "Wajib diisi." (no. 16).
- `backend/src/middleware/error-handler.js`: jejak kode tidak pernah dikirim di respons, apa pun `NODE_ENV` (no. 2).
- `requests.service.js`, `requests.routes.js`, `requests.controller.js`: `DELETE /requests/:id` untuk draft yang belum pernah diajukan (no. 3). `applications.controller.js`: toast pengajuan instansi tidak lagi menyebut bukti penerimaan (no. 5). `applications.service.js`: pesan jurusan yang tidak dibuka menyebut jurusan yang dibuka (no. 12).
- `placement-changes.service.js`: rolling tanpa workshop tujuan ke divisi yang tidak punya PIC tingkat divisi wajib memilih workshop (no. 6).
- `letters.service.js`, `letters.routes.js`: surat yang semua emailnya ditahan tetap Disetujui, dengan pesan yang menjelaskan (no. 7).
- `audit.schema.js`, `audit.service.js`: pencarian ikut kode hasil pencocokan label (`aksi`, `jenis`); `settings.service.js` mencatat `{ kunci: nilai }`; `mou-proposals.service.js` mencatat create, update, dan status di audit log (no. 11).
- `middleware/validate.js` (`deferBody`), `participants.routes.js`, `participants.controller.js`, `participants.service.js`: form data diri mengirim galat isian, rekening, dan dokumen sekaligus (no. 15); kalimat syarat Data Lengkap jadi "… belum diunggah/belum diverifikasi/belum diisi" (no. 18).
- `users.repository.js`: `/auth/me` mahasiswa membawa `jurusanId` (no. 12).
- `prisma/seed.js`, `prisma/seed-demo.js`: akun instansi contoh dan demo langsung disetujui bergabung (no. 14).
- `frontend/src/components/ToastRegion.vue`: wadah toast jadi popover di top layer, tampil di atas dialog (no. 4).
- `frontend/src/views/kebutuhan/RequestFormDialog.vue`, `RequestDetailView.vue`, `api/requests.js`: syarat pengajuan dicek sebelum menyimpan; tombol dan dialog Hapus draft (no. 3).
- `frontend/src/views/surat/LettersView.vue`, `api/letters.js`: label Ditahan dan pesan dari server untuk surat yang belum terkirim (no. 7).
- `frontend/src/components/InstitutionMouSection.vue`: MOU aktif tetap tampil bersama status MOU perpanjangan (no. 8).
- `frontend/src/lib/use-fill-height.js`, `views/pesan/InstitutionChatView.vue`, `MessageThreadsView.vue`: tinggi panel chat mengikuti sisa layar; kotak tulis terlihat di HP dan judul tidak tertimpa (no. 9).
- `frontend/src/views/peserta/ParticipantsView.vue`: tab kategori selalu menuju halaman daftar (penghitung modal tidak lagi "1 dari 15"); tombol unduh bertumpuk di HP (no. 10).
- `frontend/src/views/audit/AuditLogView.vue`: label 21 tindakan dan 10 jenis data, filter lengkap, label isian dengan nama asli kecil, nilai yang tidak berubah disembunyikan, pencarian lewat label (no. 11).
- `frontend/src/lib/public-quota.js` (`majorMismatch`), `components/QuotaCard.vue`, `views/public/QuotaDetailView.vue`: program yang tidak membuka jurusan pendaftar mandiri menampilkan alasan, bukan tombol Lamar (no. 12).
- `frontend/src/components/BaseDialog.vue`: Escape ditangani di keydown; dialog berisi yang ditutup paksa dibuka lagi (no. 13).
- `frontend/src/lib/use-error-reset.js` dipasang di 16 formulir (InstitutionMouSection, SchoolForm, StudentApplicationDialog, SchoolApplicationDialog, OrientationFormDialog, ProposalsView, JobMappingsView, UsersView, CompanyProfileSection, RequestFormDialog, NurturingsView, InstitutionView, StudentProfileView, ResetPasswordView, DataFormView, PlacementChangesView): pesan galat hilang saat isian diubah (no. 17). `EvaluationDetailView.vue`: nilai kosong dicek sebelum dikirim dan galatnya hilang saat diisi (no. 1, 17). `StudentProfileView.vue`: semua isian wajib yang kosong dicek sekaligus (no. 15). `components/ErrorSummary.vue`: nama isian ditambahkan dari label field (no. 16).
- Tes: `backend/tests/form-input.test.js` (baru), applications, letters-reprint, participants, proposals, requests, settings-audit, students, workshop-scope; `frontend/src/lib/use-error-reset.test.js` (baru), ErrorSummary, QuotaCard, public-quota, ParticipantsView.
- `docs/api.md`, `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md` (bagian 9), `docs/openapi.json`.

**Verifikasi:** `npx vitest run` backend: 509 lulus, 0 gagal; frontend: 586 lulus, 0 gagal. `npx eslint` backend dan frontend bersih, `npx vite build` berhasil. Dicoba di browser dengan database tes berisi data demo yang dibuat ulang (port 3011 dan 5174):
- Data Diri: penghitung "5 dari 15" lalu "6 dari 15"; tanpa geser samping di 360px.
- Toast "Pengajuan disetujui" tampil di atas dialog.
- Kotak tulis chat terlihat di HP (HRD dan instansi) dan desktop tanpa menggulir halaman; judul "Chat HRD" utuh.
- Audit log tanpa kode mentah; "Disetujui" menemukan 5 catatan.
- Escape dua kali kembali ke pengisian dan isian tetap ada.
- Ajukan ke HRD pada form kosong menampilkan empat syarat tanpa membuat draft, dan draft lama punya tombol Hapus draft.
- Kartu MOU menampilkan "MOU aktif" bersama "MOU perpanjangan menunggu pemeriksaan HRD".
- Kelima akun instansi demo berstatus disetujui.

**Catatan:**
- Selama dialog modal terbuka, toast terlihat tetapi tombolnya tidak bisa diklik, karena browser membuat semua yang di luar modal inert; toast tetap hilang sendiri.
- Profil pendaftar mandiri tetap boleh disimpan tanpa CV dan KTM di server (sesuai rancangan); hanya browser yang mewajibkannya.
- Nama field asli di Audit log tetap ditampilkan kecil di samping labelnya, supaya jejak audit tetap persis.

## 2026-11-19: Pengiriman email dan WhatsApp dinyalakan lagi di server pengembangan

**Ruang lingkup:** infra

**Alasan:** permintaan pengguna: fitur pengiriman pesan lewat WhatsApp dan email dinyalakan lagi, mengakhiri jeda yang dimulai 2026-11-18.

**Perubahan:**

- `backend/.env` server pengembangan (yang juga melayani ngrok, tidak masuk git): `MESSAGING_PAUSED=true` diganti `false`, lalu backend dimulai ulang. Tidak ada perubahan kode.

**Verifikasi:** proses backend baru berjalan; `/auth/me` akun contoh `hrd@epkl.test` dan `GET /notifications/outbox` membawa `pengirimanDimatikan: false`. Antrean `pending` kosong, 36 pesan berstatus Ditahan, 21 berstatus Gagal.

**Catatan:** 36 pesan Ditahan (dibuat 2026-11-19 pukul 11.57–13.45 WIB) tetap tidak terkirim otomatis, sesuai rancangan saklar. Yang perlu dikirim dipilih lewat Kirim ulang di Pesan keluar. Pesan baru sejak backend dimulai ulang langsung masuk antrean dan dikirim.

## 2026-11-19: Email dan WhatsApp hanya untuk pesan yang penting dan mendesak

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna setelah crosscheck daftar pesan email dan WhatsApp: WhatsApp dan email disisakan untuk pesan yang paling penting dan mendesak. Pengguna menyetujui usulan berikut: bukti lamaran pendaftar mandiri dan kabar data lengkap dihapus; tautan cek status, sertifikat siap, dan surat dari halaman Surat cukup lewat email; hasil seleksi siswa yang didaftarkan instansi juga masuk lonceng akun instansi.

**Perubahan:**

- `backend/src/modules/applications/applications.service.js`, `students/students.service.js`: email `bukti-lamaran` dihapus beserta isian `kategori` yang hanya dipakai pesan itu.
- `backend/src/modules/participants/participants.service.js`: email `data-lengkap` dihapus.
- `backend/src/modules/notifications/templates/bukti-lamaran.txt`, `data-lengkap.txt`: dihapus.
- `backend/src/modules/notifications/notifications.service.js`: `tautan-status`, `sertifikat-siap`, dan `surat-umum` masuk `NOT_FOR_WHATSAPP`, jadi hanya lewat email.
- `backend/src/modules/applications/applicants.service.js`: penerimaan dan penolakan siswa yang didaftarkan instansi membuat notifikasi aplikasi `hasil-seleksi-instansi` untuk semua akun instansi yang disetujui dan pengirim pengajuannya, di samping email ke kontak pengajuan.
- `frontend/src/views/divisi/DivisionParticipantDetailView.vue`: teks "pengingat dikirim ke email Anda" diganti, karena pengingat penilaian sudah lewat lonceng.
- `backend/tests/` (students, participants, notification-templates, whatsapp, selection): menyesuaikan pesan yang dihapus, memastikan tiga pesan hanya lewat email, dan memastikan lonceng hasil seleksi sampai ke akun instansi yang benar.
- `docs/instruksi-alur-pengeerjaan.md` (bagian 9 dan alur lamaran mahasiswa), `docs/api.md`.

**Verifikasi:** `npx vitest run` backend: 499 lulus, 0 gagal; frontend: 582 lulus, 0 gagal. `npx eslint` backend dan frontend bersih.

**Catatan:** Pesan ke siswa dan peserta tidak bisa dipindah ke lonceng karena mereka tidak punya akun; yang tetap lewat email dan WhatsApp adalah pesan yang menuntut tindakan atau kehadiran (interview, hasil seleksi, data diri, pembekalan, siap mulai, nurturing, surat balasan, akun).

## 2026-11-19: Penanda tugas tertunda di sidebar dan bilah bawah

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: selain lonceng, menu di sidebar perlu penanda supaya pengguna tahu di mana tugas berikutnya. Pengguna memilih angka tugas tertunda (sama dengan antrean Beranda, hilang setelah tugas diselesaikan), bukan jumlah notifikasi belum dibaca.

**Perubahan:**

- `backend/src/modules/dashboard/tasks.service.js`, `dashboard.routes.js`: `GET /dashboard/tasks` menghitung tugas per menu per peran dengan memanggil fungsi daftar dan schema query yang sama dengan antrean Beranda, jadi pembatasan perusahaan dan unit Divisi ikut berlaku.
- `frontend/src/stores/task-counts.js`, `api/dashboard.js`: angka tugas per menu.
- `frontend/src/lib/menu-badges.js`: penanda menu bersama (chat untuk menu chat, tugas untuk menu lain) dan penjumlahan untuk grup dan tombol Menu.
- `frontend/src/lib/use-polling.js`: pemeriksaan tiap menit, saat tab dibuka lagi, dan saat pindah halaman; dipakai juga oleh `NotificationBell.vue`.
- `SidebarLink.vue`, `SidebarNav.vue`, `SidebarRail.vue`, `layouts/AppLayout.vue`, `MobileTabBar.vue`: angka tugas di menu, ikon grup sidebar kecil, tab bilah bawah, tab Menu (menu tanpa tab), dan tombol Menu 768–1023px. Teks pembaca layar menyebut "tugas menunggu" atau "chat belum dibaca".
- `backend/tests/tasks.test.js` (baru), `frontend/src/components/SidebarNav.test.js`, `SidebarRail.test.js`.
- `docs/api.md`, `docs/DESIGN.md` (Penanda tugas di menu), `docs/openapi.json`.

**Verifikasi:** `npx vitest run` backend: 495 lulus, 0 gagal; frontend: 582 lulus, 0 gagal. `npx eslint` backend dan frontend bersih. Dicoba di browser dengan database tes (port 3011 dan 5174): HRD melihat 1 di Kebutuhan PKL, sama dengan "Ada 1 hal" di Beranda; setelah program PKL dibuka dan pindah halaman, angkanya hilang. Divisi dengan satu draft melihat 1 di tab Kebutuhan bilah bawah HP 360px tanpa geser samping, dan di ikon grup Rekrutmen sidebar kecil beserta panelnya di mode gelap.

**Catatan:** Angka memakai `statusCounts` dan `meta.total` dari fungsi daftar masing-masing, jadi bila filter antrean Beranda berubah, `tasks.service.js` perlu ikut disesuaikan. Endpoint menjalankan sekitar sepuluh hitungan untuk HRD setiap menit per tab yang terbuka.

## 2026-11-19: Lonceng notifikasi di aplikasi untuk staf dan akun instansi

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: pesan yang dihapus kemarin banyak yang lintas internal (Divisi dan HRD), dan pemberitahuan seperti itu tidak perlu lewat email atau WhatsApp. Pengguna meminta fitur notifikasi di aplikasi dengan contoh tampilan lonceng dan panel, dan setuju akun instansi ikut memakainya. Pengingat terjadwal ke staf (H-30 kebutuhan, penilaian, MOU hampir habis) ikut dipindah dari email ke lonceng.

**Perubahan:**

- `backend/prisma/schema.prisma`, `prisma/migrations/20261119090000_notifikasi_aplikasi/`: tabel `inbox_notifications` (penerima, jenis, judul, isi, tautan, tanda baca, perusahaan asal).
- `backend/src/modules/notifications/inbox.service.js`, `inbox.routes.js`, `src/routes.js`: `notify` (dipanggil di transaksi bisnis, melewati pelaku dan penerima ganda), `alreadyNotified`, dan endpoint `/my/notifications` (daftar 30 per halaman, jumlah belum dibaca, tandai satu, tandai semua).
- `requests.service.js`: status kebutuhan (disetujui, perlu revisi, ditolak, dibuka, ditutup) ke PIC.
- `institutions.service.js`, `applications.service.js`: permintaan bergabung ke rekan instansi, hasil persetujuan ke akun yang meminta, akun menunggu persetujuan ke HRD sekali saat pengajuan pertama.
- `applicants.service.js`: instansi baru tanpa MOU ke HRD saat interview pertama, sekali per instansi per perusahaan.
- `nurturings.service.js`, `placement-changes.service.js`, `extensions.service.js`, `evaluations.service.js`, `schools/mou.service.js`: laporan nurturing, setiap langkah rolling dan perbantuan, perpanjangan menunggu Divisi, nilai dikembalikan, MOU diunggah, dan hasil pemeriksaan MOU.
- `participant-jobs.js`, `evaluations.service.js`, `schools/mou-reminders.js`: pengingat H-30, pengingat penilaian, dan MOU hampir habis lewat lonceng; DBIS tetap untuk dua yang pertama. Templat `mou-akan-berakhir.txt` dihapus dan daftar templat staf di `notifications.templates.js` disesuaikan.
- `frontend/src/components/NotificationBell.vue`, `layouts/AppLayout.vue`, `api/notifications.js`, `lib/format.js` (`formatAgo`): lonceng di bilah atas dengan panel, angka belum dibaca, keadaan memuat/gagal/kosong, dan pemeriksaan jumlah tiap menit.
- `backend/tests/inbox.test.js` (baru), `helpers.js` (`inboxOf`), dan tes alur yang kemarin memastikan pesan tidak dikirim (applications tidak berubah; companies, evaluations, imported-participants, institutions, monitoring, mou, mou-institution, nurturing, orientations, placement-changes, requests, selection, workshop-scope): kini memastikan notifikasi aplikasi sampai ke penerima yang benar dan tetap tanpa email. Tes pemisahan outbox per perusahaan memakai panggilan nurturing ke peserta.
- `frontend/src/components/NotificationBell.test.js` (baru), `lib/format.test.js`.
- `docs/instruksi-alur-pengeerjaan.md` bagian 9, `docs/DESIGN.md` (bilah atas, Lonceng notifikasi), `docs/api.md`, `docs/openapi.json`.

**Verifikasi:** `npx vitest run` backend: 492 lulus, 0 gagal; frontend: 580 lulus, 0 gagal. `npx eslint` backend dan frontend bersih. `npx vite build` berhasil. Dicoba di browser dengan backend dan frontend terpisah memakai database tes (port 3011 dan 5174): Divisi menerima "perlu direvisi" dan "disetujui" dari alur API sungguhan, HRD yang mereview tidak; menekan notifikasi membuka detail kebutuhan dan angkanya turun; Enter membuka panel, Escape menutup dan mengembalikan fokus; Tandai semua dibaca mengosongkan angka; akun instansi melihat penanda DTECH dan BMI; admin melihat keadaan kosong; HP 360px mode gelap tanpa geser samping.

**Catatan:** Migration perlu diterapkan di server (`npm run prisma:siapkan` berjalan otomatis saat `npm run dev` dan `npm start`). Notifikasi lama tidak dihapus otomatis; bila tabelnya membesar, perlu job pembersih untuk notifikasi yang sudah dibaca. Bukti pengajuan instansi sengaja tidak dijadikan notifikasi karena penerimanya orang yang baru menekan Kirim. Pendaftar mandiri tidak mendapat lonceng; kabar lamarannya tetap lewat email.

## 2026-11-18: Empat belas jenis pesan otomatis dihapus

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: setelah melihat daftar semua pesan otomatis per alur, pengguna memilih pesan yang tidak perlu dikirim (nomor 3, 4, 5, 6, 9, 10, 11, 13, 26, 29–33, 35, 37, 38 dari daftar itu). Pengguna memilih menghapusnya dari kode, termasuk notifikasi DBIS, dan tetap menghapus pesan yang sebelumnya tercatat wajib di instruksi bagian 9 (status kebutuhan ke PIC, bukti pengajuan, instansi baru, laporan nurturing, perpanjangan ke Divisi, MOU diunggah, hasil pemeriksaan MOU). Informasinya tetap terlihat di aplikasi.

**Perubahan:**

- `backend/src/modules/requests/requests.service.js`: review, buka, dan tutup kebutuhan tidak lagi mengirim `status-kebutuhan` (email, WhatsApp, DBIS) ke PIC divisi.
- `backend/src/modules/applications/applications.service.js`: pengajuan instansi tidak lagi mengirim `bukti-pendaftaran`; `bukti-lamaran` pendaftar mandiri dan tautan cek status siswa tetap. Pemanggilan `askHrdApproval` dihapus.
- `backend/src/modules/institutions/institutions.service.js`: pesan `akun-instansi-minta-gabung`, `akun-instansi-perlu-persetujuan`, `akun-instansi-disetujui`, dan `akun-instansi-ditolak` dihapus beserta fungsi `notifyApprovers` dan `askHrdApproval`.
- `backend/src/modules/applications/applicants.service.js`: pesan `instansi-baru` ke HRD saat interview pertama dihapus (`notifyNewInstitution`).
- `backend/src/modules/nurturings/nurturings.service.js`: pesan `laporan-nurturing` ke HRD dihapus.
- `backend/src/modules/placement-changes/placement-changes.service.js`: semua pesan `rolling-perbantuan` (diajukan, disetujui divisi, disetujui HRD, ditolak) dihapus.
- `backend/src/modules/participants/extensions.service.js`: pesan `perpanjangan-menunggu` ke Divisi dihapus; surat perpanjangan setelah disetujui tetap dikirim.
- `backend/src/modules/evaluations/evaluations.service.js`: pesan `nilai-perlu-perbaikan` ke PIC divisi dihapus.
- `backend/src/modules/schools/mou.service.js`: pesan `mou-diunggah` ke HRD serta `mou-divalidasi` dan `mou-ditolak` ke instansi dihapus.
- `backend/src/modules/notifications/templates/`: 14 berkas templat di atas dihapus; `notifications.templates.js` daftar templat staf disesuaikan; komentar `prisma/seed-demo.js` disesuaikan.
- `frontend/src/components/InstitutionMouSection.vue`, `SchoolApplicationDialog.vue`, `views/admin/SchoolDetailView.vue`, `views/kebutuhan/RequestDetailView.vue`, `views/instansi/InstitutionView.vue`, `views/penilaian/EvaluationDetailView.vue`, `views/rolling/PlacementChangeDetailView.vue`, `views/public/PublicHomeView.vue`: teks yang menjanjikan email atau "diberi tahu" diganti dengan tempat informasinya tampil di aplikasi.
- `backend/tests/` (applications, companies, evaluations, imported-participants, institutions, monitoring, mou-institution, notification-templates, nurturing, orientations, placement-changes, requests, selection, workshop-scope): tes kini memastikan pesan yang dihapus tidak dibuat; tes pemisahan pesan per perusahaan memakai pengingat MOU hampir habis.
- `docs/instruksi-alur-pengeerjaan.md`: tabel pesan wajib bagian 9 diperbarui dan ditambah tabel "Pesan yang dihapus" beserta tempat melihatnya di aplikasi; bagian Identitas instansi, MOU unggahan instansi, state machine kebutuhan, nurturing, dan aturan isi pesan disesuaikan.
- `docs/api.md`, `docs/keamanan.md`: keterangan endpoint yang dulu mengirim pesan disesuaikan.

**Verifikasi:** `npx vitest run` backend: 489 lulus, 0 gagal; frontend: 572 lulus, 0 gagal. `npx eslint` backend dan frontend bersih. `npm run docs:openapi` tidak mengubah `docs/openapi.json`.

**Catatan:** Pesan yang dihapus tidak punya pengganti di aplikasi berupa antrean khusus: HRD perlu membuka detail instansi untuk melihat akun instansi yang menunggu persetujuan, dan rekan instansi perlu membuka Identitas instansi untuk permintaan bergabung. Dokumen `Workflow_Digitalisasi_PKL.docx` masih menyebut alasan revisi/tolak kebutuhan "dikirim kepada pengaju" dan bukti penerimaan pengajuan ke email; keputusan pengguna 2026-11-18 menggantikan bagian itu. Pesan yang masih ada: lihat tabel pesan wajib di instruksi bagian 9.

## 2026-11-18: Saklar sementara pengiriman email dan WhatsApp (MESSAGING_PAUSED), dinyalakan di server pengembangan

**Ruang lingkup:** backend | frontend | docs | infra

**Alasan:** permintaan pengguna: sistem masih dikembangkan dengan data seed dan data sungguhan, dan produksi masih lewat ngrok, jadi tidak boleh ada email atau WhatsApp yang terkirim otomatis sampai pengguna menyuruh menyalakannya lagi.

**Perubahan:**

- `backend/prisma/migrations/20261118120000_pesan_ditahan/migration.sql`, `backend/prisma/schema.prisma`: status outbox `ditahan`.
- `backend/src/config/env.js`, `backend/.env.example`: variabel `MESSAGING_PAUSED` (bawaan `false`).
- `backend/src/modules/notifications/notifications.service.js`, `notifications.repository.js`, `notifications.schema.js`: email dan WhatsApp baru dicatat `ditahan`; baris `pending` yang ada ditahan worker tanpa menambah percobaan; pesan ditahan tidak pernah dikirim otomatis; kirim ulang (sekarang juga untuk `ditahan`), email uji, dan WhatsApp uji ditolak 409 `MESSAGING_PAUSED` selama mati; daftar outbox bisa disaring `ditahan` dan membawa `meta.pengirimanDimatikan`. DBIS tidak ikut ditahan.
- `backend/src/modules/auth/auth.service.js`: profil admin dan HRD (login, refresh, `/auth/me`) membawa `pengirimanDimatikan`.
- `backend/vitest.config.js`: test selalu berjalan dengan saklar mati.
- `frontend/src/layouts/AppLayout.vue`: pemberitahuan `warn` "Pengiriman email dan WhatsApp sedang dimatikan" dengan tautan ke Pesan keluar tersaring Ditahan, untuk admin dan HRD.
- `frontend/src/views/admin/NotificationsView.vue`, `frontend/src/lib/status.js`: tab dan label Ditahan; tombol uji coba dan Kirim ulang disembunyikan selama mati; alasan ditampilkan untuk baris Ditahan.
- `frontend/src/views/surat/LettersView.vue`: email surat yang ditahan ditulis "Ditahan, belum dikirim ke …" dengan chip Ditahan, bukan "Sedang dikirim".
- Tes: `backend/tests/notifications.test.js` (pesan baru dan lama ditahan, tidak terkirim setelah dinyalakan, uji dan kirim ulang ditolak, profil login dan `/me`), `frontend/src/views/surat/LettersView.test.js`.
- `docs/instruksi-alur-pengeerjaan.md` bagian 9 dan 5.7, `docs/api.md`, `docs/whatsapp-gowa.md`, `docs/openapi.json` (dibuat ulang).
- Server pengembangan (yang juga melayani ngrok): migration diterapkan dan `MESSAGING_PAUSED=true` ditambahkan di `backend/.env` (tidak masuk git).

**Verifikasi:** backend `npx vitest run`: 489 lulus, 0 gagal; `npm run lint`: bersih. Frontend `npx vitest run`: 572 lulus, 0 gagal; `npx eslint src`: bersih. Di server dev yang berjalan: antrean tidak berisi pesan `pending` sebelum saklar dinyalakan; `/auth/me` superadmin `pengirimanDimatikan: true`; email uji ditolak `MESSAGING_PAUSED`; permintaan lupa kata sandi akun contoh `hrd@epkl.test` menghasilkan satu email dan satu WhatsApp berstatus Ditahan dengan 0 percobaan (WhatsApp itu menuju nomor HP nyata akun contoh). Di browser: pemberitahuan tampil di Beranda 1440px dan 390px setelah login, tab Ditahan memuat dua pesan itu, dan tombol uji coba serta Kirim ulang tidak tampil.

**Catatan:** untuk menyalakan lagi, ganti `MESSAGING_PAUSED=false` di `backend/.env` dan mulai ulang backend. Pesan Ditahan tetap tidak terkirim; pilih yang perlu lewat Kirim ulang di Pesan keluar. Selama mati, alur yang mengandalkan email (tautan buat kata sandi akun baru, lupa kata sandi, undangan interview, tautan data diri peserta) tidak sampai ke penerimanya.

## 2026-11-18: Halaman Surat untuk memantau pengiriman: status menurut pekerjaan, penerima, pembuat, dan penyetuju

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna menilai halaman Surat ambigu. Dicek terhadap workflow (bagian 12 "Fitur Surat-Menyurat PKL"): halaman ini tepat sebagai tempat memantau surat yang belum sampai ke penerimanya, tetapi daftar tidak menyebut penerima ("0 dari 0 email terkirim"), asal surat berputar ("dibuat HRD di halaman ini"), pembuat dan penyetuju yang disyaratkan workflow tidak tampil, surat otomatis tampak "Disetujui" seolah ada yang menyetujui, dan surat yang emailnya gagal tetap tampil Terkirim.

**Perubahan:**

- `backend/src/modules/letters/letters.service.js`: penentuan penerima dipisah menjadi `collectRecipients` (tanpa galat, kueri peserta ringan) yang dipakai pengiriman dan daftar; `GET /letters` membawa `pembuat`, `penyetuju`, dan `penerima` untuk surat yang belum terkirim.
- `frontend/src/views/surat/LettersView.vue`: tab Perlu disetujui, Belum dikirim, Terkirim; chip status dari hasil pengiriman (Terkirim, Sedang dikirim, Gagal terkirim); baris penerima dengan tautan Isi email kontak sekolah dan Kirim ulang di Pesan keluar; asal surat dari prosesnya beserta pembuat dan penyetuju; Kirim dan centang massal hanya untuk surat yang punya email tujuan; chip jenis berjumlah 0 disembunyikan; status dan tombol di bawah teks di bawah 1280px.
- `frontend/src/lib/status.js`: `letterOrigins` berisi peristiwa pemicu (pasif dan aktif), tempat pembuatan, dan `langsungSetuju`.
- `frontend/src/components/StatusChip.vue`: `label` dan `tone` opsional.
- Tes: `backend/tests/selection.test.js` (pembuat, penyetuju, penerima sama dengan tujuan pengiriman), `frontend/src/views/surat/LettersView.test.js` (asal, chip jenis, tab, baris penerima, tautan, tombol Kirim, centang).
- `docs/DESIGN.md`: uraian Surat untuk memantau pengiriman. `docs/api.md`: field baru `GET /letters`.

**Verifikasi:** backend `npx vitest run`: 487 lulus, 0 gagal; `npm run lint`: bersih. Frontend `npx vitest run`: 571 lulus, 0 gagal; `npx eslint src`: bersih; `npx vite build`: berhasil. Dicek di browser (`playwright-cli`, server dev, akun HRD demo, data asli) di 390, 768, 1024, 1280, dan 1920px tanpa gulir samping. Data dev memperlihatkan surat perpanjangan 002/PPJ/PKL-HRD/XI/2026 yang gagal terkirim ke dua email (sebelumnya tampil Terkirim) dan surat permohonan yang masih di antrean; tautan Kirim ulang membuka Pesan keluar tersaring dua email gagal itu.

**Catatan:** belum diputuskan apakah surat perlu disetujui orang lain selain pembuatnya (workflow: pemeriksa/penyetuju); status `diperiksa` belum dipakai. Kartu Surat di detail peserta masih memakai "N dari M email terkirim".

## 2026-11-18: Kolom daftar Pengguna seperti Kelola Akun E-PROC, username dan divisi DBIS disimpan

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: daftar Pengguna perlu kolom seperti halaman Kelola Akun & Role di E-PROC (nama dan username, role, divisi, terakhir masuk yang bisa diurutkan, status), karena akun karyawan DIIP juga diambil dari DBIS. Username karyawan dan divisi DBIS-nya belum disimpan, dan HRD karyawan tidak terikat divisi di DIIP, sehingga kolom divisinya akan kosong.

**Perubahan:**

- `backend/prisma/migrations/20261118100000_username_divisi_dbis/migration.sql`, `backend/prisma/schema.prisma`: kolom `users.dbis_username` dan `users.dbis_divisi`.
- `backend/src/modules/employees/employees.service.js`: login DBIS menyimpan username (huruf kecil) dan nama divisi DBIS setiap kali karyawan masuk.
- `backend/src/modules/users/users.repository.js`, `users.service.js`: daftar memuat `dbisUsername` dan `dbisDivisi`; pencarian juga mencocokkan username; urutan `lastLoginAt` dan `-lastLoginAt` menaruh akun yang belum pernah masuk di bawah lalu urut nama.
- `frontend/src/views/admin/UsersView.vue`: kolom No, Nama (urut), Peran, Divisi atau instansi, Terakhir masuk (urut, "Hari ini"/"Kemarin"), Status, Aksi; saringan Status akun; urutan di query `urut`; kartu HP dengan isi yang sama. Penyesuaian lebar: kolom Divisi mulai 1280px (sebelumnya label "Divisi:"/"Instansi:" di sel Peran), kolom Nama minimal 15rem, tanggal dan jam dua baris di bawah 1536px.
- Tes: `backend/tests/employees.test.js` (username dan divisi DBIS tersimpan, juga untuk HRD; pencarian username; urutan terakhir masuk), `frontend/src/views/admin/UsersView.test.js` (kolom, urutan dan `aria-sort`, saringan status).
- `docs/DESIGN.md`: uraian Daftar Pengguna. `docs/api.md`: `GET /users`.

**Verifikasi:** backend `npx vitest run`: 486 lulus, 0 gagal; `npm run lint`: bersih. Frontend `npx vitest run`: 569 lulus, 0 gagal; `npx eslint src`: bersih; `npx vite build`: berhasil. Migration diterapkan ke database dev (`prisma migrate deploy`). Dicek di browser (`playwright-cli`, server dev, superadmin demo) di 390, 768, 1024, 1280, 1536 (terang dan gelap), dan 1920px: tanpa gulir samping halaman maupun tabel, email tidak patah. Klik urut Terakhir masuk menghasilkan `?urut=-lastLoginAt`, urutan terbaru dulu, dan `aria-sort="descending"`. Username dan divisi DBIS di browser memakai respons `/users` asli yang disuntik nilai DBIS untuk satu akun HRD, karena `DBIS_MOCK_PASSWORD` di `.env` dev kosong sehingga karyawan contoh tidak bisa masuk.

**Catatan:** akun karyawan yang sudah ada baru mendapat username dan divisi DBIS saat masuk lagi lewat DBIS. Tombol Menu (akses per menu) di E-PROC tidak ditiru karena DIIP mengatur akses lewat peran; perlu keputusan sendiri bila dibutuhkan.

## 2026-11-18: Halaman internal memakai istilah portal publik: kebutuhan PKL, program PKL, dan kuota

**Ruang lingkup:** frontend | backend | docs

**Alasan:** permintaan pengguna, supaya istilah halaman internal sama dengan portal publik (keputusan 2026-11-16: "program PKL" untuk kebutuhan yang dibuka, "kuota" untuk jumlah peserta yang bisa diterima). Menggantikan pilihan "dihitung dalam peserta" ("Masih bisa diterima") dari entri sebelumnya di hari yang sama. Sebelumnya "kuota" di halaman HRD berarti kebutuhan yang dibuka, sehingga tidak bisa dipakai untuk jumlah tempat setelah klien menolak kata "kursi".

**Perubahan:**

- Pemetaan istilah: kebutuhan di status apa pun = **kebutuhan PKL**, kebutuhan yang sudah dibuka HRD = **program PKL**, jumlah tempat = **kuota**. Setiap teks dipilah menurut artinya, bukan diganti massal.
- `frontend/src/views/HomeView.vue`, `views/monitoring/MonitoringView.vue`: "Kuota tersisa 11, dari 5 program PKL yang dibuka"; antrean "Disetujui, program PKL belum dibuka"; kartu "Program PKL dibuka" dengan "5 program PKL, kuota 11 peserta: 0 terisi, 11 sisa." dan baris "0 dari 2 kuota terisi"; kolom dan keterangan tabel per divisi.
- `frontend/src/views/kebutuhan/` (RequestDetailView, RequestDescription, RequestsView, RequestRows, RequestDivision): tombol dan dialog "Buka program PKL", toast, keterangan batas pendaftaran, dialog tutup pendaftaran; hitungan daftar "N kebutuhan" dan pilihan tampilan "Semua kebutuhan".
- `frontend/src/views/seleksi/` (ApplicantsView, IndividualApplicantsView, ApplicantGroup, ApplicantDetailView): pilihan tampilan "Per program PKL", saringan "Program PKL" / "Semua program PKL" / "Program PKL terpilih", kepala kelompok "Terisi X dari Y kuota" dan "Kuota penuh, X dari Y terisi", peringatan "Kuota program PKL ini sudah penuh", judul "Program PKL" di detail. Label pendek HP pilihan tampilan menjadi "Instansi", "Program", "Semua".
- `frontend/src/components/SchoolApplicationDialog.vue` (akun instansi): "Program PKL yang dipilih", "Pilih program PKL", pesan memuat dan kosong; "Sisa kuota" tetap.
- `frontend/src/views/surat/PermohonanDialog.vue`, `LettersView.vue`: surat permohonan memilih "kebutuhan" (Disetujui atau Dibuka), bukan "kuota".
- `frontend/src/views/audit/AuditLogView.vue`: aksi publish "Program PKL dibuka". `views/peserta/ParticipantDetailView.vue`: "Kuota yang ditinggalkan tidak dibuka lagi otomatis." `views/public/PublicHomeView.vue`: "Program PKL baru tampil di sini begitu HRD membukanya."
- `backend/src/modules/applications/` (applications.service, applications.schema, applicants.service), `public/public.service.js`, `requests/` (controller, service: pesan ke PIC Divisi), `letters/` (schema, service): pesan sukses dan galat memakai istilah yang sama.
- `backend/src/modules/notifications/templates/bukti-lamaran.txt`: "Periode program PKL".
- Tes: ekspektasi teks di `HomeView`, `MonitoringView`, `RequestsView`, `ApplicantsView`, `PermohonanDialog`, dan `backend/tests/applications.test.js` diperbarui; tes baru "buka program PKL" di `RequestDetailView.test.js`.
- `docs/DESIGN.md`: aturan "Istilah yang sama di halaman internal" (tiga istilah beserta contohnya), label yang dikutip, dan pengecualian istilah dokumen workflow. `docs/api.md`: pesan "Pilih program PKL.".

**Verifikasi:** frontend `npx vitest run`: 566 lulus, 0 gagal; `npx eslint src`: bersih; `npx vite build`: berhasil. Backend `npx vitest run`: 485 lulus, 0 gagal; `npm run lint`: bersih. Dicek di browser (`playwright-cli`, server dev, akun HRD demo): Beranda, Monitoring, Kebutuhan PKL, dan Pendaftaran instansi per program PKL di 1920px; pilihan tampilan Pendaftaran instansi dan Kebutuhan PKL diukur di 320, 360, 390, dan 768px tanpa gulir samping dan tanpa tombol keluar dari wadah (label pendek sebelumnya "Per program" keluar 8px di 360px, lalu diganti "Program").

**Catatan:** nama field dan rute (`kursiSisa`, `kuota`, `quotas`, rute `kuota`, query `?kuota=`, `tampilan=kuota`) tidak diubah. Dialog pendaftaran akun instansi (`SchoolApplicationDialog`) tidak dicek di browser karena butuh akun instansi, dan belum punya tes. Panduan `docs/panduan/pendaftaran-pkl.html` dan PDF-nya masih tertinggal (lihat entri sebelumnya).

## 2026-11-18: Kata "kursi" dihapus, jumlah tempat ditulis dalam peserta

**Ruang lingkup:** frontend | docs

**Alasan:** klien menolak kata "kursi" karena kurang bagus. Permintaan awal pengguna adalah mengganti "kursi" menjadi "kuota". Di halaman HRD, "kuota" sudah berarti kebutuhan PKL yang dibuka ("Buka kuota", "Per kuota", "12 kuota"), jadi penggantian langsung menghasilkan "Kuota tersisa 11, di 5 kuota yang dibuka". Pengguna memilih usulan agar jumlah tempat ditulis dalam peserta.

**Perubahan:**

- `frontend/src/views/HomeView.vue`: tile "Kursi tersisa" menjadi "Masih bisa diterima", keterangan "peserta, di N kuota yang dibuka".
- `frontend/src/views/monitoring/MonitoringView.vue`: kartu angka dan kepala kolom "Masih bisa diterima"; keterangan tabel per divisi; kartu Kuota dibuka "N kuota untuk M peserta: X diterima, Y sisa." dan baris "X dari Y diterima".
- `frontend/src/views/seleksi/ApplicantGroup.vue`: "Diterima X dari Y peserta", "Kuota penuh, X dari Y diterima", dan peringatan "Kuota ini sudah penuh. Calon peserta PKL yang belum diputuskan tidak bisa diterima lagi."
- `frontend/src/components/ViewToggle.vue`: pilihan boleh punya label pendek `short` untuk layar di bawah 768px; nama yang dibacakan tetap label lengkap. `frontend/src/views/seleksi/ApplicantsView.vue`: "Semua calon peserta PKL" berlabel "Semua" di HP (sebelumnya terpotong menjadi "Semua calo" di 390px, akibat penggantian istilah pelamar di entri sebelumnya).
- Tes: `MonitoringView.test.js` dan `HomeView.test.js` diperbarui dan ditambah ekspektasi teks baru; `ApplicantsView.test.js` mendapat dua tes kelompok per kuota; `ViewToggle.test.js` baru.
- `docs/DESIGN.md`: aturan istilah (kata "kursi" tidak dipakai lagi, alasan tidak memakai "kuota" untuk jumlah tempat), label yang dikutip di Beranda, Monitoring, dan Pendaftaran instansi, serta label pendek `ViewToggle`.

**Verifikasi:** frontend `npx vitest run`: 565 lulus, 0 gagal; `npx eslint src`: bersih; `npx vite build`: berhasil. Dicek di browser (`playwright-cli`, server dev, akun HRD demo) pada Beranda, Monitoring, dan Pendaftaran instansi per kuota di 1920px dan 390px, tanpa gulir samping; pilihan tampilan Pendaftaran instansi diukur di 390, 768, dan 1024px dan semua tombolnya di dalam wadah.

**Catatan:** nama field `kursiSisa` dan komponen `SeatMeter` tetap. Panduan `docs/panduan/pendaftaran-pkl.html` dan PDF-nya belum diubah: selain "Kursi tersedia", panduan itu masih memakai "lowongan" (33 kali), nama E-PKL (8 kali), dan tangkapan layar 2026-11-12, jadi perlu diperbarui menyeluruh sebagai pekerjaan sendiri.

## 2026-11-18: Kata "pelamar" diganti "calon peserta PKL" di semua halaman

**Ruang lingkup:** frontend | backend | docs

**Alasan:** permintaan pengguna: istilah "calon peserta PKL" lebih rapi dan profesional untuk program PKL dibanding "pelamar".

**Perubahan:**

- `frontend/src/views/` (Beranda, Monitoring, Pendaftaran instansi dan mandiri, detail dan dialog seleksi, Kebutuhan PKL, PKL Berjalan, Surat, Log audit, detail pendaftaran), `frontend/src/router/index.js`, `frontend/src/lib/status.js`: semua teks yang tampil (judul, label, tombol, toast, pesan kosong dan memuat, label aksesibilitas) memakai "calon peserta PKL", dengan huruf kapital gaya kalimat.
- `frontend/src/views/kebutuhan/RequestDetailView.vue`, `frontend/src/views/peserta/ParticipantsView.vue`: kalimat yang menyebut menu lama "Seleksi pelamar" kini menyebut Pendaftaran instansi atau Pendaftaran mandiri.
- `backend/src/modules/applications/` (controller, schema, service): pesan sukses dan galat yang tampil sebagai toast.
- `backend/src/modules/notifications/templates/instansi-baru.txt`: subjek dan isi email ke HRD.
- Tes frontend dan backend yang mencocokkan teks lama diperbarui.
- `docs/DESIGN.md`: aturan "Istilah untuk calon peserta PKL", label yang dikutip, dan pengecualian istilah dokumen workflow. `docs/api.md`: uraian endpoint detail.

**Verifikasi:** frontend `npx vitest run`: 560 lulus, 0 gagal; `npx eslint src`: bersih. Backend `npx vitest run`: 485 lulus, 0 gagal; `npm run lint`: bersih. Tampilan di browser belum dicek.

**Catatan:** nama variabel, field API (`pelamar`, `pelamarMenunggu`, `kategoriPelamar`), nama rute, dan komentar kode tidak diubah. Aspek penilaian Divisi HRD "Observasi proses interview pelamar" tetap, karena maksudnya pelamar kerja. Label yang lebih panjang, misalnya "Semua calon peserta PKL" di pilihan tampilan dan "Calon peserta PKL diproses" di kepala kolom Monitoring, perlu dicek di HP.

## 2026-11-18: Kepala kartu antrean Beranda dibuat netral

**Ruang lingkup:** frontend | docs

**Alasan:** rekan pengguna menilai warna kartu antrean Beranda tidak cocok. Diukur di tema BMI gelap: kepala `warn-latar` `#3A2D16` (hue 38°, terang 16%, jenuh 45%) bersanding dengan tile maroon `#371516` (hue 358°, terang 15%, jenuh 45%). Kuning gelap terbaca cokelat dan bertabrakan dengan maroon, dan warna status selebar kepala bersaing dengan warna identitas.

**Perubahan:**

- `frontend/src/components/QueueCard.vue`: latar kepala selalu `permukaan-2`; warna status hanya pada ikon dan jumlah (`toneText` menggantikan `look`).
- `frontend/src/lib/card-tones.js`: komentar menjelaskan bahwa QueueCard kini hanya memakai `text`, Monitoring tetap memakai `head`.
- `docs/DESIGN.md`: aturan kepala kartu antrean diperbarui beserta alasan dan hasil uji kontras angka status di atas kepala netral.

**Verifikasi:** `npx vitest run src/views/HomeView.test.js src/views/monitoring`: 52 lulus, 0 gagal. `npx eslint` pada dua file yang diubah: bersih. Kontras jumlah status di atas `permukaan-2` dihitung dengan `contrast-check.py`, semua ≥ 4.61:1. Tampilan di browser belum dicek; pengguna akan menilai sendiri.

**Catatan:** percobaan, menunggu penilaian pengguna. Kartu angka Monitoring masih berkepala warna (`cardTones.head`) dan belum diubah, karena bentuknya keputusan pengguna 2026-11-14.

## 2026-11-17: Garis dan kepala tabel dipertajam di mode gelap

**Ruang lingkup:** frontend | docs

**Alasan:** laporan pengguna: kepala tabel Data Diri PKL kurang terlihat di mode gelap. Diukur, garis tabel gelap hanya 1.24:1 di atas permukaan (terang 1.32:1) dan latar kepala tabel gelap 1.11:1 terhadap isinya (terang 1.16:1), jadi batas kepala dan isi hampir tidak tampak.

**Perubahan:**

- `frontend/src/assets/main.css`: token mode gelap DTECH `garis` `#262D35` → `#303842`, `permukaan-2` `#1E242B` → `#20272F`; BMI gelap `garis` `#2B2D31` → `#33363B`, `permukaan-2` `#212226` → `#25262A` (tema gelap dan tema sistem). Aturan dasar baru: baris terakhir kepala tabel dibatasi garis `garis-kuat`.
- `frontend/src/views/peserta/DataDiriRows.vue`, `ParticipantRows.vue`, `frontend/src/views/absensi/AttendanceRecapView.vue`: sel kepala yang berbatasan dengan isi memakai `border-b-garis-kuat`, karena kelas garis sendiri mengalahkan aturan dasar.
- `docs/warna.md`: nilai token dan tabel kontras diperbarui (semua tetap lolos; `garis-kuat` di atas `permukaan-2` gelap 3.03:1, BMI 3.33:1). `docs/DESIGN.md`: aturan batas kepala tabel.

**Verifikasi:** `npx vitest run src/views/peserta src/views/absensi`: 26 lulus. ESLint bersih. `vite build` berhasil dan urutan CSS diperiksa (`border-b-garis-kuat` sesudah `border-garis`). Belum dilihat langsung di browser.

## 2026-11-17: Tombol Kembali di profil pertama membatalkan pilihan jenis akun

**Ruang lingkup:** backend | frontend | docs

**Alasan:** laporan pengguna: setelah memilih jenis akun (mis. salah menekan Siswa padahal mau menjadi instansi), tombol Kembali di form profil tidak bisa dipakai. Peran akun sudah berganti menjadi `mahasiswa`, sehingga halaman Pilih jenis akun tertutup dan penjaga rute selalu mengembalikan ke form profil.

**Perubahan:**

- `backend/src/modules/students/students.service.js`, `students.routes.js`: `POST /my/mahasiswa/akun/batal` mengembalikan akun menjadi `pemohon` tanpa instansi dan menghapus profilnya, hanya selama akun belum pernah mendaftar ke program PKL (selain itu 409); tercatat di audit log.
- `frontend/src/lib/back-navigation.js`, `components/BackButton.vue`, `layouts/AppLayout.vue`: `backOverride`, tindakan pengganti tombol Kembali dari halaman; selama terisi, tombol selalu tampil.
- `frontend/src/views/mahasiswa/StudentProfileView.vue`: selama profil pertama belum disimpan, Kembali membatalkan pilihan, memperbarui sesi, lalu membuka Pilih jenis akun dengan tujuan semula; galat tampil di atas form.
- `frontend/src/router/index.js`: judul halaman profil menjadi "Profil" (berlaku untuk siswa dan mahasiswa). `components/UserMenu.vue`: peran "Pendaftar mandiri" sampai kategori tersimpan. `api/students.js`: `cancelStudentAccount`.
- Test: `backend/tests/students.test.js`, `frontend/src/views/mahasiswa/StudentFlow.test.js`.
- `docs/api.md`, `docs/DESIGN.md`, `docs/openapi.json`.

**Verifikasi:** backend `npx vitest run`: 485 lulus, 0 gagal. Frontend `npx vitest run`: 560 lulus, 0 gagal. ESLint bersih di kedua workspace. Belum diperiksa di browser.

## 2026-11-17: Siswa SMK/SMA boleh mendaftar sendiri, telepon instansi di form pendaftaran mandiri

**Ruang lingkup:** backend | frontend | docs | migration

**Alasan:** permintaan pengguna: ada SMA/SMK sederajat yang membebaskan siswanya mencari tempat PKL sendiri tanpa dibantu sekolah, tetapi sekolah harus tahu siswanya PKL di mana. Pendaftaran mandiri dibuka untuk siswa, dengan isian yang lebih ringkas dari mahasiswa, dan form pendaftaran mandiri menyertakan nomor telepon instansi yang bisa dihubungi terkait PKL. Ini mengubah keputusan klien 2026-11-02 (siswa SMK/SMA tidak punya akun). Pilihan pengguna: lewat akun Google; isian siswa NISN, sekolah, jurusan, kelas, HP, telepon sekolah, dan nama guru pembimbing; sekolah dikabari saat siswa diterima; telepon instansi diminta juga dari mahasiswa.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261117090000_pendaftar_mandiri_siswa/`: enum `student_category`; `student_profiles` dan `student_application_details` mendapat `kategori`, `kelas`, `guru_pembimbing`, `telepon_instansi`, dan isian khusus mahasiswa (jenjang, semester, CV, KTM, jenis magang) boleh kosong; `applications.surat_pengajuan_file_id` boleh kosong. Relasi berkas yang menjadi opsional tetap `onDelete: Restrict`. Migration ditulis manual karena `prisma migrate dev` meminta reset database pengembangan (migration lama `20261109060000_multi_perusahaan` tercatat berubah); kecocokan skema dicek dengan `prisma migrate diff` terhadap database test (kosong). Sudah diterapkan ke database pengembangan dengan `prisma migrate deploy`.
- `backend/src/modules/students/students.schema.js`, `students.service.js`, `students.routes.js`: jenis akun `siswa`; profil dua bentuk (siswa tanpa berkas, NISN 10 angka, kelas 10–13, guru pembimbing; keduanya wajib telepon instansi); kategori terkunci setelah pernah mendaftar; lamaran siswa tanpa surat pengantar, sasaran `sekolah`/`semua`, periode mengikuti kuota.
- `backend/src/modules/applications/applications.service.js`, template `bukti-lamaran`: istilah Pendaftaran PKL dan Sekolah untuk siswa.
- `backend/src/modules/applications/applicants.service.js`, template baru `pendaftar-mandiri-diterima`: saat pendaftar mandiri diterima, instansinya dikabari beserta surat balasan lewat WhatsApp ke telepon instansi (bila nomor HP) dan email kontak instansi; siswa disebut PKL, bukan magang.
- `backend/src/modules/applications/applicants.repository.js`, `backend/src/modules/users/users.repository.js`: daftar pelamar membawa kategori, kelas, dan telepon instansi; `/auth/me` membawa `kategoriPelamar`.
- Frontend: `AccountTypeView.vue` (tiga pilihan), `StudentProfileView.vue` (form siswa dan telepon instansi), `StudentApplicationDialog.vue` (Daftar PKL untuk siswa), `StudentApplicationsView.vue` (istilah PKL dan sekolah), `QuotaDetailView.vue` dan `QuotasView.vue` (jalur dan saringan siswa), `PublicHomeView.vue` (panel jalur dan tanya jawab), `IndividualApplicantsView.vue` dan `ApplicantDetailView.vue` (data siswa di sisi HRD), `ApplicationDetailView.vue` (tanpa surat), `RequestFormDialog.vue` (keterangan sasaran), `UserMenu.vue` (peran Siswa), `lib/status.js` (`gradeLabels`), `api/students.js`.
- Test: `backend/tests/students.test.js` (alur siswa: profil, mendaftar, penerimaan dan WhatsApp ke sekolah), `notification-templates.test.js`; `frontend/src/views/mahasiswa/StudentFlow.test.js`, `views/public/QuotaDetailView.test.js`, `PublicHomeView.test.js`, `views/seleksi/ApplicantsView.test.js`.
- `docs/instruksi-alur-pengeerjaan.md` (keputusan 1.1 ditandai diubah, jalur siswa, model data), `docs/api.md`, `docs/DESIGN.md`, `docs/openapi.json`.

**Verifikasi:** backend `npx vitest run`: 484 lulus, 0 gagal (44 file). Frontend `npx vitest run`: 559 lulus, 0 gagal (76 file). ESLint bersih di kedua workspace. Belum diperiksa di browser.

**Catatan:** profil mahasiswa yang sudah ada belum punya telepon kampus; mereka diminta mengisinya saat mendaftar lagi (409 `PROFILE_INCOMPLETE`, dialog mengarahkan ke profil). Telepon kantor (bukan nomor HP) tidak bisa menerima WhatsApp; sekolah tanpa email kontak tidak menerima kabar otomatis, dan nomornya tampil di detail pelamar untuk dihubungi HRD. Akun siswa tetap berperan `mahasiswa` di sistem.

## 2026-11-17: Seleksi pelamar dipisah menjadi Pendaftaran instansi dan Pendaftaran mandiri

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: rekrutmen di halaman HRD dipisah per instansi dan per individu supaya lebih mudah dipakai. Sebelumnya pelamar dari instansi dan mahasiswa yang mendaftar sendiri tercampur di Seleksi pelamar. Pilihan pengguna: menu Seleksi pelamar diganti dua menu, Pendaftaran instansi dikelompokkan per instansi, Pendaftaran mandiri berupa daftar per orang.

**Perubahan:**

- `backend/src/modules/applications/applicants.schema.js`, `applicants.service.js`: saringan `source` (`sekolah`/`siswa`) di daftar pelamar dan kelompok per kuota; fungsi baru `schoolGroups` (kelompok per instansi, hanya pengajuan instansi, yang masih menunggu keputusan di atas).
- `backend/src/modules/applications/applicants.routes.js`, `applicants.controller.js`: `GET /application-students/schools`.
- `backend/src/modules/applications/applicants.repository.js`: daftar pelamar membawa jenjang, semester, CV, dan KTM mahasiswa mandiri; `findSchoolGroupRows`.
- `backend/src/modules/participants/participants.repository.js`: data pelamar di detail peserta membawa asal pengajuannya.
- `frontend/src/lib/navigation.js`, `frontend/src/router/index.js`: menu Pendaftaran instansi (`/seleksi`, nama rute tetap) dan Pendaftaran mandiri (`/seleksi/mandiri`, detail `/seleksi/mandiri/:id`); tab HP "Pendaftar".
- `frontend/src/views/seleksi/ApplicantsView.vue`: menjadi Pendaftaran instansi: tampilan Per instansi (bawaan), Per kuota, dan Semua pelamar, semuanya `source=sekolah`; pemberitahuan dan tautan bila ada pendaftar mandiri yang menunggu keputusan.
- `frontend/src/views/seleksi/ApplicantGroup.vue`: prop `kind` (`kuota`/`instansi`) untuk kepala dan kolom kelompok per instansi.
- `frontend/src/views/seleksi/IndividualApplicantsView.vue` (baru): Pendaftaran mandiri, satu baris per mahasiswa dengan kampus, program studi, jenjang, penempatan, interview, tombol CV dan KTM, saringan, dan aksi massal.
- `frontend/src/lib/applicant-route.js` (baru), `HomeView.vue`, `ParticipantDetailView.vue`, `ApplicantDetailView.vue`: detail pelamar dibuka di menu sesuai asal pendaftarannya; antrean Beranda menandai pendaftar mandiri.
- `frontend/src/api/applicants.js`: `listApplicantSchoolGroups`.
- Test: `backend/tests/selection.test.js`, `frontend/src/views/seleksi/ApplicantsView.test.js` (dilepas otomatis antar-test), `frontend/src/components/SidebarRail.test.js`.
- `docs/api.md`, `docs/openapi.json`, `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md`.

**Verifikasi:** backend `npx vitest run`: 481 lulus, 0 gagal (44 file). Frontend `npx vitest run`: 554 lulus, 0 gagal (76 file). ESLint bersih untuk file yang diubah. Belum diperiksa di browser (login lokal butuh kata sandi dari `.env`).

**Catatan:** angka pelamar di Beranda dan Monitoring masih gabungan kedua asal dan tautannya membuka Pendaftaran instansi; pendaftar mandiri yang menunggu disebut di atas daftar itu dengan tautan ke menunya. Tautan detail dari Audit log selalu membuka Pendaftaran instansi.

## 2026-11-17: Isian Tugas selama PKL dan Yang akan dipelajari dihapus dari pengajuan kebutuhan

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: form Ajukan kebutuhan PKL tidak membutuhkan isian Tugas selama PKL dan Yang akan dipelajari.

**Perubahan:**

- `frontend/src/views/kebutuhan/RequestFormDialog.vue`: kedua isian dihapus, beserta tautan Salin dari REQ-… (hanya menyalin keduanya) dan pemuatan daftar pengajuan untuk tautan itu. Payload tidak lagi mengirim `tugas` dan `kompetensi`, jadi isi lama di draft tidak tertimpa.
- `frontend/src/views/kebutuhan/RequestDescription.vue` (panel samping HRD) dan `RequestDetailView.vue`: kedua bagian tidak ditampilkan lagi.
- `frontend/src/views/public/QuotaDetailView.vue`: Yang akan dikerjakan memakai kegiatan workshop saja; bagian Yang akan dipelajari menjadi Bimbingan dan penilaian (tinggal kalimat pembimbing).
- `backend/src/modules/requests/requests.service.js`: tugas dan kompetensi tidak lagi wajib saat diajukan.
- `backend/src/modules/requests/requests.schema.js`: isian tetap diterima (opsional) supaya klien lama tidak ditolak.
- `backend/src/modules/public/public.service.js`: kuota publik tidak lagi mengirim `tugas` dan `kompetensi`.
- Test: `backend/tests/requests.test.js` (pengajuan lengkap tanpa kedua isian, kuota publik tanpa keduanya), `frontend/src/views/kebutuhan/RequestsView.test.js`, `frontend/src/views/public/QuotaDetailView.test.js`.
- `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/api.md`: form, panel, portal, dan syarat pengajuan yang baru.

**Verifikasi:** backend `npx vitest run`: 480 lulus, 0 gagal (44 file). Frontend `npx vitest run`: 551 lulus, 0 gagal (76 file). ESLint bersih untuk file yang diubah.

**Catatan:** kolom `placement_requests.tugas` dan `kompetensi` dibiarkan (tanpa migration), begitu juga isi lama; keduanya tidak ditampilkan di mana pun. Bisa dihapus lewat migration bila sudah pasti tidak dipakai lagi. Kolom kanan form kini hanya berisi Jurusan dan Persyaratan, jadi lebih pendek dari kolom kiri.

## 2026-11-17: Sapaan pesan memakai nama pendaftar, tanpa alamat email di isi pesan

**Ruang lingkup:** backend | docs

**Alasan:** permintaan pengguna setelah pemeriksaan pengirim dan penerima semua template: penerima disapa dengan nama yang dipakai untuk mendaftar (nama instansi, atau nama mahasiswa yang mendaftar sendiri), dan alamat email tidak dicantumkan di pesan. Sebelumnya pesan ke instansi menyapa nama kontak di formulir atau nama akun Google, dan beberapa pesan mencetak email orang lain.

**Perubahan:**

- `backend/src/modules/applications/applications.service.js`: `bukti-pendaftaran` menyapa nama instansi; `bukti-lamaran` tetap menyapa nama di profil mahasiswa.
- `backend/src/modules/applications/applicants.service.js`: `surat-balasan` dan `hasil-ditolak-instansi` menyapa nama instansi; `instansi-baru` menyebut akun pendaftar tanpa emailnya.
- `backend/src/modules/letters/letters.service.js`: `surat-umum` ke instansi menyapa nama instansi, bukan nama kontak.
- `backend/src/modules/schools/mou.service.js`: `mou-divalidasi` dan `mou-ditolak` menyapa nama instansi; `mou-diunggah` tanpa email pengunggah.
- `backend/src/modules/institutions/institutions.service.js`: `akun-instansi-minta-gabung` menyapa nama instansi; email pemohon tidak dikirim ke template permintaan bergabung dan persetujuan HRD.
- Template `akun-instansi-minta-gabung`, `akun-instansi-perlu-persetujuan`, `mou-diunggah`: "{nama} ({email})" menjadi nama saja; MOU berbunyi "{pengunggah} dari {instansi} mengunggah MOU di DIIP".
- `backend/tests/applications.test.js`, `selection.test.js`, `mou-institution.test.js`: sapaan "Halo SMK Bermou" di bukti pengajuan dan surat balasan, pesan instansi baru dan MOU tanpa email.
- `docs/instruksi-alur-pengeerjaan.md`: aturan sapaan dan larangan email di isi pesan.

**Verifikasi:** backend `npx vitest run`: 480 lulus, 0 gagal (44 file). ESLint bersih untuk file yang diubah.

**Catatan:** yang sengaja tetap: `akun-instansi-disetujui`/`akun-instansi-ditolak` menyapa nama akun karena pesannya tentang orang itu; kontak HRD (telepon atau email perusahaan) di pesan pembekalan dan nurturing tetap ada karena dipakai peserta untuk menghubungi HRD. Pengirim (penutup "Salam, HRD <perusahaan>" untuk penerima luar, tanpa penutup untuk staf dan pesan tanpa perusahaan) sudah sesuai dan tidak diubah.

## 2026-11-17: Pesan persetujuan akun instansi ke HRD dikirim saat pengajuan pertama, istilah di pesan sertifikat

**Ruang lingkup:** backend | frontend | docs

**Alasan:** lanjutan pemeriksaan semua template pesan atas permintaan pengguna (pesan tidak dikirim saat orang baru mendaftar). Setelah `instansi-baru` dipindah, tinggal `akun-instansi-perlu-persetujuan` yang masih terkirim ke HRD saat akun instansi baru menautkan diri ke instansi yang sudah punya data. Pengguna menyerahkan keputusannya: pesan ditunda sampai akun itu mengirim pengajuan pertama, saat HRD memang punya hal untuk ditindaklanjuti. Di `sertifikat-siap` tertulis "Praktik Kerja Lapangan", sedangkan PDF sertifikat menulis "Praktek Kerja Industri".

**Perubahan:**

- `backend/src/modules/institutions/institutions.service.js`: `notifyApprovers` hanya memberi tahu rekan instansi (`akun-instansi-minta-gabung`, tidak berubah). Fungsi baru `askHrdApproval` mengirim `akun-instansi-perlu-persetujuan` ke HRD perusahaan pengajuan bila instansi belum punya akun yang disetujui, sekali per akun per perusahaan (`relatedType: 'user'`).
- `backend/src/modules/applications/applications.service.js`: `createBySchool` memanggil `askHrdApproval` di transaksi pengajuan untuk akun yang belum disetujui.
- `backend/src/modules/notifications/templates/akun-instansi-perlu-persetujuan.txt`: ditulis ulang; menyebut nomor registrasi pengajuan, bahwa pengajuan tetap masuk seleksi, dan apa yang ditentukan persetujuan. "Kontak sekolah" menjadi "kontak instansinya".
- `backend/src/modules/notifications/templates/sertifikat-siap.txt`: "Praktik Kerja Lapangan" menjadi "PKL".
- `frontend/src/views/instansi/InstitutionView.vue`: pemberitahuan menunggu persetujuan HRD menambahkan "HRD diberi tahu saat Anda mengirim pengajuan pertama."
- `backend/tests/institutions.test.js`: menautkan instansi tidak mengirim pesan ke HRD; pengajuan pertama mengirim satu pesan dengan nomor registrasinya; pengajuan kedua tidak mengirim lagi.
- `docs/api.md`, `docs/instruksi-alur-pengeerjaan.md`: waktu kirim yang baru.

**Verifikasi:** backend `npx vitest run`: 480 lulus, 0 gagal (44 file). Frontend `npx vitest run src/views/instansi`: 42 lulus. ESLint bersih untuk file yang diubah.

**Catatan:** pesan lain yang terkirim sebelum pelamar diterima sengaja tetap: `bukti-lamaran`, `bukti-pendaftaran`, dan `tautan-status` hanya ke orang yang mendaftar sendiri (bukti dan tautan pantau; siswa SMK tidak punya akun), `akun-instansi-minta-gabung` ke rekan instansi yang menyetujui, serta `undangan-interview` dan hasil seleksi. Semua pesan internal lain terpicu oleh tindakan staf atau job harian.

## 2026-11-17: Pesan instansi baru ke HRD dikirim saat interview pertama, bukan saat mendaftar

**Ruang lingkup:** backend | docs

**Alasan:** permintaan pengguna. Pesan "Instansi baru tercatat" (email dan WhatsApp) terkirim ke HRD begitu mahasiswa menyimpan profil atau akun instansi mengisi identitas. Saat itu belum ada yang bisa ditindaklanjuti HRD, dan isi pesannya tidak jelas. Pengguna memilih pesan dikirim saat pelamar dari instansi itu dijadwalkan interview, untuk jalur mahasiswa maupun akun instansi.

**Perubahan:**

- `backend/src/modules/institutions/institutions.service.js`: `resolveSchool` tidak lagi mengirim `instansi-baru` saat instansi baru dibuat.
- `backend/src/modules/applications/applicants.service.js`: `notifyNewInstitution` dipanggil setiap penjadwalan interview (satuan dan massal). Pesan dikirim ke semua HRD aktif perusahaan itu bila instansinya `selfRegistered` dan belum punya MOU aktif, sekali per instansi per perusahaan (dicek dari outbox perusahaan aktif).
- `backend/src/modules/notifications/templates/instansi-baru.txt`: ditulis ulang. Subjek "Interview pelamar dari instansi tanpa MOU: {instansi}"; isinya nama pelamar, penempatan, jadwal interview, asal instansi (akun instansi beserta kontaknya, atau kampus dari profil mahasiswa tanpa kontak), dan tautan ke halaman instansi. Alamat isian pendaftar tidak lagi dicetak.
- `backend/tests/selection.test.js`: test baru: MOU aktif tidak mengirim pesan; tanpa MOU, interview pertama mengirim satu pesan; jadwal ulang dan pelamar berikutnya tidak mengirim lagi.
- `backend/tests/institutions.test.js`, `backend/tests/students.test.js`: pendaftaran instansi dan profil mahasiswa tidak lagi mengirim pesan ke HRD.
- `docs/api.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/keamanan.md`: waktu kirim `instansi-baru` yang baru.

**Verifikasi:** backend `npx vitest run`: 480 lulus, 0 gagal (44 file). ESLint bersih untuk file yang diubah. Contoh pesan dirender dan diperiksa isinya.

**Catatan:** instansi yang sudah diberitahukan saat mendaftar (sebelum perubahan ini) akan diberitahukan sekali lagi saat interview pertamanya, karena pesan lama tercatat tanpa perusahaan. Dua HRD yang menjadwalkan interview pelamar dari instansi yang sama pada detik yang sama bisa memicu dua pesan; tidak dikunci karena kemungkinannya kecil.

## 2026-11-17: Sertifikat terbit setelah masa PKL habis, HRD bisa mempratinjau lebih dulu

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna untuk HRD: sertifikat muncul dan diterbitkan setelah masa PKL habis, dan sebelum itu HRD bisa melihat pratinjaunya. Sebelumnya verifikasi sudah boleh di hari terakhir PKL, dan HRD baru bisa melihat isi sertifikat setelah terbit.

**Perubahan:**

- `backend/src/modules/evaluations/evaluations.service.js`: sertifikat terbit paling cepat sehari setelah tanggal selesai (`issuableFrom`), sama dengan hari status peserta berpindah ke Selesai; pesan 409 menyebut tanggal mulai bisa terbit. Isi PDF dipisah ke `certificateInput` dan dipakai bersama oleh verifikasi dan fungsi baru `previewCertificate` (tanpa nomor, tidak disimpan, status tetap, bertanggal hari paling cepat terbit; 409 bila belum dinilai atau sudah terbit). Verifikasi massal ikut aturan yang sama.
- `backend/src/modules/evaluations/evaluations.routes.js`: `GET /evaluations/:participantId/certificate-preview` (admin, hrd), PDF inline tanpa cache.
- `backend/src/modules/evaluations/certificate.pdf.js`: opsi `preview`: nomor "(diberikan saat sertifikat terbit)", judul berkas "Pratinjau sertifikat", dan tanda air PRATINJAU miring di kedua halaman.
- `backend/tests/evaluations.test.js`: verifikasi di hari terakhir PKL ditolak; pratinjau selama PKL berjalan, Divisi ditolak 403, tidak menyimpan berkas, dan nomor pertama tetap dipakai sertifikat yang benar-benar terbit.
- `frontend/src/api/evaluations.js`: `previewCertificate`.
- `frontend/src/views/penilaian/EvaluationDetailView.vue`: tombol `secondary` **Pratinjau sertifikat** untuk HRD/admin selama nilai menunggu verifikasi (nonaktif saat koreksi terbuka), dibuka di penampil berkas. Tombol Verifikasi aktif mulai sehari setelah tanggal selesai, dan keterangannya menyebut tanggal itu.
- `frontend/src/views/penilaian/EvaluationDivision.vue`: centang verifikasi massal hanya untuk peserta yang tanggal selesainya sudah lewat.
- `frontend/src/views/penilaian/EvaluationDetailView.test.js`: test pratinjau, tombol Verifikasi di hari terakhir dan sesudahnya, dan Divisi tanpa tombol pratinjau.
- `docs/api.md`, `docs/openapi.json` (dibuat ulang `npm run docs:openapi`), `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`: endpoint pratinjau dan aturan terbit setelah masa PKL habis.

**Verifikasi:** backend `npx vitest run`: 479 lulus, 0 gagal (44 file). Frontend `npx vitest run`: 551 lulus, 0 gagal (76 file). ESLint bersih untuk file yang diubah. PDF pratinjau contoh dirender ke PNG dan diperiksa: dua halaman, tanda air terbaca tanpa menutupi isi.

**Catatan:** peserta yang tanggal selesainya hari ini dan sudah dinilai tidak lagi bisa diverifikasi hari ini; sertifikatnya diterbitkan besok.

## 2026-11-17: Batas unggah gambar 1 MB, foto JPG dikecilkan otomatis

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: ukuran unggah diturunkan menjadi 1 MB per gambar. PDF dan dokumen lain tetap memakai batas umum 5 MB, karena surat hasil pindai sering lebih dari 1 MB. Supaya foto dari HP (biasanya 2 sampai 5 MB) tidak ditolak, foto JPG dikecilkan di browser sebelum diunggah.

**Perubahan:**

- `backend/src/config/settings-definitions.js`: pengaturan global baru `upload_max_image_size_mb`, bawaan 1, bilangan bulat 1 sampai 25.
- `backend/src/modules/files/files.service.js`: setelah jenis file dikenali dari isinya, gambar yang melebihi `upload_max_image_size_mb` ditolak dengan 413 `FILE_TOO_LARGE` ("Ukuran gambar melebihi batas 1 MB. Kecilkan gambar lalu unggah lagi."). Semua unggahan melewati fungsi ini: dokumen peserta, chat, identitas perusahaan, dan profil mahasiswa.
- `backend/src/modules/references/settings.service.js`: `upload-rules` membawa `maxImageSizeMb`.
- `backend/tests/files.test.js`: tes gambar di atas 1 MB ditolak, PDF 2 MB diterima, dan batas ikut pengaturan. `applications.test.js` dan `settings-audit.test.js` menyesuaikan kunci baru.
- `frontend/src/lib/chat-photo.js`: `shrinkImage` mengecilkan JPG/WEBP yang melebihi batas secara bertahap (2000, 1600, 1280, lalu 1024px, dengan mutu menurun) sampai muat. Namanya tetap, dengan akhiran .jpg. PNG tidak diubah karena biasanya logo, cap, atau tanda tangan berlatar transparan.
- `frontend/src/lib/upload-rules.js`:
  - keterangan kolom unggah menjadi "PDF, JPG, atau PNG. PDF maksimal 5 MB, gambar maksimal 1 MB.";
  - `maxBytesFor` dan `sizeError` menulis pesan dengan kata "gambar" atau "file".
- `frontend/src/components/FileField.vue`, `LocalFileField.vue`: file dikecilkan dulu, lalu dicek batasnya.
- `frontend/src/lib/chat-files.js` dan `frontend/src/views/pesan/MessageThreadView.vue`: gambar di chat memakai batas gambar, dan foto dikecilkan dulu sebelum dinilai.
- `frontend/src/views/admin/SettingsView.vue`: baris **Ukuran maksimal gambar** di grup Dokumen dan unggahan. Keterangan Ukuran maksimal file menyebut bahwa batas itu untuk PDF dan dokumen lain.
- Tes frontend baru: `src/lib/upload-rules.test.js`, `shrinkImage` di `chat-photo.test.js`, dan batas gambar di `chat-files.test.js`.
- `docs/api.md`, `docs/DESIGN.md`: diperbarui.

**Verifikasi:**
- Backend `npx vitest run`: 478 lulus, eslint 0 temuan.
- Frontend `npx vitest run`: 548 lulus, eslint 0 temuan.
- `npm run docs:openapi`: tidak ada perubahan, karena bentuk endpoint tetap.
- Dicek di aplikasi yang berjalan: `GET /public/upload-rules` mengembalikan `maxSizeMb: 5, maxImageSizeMb: 1`.
- Halaman Pengaturan dicek dengan akun superadmin: baris Ukuran maksimal gambar (1 MB) tampil di grup Dokumen dan unggahan dengan tanda "Berlaku untuk semua perusahaan", dan tidak ada galat di console.

**Catatan:** tidak ada migration. Nilai bawaan 1 MB langsung berlaku setelah backend dinyalakan ulang dan bisa diubah admin di Pengaturan. Gambar yang sudah tersimpan tidak terpengaruh.

## 2026-11-16: Kompetensi sertifikat per divisi dari daftar klien, unsur kepribadian per divisi, dan predikat A sampai E

**Ruang lingkup:** backend | frontend | docs

**Alasan:** HR klien mengirim daftar kompetensi sertifikat PKL untuk semua divisi (`docs/Kompetensi_Sertifikat_PKL_per_Divisi.xlsx`). Tujuannya supaya Divisi tidak perlu mengisi satu per satu, dan bentuk sertifikat tetap sama untuk semua divisi. Keputusan pengguna: file ini data konkret dan sistem yang mengikutinya. Ada tiga hal di file yang belum didukung sistem:
- Lima divisi memakai unsur kepribadian lain: KEAKTIFAN, AWARENESS, KEPEDULIAN, KETELITIAN, KEJUJURAN.
- Predikat sampai E.
- Nama butir sampai 72 huruf.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261116130000_kepribadian_per_divisi/`: kolom `aspek_kepribadian` (JSONB, null = ikut di atasnya) di `divisions` dan `workshops`.
- `backend/src/modules/evaluations/evaluations.service.js`:
  - `personalityFor`: unsur kepribadian diambil dari workshop, lalu divisi, lalu `settings.evaluation_personality`. Detail penilaian, validasi nilai, dan sertifikat memakainya.
  - Pengaturan kompetensi membaca dan menyimpan `aspekKepribadian`. Bila tidak dikirim, nilainya tidak diubah. Audit mencatat daftar lama dan baru.
- `backend/src/modules/evaluations/evaluations.schema.js`: `aspekKepribadian` opsional di `PUT /evaluations/aspects/:divisionId`. Batas nama kompetensi dan unsur naik dari 60 ke 100 huruf (`NAME_MAX`), termasuk nilai dan koreksi HRD.
- `backend/src/config/settings-definitions.js`:
  - Bawaan `evaluation_predicates` menjadi 90 A Sangat Baik, 80 B Baik, 70 C Cukup, 60 D Kurang, 0 E Sangat Kurang. Batas hurufnya dari file klien. Nama D dan E belum diberikan klien, jadi masih bisa diganti HRD di Pengaturan.
  - Nama `evaluation_aspects` dan `evaluation_personality` boleh sampai 100 huruf.
- `backend/scripts/impor-kompetensi.js` (baru): membaca sheet "Daftar Kompetensi". Butir kepribadian di akhir daftar dipisah, dan unsur yang sama dengan pengaturan disimpan kosong.
  - Isi file dirapikan (permintaan pengguna: salah ketik diperbaiki sendiri). File asli tidak diubah, dan setiap perapian ditulis di laporan. Totalnya 34 perapian:
    - salah ketik diganti per kata (`SALAH_KETIK`), mis. PENGOPRASIAN, MATRIAL, RETUN, PENGUNAAN, Prosses, terhdap, PANDATAAN, COOLENT, MENGUPULKAN, ASSAMBLY, PONTENSI, Fasilititas, MEMAAMI, intervie, POSES; "MESINANGKA" menjadi MESIN, "PENGUASAAN SAD" menjadi CAD;
    - butir yang menjadi ganda dibuang (Welding, HRD, Engine Mounting);
    - butir yang sudah tercakup butir lain dibuang (`TERCAKUP`): "PENGECEKAN PART STOK ELEKTRIKAL" di After Sales CNC dan Aftersales, karena ada "…ELEKTRIKAL & MEKANIKAL";
    - butir yang bukan kompetensi dibuang (`BUKAN_KOMPETENSI`): "Asal Sekolah" di QC dan butir "(Predikat)" di R&D dan GA. Divisi dipasangkan lewat tabel `PEMETAAN`:
  - Satu sheet bisa ke beberapa divisi, misalnya Assembly ke tiga divisi Assembly.
  - "Operator CNC Muhasa" ke workshop WORKSHOP MUHASA di divisi PRODUKSI BMI.
  - Nama yang belum ada dibuat sebagai divisi DTECH baru.

  Butir yang melanggar validasi aplikasi ditolak sebelum menulis. Tanpa `--terapkan` skrip hanya melaporkan, dan aman dijalankan ulang.
- `backend/tests/evaluations.test.js`: tes unsur kepribadian workshop, divisi, dan umum (termasuk "tidak dikirim = tidak berubah" dan nama 72 huruf), serta tes predikat D/E. `backend/tests/settings-audit.test.js`: bawaan predikat baru.
- `frontend/src/views/penilaian/AspectSettingsDialog.vue`:
  - Daftar **Unsur kepribadian** di tab divisi dan tab workshop. Workshop tanpa unsur sendiri terisi unsur divisinya, dan "Sama dengan divisi" ikut menyebutnya.
  - Dialog berukuran `lg` supaya nama panjang tidak terpotong.
- `frontend/src/views/penilaian/AspectListEditor.vue`: prop `noun`, batas 100 huruf. `EvaluationCorrectionForm.vue`: batas 100 huruf.
- `frontend/src/views/penilaian/AspectSettingsDialog.test.js`: ekspektasi `aspekKepribadian`, ditambah tiga tes unsur kepribadian.
- `backend/prisma/migrations/20261116140000_kompetensi_klien_per_divisi/` (baru, data): isi file klien yang sudah dirapikan, dibuat dengan `node scripts/impor-kompetensi.js <file> --sql`. Isinya 21 divisi baru, 52 pemasangan kompetensi dan unsur kepribadian (divisi dicocokkan per kode perusahaan dan nama tanpa memandang huruf besar kecil), dan predikat yang tersimpan diganti predikat file. Dengan ini server cukup menjalankan `prisma migrate deploy`. Skrip impor tetap ada untuk file versi berikutnya, dan mode `--sql` menulis migration baru.
- `backend/package.json`: `predev` dan `prestart` menjalankan `prisma:siapkan` (`prisma generate && prisma migrate deploy`), jadi server yang dinyalakan setelah `git pull` langsung memakai skema dan data terbaru tanpa langkah manual (permintaan pengguna: kebutuhan server dikerjakan otomatis). `README.md`: catatan setelah `git pull`.
- `docs/Kompetensi_Sertifikat_PKL_per_Divisi.xlsx`: file sumber dari klien (tanpa data pribadi). `docs/api.md`, `docs/openapi.json`, `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md`: diperbarui.

**Verifikasi:**
- Frontend `npx vitest run`: 543 lulus, eslint 0 temuan.
- Backend `npx vitest run`: 476 dari 477 lulus. `rate-limit.test.js` timeout saat dijalankan bersama, lalu lulus saat diulang sendiri (2 lulus). Eslint 0 temuan.
- Database dev dicadangkan dulu (`pg_dump`), migration diterapkan, dan `prisma migrate diff` kosong.
- `node scripts/impor-kompetensi.js docs/Kompetensi_Sertifikat_PKL_per_Divisi.xlsx --terapkan` di database dev: 46 sheet ke 52 penempatan, 21 divisi baru, dan 6 penempatan dengan unsur kepribadian sendiri. Jalan kedua tidak membuat divisi baru. Setelah perapian ditambahkan, impor diulang: Welding tinggal 5 kompetensi, R&D dan GA masing-masing 5, QC 5, After Sales CNC 5, dan Aftersales 6. Eslint skrip 0 temuan. Migration data diuji di salinan database dev yang dipulihkan dari cadangan sebelum impor: `prisma migrate deploy` menghasilkan data divisi dan workshop yang sama persis dengan hasil skrip (55 baris dibandingkan dengan `diff`). Setelah itu migration diterapkan di database dev, dan `npm run prisma:siapkan` menghasilkan "No pending migrations to apply."
- Sertifikat dirender dengan daftar terpanjang (11 kompetensi dan 5 unsur, termasuk nama 72 huruf): muat dalam satu halaman, nama satu baris.
- Dialog dicek di browser dengan akun HRD: unsur kepribadian Aftersales tampil, nama RUBBER tampil utuh di dialog `lg`, dan tidak ada galat di console.

**Catatan:**
- Di server tidak ada langkah manual. Setelah `git pull`, menyalakan backend (`npm run dev`, `npm run online`, atau `npm start`) menjalankan generate dan migrate deploy. Ini termasuk migration surat permohonan beberapa kuota, kepribadian per divisi, dan data kompetensi klien. Jalankan `npm install` dulu bila dependency berubah.
- Pemetaan yang masih tebakan dan perlu dikonfirmasi klien:
  - Inventory & Logistic ke INVENTORY PF/AU/WELDING DTECH dan INVENTORY BMI.
  - Cutting ke CUTTING dan CUTTING - PROCUREMENT (RADEN).
  - Setting ke Setting Assembly.
  - Marketing mekanikcontent ke Marketing - Content.
  - Divisi baru dibuat di DTECH.
- Divisi yang tidak ada di file tetap memakai kompetensi umum: PRODUKSI BMI (selain WORKSHOP MUHASA), Marketing BMI, dan MARKETING DTECH.
- Dua perapian yang berupa tafsiran sudah disetujui pengguna: "MESINANGKA" menjadi MESIN (Setting), dan "SAD" menjadi CAD (Design dan Arsitek).

## 2026-11-16: Kebutuhan PKL per divisi: workshop jadi kolom gabungan, deskripsi kuota di panel samping

**Ruang lingkup:** frontend | docs

**Alasan:** koreksi pengguna. Kartu per workshop di dalam wadah divisi memang rapi, tetapi tidak enak dilihat dan terasa sulit dipakai. Deskripsi yang terbuka di bawah baris juga mendorong daftar jauh ke bawah. Pengguna memilih dari dua usulan bergambar:
- Satu tabel per divisi dengan workshop sebagai kolom gabungan.
- Deskripsi kuota di panel samping kanan.

**Perubahan:**

- `frontend/src/views/kebutuhan/RequestRows.vue`: ditulis ulang.
  - Dalam mode `sections`, satu tabel per divisi. Kolom pertama Workshop (`th scope="rowgroup"` dengan `rowspan`) berisi nama, jumlah kuota, dan jumlah per status. Setiap workshop satu `tbody`.
  - Deskripsi di bawah baris dihapus. Klik baris atau tombol chevron kanan mengirim `select`, dan baris terpilih disorot.
  - `sync` dikirim saat daftar dimuat ulang supaya panel memakai data terbaru.
  - Di HP, workshop menjadi judul di atas tombol kuotanya.
- `frontend/src/views/kebutuhan/RequestPanel.vue` (baru): panel deskripsi.
  - Mulai 1696px panel menempel di kanan daftar (`sticky`).
  - Di bawah 1696px panel menjadi lembar `<dialog>` dari kanan, yang ditutup lewat Escape, tombol tutup, atau klik latar.
  - Fokus pindah ke judul panel saat dibuka, lalu kembali ke tombol baris saat ditutup.
- `frontend/src/views/kebutuhan/RequestDescription.vue`: disusun satu kolom untuk panel. Alasan pengajuan sekarang menjadi bagian sendiri.
- `frontend/src/views/kebutuhan/RequestDivision.vue`: wadah `dasar` dihapus. Kuota terpilih diteruskan ke dan dari `RequestRows`.
- `frontend/src/views/kebutuhan/RequestsView.vue`: menyimpan kuota terpilih, dan klik baris yang sama menutup panel. Daftar dan panel ditata berdampingan.
- `frontend/src/views/kebutuhan/RequestsView.test.js`: ada tes baru untuk:
  - tabel per divisi dengan kolom gabungan;
  - panel (isi, ganti baris, tutup, `aria-controls`);
  - panel samping lawan dialog menurut lebar layar;
  - tombol HP yang membuka panel.
- `docs/DESIGN.md` (Kebutuhan PKL per divisi): diperbarui.

**Verifikasi:** frontend `npx vitest run`: 540 lulus, `npm run lint` 0 temuan. Dicek di browser (`playwright-cli`, akun HRD). Respons `groups` disuntik dari kode baru, karena server dev masih menjalankan kode lama. Hasilnya:
- 1920px terang dan gelap: dua divisi dibuka, sel workshop tergabung, dan panel di kanan tanpa geser ke samping.
- 1366px: Enter pada tombol baris membuka lembar, fokus pindah ke judul, dan Escape menutupnya dengan fokus kembali ke tombol baris. Klik latar juga menutup lembar.
- HP 390px: lembar layar penuh, tanpa geser ke samping.
- Tidak ada galat di console.

**Catatan:** server dev di terminal pengguna perlu dijalankan ulang supaya hitungan per workshop dari backend tampil. Di panel lebar, Escape hanya menutup panel bila fokus ada di dalamnya, supaya tidak bentrok dengan modal Detail.

## 2026-11-16: Kebutuhan PKL per divisi: workshop menjadi kartu di dalam divisi yang dibuka

**Ruang lingkup:** frontend | docs

**Alasan:** koreksi pengguna. Saat divisi dibuka, tampilannya kurang rapi:
- Judul workshop berupa baris tabel yang menjorok lebih ke kiri dari nama divisi.
- Kepala kolom ada di antara kepala divisi dan judul workshop.
- Divisi yang dibuka dan divisi berikutnya tidak jelas batasnya.

**Perubahan:**

- `frontend/src/views/kebutuhan/RequestRows.vue`: dalam mode `sections`, setiap workshop menjadi kartu sendiri (`section` dengan `aria-labelledby`) berisi judul `h4`, daftar HP, dan tabel dengan kepala kolomnya sendiri. Mulai 1280px lebar kolom dikunci (`xl:table-fixed`) supaya kolom antarkartu sejajar. Periode boleh turun baris di bawah 1280px supaya tabel di kartu tidak perlu digeser ke samping pada 1024px.
- `frontend/src/views/kebutuhan/RequestDivision.vue`: isi kelompok dibungkus wadah berlatar `dasar`. Baris ringkasan workshop di kepala hanya tampil saat kelompok tertutup.
- `frontend/src/views/kebutuhan/RequestDescription.vue`: tata letak empat kolom deskripsi baru mulai 1536px. Pada 1024 sampai 1535px data singkat menjadi satu baris di atas tiga daftar, karena sebelumnya kolomnya terlalu sempit di dalam kartu.
- `frontend/src/views/kebutuhan/RequestsView.test.js`: tes kartu per workshop (judul, `aria-labelledby`, `xl:table-fixed`, nomor berlanjut), dan ringkasan workshop yang hanya tampil saat tertutup.
- `docs/DESIGN.md` (Kebutuhan PKL per divisi): diperbarui.

**Verifikasi:** frontend `npx vitest run`: 539 lulus, `npm run lint` 0 temuan. Dicek di browser (`playwright-cli`, akun HRD, respons `groups` dari kode baru disuntik karena server dev masih kode lama):
- 1920px terang dan gelap: dua divisi dibuka, kolom antarkartu sejajar, dan deskripsi terbuka di dalam kartu.
- 1024, 1280, dan 1366px: tabel di kartu tidak perlu digeser.
- HP 390px: tidak ada geser ke samping.
- Tidak ada galat di console.

**Catatan:** server dev di terminal pengguna perlu dijalankan ulang supaya hitungan per workshop dari backend tampil.

## 2026-11-16: Kebutuhan PKL per divisi dirinci per workshop

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: satu divisi bisa punya beberapa workshop, tetapi kelompok divisi hanya menyebut jumlah kuota dan status untuk seluruh divisi, dan workshop hanya terlihat sebagai kolom di tiap baris setelah kelompok dibuka.

**Perubahan:**

- `backend/src/modules/requests/requests.service.js`: `groups` ikut mengambil workshop, lalu setiap kelompok membawa `workshops` (`{ workshop, total, statusCounts }`). Aturan hitungnya sama dengan kelompok divisi. Urut nama, dengan kuota tanpa workshop di akhir. Workshop tanpa kuota di status yang dipilih tidak dikirim.
- `backend/tests/requests-order.test.js`: dua tes `groups` diperluas untuk rincian workshop, urutannya, dan saringan status.
- `frontend/src/views/kebutuhan/RequestDivision.vue`: kepala menulis "N kuota di M workshop" dan satu baris berisi setiap workshop beserta jumlah kuotanya. Kuota di halaman itu dibagi per workshop menurut urutan dari server.
- `frontend/src/views/kebutuhan/RequestRows.vue`: prop baru `sections`. Setiap bagian diawali judul workshop dengan "N kuota: jumlah per status". Di layar lebar judulnya `th scope="rowgroup"` di `tbody` sendiri, dan di HP `h4`. Kolom Workshop disembunyikan, dan nomor baris berlanjut antarbagian. Tampilan Semua kuota tidak berubah.
- `frontend/src/views/kebutuhan/RequestsView.test.js`: ada tes baru untuk bagian per workshop di tabel dan HP. Tes kepala kelompok diperbarui, dan pemilih tes HP disesuaikan.
- `docs/api.md`, `docs/openapi.json` (lewat `npm run docs:openapi`), `docs/DESIGN.md` (Kebutuhan PKL per divisi): diperbarui.

**Verifikasi:** frontend `npx vitest run`: 539 lulus, `npm run lint` 0 temuan. Backend `npx vitest run`: 475 lulus (termasuk `openapi.test.js`), `npm run lint` 0 temuan. Dicek di browser (`playwright-cli`, akun HRD) pada 1920px terang dan gelap, lalu HP 390px. Respons `groups` disuntik dari kode baru terhadap database dev, karena proses `node --watch` yang berjalan tidak memuat ulang. Hasilnya:
- ASSEMBLY PART terbagi WORKSHOP BENER (3) dan WORKSHOP NOBOREJO (2) dengan nomor 1 sampai 5.
- Klik baris membuka deskripsi.
- Tidak ada geser ke samping di HP, dan tidak ada galat di console.

**Catatan:** server dev di terminal pengguna (dimulai 13:07) masih menjalankan kode lama. Server perlu dijalankan ulang sebelum rincian workshop tampil lewat ngrok. Bila satu divisi punya lebih dari 20 kuota, satu workshop bisa terbelah ke dua halaman pager, dan judul bagiannya tetap menyebut total kuota workshop itu.

## 2026-11-16: Kebutuhan PKL per divisi untuk HRD, dengan deskripsi kuota yang dibuka di tempat

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: daftar Kebutuhan PKL HRD dibuat seperti modal surat permohonan, dikelompokkan per divisi dengan kuota di dalamnya, dan deskripsi kuota muncul saat diklik. Pilihan pengguna: kelompok per divisi, kelompok bisa dibuka-tutup, dan baris kuota membuka deskripsinya di tempat.

**Perubahan:**

- `backend/src/modules/requests/requests.service.js`: filter daftar dipisah ke `listWhere`. Fungsi baru `groups` menghitung kuota per divisi beserta jumlah per status. Divisi dengan pengajuan Diajukan ada di atas, lalu menurut nama.
- `backend/src/modules/requests/requests.schema.js`, `requests.controller.js`, `requests.routes.js`: endpoint `GET /requests/groups`, hanya untuk admin dan HRD.
- `backend/tests/requests-order.test.js`: tiga tes untuk endpoint itu: kelompok dan urutannya, saringan status dan pencarian, dan hak akses.
- `frontend/src/api/requests.js`: `listRequestGroups`.
- `frontend/src/views/kebutuhan/RequestsView.vue`: tambah `ViewToggle` Per divisi (bawaan) dan Semua kuota untuk HRD/admin. Tabel dan kartu HP lama untuk HRD diganti `RequestRows`. Menutup modal Detail kini memuat ulang daftar tanpa kedip (`refreshKey`). Daftar akun Divisi tidak berubah.
- `frontend/src/views/kebutuhan/RequestDivision.vue` (baru): satu kelompok divisi berisi kepala "N menunggu review", "N kuota", dan jumlah per status. Kuotanya dimuat saat kelompok dibuka, dengan urutan prioritas dan pager sendiri.
- `frontend/src/views/kebutuhan/RequestRows.vue` (baru): baris kuota yang bisa dibuka (tombol chevron dengan `aria-expanded`, atau klik di mana saja pada baris). Nomor kuota tetap menaut ke modal Detail. Di HP setiap baris berupa tombol buka-tutup.
- `frontend/src/views/kebutuhan/RequestDescription.vue` (baru): isi deskripsinya Jurusan, Peserta yang dicari, Batas pendaftaran, PIC, Tugas, Yang akan dipelajari, Persyaratan, Alasan, dan tombol Buka detail pengajuan.
- `frontend/src/views/kebutuhan/RequestsView.test.js`: tes HRD diganti empat tes: per divisi, Semua kuota, deskripsi yang dibuka di tempat, dan tombol HP.
- `docs/api.md`, `docs/openapi.json` (lewat `npm run docs:openapi`), `docs/DESIGN.md` (bagian Daftar berkelompok): diperbarui.

**Verifikasi:** frontend `npx vitest run`: 538 lulus, eslint 0 temuan. Backend `npx vitest run`: 475 lulus (termasuk `openapi.test.js`), eslint 0 temuan. Dicek di browser dengan akun HRD (`playwright-cli`):
- Per divisi pada 1920px mode gelap dan terang: kelompok pertama terbuka, dan klik baris membuka deskripsi.
- Semua kuota pada 1366px: Enter pada tombol chevron membuka deskripsi, dengan cincin fokus terlihat. Buka detail pengajuan membuka modal "1 dari 16". Escape kembali ke `?tampilan=semua`, dan deskripsi tetap terbuka.
- HP 390px: tombol buka-tutup jalan, tanpa geser ke samping.
- Tidak ada galat di console.

**Catatan:** angka peserta di kepala kelompok sengaja tidak ditampilkan, karena akan ikut menjumlahkan kuota yang Ditolak dan Terpenuhi.

## 2026-11-16: Surat permohonan untuk beberapa kuota sekaligus, dengan modal baru

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: permohonan peserta ke sekolah sering untuk beberapa divisi sekaligus (mis. Assembly, CNC, Anodize), padahal modal Buat surat permohonan hanya bisa memilih satu kuota. Tampilan modalnya juga diminta dibuat lebih bagus.

**Perubahan:**

- `backend/prisma/migrations/20261116110000_surat_permohonan_beberapa_kuota/migration.sql`, `schema.prisma`: kolom `letters.request_ids` (integer[]), diisi dari `request_id` untuk surat yang sudah ada.
- `backend/src/modules/letters/letters.schema.js`, `letters.service.js`: permohonan menerima `requestIds` (1 sampai 20, tanpa ganda; `requestId` tunggal tetap diterima). Setiap kuota satu baris tabel; periode dari mulai paling awal sampai selesai paling akhir; kuota yang tidak Disetujui atau Dibuka ditolak dengan nomornya. Cetak ulang membaca semua kuota di `request_ids`.
- `frontend/src/views/surat/PermohonanDialog.vue` (baru): modal dua panel setinggi modal yang digulir sendiri-sendiri; kiri sekolah tujuan yang bisa dicari dan ceklis kuota dikelompokkan per divisi (kotak centang kepala kelompok memilih semua kuota divisi itu), dengan cari, Pilih semua, dan hitungan; kanan pratinjau dengan kotak Total peserta dan Periode di surat lalu tabel surat (divisi dan workshop dua baris). Susunan ini menggantikan rancangan pertama berkartu per kuota setelah koreksi pengguna (nama divisi berulang, daftar terpotong 320px, pratinjau sempit). `LettersView.vue` memakai modal ini; dialog lama dibuang.
- Test: `backend/tests/letters-reprint.test.js` (dua tes baru: beberapa kuota dan cetak ulangnya; kuota ganda, kosong, belum disetujui, dan `requestId` lama), simulasi surat lama ikut mengosongkan `requestIds`; `frontend/src/views/surat/PermohonanDialog.test.js` (lima tes, termasuk centang per divisi dan keadaan setengah).
- `docs/api.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`, dan `docs/openapi.json` (dibuat ulang dengan `npm run docs:openapi`: `requestIds` di body permohonan).

**Verifikasi:** frontend `npx vitest run` 534 lulus; backend `npx vitest run` penuh 470 lulus, 2 gagal: `openapi.test.js` karena `docs/openapi.json` belum dibuat ulang (lulus setelah `npm run docs:openapi`) dan timeout `rate-limit.test.js` saat beban penuh (lulus saat diulang); `eslint` bersih di frontend dan backend. Migration diterapkan ke database lokal setelah dicadangkan (2 dari 5 surat permohonan lama terisi `request_ids`). Dicek di Chromium sebagai HRD demo: 1920×1080 mode gelap, 1366×768 mode terang, dan 390×844; delapan kuota tercentang tidak membuat modal digulir, centang kepala divisi memilih semua kuotanya, dan pratinjau menampilkan periode gabungan dengan keterangannya.

**Catatan:** server perlu `prisma migrate deploy`.

## 2026-11-16: Istilah "program PKL", "kuota", dan "mendaftar sendiri" di semua tampilan untuk pendaftar

**Ruang lingkup:** frontend | backend | docs

**Alasan:** permintaan pengguna: istilah harus sesuai di semua tempat setelah beranda memakai "program PKL" dan "kuota peserta". Sebelumnya menu, halaman `/lowongan`, detail, akun instansi, akun mahasiswa, dan pesan mahasiswa masih memakai "lowongan", "kursi", dan "melamar sendiri", dan beranda masih punya "Kuota" berhuruf besar di tengah kalimat.

**Perubahan:**

- Frontend, teks tampilan: menu atas dan judul tab browser "Program PKL"; tab bawah HP "Program"; halaman `/lowongan`, detail, `QuotaCard`, `QuotaList`, `QuotaCarousel` (label pembaca layar), `CompanyFilter` (teks pembaca layar), dialog lamaran mahasiswa, Lamaran saya dan menu Cari program PKL, profil mahasiswa, tab Program PKL dibuka dan Pengajuan PKL instansi, bagian MOU instansi, label sumber "Mahasiswa mendaftar sendiri" (`lib/status.js`), `lib/student-lock.js`, serta teks HRD yang merujuk portal (Lihat di portal program PKL, Isi program PKL, keterangan Pengaturan dan Identitas perusahaan). "kursi" menjadi "kuota" di semua tampilan untuk pendaftar.
- `frontend/src/views/public/PublicHomeView.vue`: kotak angka hero HP "kuota peserta terbuka"; "kuota" berhuruf kecil di tengah kalimat; "mendaftar sendiri" di Siapa mendaftar, Alur, dan Tanya jawab; tombol hero bertumpuk di bawah 384px supaya "Lihat program PKL" tetap satu baris.
- Backend: `notifications/templates/bukti-lamaran.txt` dan pesan galat lamaran mahasiswa di `students.service.js` memakai "program PKL".
- Tidak diubah: alamat dan nama rute (`/lowongan`, `lowongan-detail`, `#lowongan`) dan "kursi" di halaman internal HRD (alasan di DESIGN.md).
- Test frontend (ApplicationTabs, CompanyFilter, QuotaList, InstitutionApplicationsView, StudentFlow, PublicHomeView, QuotaDetailView) dan backend (`students.test.js`) disesuaikan dengan teks baru.
- `docs/DESIGN.md`: aturan istilah untuk pendaftar.

**Verifikasi:** frontend `npx vitest run` 530 lulus; `eslint` bersih di frontend dan backend; backend `students` dan `notification-templates` 20 lulus; `npx vitest run` backend penuh 469 lulus, 1 gagal karena timeout 5 detik di `companies.test.js` saat beban penuh (bersamaan dengan Chromium), dan file itu lulus 25/25 tiga kali saat dijalankan sendiri; dicek di Chromium: menu dan halaman `/lowongan` berjudul Program PKL di 1280px, beranda di 360px dan 390px tanpa geser horizontal.

## 2026-11-16: Alur pendaftaran di beranda publik menjadi tiga kartu fase

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan klien lewat pengguna: tampilan bagian Alur pendaftaran diperbarui supaya lebih menarik. Tujuh kolom sempit (sekitar 160px) memaksa keterangan langkah pertama turun sampai sembilan baris, dan semua langkah tampil sama berat.

**Perubahan:**

- `frontend/src/views/public/PublicHomeView.vue`: tujuh langkah dikelompokkan dalam tiga kartu fase (Mendaftar, Seleksi, Mulai PKL), sejajar mulai 1024px. Di dalam kartu, Jejak Tahap tegak dengan nomor bersambung 1 sampai 7. Kartu fase pertama berwarna penuh `primer` seperti panel Sekolah atau kampus; dua lainnya netral. Kartu muncul bertahap saat digulir. Di HP keterangan langkah tetap disembunyikan (aturan 2026-11-12).
- `frontend/src/views/public/PublicHomeView.test.js`: tes tiga fase, urutan tujuh langkah, nomor awal tiap fase, dan sorotan hanya di fase pertama.
- `docs/DESIGN.md`: uraian bagian Alur pendaftaran diganti.

**Verifikasi:** tes baru gagal dulu, lalu `npx vitest run src/views/public/PublicHomeView.test.js` 13 lulus; `eslint` bersih; dicek di Chromium 1280×800 mode terang dan gelap serta 390×844 mode gelap tanpa geser horizontal.

## 2026-11-16: Kalimat ringkasan hero beranda publik diganti

**Ruang lingkup:** frontend

**Alasan:** permintaan pengguna: kalimat ringkasan di bawah judul beranda diganti dengan teks dari pengguna, yang memakai istilah "program PKL" dan "kuota peserta", dan "mahasiswa bisa melamar sendiri" di hero menjadi "mahasiswa bisa mendaftar sendiri".

**Perubahan:**

- `frontend/src/views/public/PublicHomeView.vue`: kalimat tebal hero menjadi "Siswa didaftarkan oleh sekolahnya, mahasiswa bisa mendaftar sendiri." Frasa "melamar sendiri" di bagian lain beranda (Siapa yang bisa mendaftar, Alur pendaftaran, Tanya jawab) tidak diubah.
- `frontend/src/views/public/PublicHomeView.vue`: istilah "lowongan" di teks beranda diganti "program PKL" (permintaan pengguna; huruf kecil di tengah kalimat, "Program PKL" di awal kalimat, judul bagian "Program PKL yang dibuka"). Penggantian awal oleh pengguna ikut mengubah nama teknis, jadi id bagian `lowongan` (dipakai menu Lowongan dan tautan `/#lowongan`), `judul-lowongan`, `cari-lowongan`, dan nama rute `lowongan-detail` dikembalikan. Tombol hero "Lihat program PKL yang tersedia" memakai label pendek "Lihat program PKL" di bawah 768px supaya tetap satu baris di samping Cara mendaftar; tombol divisi menjadi "Lihat program PKL <divisi>".
- `frontend/src/views/public/PublicHomeView.test.js`: harapan teks disesuaikan dengan "program PKL".
- `frontend/src/views/public/PublicHomeView.vue`: "Saat ini N lowongan dibuka dengan M kursi tersisa. Pendaftaran terdekat ditutup …" menjadi "Saat ini tersedia **N program PKL** dengan total **M kuota peserta** yang masih terbuka. Periode pendaftaran terdekat akan ditutup pada **tanggal**." Angka dan tanggal tetap dihitung dari lowongan yang dibuka.
- `frontend/src/views/public/PublicHomeView.test.js`: tes baru untuk kalimat itu.

**Verifikasi:** `npx vitest run src/views/public/PublicHomeView.test.js` 12 lulus; `eslint` bersih; dicek di Chromium 1280px (kalimat tampil lengkap) dan 390px tanpa geser horizontal, dengan bagian `#lowongan` ada dan panel Segera ditutup menaut ke `/lowongan/:id`.

**Catatan:** di bawah 768px kalimat ini tidak tampil; hero HP memakai dua kotak angka berlabel "lowongan dibuka" dan "kursi tersisa", yang belum ikut diganti.

## 2026-11-16: Pengaturan dibedakan per perusahaan (DTECH dan BMI)

**Ruang lingkup:** backend | frontend | docs

**Alasan:** keputusan pengguna: aturan DTECH dan BMI berbeda, dan tidak boleh ada aturan perusahaan yang dipakai kedua perusahaan sekaligus. Sebelumnya tabel `settings` global, jadi superadmin yang mengubah predikat atau tanggal cut-off saat memilih DTECH ikut mengubah aturan BMI. Pengguna juga memutuskan: kaki halaman publik menampilkan kontak HRD setiap perusahaan dengan namanya, dan rekap absensi Monitoring siswa untuk instansi dipisah per perusahaan. Empat aturan akun dan unggahan tetap global, karena akun superadmin dan instansi tidak terikat ke satu perusahaan.

**Perubahan:**

- `backend/prisma/migrations/20261116100000_pengaturan_per_perusahaan/migration.sql`, `backend/prisma/schema.prisma`: `settings.company_id` (kosong untuk global), indeks unik `(key, COALESCE(company_id, 0))`. Nilai lama disalin ke setiap perusahaan sebagai nilai awal, kecuali kontak HRD yang hanya menjadi milik DTECH.
- `backend/src/config/settings-definitions.js`: `GLOBAL_SETTINGS` (ukuran dan jenis unggahan, tautan atur ulang kata sandi, undangan akun) dan `isPerCompany`; kunci lain, termasuk kunci baru nanti, per perusahaan.
- `backend/src/modules/references/settings.service.js`, `settings.repository.js`: `get(key, db, { companyId })` membaca milik perusahaan aktif atau yang diminta, dan sengaja gagal bila perusahaannya tidak diketahui. `GET /settings` membawa `perPerusahaan`; `PATCH` hanya mengubah milik perusahaan aktif dan mencatat perusahaannya di audit log.
- `backend/src/modules/references/hrd-contact.js` (baru): kontak HRD satu perusahaan, daftar kontak setiap perusahaan, dan kalimat "Hubungi HRD …" untuk tautan yang tidak berlaku.
- `backend/src/modules/public/public.service.js`, `public.routes.js`: `GET /public/contact` menjadi daftar per perusahaan; `kontakHrd` detail lowongan milik perusahaan lowongannya.
- `backend/src/modules/applications/applications.service.js`, `participants/participants.service.js`: tautan status dan form data diri (tanpa perusahaan aktif) memakai aturan dan kontak HRD perusahaan pesertanya; tautan asing menyebut HRD setiap perusahaan.
- `backend/src/modules/attendance/attendance.service.js`, `attendance.xlsx.js`, `student-monitoring/student-monitoring.service.js`: `cutoffRange` dan `currentPeriode` menerima perusahaan; rekap instansi dibaca per perusahaan, satu sheet per perusahaan (Ringkasan semua periode mendapat kolom Perusahaan).
- `backend/src/middleware/auth.js`: konteks perusahaan selalu diisi per permintaan, termasuk kosong, supaya perusahaan dari permintaan lain tidak terbawa ke akun tanpa perusahaan aktif (terlihat di test, karena supertest membuat server di dalam konteks test).
- `backend/prisma/seed.js`, `seed-demo.js`: pengaturan per perusahaan diisi untuk setiap perusahaan; kontak HRD demo DTECH dan BMI dibedakan.
- `frontend/src/views/admin/SettingsView.vue`: kalimat pembuka menyebut perusahaan yang diatur, dan hanya aturan global yang ditandai "Berlaku untuk semua perusahaan"; keterangan Kontak HRD.
- `frontend/src/layouts/SiteLayout.vue`, `frontend/src/api/public.js`: kaki halaman memuat kontak HRD per perusahaan dengan nama singkatnya.
- Test baru dan disesuaikan: `settings-audit`, `requests`, `student-monitoring`, `monitoring`, `attendance`, `students` (backend), `SettingsView.test.js` (frontend).
- `docs/api.md`, `docs/multi-perusahaan.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`: aturan per perusahaan, bentuk kontak publik, dan rekap instansi.

**Verifikasi:** backend `npx vitest run` 470 lulus, 0 gagal (44 file; pada putaran pertama tes rate-limit sempat timeout saat beban penuh dan lulus saat diulang); frontend `npx vitest run` 528 lulus; `eslint` bersih di backend dan frontend. Migration diterapkan ke database lokal (bersama `20261114100000_satu_pic_per_penempatan` yang belum terpasang) setelah dicadangkan; isinya diperiksa: aturan DTECH dan BMI terpisah, kontak HRD hanya DTECH. `GET /public/contact` dan detail lowongan DTECH serta BMI dicek lewat curl, dan kaki halaman dicek di Chromium 1280px dan 390px tanpa geser horizontal.

**Catatan:** kontak HRD BMI masih kosong, jadi lowongan BMI belum menampilkan kontak sampai diisi superadmin di Pengaturan sistem dengan BMI terpilih. Nilai awal aturan BMI lainnya salinan aturan DTECH dan perlu disesuaikan. `monthly_cap` dan `data_retention_days` belum dibaca kode mana pun (sudah begitu sebelumnya). Daftar dokumen di bagian Ketentuan beranda dan detail lowongan masih ditulis tetap di `frontend/src/lib/ketentuan-pkl.js`, salinan aturan DTECH, belum mengikuti pengaturan dokumen per perusahaan. Server perlu `prisma migrate deploy`.

## 2026-11-16: Penutup pesan tanpa perusahaan tidak lagi "HRD DIIP"

**Ruang lingkup:** backend | docs

**Alasan:** setelah nama aplikasi menjadi DIIP, pesan ke luar perusahaan yang dikirim tanpa perusahaan aktif ditutup "Salam, HRD DIIP". DIIP nama program, bukan perusahaan, dan HRD selalu milik satu perusahaan (permintaan pengguna: "jadi hrd per perusahaan"). Pesan tanpa perusahaan aktif memang tidak dikirim HRD, misalnya akun instansi menyetujui atau menolak rekan satu instansinya (`akun-instansi-disetujui`, `akun-instansi-ditolak`) dan permintaan bergabung ke akun instansi (`akun-instansi-minta-gabung`).

**Perubahan:**

- `backend/src/modules/notifications/notifications.templates.js`: penutup "Salam, HRD <nama perusahaan>" hanya dipasang bila perusahaannya ada. Tanpa perusahaan, pesan tidak diberi penutup HRD. Kepala email tetap memakai DIIP sebagai nama aplikasi. Berlaku juga untuk WhatsApp, karena teksnya sama.
- `backend/tests/notification-templates.test.js`: tes kasus tanpa perusahaan diganti, sekarang memastikan tidak ada "Salam," atau "HRD DIIP" dan kepala email tetap DIIP.
- `docs/instruksi-alur-pengeerjaan.md`: aturan isi pesan ditambah kasus tanpa perusahaan aktif.

**Verifikasi:** tes baru gagal dulu dengan kode lama (masih ada "Salam,"), lalu lulus setelah perbaikan. Tes `notification-templates`, `notifications`, `institutions`, dan `applications` 34 lulus; lamaran tetap ditutup "HRD PT DTech Inovasi Indonesia". `npm test` backend penuh: 466 lulus, 0 gagal (44 file). `eslint src tests` bersih.

**Catatan:** pesan yang diputuskan HRD lewat detail sekolah tetap ditutup nama HRD perusahaannya, karena permintaan HRD selalu punya perusahaan aktif.

## 2026-11-16: Main lokal (DIIP) digabung dengan main GitHub (Beranda HRD dan Monitoring)

**Ruang lingkup:** backend | docs

**Alasan:** sebelum push, `origin/main` sudah maju 5 commit (Beranda HRD, Monitoring, satu PIC per penempatan), jadi digabung dulu ke `main` lokal yang berisi identitas DTECH dan nama DIIP.

**Perubahan:**

- `backend/src/modules/employees/employees.service.js`: memakai versi GitHub (pesan galat `PIC_CONFLICT` baru), dengan nama aplikasi di semua pesan galat login karyawan diganti ke DIIP.
- `backend/prisma/seed-demo.js`: memakai versi GitHub (dua komentar tambahan).
- `docs/DESIGN.md`: baris dial aplikasi internal dan portal publik tetap versi DIIP/DTECH, ditambah baris dial Beranda HRD dari GitHub; butir sidebar kecil dan kepala halaman tetap versi DIIP, butir bilah atas memakai versi GitHub (catatan Ganti akun).
- `docs/riwayat-pengerjaan.md`: entri kedua sisi disimpan, yang terbaru di atas.

**Verifikasi:** frontend `vitest run` 527 lulus, 0 gagal; `eslint src` bersih; `vite build` berhasil. `node --check` untuk dua file backend yang bentrok. Test backend `pic-unit.test.js` mencocokkan kode `PIC_CONFLICT`, bukan teks pesan.

**Catatan:** GitHub membawa migration `20261114100000_satu_pic_per_penempatan` (indeks unik parsial); database lokal perlu `prisma migrate deploy`.

## 2026-11-15: Identitas DTECH dan nama DIIP: warna biru-hitam, huruf website DTECH, redesain beranda publik, logo baru

**Ruang lingkup:** frontend | backend | docs

**Alasan:** permintaan pengguna. Aplikasi diganti ke warna paten DTECH (biru `#00AEEE` dan hitam `#0F1319`), dengan syarat tampilan produksi sama persis dengan mockup yang ditinjau di worktree `usulan/warna-dtech`. Huruf dan ukurannya disamakan dengan website DTECH Engineering karena judul lama terlalu besar. Pengguna juga meminta:

- Panel "Segera ditutup" yang lebih premium, karena warna BMI di portal bertabrakan dengan arah desain.
- Hero yang terlihat penuh tanpa digulir, beranda yang selalu dibuka dari atas, dan animasi muncul saat digulir seperti website DTECH.
- Bagian "Siapa yang bisa mendaftar" dan "Lowongan" yang muat satu layar dan lebih rapi.
- Nama aplikasi diganti dari E-PKL menjadi DIIP (DTECH Industrial Internship Program), dengan logo dari pemilik.

**Perubahan:**

- `frontend/src/assets/main.css`:
  - Token terang dan gelap tema DTECH diganti ke biru-hitam dengan netral abu dingin.
  - `.on-nav` mengunci tombol biru bertulisan hitam.
  - Blok `[data-aksen]` dihapus, dan tema BMI mengunci `info` ke biru lamanya.
  - Huruf diganti ke Inter, Space Grotesk (judul `h1` sampai `h3`), dan JetBrains Mono. Spasi kata tambahan dihapus.
  - Ditambah kelas `.reveal` dan `.reveal-in`.
- `frontend/package.json`, `package-lock.json`, `frontend/src/main.js`: paket huruf diganti (`@fontsource-variable/inter`, `@fontsource-variable/space-grotesk`, `@fontsource/jetbrains-mono`), menggantikan Plus Jakarta Sans dan IBM Plex Mono.
- `frontend/index.html`, `frontend/src/lib/active-company.js`: `theme-color` `#0F1319`; judul tab "DIIP".
- `frontend/src/lib/reveal.js` (baru), `reveal.test.js` (baru): direktif `v-reveal` (naik dan memudar masuk sekali saat terlihat). Tidak ada gerak bila pengguna meminta gerak dikurangi atau browser tidak punya `IntersectionObserver`.
- `frontend/src/router/index.js`:
  - Membuka atau memuat ulang `/` selalu dari atas, dan penanda bagian di alamat dibuang saat halaman pertama dibuka.
  - Judul tab memakai "| DIIP", halaman masuk "Masuk ke DIIP".
- `frontend/src/views/public/PublicHomeView.vue`:
  - Hero muat satu layar.
  - Panel Segera ditutup berupa daftar bergaris pemisah, dengan angka sisa hari dan meter kursi sebagai satu-satunya aksen.
  - Pola kepala bagian dipakai bersama (judul dan kalimat pembuka satu kelompok) dengan ukuran yang muat satu layar 1256×590.
  - Animasi muncul bertahap dipasang di semua bagian.
  - Kalimat pembuka Siapa mendaftar dan Lowongan diringkas.
  - Penyaring Lowongan dibuat satu baris dengan pencarian berikon. Jumlah hasil dan "Lihat semua lowongan" (kini tautan teks) dipindah ke baris kontrol slider.
- `frontend/src/components/QuotaCard.vue`: kartu lowongan didesain ulang:
  - Baris atas: perusahaan · workshop sebagai teks kecil, lalu judul divisi.
  - Sisa hari sebagai angka besar dengan tanggal tutup.
  - "X dari Y kursi tersedia" di bawah meter.
  - Jurusan dan Periode di bawah garis tipis, jurusan sebagai teks dipisah koma.
  - "Lihat detail" berupa tautan teks berpanah.
- `frontend/src/components/QuotaCarousel.vue`: kontrol pindah ke atas kartu dengan slot `summary` dan `actions`; titik halaman dihapus.
- `frontend/src/components/CompanyFilter.vue`, `CompanyFilter.test.js`:
  - Pilihan perusahaan menjadi segmen ringkas (nama dan jumlah), tanpa warna perusahaan.
  - Segmen aktif berbingkai `tautan`.
  - Label "Perusahaan" dan kata "lowongan" hanya untuk pembaca layar.
- `frontend/src/components/CompanyTag.vue`, `QuotaList.vue`, `views/public/QuotaDetailView.vue`, `QuotasView.vue`: atribut `data-perusahaan` dan `data-aksen` dihapus dari portal; tebal 800 menjadi 700.
- `frontend/src/components/SeatMeter.vue`: kotak kosong di atas nav dibuat lebih samar.
- `frontend/src/components/button-classes.js`, `views/peserta/ParticipantPeriodFilter.vue`: segmen aktif berbingkai `tautan`.
- `frontend/src/layouts/AppLayout.vue`, `AuthLayout.vue`: ukuran judul diturunkan (24px tebal 700 di aplikasi).
- `frontend/src/lib/public-quota.js`, `public-quota.test.js`: fungsi `dueParts` memecah sisa hari menjadi angka dan label.
- `frontend/src/components/BrandLogo.vue`, `frontend/public/favicon.svg`:
  - Logo DIIP digambar ulang dari logo pemilik untuk latar gelap: huruf putih dan toga `#00AEEE`.
  - Prop `tagline` menampilkan nama panjang di kanan.
  - Versi ringkas berupa huruf D bertoga.
- `frontend/src/layouts/SiteLayout.vue`, `PublicLayout.vue`, `AuthLayout.vue`, `components/SidebarNav.vue`: ukuran logo baru, nama panjang di header beranda dan footer.
- Teks "E-PKL" menjadi "DIIP" di antarmuka:
  - `App.vue`, `SiteLayout.vue`, `PublicLayout.vue`, `AuthLayout.vue`, `AppLayout.vue`.
  - `views/public/PublicHomeView.vue`, `QuotaDetailView.vue`.
  - `views/instansi/InstitutionView.vue`, `StudentActivityView.vue`.
  - `views/admin/SchoolDetailView.vue`, `JobMappingsView.vue`.
  - `views/absensi/AttendanceRecapView.vue`.
  - Test terkait: `PublicHomeView.test.js`, `use-chat-notifications.test.js`.
- Backend, teks "E-PKL" menjadi "DIIP":
  - Template email di `backend/src/modules/notifications/templates/*.txt` dan nama cadangan di `notifications.templates.js`.
  - Pengirim email bawaan di `config/env.js` dan `.env.example`.
  - Pesan galat login karyawan (`employees.service.js`) dan teks di `applications.service.js` dan `institutions.service.js`.
  - Log server (`server.js`).
  - Test yang mencocokkan teks: `employees.test.js`, `institutions.test.js`, `notification-templates.test.js`, `notifications.test.js`, `users.test.js`.
- `docs/warna.md`: token, aturan, dan tabel kontras ditulis ulang untuk biru-hitam DTECH. Ditambah aturan 9 (segmen aktif berlatar biru wajib berbingkai `tautan`). Catatan portal netral dan `info` BMI ditambahkan.
- `docs/DESIGN.md`: identitas DTECH dan nama DIIP, dial MOTION 2 portal publik, huruf dan skala baru, ukuran muat satu layar, panel Segera ditutup, bagian Lowongan, kartu lowongan, `CompanyFilter`, pengecualian gerak muncul saat digulir, posisi gulir beranda, dan logo DIIP.
- `docs/multi-perusahaan.md`, `docs/instruksi-alur-pengeerjaan.md`: nama DIIP, warna DTECH, dan portal publik netral.

**Verifikasi:**

- Frontend: `vitest run` 454 lulus, 0 gagal. `eslint src` bersih, dan `vite build` berhasil.
- Backend: test file yang teksnya berubah dijalankan.
  - `users`, `employees`, `institutions`, dan `notification-templates` lulus.
  - `notifications.test.js` gagal di 2 test (jumlah outbox dan kirim ulang). Kegagalan yang sama muncul pada kode sebelum diubah, jadi tidak terkait penggantian nama.
  - Global setup test tidak bisa memanggil `npx` di Windows, jadi migration database test dijalankan manual dan test dijalankan dengan config tanpa global setup.
- Kontras semua pasangan token dihitung dengan `contrast-check.py` (tabel di warna.md bagian 5).
- Tampilan diperiksa di mockup port 5191:
  - Ukuran bagian diukur di 1256×590, 1280×600, 1366×657, 1024×640, dan 1920×940.
  - Di HP 375px dan 320px tidak ada geser samping.
  - Header, halaman masuk, dan favicon dirender dengan Chrome headless.

**Catatan:**

- Bagian Lowongan masih lebih 8px di layar 1280×600.
- Divisi, Alur pendaftaran, Ketentuan, dan Tanya jawab belum muat satu layar di 1256×590.
- Data contoh di `backend/prisma/seed-demo.js` masih menyebut "Dokumen contoh E-PKL" dan "Arsip E-PKL".
- Komentar kode dan nama paket `@e-pkl/*` sengaja tetap.

## 2026-11-14: Seeder data demo kembali jalan setelah audit keamanan dan perubahan chat

**Ruang lingkup:** backend

**Alasan:** `SEED_DEMO_DATA=true npm run prisma:seed` gagal di database kosong. Pertama di proposal MOU ("File tidak ditemukan. Unggah ulang file."), karena sejak audit keamanan 2026-11-13 berkas proposal wajib berkategori `proposal_mou`, sedangkan seeder masih mengunggahnya sebagai `mou`. Setelah itu di chat instansi (`messages.markHandled is not a function`), karena fungsi tersebut dihapus saat chat dibuat otomatis ditangani ketika dibuka HRD.

**Perubahan:**

- `backend/prisma/seed-demo.js`: berkas proposal MOU demo diunggah dengan kategori `proposal_mou`; chat SMK Contoh ditandai ditangani lewat `messages.get` oleh akun HRD, sama seperti HRD membuka chat di aplikasi.

**Verifikasi:** `prisma migrate deploy` lalu `npm run prisma:seed` dengan `SEED_DEMO_DATA=true` di database PostgreSQL 18 yang baru dan kosong: "Seed selesai." tanpa error.

## 2026-11-14: Monitoring: strip angka utama menjadi empat kartu berkepala berwarna

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna menilai strip berlatar warna jelek ("jelek"). Penyebabnya terbaca dari tangkapan layar: empat sel berlatar berbeda menempel jadi satu bilah (kesan tambal-sulam), dan kuning penuh terlalu mencolok di samping sel pucat. Diganti dengan pola kepala kartu berwarna yang sudah dipakai dan disetujui di Beranda.

**Perubahan:**

- `frontend/src/views/monitoring/MonitoringView.vue`: strip diganti empat kartu terpisah. Tiap kartu berkepala berwarna menurut makna status lewat `cardTones` (Peserta aktif `info`, Kursi tersisa netral, Pelamar dan Dokumen `warn` bila lebih dari nol dan netral bila nol) berisi ikon sidebar tujuannya dan label, serta badan putih berisi angka dan keterangan. Warna hanya di kepala.
- `frontend/src/views/monitoring/MonitoringView.test.js`: tes strip diganti (empat kartu terpisah dengan kepala dan badan, pemetaan warna kepala, nol kembali netral, warna hanya di kepala tanpa hijau, merah, atau garis atas, ikon dan kontras label); 33 tes.
- `docs/DESIGN.md`: uraian kartu angka utama diganti, termasuk alasan dua rancangan yang ditolak.

**Verifikasi:** hasil `npx vitest run`, `npx eslint src`, dan `npx vite build` ada di laporan sesi ini; tangkapan layar 1920x1080 mode terang dan gelap serta 390x844 di Chromium lewat `playwright-cli` dengan akun HRD.

**Catatan:** entri "garis atas dan angka berwarna" dan "latar sel" sebelumnya hari ini sudah digantikan entri ini. Perubahan belum di-commit.

## 2026-11-14: Monitoring: warna strip angka utama berupa latar sel, bukan garis atas dan angka

**Ruang lingkup:** frontend | docs

**Alasan:** koreksi pengguna atas entri sebelumnya hari ini. Yang dimaksud warna di dalam latar kartu (seperti kepala kartu di Beranda), bukan garis atas 4px dan angka berwarna.

**Perubahan:**

- `frontend/src/views/monitoring/MonitoringView.vue`: sel strip berlatar warna status: Peserta aktif `info-latar` (angka `info`), Kursi tersisa `permukaan-2` (angka `teks`), Pelamar dalam proses dan Dokumen menunggu verifikasi `warn-latar` (angka `warn`) bila lebih dari nol dan `permukaan-2` bila nol. Garis atas dibuang; hover memakai cincin `garis-kuat` di dalam sel.
- `frontend/src/views/monitoring/MonitoringView.test.js`: tes warna diganti untuk latar sel (pemetaan, nol kembali netral, hanya tiga latar tanpa hijau, merah, atau garis atas, dan label memakai `teks-lembut`); 32 tes.
- `docs/DESIGN.md`: aturan warna strip diganti, lengkap dengan angka kontras.

**Verifikasi:** kontras dihitung dari token di `main.css`: `teks-lembut` di atas `info-latar`, `warn-latar`, dan `permukaan-2` 6,5:1 ke atas di mode terang dan 7,5:1 ke atas di mode gelap; angka `info` dan `warn` terhadap latarnya 5,19 sampai 8,34. Hasil `npx vitest run`, `npx eslint src`, dan `npx vite build` ada di laporan sesi ini; tangkapan layar 1920x1080 mode terang dan gelap serta 390x844 di Chromium lewat `playwright-cli` dengan akun HRD.

**Catatan:** perubahan belum di-commit.

## 2026-11-14: Monitoring: strip angka utama diberi warna menurut makna status

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna bertanya apakah kartu strip angka utama perlu warna berbeda, dengan syarat palet tetap rapi. `docs/warna.md` bagian 3 membatasi warna status ke empat makna, jadi strip tidak diberi empat warna berbeda; warna hanya dipakai bila bermakna.

**Perubahan:**

- `frontend/src/views/monitoring/MonitoringView.vue`: tiap sel strip punya garis atas 4px dan angka berwarna menurut makna: Peserta aktif `info` (sedang berjalan), Kursi tersisa netral, Pelamar dalam proses dan Dokumen menunggu verifikasi `warn` (menunggu tindakan) bila lebih dari nol dan netral bila nol. Latar sel tetap putih dan tidak ada hijau atau merah di strip.
- `frontend/src/views/monitoring/MonitoringView.test.js`: tiga tes baru (pemetaan warna, nol kembali netral, hanya info/warn/netral tanpa latar berwarna); 31 tes.
- `docs/DESIGN.md`: aturan warna strip.

**Verifikasi:** hasil `npx vitest run`, `npx eslint src`, dan `npx vite build` ada di laporan sesi ini; tangkapan layar 1920x1080 mode terang dan gelap serta 390x844 di Chromium lewat `playwright-cli` dengan akun HRD: kontras terbaca di kedua mode, tanpa gulir horizontal di HP.

**Catatan:** warna tidak membawa makna sendirian; label dan keterangan tiap sel tetap tertulis (warna.md aturan 3). Perubahan belum di-commit.

## 2026-11-14: Monitoring: kartu Absensi sesuai workflow, dan tautan dua arah dengan Beranda

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna bertanya apakah HRD membutuhkan halaman Monitoring. Workflow bagian F menyebut "dashboard monitoring: kuota dibuka/terisi, pengajuan per status, peserta aktif, periode akan selesai, kelengkapan dokumen, absensi, penilaian tertunda, dan sertifikat". Semua sudah ada kecuali absensi. Pengguna memutuskan Monitoring tetap terpisah dari Beranda (tujuannya berbeda) dan menyerahkan perapiannya.

**Perubahan:**

- `backend/src/modules/attendance/attendance.service.js`: `monitoringSummary(user)` berisi periode cut-off berjalan beserta jumlah pesertanya, periode berakhir yang belum divalidasi (memakai `pendingValidations`), dan validasi terakhir. Hanya hitungan dari tabel peserta dan validasi; data DBIS per peserta tidak diambil supaya ringan.
- `backend/src/modules/dashboard/dashboard.service.js`: `summary()` menambah field `absensi`.
- `backend/tests/dashboard-absensi.test.js`: baru, 3 tes (periode berjalan, periode belum divalidasi berkurang setelah divalidasi dan validasi terakhir terisi, tanpa peserta).
- `frontend/src/views/monitoring/MonitoringView.vue`: kartu **Absensi** di Perlu perhatian (peserta di periode berjalan, periode berakhir belum divalidasi, rekap terakhir divalidasi; tiap baris menaut ke Rekap absensi), urutan kartu menjadi Tenggat, Pesan keluar, Absensi, Kelengkapan, Penilaian dan sertifikat, kartu ganjil terakhir melebar penuh, dan tautan "Lihat yang perlu dikerjakan di Beranda" di kepala halaman.
- `frontend/src/views/HomeView.vue`: tautan "Lihat keadaan keseluruhan di Monitoring" di pita Beranda HRD dan admin (tidak untuk Divisi). `HomeView.test.js`: tes baru, dan pemilih tile dipersempit ke daftar tile.
- `frontend/src/views/monitoring/MonitoringView.test.js`: tes kartu Absensi, tanda warn, kartu ganjil melebar, dan tautan ke Beranda; 28 tes.
- `docs/instruksi-alur-pengeerjaan.md` (Fase 8), `docs/api.md` (`absensi`), dan `docs/DESIGN.md`: diperbarui.

**Verifikasi:** backend `npx vitest run`: 466 lulus, `npx eslint src tests`: bersih; frontend `npx vitest run`: 518 lulus, `npx eslint src`: bersih, `npx vite build`: berhasil. Di browser (Chromium lewat `playwright-cli`, akun HRD, data demo) Monitoring dan Beranda dibuka di 1920x1080: kartu Absensi menampilkan 67 peserta, 3 periode belum divalidasi, dan "Belum pernah"; tautan di Beranda tampil; tanpa galat console.

**Catatan:** Beranda HRD juga memanggil `GET /dashboard/summary`, jadi ia ikut menanggung tambahan kueri `perDivisi` dan `absensi`. Di dev dengan data demo, pemanggilan pertama 197 ms dan yang kedua 107 ms (304); angka di docs/keamanan.md (p50 97 ms) belum diukur ulang. Server dev port 3010 perlu dimulai ulang. Perubahan belum di-commit.

## 2026-11-14: Monitoring: tabel per divisi dan workshop menjadi satu baris per penempatan

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna bertanya kenapa dua workshop (ASSEMBLY PART) tampil terpisah sedangkan divisi lain satu baris. Penyebabnya aturan saya sendiri: divisi satu workshop ditulis satu baris, divisi banyak workshop dibuka dengan baris induk dan baris workshop. Hasilnya tidak konsisten. Pengguna menyetujui usul satu baris per penempatan.

**Perubahan:**

- `frontend/src/views/monitoring/MonitoringView.vue`: tabel dan daftar HP memakai satu baris per penempatan (nama divisi tebal, nama workshop di bawahnya), tanpa baris induk, indentasi, atau latar khusus. Workshop dengan peserta aktif terbanyak lebih dulu dalam satu divisi. Batas 10 kini menghitung baris, dengan keterangan "10 dari N divisi dan workshop ditampilkan" dan tombol "Tampilkan semua". Tiap baris menaut ke PKL Berjalan dengan `divisi` dan `area`; baris "Tanpa workshop" hanya dengan `divisi`.
- `frontend/src/views/monitoring/MonitoringView.test.js`: tes tabel diganti (satu baris per penempatan, dua workshop berdekatan, tautan, batas 10 baris); 25 tes.
- `docs/DESIGN.md`: butir Per divisi dan workshop diperbarui.

**Verifikasi:** hasil `npx vitest run`, `npx eslint src`, dan `npx vite build` ada di laporan sesi ini; tangkapan layar 1920x1080 di Chromium lewat `playwright-cli` dengan akun HRD.

**Catatan:** backend tidak berubah; `perDivisi` tetap berisi divisi dengan workshopnya, hanya pemetaannya di frontend yang meratakan. Total per divisi tidak lagi tampil; bila diperlukan lagi, alternatifnya semua divisi selalu dibuka dengan baris induk. Perubahan belum di-commit.

## 2026-11-14: Monitoring: alur dan Perlu perhatian dipecah menjadi satu kartu per bagian

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: lebih baik satu kartu per bagian. Sebelumnya tiga alur dan empat kelompok perhatian masing-masing digabung dalam satu kartu besar, berbeda dengan kartu Per divisi dan Kuota yang sudah berdiri sendiri.

**Perubahan:**

- `frontend/src/views/monitoring/MonitoringView.vue`: "Posisi tiap alur" menjadi kelompok berjudul `h2` berisi tiga kartu (Kebutuhan PKL, Pelamar, Peserta) sama tinggi sebaris dari 768px; "Perlu perhatian" menjadi kelompok berisi empat kartu (Tenggat, Pesan keluar, Kelengkapan, Penilaian dan sertifikat), dua sebaris dari 1280px. Urutan kartu perhatian diubah supaya yang mendesak di atas dan pasangannya berdekatan tinggi. Baris daftar memakai satu gaya (`rowLink`). Strip angka diberi kelas sendiri karena kelas kartu bersama kini memuat `flex`.
- `frontend/src/views/monitoring/MonitoringView.test.js`: tes urutan kelompok disesuaikan dan tes baru "tiap kelompok adalah kartu sendiri"; 24 tes.
- `docs/DESIGN.md`: butir Susunan Monitoring diperbarui.

**Verifikasi:** hasil `npx vitest run`, `npx eslint src`, dan `npx vite build` ada di laporan sesi ini; tangkapan layar halaman penuh 1920x1080 dan 390x844 di Chromium lewat `playwright-cli` dengan akun HRD: tanpa gulir horizontal di HP.

**Catatan:** id `m-proporsi` dan `m-perhatian` dipertahankan pada judul kelompok. Perubahan belum di-commit.

## 2026-11-14: Monitoring: alur kebutuhan, pelamar, dan peserta menjadi tiga kolom daftar

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna menilai deretan sel angka per alur tidak rapi karena angkanya tidak sejajar antarbaris. Penyebabnya struktural: tiap alur punya jumlah tahap berbeda (4, 3, 5), sehingga kolomnya tidak bisa selaras. Ini percobaan keempat hari ini.

**Perubahan:**

- `frontend/src/views/monitoring/MonitoringView.vue`: kartu "Posisi tiap alur" menjadi tiga kolom berdampingan (bertumpuk di HP), satu per alur. Tiap kolom berisi daftar tahap dengan nama di kiri dan angka rata kanan, lalu sub-judul "Keadaan lain" dengan daftar yang sama (chip status di kiri, angka di kanan). Bahasa daftarnya sama dengan kartu Perlu perhatian di sebelahnya.
- `frontend/src/views/monitoring/MonitoringView.test.js`: tes baru "tiap alur satu kolom daftar" (jumlah baris 4, 3, 5; nama tahap di kiri dan angka rata kanan di baris yang sama) dan tes lain disesuaikan; 23 tes.
- `docs/DESIGN.md`: uraian kartu diganti, termasuk alasan empat percobaan yang dibuang.

**Verifikasi:** hasil `npx vitest run`, `npx eslint src`, dan `npx vite build` ada di laporan sesi ini; tangkapan layar 1920x1080 dan 390x844 di Chromium lewat `playwright-cli` dengan akun HRD: angka sejajar, tanpa gulir horizontal di HP.

**Catatan:** id `m-proporsi` pada kartu dipertahankan supaya tes dan tautan tetap sama. Perubahan belum di-commit.

## 2026-11-14: Monitoring: alur kebutuhan, pelamar, dan peserta disederhanakan menjadi baris angka polos

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna masih menilai blok panah janggal dan meminta tampilan yang lebih simpel tetapi profesional. Ini percobaan ketiga hari ini setelah bilah bertumpuk dan bilah per tahap.

**Perubahan:**

- `frontend/src/views/monitoring/MonitoringView.vue`: kartu "Posisi tiap alur" menjadi satu baris per alur. Di kiri nama alur dan "N sedang berjalan" (tanpa tahap tuntas), di kanan sel angka setara dipisah garis tipis, tanpa warna latar, bentuk, persen, atau bilah. Baris "Keadaan lain" sejajar dengan sel pertama dari 1024px. Di HP sel dua kolom.
- `frontend/src/views/monitoring/MonitoringView.test.js`: tes blok gelap diganti tes "semua sel setara" (tanpa warna latar, bentuk, atau penanda tuntas); 22 tes.
- `docs/DESIGN.md`: uraian kartu diganti, termasuk alasan tiga percobaan yang dibuang.

**Verifikasi:** hasil `npx vitest run`, `npx eslint src`, dan `npx vite build` ada di laporan sesi ini; tangkapan layar 1920x1080 dan 390x844 di Chromium lewat `playwright-cli` dengan akun HRD: tanpa gulir horizontal di HP.

**Catatan:** id `m-proporsi` pada kartu dipertahankan supaya tes dan tautan tetap sama. Perubahan belum di-commit.

## 2026-11-14: Monitoring: alur kebutuhan, pelamar, dan peserta memakai blok panah

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna masih menilai bilah per tahap janggal untuk menyampaikan data dan meminta gaya lain. Data ini berurutan (tahap awal sampai tuntas), jadi bentuk deretan blok berurutan lebih wajar daripada bilah yang dibandingkan panjangnya.

**Perubahan:**

- `frontend/src/views/monitoring/MonitoringView.vue`: kartu "Posisi tiap alur". Tiap alur satu deretan blok berbentuk panah (`clip-path` dari 768px, kotak dua kolom di HP) berisi nama tahap dan angka, tanpa persen dan tanpa bilah. Blok tuntas di ujung (Terpenuhi, Diterima, Selesai) berlatar gelap dan bertanda "· tuntas"; blok lain berlatar `permukaan-2`. Judul alur menyebut jumlah yang sedang berjalan tanpa tahap tuntas. Tautan "Tuntas: ..." terpisah dihapus karena blok tuntas sudah di dalam deretan.
- `frontend/src/views/monitoring/MonitoringView.test.js`: tes alur ditulis ulang (urutan dan tautan blok, tanpa persen dan bilah, hanya blok tuntas yang gelap, judul alur, alur kosong tanpa NaN) dan pemeriksaan "tanpa warna gelap" dipersempit ke strip angka dan kepala; 22 tes.
- `docs/DESIGN.md`: uraian kartu diganti beserta alasan dua percobaan yang dibuang.

**Verifikasi:** hasil `npx vitest run`, `npx eslint src`, dan `npx vite build` ada di laporan sesi ini; tangkapan layar 1920x1080 dan 390x844 di Chromium lewat `playwright-cli` dengan akun HRD: tanpa gulir horizontal di HP.

**Catatan:** id `m-proporsi` pada kartu dipertahankan supaya tes dan tautan tetap sama. Perubahan belum di-commit.

## 2026-11-14: Monitoring: bilah hanya untuk tahap yang sedang berjalan, tanpa persen

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna menilai bilah per tahap dengan persen menyampaikan data dengan janggal. Persen terbaca seperti tingkat konversi ("Diterima 86%") padahal hanya sebaran status hari ini, dan tahap tuntas yang menumpuk dari waktu ke waktu mendominasi bilah, sehingga tahap yang sedang menumpuk tertutup.

**Perubahan:**

- `frontend/src/views/monitoring/MonitoringView.vue`: kartu berjudul "Tahap yang sedang berjalan". Bilah hanya untuk tahap berjalan (Diajukan, Disetujui, Dibuka; Pengajuan Masuk, Interview; Menunggu Data, Data Lengkap, Siap Mulai, Aktif), panjangnya relatif terhadap tahap terbesar di alurnya, tanpa persen. Tahap tuntas (Terpenuhi, Diterima, Selesai) menjadi satu tautan teks "Tuntas: ..." dan Draft masuk ke "Keadaan lain" bila tidak nol. Judul tiap alur menyebut jumlah yang sedang berjalan.
- `frontend/src/views/monitoring/MonitoringView.test.js`: tes bilah disesuaikan dan ditambah tes tautan tuntas dan judul alur; total 22 tes.
- `docs/DESIGN.md`: uraian kartu diganti beserta alasannya.

**Verifikasi:** frontend `npx vitest run`, `npx eslint src`, dan `npx vite build` (hasil di bawah), serta tangkapan layar 1920x1080 di Chromium lewat `playwright-cli` dengan akun HRD.

**Catatan:** id `m-proporsi` pada kartu dipertahankan supaya tes dan tautan tetap sama. Perubahan belum di-commit.

## 2026-11-14: Proporsi tiap tahap di Monitoring memakai bilah per tahap satu warna

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: warna bilah Kebutuhan, Pelamar, dan Peserta saling menyatu sehingga tahap bersebelahan sulit dibedakan; minta warna atau gaya yang lain.

**Perubahan:**

- `frontend/src/views/monitoring/MonitoringView.vue`: bilah bertumpuk lima tingkat terang dari satu hue diganti satu baris per tahap (nama, bilah horizontal, jumlah, persen), semuanya satu warna. Pembeda utamanya posisi dan nama tahap. Persen dihitung dari seluruh alur dan alur kosong tidak membagi dengan nol.
- `frontend/src/views/monitoring/MonitoringView.test.js`: tes bilah bertumpuk diganti tiga tes (panjang dan persen per tahap, satu warna, alur kosong); total 21 tes.
- `docs/DESIGN.md`: uraian Proporsi tiap tahap diganti beserta alasannya.

**Verifikasi:** frontend `npx vitest run`: 510 lulus, `npx eslint src`: bersih, `npx vite build`: berhasil. Di browser (Chromium lewat `playwright-cli`, akun HRD) 1920x1080 dan 390x844: tiap tahap terbaca terpisah, tanpa gulir horizontal di HP.

**Catatan:** entri ini hanya mengubah gaya bilah; susunan Monitoring lainnya tetap seperti entri sebelumnya hari ini. Perubahan belum di-commit.

## 2026-11-14: Monitoring HRD dirancang ulang agar berbeda dari Beranda, dengan tabel per divisi dan workshop

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna menilai Monitoring terlalu mirip Beranda (tampilan dan data yang sama) setelah perombakan sebelumnya hari ini. Beranda menjawab "apa yang harus saya kerjakan", Monitoring seharusnya "bagaimana keadaannya". Rancangan ini menggantikan susunan pada entri "Halaman Monitoring HRD dirombak mengikuti bahasa visual Beranda" di bawah. Tabel per divisi dan workshop adalah butir yang sebelumnya ditunda atas permintaan pengguna.

**Perubahan:**

- `backend/src/modules/dashboard/dashboard.repository.js`: kueri `participantsByUnit`, `endingByUnit`, `findAllOpenRequestUnits`, `applicantsInProcessByUnit`, dan `divisionsWithWorkshops`.
- `backend/src/modules/dashboard/dashboard.service.js`: `summary()` menambah `perDivisi` lewat `buildUnitRows` (peserta aktif, siap mulai, sudah selesai, selesai dalam 30 hari, kursi tersisa, pelamar diproses; baris divisi berisi jumlah workshopnya, "Tanpa workshop" untuk peserta tanpa workshop, baris nol tidak dikirim, urut peserta aktif terbanyak lalu nama). Tes menangkap satu bug saat penulisan: pemeriksaan "semua nol" ikut menghitung `id` dan `name`.
- `backend/tests/dashboard-per-divisi.test.js`: baru, 3 tes (hitungan per workshop dan baris kosong tersembunyi, kursi tersisa tidak negatif dan hanya dari pengajuan Dibuka, urutan divisi).
- `frontend/src/views/monitoring/MonitoringView.vue`: ditulis ulang. Kepala terang, strip empat angka setara, kartu Proporsi tiap tahap (bilah `flex-grow` satu hue per alur dengan legenda tautan dan "Keadaan lain"), kartu Perlu perhatian (daftar angka bertautan dalam empat kelompok), tabel Per divisi dan workshop (daftar di HP, 10 divisi teratas dengan tombol buka semua), dan Kuota dibuka. Daftar nama peserta selesai, MOU berakhir, instansi tanpa MOU, dan pesan gagal tidak lagi diulang di sini; rinciannya ada di halaman daftarnya.
- `frontend/src/views/monitoring/MonitoringView.test.js`: ditulis ulang, 19 tes.
- `frontend/src/components/MonitoringCard.vue`: dihapus karena tidak terpakai lagi. `frontend/src/lib/card-tones.js`: komentar diperbarui.
- `docs/DESIGN.md`: butir Susunan Monitoring diganti dan alasan keputusan diperbarui. `docs/api.md`: field `perDivisi` pada `GET /dashboard/summary`.

**Verifikasi:** backend `npx vitest run`: 463 lulus, `npx eslint src tests`: bersih; frontend `npx vitest run`: 506 lulus, `npx eslint src`: bersih, `npx vite build`: berhasil. Di browser (Chromium lewat `playwright-cli`, akun HRD, data demo) halaman dibuka di 1920x1080 dan 390x844: tanpa gulir horizontal di HP dan tanpa galat console.

**Catatan:** `SummaryTile` tetap dipakai Beranda. Perubahan belum di-commit. Server dev port 3010 perlu dimulai ulang agar memuat `perDivisi`.

## 2026-11-14: Halaman Monitoring HRD dirombak mengikuti bahasa visual Beranda

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: halaman Monitoring perlu diperbarui supaya terlihat lebih segar, seperti Beranda yang sudah dirombak. Isi dan angkanya tetap dari ringkasan monitoring yang sama.

**Perubahan:**

- `frontend/src/views/monitoring/MonitoringView.vue`: ditulis ulang. Hero berlatar `nav` dengan empat tile (Peserta aktif disorot, Kursi tersisa, Pelamar dalam proses, Dokumen menunggu verifikasi); kartu Jejak Tahap berisi tiga `StageFlow` (Kebutuhan PKL, Pelamar, Peserta) beserta chip keadaan lain; kartu Kuota dibuka berbaris dua tingkat dengan `SeatMeter` dan batas pendaftaran; kelompok Mendekati tenggat dan Perlu dilengkapi berisi kartu `MonitoringCard`. Kartu daftar menampilkan lima baris teratas, sisanya lewat tautan ke daftar lengkap. Kartu berangka dan kartu berdaftar dipasangkan menurut bentuk isinya, dengan tinggi mengikuti isi.
- `frontend/src/components/SummaryTile.vue`: baru, tile pita ringkasan yang dipakai Beranda dan Monitoring (Beranda tidak lagi menulis tile-nya sendiri).
- `frontend/src/components/MonitoringCard.vue`: baru, kepala kartu sama dengan `QueueCard` (ikon, judul, subjudul, jumlah besar), slot isi dan slot `footer`, prop `level` untuk tingkat judul.
- `frontend/src/lib/card-tones.js`: baru, nada warna kepala kartu yang sebelumnya tertanam di `QueueCard`.
- `frontend/src/components/QueueCard.vue` dan `frontend/src/views/HomeView.vue`: memakai `cardTones` dan `SummaryTile`; perilaku dan tampilan tidak berubah.
- `frontend/src/router/index.js`: rute `monitoring` memakai `hideTitle: true` karena hero punya judulnya sendiri.
- `frontend/src/views/monitoring/MonitoringView.test.js`: baru, 13 tes (tile dan tautannya, Jejak Tahap, chip keadaan lain, kuota dan batas pendaftaran, kartu daftar, baris dokumen dan penilaian, keadaan kosong, memuat ulang, dan gagal memuat).
- `docs/DESIGN.md`: butir Susunan Monitoring HRD/admin, baris dial, dan alasan keputusan.

**Verifikasi:** frontend `npx vitest run`: 502 lulus, `npx eslint src`: bersih, `npx vite build`: berhasil. Di browser (Chromium lewat `playwright-cli`, akun HRD) halaman Monitoring dibuka di 1920x1080 dan 390x844: susunan sesuai rancangan, tanpa gulir horizontal di HP, tanpa pesan galat di console.

**Catatan:** tidak ada perubahan backend; field `dashboardSummary` tetap. Batas lima baris hanya memengaruhi tampilan, jumlah total dan tautan ke daftar lengkap tetap ada di kaki kartu. Perubahan belum di-commit.

## 2026-11-14: Seleksi pelamar diurutkan agar rapi: kuota Dibuka dan pelamar yang masih diproses di atas

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: seperti daftar Kebutuhan PKL, di Seleksi pelamar yang masih berjalan di atas dan yang sudah selesai di bawah, dan carilah susunan yang rapi. Sebelumnya kelompok Terpenuhi yang punya pelamar menunggu muncul paling atas, dan pelamar di dalam kelompok hanya diurutkan menurut tanggal pengajuan sehingga Diterima, Ditolak, Interview, dan Pengajuan Masuk berselang-seling.

**Perubahan:**

- `backend/src/modules/applications/applicants.service.js` (`groups`) dan `applicants.repository.js` (`findGroupRows` membawa status kuota): kuota Dibuka di atas dan Terpenuhi di bawah; di tiap bagian aturan lama tetap (yang punya pelamar menunggu dulu, terlama menunggu dulu, sisanya pengajuan terbaru).
- `backend/src/modules/applications/applicants.schema.js`, `applicants.repository.js` (`findManyByPriority`), `applicants.service.js` (`list`): urutan baru `sort=prioritas` untuk pelamar: Pengajuan Masuk, Interview, Diterima, Ditolak, lalu terlama diajukan dulu. Seperti pada Kebutuhan PKL, diurutkan di aplikasi karena urutan enum tidak cocok dan Prisma tidak bisa mengurutkan menurut daftar sendiri. Urutan bawaan (`submittedAt`) tidak berubah karena dipakai tempat lain.
- `backend/tests/applicants-order.test.js`: baru, 6 tes (urutan kelompok, kuota Dibuka yang sama-sama menunggu, urutan pelamar, daftar semua pelamar, paginasi, dan saringan status dengan urutan bawaan). Lima gagal sebelum implementasi.
- `frontend/src/views/seleksi/ApplicantGroup.vue` dan `ApplicantsView.vue`: kelompok memuat pelamarnya dan daftar Semua pelamar meminta `sort=prioritas`; daftar per kuota tetap meminta kelompok (urutannya dari server). `ApplicantsView.test.js`: baru, 3 tes.
- `docs/DESIGN.md`: butir urutan di Seleksi pelamar per kuota.

**Verifikasi:** backend `npx vitest run`: 460 lulus, `npx eslint src tests`: bersih; frontend `npx vitest run`: 489 lulus, `npx eslint src`: bersih, `npx vite build`: berhasil. Dengan data demo (hrd@epkl.test, salinan sementara backend 3011 dan Vite 5191): kelompok pertama kuota Dibuka (REQ-2026-0011), disusul yang Terpenuhi dengan REQ-2026-0005 (3 menunggu keputusan) paling dulu; di REQ-2026-0005 pelamar berurutan 1 Pengajuan Masuk, 2 Interview, 4 Diterima, 3 Ditolak.

**Catatan:** kuota Terpenuhi yang masih punya pelamar menunggu keputusan (yang hanya bisa ditolak) kini di bawah semua kuota Dibuka, meski kepala kelompoknya tetap menandai "N perlu diputuskan"; mengikuti permintaan "yang sudah terpenuhi di bawah". Server backend dev port 3010 perlu dimulai ulang agar mengenal `sort=prioritas` (sebelum itu daftar Semua pelamar dan isi kelompok gagal dimuat dengan 400).

## 2026-11-14: Daftar Kebutuhan PKL diurutkan menurut prioritas status

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: di daftar Kebutuhan PKL, yang masih dibuka di bagian paling atas dan yang sudah terpenuhi, ditolak, dan sebagainya di bagian bawah, supaya lebih rapi. Sebelumnya terbaru dulu, sehingga status bercampur.

**Perubahan:**

- `backend/src/modules/requests/requests.schema.js`, `requests.repository.js`, `requests.service.js`: urutan baru `sort=prioritas` (`-prioritas` membaliknya): Dibuka, Disetujui, Diajukan, Perlu Revisi, Draft, Terpenuhi, Ditolak; terbaru dulu di tiap status. Urutan enum database tidak cocok dan Prisma tidak bisa mengurutkan menurut daftar sendiri, jadi id, status, dan waktu ubah semua yang cocok diurutkan di aplikasi, lalu baris lengkap untuk satu halaman diambil. Urutan bawaan API (`-updatedAt`) tidak berubah karena dipakai halaman lain (Surat, Seleksi pelamar, form kebutuhan, Beranda).
- `backend/tests/requests-order.test.js`: baru, 5 tes (urutan, paginasi tanpa duplikat, saringan status dan pencarian, akun Divisi hanya penempatannya, bawaan tidak berubah dan `-prioritas`). Ditulis dulu; semuanya gagal sebelum implementasi.
- `frontend/src/views/kebutuhan/RequestsView.vue` (+ tes): halaman meminta `sort=prioritas`, untuk HRD maupun Divisi.
- `docs/DESIGN.md`: butir Urutan daftar Kebutuhan PKL.

**Verifikasi:** backend `npx vitest run`: 454 lulus, `npx eslint src tests`: bersih; frontend `npx vitest run`: 486 lulus, `npx eslint src`: bersih, `npx vite build`: berhasil. Dengan data demo (hrd@epkl.test, lewat salinan sementara backend port 3011 dan Vite port 5191): 16 kebutuhan tampil 5 Dibuka, 2 Disetujui, 1 Diajukan, 1 Perlu Revisi, 6 Terpenuhi, 1 Ditolak, berurutan.

**Catatan:** server backend dev (port 3010) yang berjalan sejak sebelum perubahan ini belum mengenal `sort=prioritas` dan menjawab 400 (daftar Kebutuhan PKL di port 5190 gagal dimuat) sampai backend dimulai ulang. Urutan Diajukan di bawah Disetujui dan Dibuka mengikuti permintaan "yang masih dibuka paling atas"; bila HRD lebih suka kebutuhan yang menunggu review (Diajukan) di atas, cukup ubah `PRIORITY` di `requests.repository.js`.

## 2026-11-14: Satu PIC Divisi per divisi dan workshop, beserta pembaruan seeder

**Ruang lingkup:** backend | frontend | docs

**Alasan:** keputusan pengguna: satu orang saja yang menjadi PIC untuk satu divisi dan satu workshop, sehingga yang tampil di halaman Divisi adalah yang diajukan unit itu dan tidak ada PIC kedua yang ikut melihat atau mengurusnya. Seeder harus mengikuti aturan itu. Pemeriksaan seeder juga menemukan bahwa seed demo sudah rusak karena dua perubahan 13 November dan bisa gagal karena aturan akses workshop yang baru dibuat sehari yang sama.

**Aturan:** satu PIC Divisi aktif per (divisi, workshop); PIC tingkat divisi (tanpa workshop) satu per divisi; akun nonaktif tidak dihitung.

**Perubahan:**

- `backend/prisma/migrations/20261114100000_satu_pic_per_penempatan/migration.sql`: indeks unik parsial `users_satu_pic_per_penempatan` pada (`division_id`, `COALESCE(workshop_id, 0)`) untuk role `divisi` yang aktif. Prisma belum mendukung indeks parsial, jadi dicatat sebagai komentar di `schema.prisma`.
- `backend/src/modules/users/users.service.js` dan `users.repository.js`: membuat, mengubah, dan mengaktifkan kembali akun Divisi ditolak (409) bila penempatannya sudah dipegang PIC aktif lain, dengan pesan yang menyebut nama dan email PIC itu; penolakan indeks akibat dua permintaan bersamaan diubah menjadi pesan yang sama. `utils/unit-scope.js` mendapat `unitName`.
- `backend/src/modules/employees/employees.service.js`: login karyawan DBIS ke penempatan yang sudah punya PIC aktif lain ditolak (409, `PIC_CONFLICT`).
- `backend/prisma/seed.js`: `seedUser` menerima `workshopId`; `divisi-bmi@epkl.test` memegang PRODUKSI, WORKSHOP MUHASA sejak dibuat.
- `backend/prisma/seed-demo.js`: akun Divisi dibuat dengan workshopnya; akun baru `pengecatan@epkl.test` memegang ASSEMBLY PART, WORKSHOP NOBOREJO dan mengajukan kebutuhan pengecatan (sebelumnya diajukan `divisi@epkl.test`, PIC BENER, yang kini ditolak aturan akses workshop); data demo BMI memberi tiap workshop PRODUKSI PIC sendiri (`produksi-noborejo-bmi@`, `produksi-bener-bmi@`) dan akun divisi lain terikat workshopnya. Dua kerusakan lama ikut diperbaiki: berkas proposal MOU harus berkategori `proposal_mou` (audit keamanan 2026-11-13) dan `messages.markHandled` sudah dihapus (chat otomatis ditangani saat dibuka HRD).
- `backend/tests/pic-unit.test.js`: baru, 7 tes (akun kedua ditolak, penempatan lain dan PIC tingkat divisi boleh, nonaktif dan aktifkan kembali, pindah penempatan, batas di database, login DBIS). Ditulis dulu; 6 gagal sebelum implementasi.
- `backend/tests/helpers.js`: `loginAs('divisi', ...)` memakai PIC penempatan itu bila sudah ada. `tests/global-setup.js`: sisa data tes dibuang sebelum migrasi, karena migrasi yang menambah batas data gagal bila sisa tes sebelumnya melanggarnya. `tests/nurturing.test.js` dan `tests/evaluations.test.js`: dua skenario "lebih dari satu PIC per divisi" disesuaikan.
- `frontend/src/views/admin/UsersView.vue` (+ tes): petunjuk workshop menjelaskan aturan satu PIC, opsi "Tidak terikat workshop (PIC tingkat divisi)", dan penolakan server tampil di isian Workshop.
- `README.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`: aturan dan akun seed.

**Verifikasi:** backend `npx vitest run`: lulus semua, `npx eslint src tests prisma`: bersih; frontend `npx vitest run`: 485 lulus, `npx eslint src`: bersih, `npx vite build`: berhasil. Seeder diuji di database sementara terpisah (`pkl_db_seedcheck`, sudah dihapus; database demo tidak disentuh): migrasi, seed, dan data demo lengkap berhasil; hasilnya 11 PIC aktif yang masing-masing memegang satu workshop berbeda, 0 penempatan ber-PIC ganda, dan 0 dari 22 kebutuhan yang pengajunya bukan PIC penempatannya. Database demo: tidak ada PIC ganda, jadi migrasi baru akan berhasil diterapkan.

**Catatan:** (1) migrasi baru belum diterapkan di database demo pengguna; jalankan `npm run prisma:migrate` di folder backend. (2) Seed demo dilewati bila database sudah berisi kebutuhan, jadi akun dan data seeder yang baru hanya muncul di database kosong atau setelah `npm run prisma:reset` (menghapus semua data); database demo yang ada tetap seperti sekarang (mis. Akun Divisi BMI Contoh masih tingkat divisi dan melihat tiga workshop PRODUKSI). (3) Server dev backend di port 3010 perlu dimulai ulang untuk memuat perubahan terakhir. (4) Aturan satu PIC per PIC tingkat divisi: satu per divisi, di samping PIC tiap workshop; belum ada keputusan apakah PIC tingkat divisi boleh hidup berdampingan dengan PIC workshop di divisi yang sama (kini boleh).

## 2026-11-14: Daftar Kebutuhan PKL untuk Divisi menjadi baris dua tingkat

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: halaman Kebutuhan PKL untuk Divisi hanya menampilkan kebutuhan yang diajukan divisi itu, dengan layout dan gaya yang rapi. Pembatasan data ternyata sudah berlaku di server (aturan akses PIC workshop, entri di bawah); yang tersisa adalah tampilan. Pengguna memilih "hanya rapikan baris daftar": tab status dan toolbar tetap, baris menjadi dua tingkat.

**Perubahan:**

- `frontend/src/views/kebutuhan/RequestsView.vue`: untuk akun Divisi, tabel dan kartu HP diganti satu daftar baris dua tingkat di semua lebar layar (workshop sebagai judul; nomor, jumlah, jenis, periode, dan tanggal diperbarui di bawahnya; chip status di kanan, di HP di atas; seluruh baris tautan ke detail). Tampilan HRD tidak diubah.
- `frontend/src/views/kebutuhan/RequestsView.test.js`: baru, 4 tes (baris dua tingkat, tanpa tabel dan daftar tidak disembunyikan di layar lebar, "Semua workshop" dan "Pendaftaran ditutup", nomor baris, dan HRD tetap tabel). Dua tes untuk Divisi gagal sebelum perubahan.
- `docs/DESIGN.md`: butir Daftar Kebutuhan PKL untuk Divisi.

**Verifikasi:** `npx eslint src`: bersih; `npx vitest run`: lulus semua; `npx vite build`: berhasil (angka lengkap di bawah). Di browser (Chromium Playwright, server dev port 5190, data demo): Akun Divisi BMI Contoh (PRODUKSI, tanpa workshop) menampilkan 3 baris dua tingkat tanpa tabel; Akun Divisi Contoh (WORKSHOP BENER) hanya melihat 3 kebutuhan WORKSHOP BENER; 390px tanpa luapan horizontal.

**Catatan:** akun tanpa workshop (seperti Akun Divisi BMI Contoh) memang melihat semua workshop di divisinya, jadi tiga workshop di tangkapan layar pengguna benar. Mode gelap dan tema DTECH untuk halaman ini tidak diperiksa ulang.

## 2026-11-14: Kompetensi penilaian PIC workshop dibatasi ke workshopnya

**Ruang lingkup:** backend | frontend | docs

**Alasan:** lanjutan aturan akses PIC workshop (entri di bawah, catatan nomor 1): pengaturan Kompetensi penilaian masih per divisi, sehingga PIC workshop bisa melihat dan mengubah kompetensi divisi dan workshop lain. Permintaan pengguna: kerjakan nomor 1 saja dulu, butir lain menyusul.

**Perubahan:**

- `backend/src/modules/evaluations/evaluations.service.js`: untuk PIC yang terikat workshop, `GET /evaluations/aspects` hanya memuat workshop miliknya; `PUT /evaluations/aspects/:divisionId` mengabaikan isian kompetensi divisi (tidak ditulis ke database maupun catatan audit), menolak workshop lain dengan 400 ("Workshop ini bukan workshop Anda"), dan jawabannya hanya workshop miliknya. PIC tingkat divisi, HRD, dan admin tidak berubah.
- `backend/tests/workshop-scope.test.js`: 4 tes baru (daftar, ubah workshop sendiri dengan divisi dan workshop lain tidak tersentuh, menolak workshop lain, PIC divisi tetap penuh). Ditulis dulu, 3 gagal sebelum implementasi.
- `frontend/src/views/penilaian/AspectSettingsDialog.vue`: untuk akun terikat workshop, judul memakai nama workshop, tab dan daftar divisi tidak tampil, ada penjelasan, kompetensi divisi tidak diperiksa saat simpan, dan peringatan bila workshopnya tidak aktif.
- `frontend/src/views/penilaian/AspectSettingsDialog.test.js`: 5 tes baru ditambahkan ke berkas yang ada (tes lama tidak diubah selain pembantu `openDialog` yang menerima pengguna).
- `docs/DESIGN.md`: perilaku dialog untuk PIC workshop.

**Verifikasi:** backend `npx vitest run`: 442 lulus, 0 gagal, `npx eslint src tests`: bersih; frontend `npx vitest run`: 479 lulus, 0 gagal, `npx eslint src`: bersih, `npx vite build`: berhasil. Dengan data demo lewat salinan backend sementara di port 3011 dan Vite di port 5191 (server dev di port 3010 dan 5190 tidak disentuh): API untuk divisi@epkl.test (ASSEMBLY PART, WORKSHOP BENER) hanya mengembalikan WORKSHOP BENER; dialog di Penilaian dan sertifikat tampil tanpa tab, berjudul "Kompetensi penilaian WORKSHOP BENER", dengan penjelasan.

**Catatan:** server backend dev di port 3010 (`node --watch`) tidak memuat ulang sejak pukul 09:28, jadi belum memakai perubahan setelahnya (termasuk entri ini); perlu dimulai ulang agar tampilan di port 5190 mengikuti. Saat mengerjakan ini satu berkas tes yang sudah ada sempat tertimpa karena kesalahan, lalu dipulihkan dari git dan tes baru ditambahkan ke dalamnya; diff akhirnya hanya penambahan. Butir lain dari catatan entri di bawah (nomor 2 sampai 5) belum dikerjakan atas permintaan pengguna.

## 2026-11-14: PIC Divisi yang terikat workshop hanya mengurus workshop dan divisinya sendiri

**Ruang lingkup:** backend | frontend | docs

**Alasan:** keputusan pengguna: kebutuhan PKL diajukan per divisi dan workshop, dan PIC yang terikat workshop hanya perlu melihat dan mengurus workshopnya, supaya HRD mudah melihat perkembangan PKL satu divisi dan rolling serta perbantuan antarworkshop jelas pemiliknya. Sebelumnya akun Divisi dibatasi sampai divisi saja; workshop akun hanya mengisi otomatis form kebutuhan.

**Aturan:** akun Divisi dengan `workshop_id` hanya menjangkau data berpenempatan (divisi, workshop) miliknya; akun tanpa workshop tetap mengurus seluruh divisi; HRD dan admin tidak berubah. Rekaman tanpa workshop (kebutuhan "Semua workshop", peserta tanpa workshop) hanya dijangkau PIC tingkat divisi dan HRD.

**Perubahan:**

- `backend/src/utils/unit-scope.js`: baru, `unitWhere`, `inUnit`, dan `unitPicsWhere`: satu sumber aturan.
- `backend/src/middleware/auth.js`: `req.user` membawa `workshopId`.
- `backend/src/modules/participants/participants.service.js`, `requests/requests.service.js`, `participants/extensions.service.js` (dan repositorinya), `nurturings/nurturings.service.js`, `evaluations/evaluations.service.js`, `attendance/attendance.service.js`: daftar, detail, dan pembuatan dibatasi ke satuan kerja akun; saringan `workshopId` dari klien tidak bisa menggeser pembatasan PIC workshop. Kebutuhan baru dari PIC workshop otomatis untuk workshopnya (workshop lain ditolak, "Semua workshop" menjadi workshop akun); begitu juga saat ubah.
- Pemberitahuan (perpanjangan, nilai dikembalikan, pengingat penilaian, rolling dan perbantuan) kini ke PIC workshop terkait dan PIC tingkat divisi, bukan PIC workshop lain; pengingat penilaian dikelompokkan per divisi dan workshop.
- `backend/src/modules/placement-changes/placement-changes.service.js`: usulan dilihat dari sisi asal atau tujuan menurut penempatan; persetujuan dan penolakan langkah pertama oleh penempatan tertuju (API menambah `workshopTertujuId`); peserta yang bisa dipilih mengikuti satuan kerja; perbantuan dari PIC workshop selalu untuk workshopnya dan boleh meminta peserta dari workshop lain di divisi yang sama; tujuan harus berbeda dari penempatan sekarang untuk rolling maupun perbantuan.
- `backend/tests/workshop-scope.test.js`: baru, 15 tes (ditulis dulu, 13 gagal sebelum implementasi).
- `frontend/src/lib/placement-unit.js` (+ tes): `isTertuju`; dipakai `views/rolling/PlacementChangesView.vue` dan `PlacementChangeDetailView.vue` untuk tombol Setujui dan Tolak. `PlacementChangesView.vue`: workshop tujuan perbantuan terkunci bagi PIC workshop.
- `frontend/src/views/kebutuhan/RequestFormDialog.vue`: bagi akun terikat workshop, isian Workshop diganti keterangan tetap.
- `frontend/src/views/HomeView.vue` (+ tes): sapaan menyebut workshop, teks memakai kata "workshop Anda".
- `docs/instruksi-alur-pengeerjaan.md` dan `docs/DESIGN.md`: aturan akses, alur rolling, dan form kebutuhan.

**Verifikasi:** backend `npx vitest run`: 438 lulus, 0 gagal (39 berkas), `npx eslint src tests`: bersih; frontend `npx vitest run`: 474 lulus, 0 gagal, `npx eslint src`: bersih, `npx vite build`: berhasil. Di browser (Chromium Playwright, superadmin lalu Ganti akun, data demo): Bagus Wirawan (WORKSHOP NOBOREJO) menampilkan sapaan dan teks workshop; Akun Divisi Contoh (ASSEMBLY PART, WORKSHOP BENER) menampilkan Sedang PKL 3, Akan masuk 3, dan kebutuhan Disetujui 1, Dibuka 0, Terpenuhi 2, sesuai data di database untuk workshop itu saja (kebutuhan WORKSHOP NOBOREJO di divisi yang sama, 1 diajukan dan 1 dibuka, tidak ikut terlihat).

**Catatan (belum dikerjakan, perlu keputusan atau tahap lanjut):** (1) pengaturan Kompetensi penilaian (`/evaluations/aspects`) masih per divisi: PIC workshop bisa melihat dan mengubah aspek divisi dan workshop lain di divisinya. (2) Peserta hasil impor tanpa workshop dan kebutuhan "Semua workshop" tidak terlihat PIC workshop; hanya PIC tingkat divisi dan HRD. (3) Form dan alur rolling serta perbantuan antarworkshop belum diuji klik di browser (hanya lewat tes backend dan tes pembantu frontend). (4) HRD belum punya tampilan ringkasan perkembangan per divisi dan workshop; saringan Area workshop dan Divisi di PKL Berjalan sudah ada. (5) Perbantuan antarworkshop dalam satu divisi sebelumnya ditolak; kini diperbolehkan (keputusan perancang, bisa dibalik).

## 2026-11-14: Beranda Divisi diberi susunan yang sama dengan Beranda HRD

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: Beranda Divisi masih tiga tile sama besar dan kartu antrean bentuk lama; diminta lebih menarik dengan akun Divisi Bagus Wirawan (banyak data) sebagai contoh. Susunan mengikuti Beranda HRD, termasuk koreksi yang sudah diberikan di sana (kartu seragam, variasi dari susunan halaman).

**Perubahan:**

- `frontend/src/views/HomeView.vue`: pita Divisi menjadi Sedang PKL (disorot), Akan masuk, dan Selesai dalam 30 hari (tile Kebutuhan berjalan diganti). Jejak Tahap kebutuhan baru untuk Divisi (Draft sampai Terpenuhi, dari jumlah per status kebutuhan divisinya, dengan keterangan "N perlu revisi" di Diajukan bila ada). Tujuh antrean Divisi dipindah ke definisi data (`DIVISI_QUEUES`) dalam tiga kelompok (Perlu persetujuan Anda, Mendekati tenggat, Perlu diperbaiki atau dilengkapi), dirender dengan `v-for` yang sama dengan HRD; blok antrean Divisi tulisan tangan dihapus. Tile pita Divisi tidak lagi punya tata letak khusus di HP.
- `frontend/src/views/HomeView.test.js`: tes pita Divisi disesuaikan (tile disorot, Selesai dalam 30 hari menaut ke `tahap=segera_selesai`), tes Jejak Tahap kebutuhan Divisi, dan tes pengelompokan tujuh antrean Divisi.
- `docs/DESIGN.md`: baris dial, butir pita dan antrean Divisi, dan butir Bagian Divisi.

**Verifikasi:** `npx eslint src`: bersih; `npx vitest run`: 468 lulus, 0 gagal; `npx vite build`: berhasil. Di browser (Chromium Playwright, superadmin lalu Ganti akun ke Bagus Wirawan, data demo) pada `/beranda`: 1920px terang dan gelap, 390px, dan 1100px; tanpa luapan horizontal (390 dan 1100); angka Jejak Tahap (Draft 0, Diajukan 0 dengan 1 perlu revisi, Disetujui 1, Dibuka 2, Terpenuhi 1) cocok dengan tile lama Kebutuhan berjalan (3 = 2 dibuka + 1 disetujui). Galat konsol tidak dicatat kali ini.

**Catatan:** tema BMI dan keadaan "Semua beres" Divisi tidak diperiksa visual di browser (yang terakhir hanya lewat tes komponen). Tile Selesai dalam 30 hari bernilai 0 untuk Bagus Wirawan, jadi tampilan saat bernilai di atas 0 hanya terverifikasi lewat tes.

## 2026-11-14: Perbaikan Ganti akun yang tertinggal di Beranda admin

**Ruang lingkup:** frontend | docs

**Alasan:** laporan pengguna: setelah berganti ke akun instansi atau mahasiswa saat sedang di Beranda, layar tetap menampilkan Beranda admin (sidebar dan nama sudah berganti, isi halaman belum, termasuk antrean data HRD).

**Akar masalah:** (1) pengalih akun memanggil `router.push({ name: 'beranda' })`; bila sudah di `/beranda`, itu tidak melakukan apa-apa sehingga penjaga rute, yang biasanya mengarahkan instansi dan mahasiswa ke berandanya sendiri, tidak berjalan. (2) `HomeView` menentukan peran (`isStaff`, `isDivisi`) sekali saat dibuat, dan tidak ada yang membuatnya ulang saat akunnya berganti, jadi isi dan data akun sebelumnya bertahan. Direproduksi di browser untuk akun instansi dan mahasiswa; muat penuh `/beranda` oleh mahasiswa sudah benar menuju Lamaran saya, jadi penjaga rutenya sendiri tidak salah.

**Perubahan:**

- `frontend/src/lib/home-route.js`: baru, `homeRouteName(role)`: pemohon ke `pengajuan-saya`, mahasiswa ke `lamaran-saya`, selain itu `beranda`.
- `frontend/src/router/index.js`: pengalihan `/beranda` per peran memakai `homeRouteName` (perilaku sama, satu sumber).
- `frontend/src/components/RoleSwitcher.vue`: setelah berganti akun langsung berpindah ke `homeRouteName(peran baru)`.
- `frontend/src/App.vue`: `RouterView` diberi `key` id akun, sehingga halaman dibuat ulang saat akun berganti (HRD ke Divisi sama-sama di `/beranda`) dan tidak saat profil akun yang sama dimuat ulang.
- Tes baru: `lib/home-route.test.js`, `components/RoleSwitcher.test.js`, `App.test.js` (ditulis dulu dan terbukti gagal sebelum perbaikan).
- `docs/DESIGN.md`: catatan perilaku Ganti akun pada butir bilah atas.

**Verifikasi:** `npx eslint src`: bersih; `npx vitest run`: 465 lulus, 0 gagal; `npx vite build`: berhasil. Di browser (Chromium Playwright, superadmin@epkl.test, data demo): dari `/beranda`, berganti ke Akun Sekolah Contoh menuju `/pengajuan-saya`, ke mahasiswa menuju `/lamaran-saya`, ke Akun Divisi Contoh tetap di `/beranda` dengan isi Divisi (tanpa antrean HRD), dan kembali ke superadmin menampilkan Beranda HRD; tidak ada respons 4xx maupun galat konsol selama rangkaian itu.

**Catatan:** laporan kedua pengguna (keluar dari Beranda admin lalu masuk sebagai instansi atau mahasiswa, mendarat di Beranda dengan pesan bahwa halamannya bukan untuk mahasiswa) **belum terreproduksi**: keluar dari Beranda HRD lalu masuk sebagai Akun Sekolah Contoh benar menuju Pengajuan PKL, dan keluar setelah Ganti akun juga bersih (tanpa `redirect`, tanpa 401). Akun mahasiswa demo satu-satunya (Ferry Siagian) tidak bisa dicoba masuk karena sandinya tidak diketahui. Tidak ada perubahan untuk laporan itu sampai langkah persisnya diketahui.

## 2026-11-14: Kartu antrean ganjil di Beranda HRD melebar penuh

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: kartu Pesan keluar gagal berdiri sendiri di baris terakhir dengan sel kosong di sampingnya; dilebarkan supaya menutup sel kosong itu.

**Perubahan:**

- `frontend/src/views/HomeView.vue`: grid kartu tiap kelompok antrean HRD diberi aturan `xl:[&>:last-child:nth-child(odd)]:col-span-2`, jadi kartu ganjil di baris terakhir melebar dua kolom. Berlaku untuk semua kelompok, bukan hanya kartu gagal; kartu antrean kosong tidak dirender sehingga hitungannya selalu sesuai yang tampil.
- `docs/DESIGN.md`: aturan kartu ganjil ditambahkan pada butir tiga kelompok antrean.

**Verifikasi:** lebar kartu diukur di browser (Chromium Playwright, hrd@epkl.test, data demo, 1920px): Perlu diputuskan 788 × 4, Mendekati tenggat 788 × 2, Menunggu tindak lanjut 1600 × 1 (kartu gagal selebar penuh); tanpa luapan horizontal di 390px. `npx eslint src`, `npx vitest run`, dan `npx vite build` dijalankan setelah perubahan (hasil di bawah).

**Catatan:** aturan ini adalah CSS, jadi tidak ada tes otomatisnya (jsdom tidak menghitung tata letak); diverifikasi lewat pengukuran di browser. Ini menggantikan catatan entri sebelumnya bahwa kartu tunggal memakai setengah lebar.

## 2026-11-14: Kartu antrean Beranda HRD diseragamkan ukuran dan susunannya

**Ruang lingkup:** frontend | docs

**Alasan:** koreksi pengguna atas perombakan Beranda HRD (entri di bawah): beberapa kartu berbeda susunan dan ukuran sehingga terasa berantakan. Ada tiga bentuk kartu (berkepala warna, polos, berlencana), dua lebar kolom yang berbeda, dan kartu gagal selebar penuh.

**Perubahan:**

- `frontend/src/components/QueueCard.vue`: bentuk `plain` dan prop `variant` dihapus; diganti prop boolean `alert` yang hanya menambah bingkai `bahaya`. Semua kartu satu kepala dan satu kaki. `maxRows` tetap.
- `frontend/src/views/HomeView.vue`: 15 antrean HRD didefinisikan sebagai data (`QUEUES`, dengan `row(item)` yang menghasilkan baris dua tingkat) dan dirender dengan satu `v-for` per kelompok; tiap kelompok satu grid dua kolom setara, kartu sebaris sama tinggi. Kartu Pesan keluar gagal pindah ke kelompok Menunggu tindak lanjut supaya selebar kartu lain. Lencana "N hari lagi" diganti teks tebal `warn` di keterangan baris. Pita ringkasan, Jejak Tahap, dan beranda Divisi tidak berubah.
- `frontend/src/views/HomeView.test.js`: tes pemasangan 15 antrean dan judul kelompok yang tersembunyi bila kosong, serta tes bentuk baris (nama, keterangan, tautan).
- `docs/DESIGN.md`: butir Susunan Beranda HRD/admin, baris dial, dan baris alasan direvisi sesuai.

**Verifikasi:** `npx eslint src`: bersih; `npx vitest run`: 457 lulus, 0 gagal; `npx vite build`: berhasil. Diperiksa di browser (Chromium Playwright, hrd@epkl.test, data demo) pada `/beranda` lebar 1920px: semua kartu sama lebar dan sama tinggi sebaris; tanpa luapan horizontal pada 390px dan 1100px. Isi galat konsol tidak diperiksa ulang kali ini (satu entri; pada pemeriksaan sebelumnya hanya 401 pada `/auth/refresh` sebelum masuk).

**Catatan:** kartu tunggal di baris terakhir kelompok (mis. Pesan keluar gagal bila ia kartu ganjil) menempati setengah lebar, bukan penuh, supaya ukurannya tetap sama dengan kartu lain. Mode gelap dan tema BMI tidak diperiksa ulang setelah perubahan ini; perubahannya hanya susunan, tanpa warna baru.

## 2026-11-14: Beranda HRD dirombak agar antreannya tidak seragam

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: Beranda HRD terasa membosankan karena semua antrean berbentuk sama. Susunan diserahkan ke pertimbangan sendiri. Karena DESIGN.md menetapkan aplikasi internal di RHYTHM 1, Beranda HRD dan admin dinaikkan ke RHYTHM 2 (disetujui pengguna di sesi), dan DESIGN.md direvisi supaya sejalan.

**Perubahan:**

- `frontend/src/components/StageFlow.vue`: baru. Jejak Tahap versi hitungan: jumlah orang per tahap, penanda terisi bila ada isinya, tiap tahap menaut ke daftarnya, mendatar mulai 768px dan menurun di HP.
- `frontend/src/components/QueueCard.vue`: prop `variant` (`feature` seperti sebelumnya, `plain` tanpa latar kepala dengan jumlah dalam lencana, `alert` berbingkai `bahaya`) dan prop `maxRows` untuk membatasi baris yang tampil.
- `frontend/src/views/HomeView.vue`: untuk HRD/admin, pita ringkasan menjadi tiga tile dengan tile Pelamar perlu diproses disorot (Peserta aktif pindah ke Jejak Tahap); bagian Jejak Tahap baru; 15 antrean dikelompokkan menjadi Perlu diputuskan, Mendekati tenggat, dan Menunggu tindak lanjut dengan susunan kolom berbeda, plus kartu Pesan keluar gagal (3 baris) di antaranya. Judul kelompok tersembunyi bila semua antreannya kosong. Beranda Divisi tidak berubah.
- `frontend/src/views/HomeView.test.js`: pemilih tile dipersempit ke pita ringkasan; tes baru untuk tile yang disorot (HRD tiga tile) dan Jejak Tahap (angka, tautan, nol, gagal dimuat, tidak tampil di Divisi).
- `docs/DESIGN.md`: baris dial Beranda HRD dan admin, butir Susunan Beranda HRD/admin, daftar antrean HRD (15, termasuk nurturing), dan tiga baris alasan keputusan.

**Verifikasi:** `npx eslint src`: bersih; `npx vitest run`: 455 lulus, 0 gagal; `npx vite build`: berhasil. Diperiksa di browser (Chromium Playwright, masuk sebagai hrd@epkl.test, data demo) pada `/beranda`: 1920px (terang dan gelap) dan 390px, tanpa luapan horizontal (scrollWidth 390 = clientWidth 390); kelompok yang kosong (Menunggu tindak lanjut, Perpanjangan) tidak tampil; satu-satunya galat konsol adalah 401 pada `/auth/refresh` sebelum masuk.

**Catatan:** tema BMI belum diperiksa secara visual; semua warna memakai token yang sudah teruji kontrasnya, tetapi tile yang disorot memakai `nav-aktif`, yang di BMI bernilai sama dengan `nav-panel`, jadi di BMI sorotannya hanya datang dari ukuran dan bingkai. Pengujian klik per tautan dilakukan lewat tes komponen, bukan diklik satu per satu di browser.

## 2026-11-13: Kontak di detail peserta dipecah menjadi Email dan HP

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: baris Kontak di kartu Data diri dan rekening (detail peserta) sulit dibaca. Email dan nomor HP digabung dalam satu kalimat dengan koma dan `break-all`, sehingga email panjang mendorong nomor HP patah di tengah angka ("08984" lalu "004302").

**Perubahan:**

- `frontend/src/views/peserta/ParticipantDetailView.vue`: baris Kontak diganti tiga baris label–nilai: Email (`wrap-anywhere`), HP (`whitespace-nowrap`, angka tabular), dan HP wali (hanya bila terisi, sebelumnya "Wali: ..." di bawah kontak). Isian kosong menampilkan "Belum diisi" seperti baris lain.
- `docs/DESIGN.md`: catatan aturan tampilan kontak di detail peserta.

**Verifikasi:** `npx eslint` pada berkas yang diubah: bersih; `npm run build`: berhasil. Diperiksa di browser (Chromium Playwright, masuk sebagai HRD) pada `/peserta/114` di lebar 1600px dan 390px: Email dan HP tampil di baris masing-masing tanpa patah di tengah nomor. Baris HP wali tidak terlihat langsung karena peserta ini tidak punya nomor wali; logikanya diperiksa dari kode.

**Catatan:** tidak ada tes komponen untuk halaman detail peserta, jadi tampilan hanya diverifikasi lewat browser.

## 2026-11-13: Pemanggil API absensi DBIS di sisi E-PKL (mode api)

**Ruang lingkup:** backend | docs

**Alasan:** hasil diskusi dengan developer DBIS: E-PKL merumuskan dan membangun lebih dulu permintaan data absensi peserta PKL, DBIS membuat endpoint-nya belakangan. Permintaan pengguna: bangun pemanggilnya di E-PKL untuk mengambil absensi anak PKL.

**Perubahan:**

- `backend/src/modules/dbis/dbis.client.js`: baru. Klien `GET {DBIS_BASE_URL}/pkl/attendance` (kodePeserta, from, to; header `X-API-Key`), waktu tunggu 15 detik, paling banyak 5 permintaan bersamaan, jawaban divalidasi dan dipetakan ke bentuk `getActivity` (baris di luar rentang dibuang, `leaves` dan `scores` opsional).
- `backend/src/modules/dbis/dbis.adapter.js`: `getActivity` mode `api` memakai klien tersebut; metode lain di mode `api` tetap belum tersedia.
- `backend/src/config/env.js`: `DBIS_MODE=api` mewajibkan `DBIS_BASE_URL` dan `DBIS_API_KEY`.
- `backend/.env.example`: keterangan mode api.
- `backend/tests/dbis-client.test.js`: baru, 13 tes (permintaan dan pemetaan, jawaban rusak, galat HTTP, DBIS mati, konfigurasi kosong, batas permintaan bersamaan).
- `docs/api.md`, `docs/instruksi-alur-pengeerjaan.md`: bentuk permintaan dan jawaban API DBIS untuk absensi.

**Verifikasi:** `npx vitest run` di backend: 38 berkas, 423 tes lulus. `npx eslint` pada modul dbis, env.js, dan tes baru: bersih. Belum dicoba ke DBIS asli karena endpoint-nya belum ada; semua pengujian memakai fetch tiruan.

**Catatan:**
- Bentuk permintaan dan jawaban adalah usulan E-PKL, perlu disepakati dengan developer DBIS. Pemetaan ada di satu berkas (`dbis.client.js`), jadi penyesuaian murah.
- Mode `api` belum bisa dipakai penuh: `createOrUpdateAccount`, `sendNotification`, `getAccountStatus`, dan `verifyEmployee` masih melempar galat di mode itu, sehingga pencatatan kehadiran pembekalan akan gagal. Selama itu mode `api` baru layak untuk uji absensi.
- Rekap absensi memanggil DBIS satu kali per peserta; endpoint massal perlu diminta ke DBIS bila lambat.

## 2026-11-13: Dua data Universitas Negeri Semarang digabung (database dev)

**Ruang lingkup:** docs (perubahan data di database dev, bukan isi repo)

**Alasan:** permintaan pengguna. Di saringan sekolah muncul "UNIVERSITAS NEGERI SEMARANG" dan "Universitas Negri Semarang". Keduanya berasal dari impor sheet 9 Nov 2026 dan berbeda ejaan ("Negri"), bukan hanya huruf besar kecil, sehingga pencocokan nama tidak menyatukannya. Pengguna meminta penggabungan dua data ini saja; instansi yang mendaftar sendiri memakai nama dari sumber data, jadi fitur gabung sekolah tidak dibuat.

**Perubahan:**

- Database dev, satu transaksi:
  - 4 peserta dipindah dari sekolah id 36 ke id 28.
  - Sekolah id 28 dinamai "Universitas Negeri Semarang".
  - Sekolah id 36 dihapus lunak (`deleted_at`).
  - Satu baris audit log `schools`/`gabung` mencatat nama lama, tujuan, dan jumlah peserta.
- Sebelum diubah, pemeriksaan semua foreign key ke `schools` menunjukkan hanya `participants` yang merujuk kedua data (1 dan 4 peserta); pengajuan, MOU, proposal, chat, surat, dan akun tidak ada.

**Verifikasi:** sekolah id 28 kini punya 5 peserta, sekolah id 36 terhapus tanpa peserta. Cadangan database sebelum perubahan dibuat dengan `pg_dump -Fc` di folder scratchpad sesi.

**Catatan:**
- Impor sheet ke server produksi nanti akan membentuk pasangan yang sama bila sheet belum dibetulkan; betulkan ejaan di sheet sebelum impor, atau gabungkan lagi dengan cara yang sama.
- "Universitas Diponegoro" (id 10) masih berisi kota "kdsflakdsjfdskj" dari data uji 7 Nov 2026.

## 2026-11-13: Data Diri PKL bisa diunduh sekaligus dalam satu sheet

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: tombol unduh di Data Diri PKL hanya per bagian (uang saku, BPJS, dan lainnya), padahal kadang semua data perlu diunduh sekaligus. Pengguna memilih satu sheet berisi semua kolom, dan unduhan per bagian tetap dibutuhkan.

**Perubahan:**

- `backend/src/modules/participants/participants.schema.js`, `participants.controller.js`: `GET /participants/export?kategori=semua` mengunduh semua kolom data diri (kolom Master Data) dalam sheet "Semua data", berkas `data-diri-pkl-semua-…xlsx`.
- `frontend/src/views/peserta/ParticipantsView.vue`:
  - Di Data Diri PKL, tombol unduh bagian menyebut bagiannya (mis. Unduh BPJS).
  - Ditambah tombol Unduh semua data. Keduanya mengikuti saringan yang aktif dan berbagi lebar di HP.
  - PKL Berjalan tidak berubah.
- Tes: `backend/tests/participants-export.test.js`, `frontend/src/views/peserta/ParticipantsView.test.js`.
- `docs/api.md`, `docs/DESIGN.md`, `docs/openapi.json`.

**Verifikasi:**
- Backend `npx vitest run`: 410 lulus, 0 gagal. `npx eslint src tests` bersih.
- Frontend `npx vitest run`: 450 lulus, 0 gagal. `npx eslint src` bersih.
- Belum dicoba di browser; pengguna akan memeriksanya.

## 2026-11-13: Login karyawan lewat DBIS dan Pemetaan jabatan ke role (adapter mock)

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna, dengan contoh sistem E-PROC yang sudah login lewat DBIS: karyawan masuk dengan akun DBIS, divisinya ikut dari DBIS, dan role E-PKL diatur lewat pemetaan jabatan serta pengaturan per akun. Pengguna meminta saran itu dikerjakan sekarang. API DBIS belum terdokumentasi, jadi dikerjakan lewat adapter dengan mode mock.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261113130000_login_dbis_pemetaan_jabatan/migration.sql`:
  - `users.dbis_id`, `jabatan`, `role_manual` (bawaan true; akun staf yang sudah ada tetap manual).
  - `divisions.dbis_id`, `workshops.dbis_id`.
  - Tabel baru `job_mappings`.
- `backend/src/modules/dbis/dbis.adapter.js`, `dbis.mock-employees.js` (baru): kontrak `verifyEmployee` dan `supportsLogin`, dengan 6 karyawan contoh DTECH/BMI untuk mode mock. Mode manual dan api belum menampilkan login karyawan.
- `backend/src/config/env.js`, `backend/.env.example`: `DBIS_MOCK_PASSWORD` (bawaan `SEED_DEV_PASSWORD`, kosong di production).
- `backend/src/modules/employees/employees.service.js`, `employees.routes.js` (baru):
  - Login karyawan: jabatan tercatat, akun dibuat atau diperbarui, dan divisi/workshop PIC Divisi dicocokkan lewat id DBIS lalu nama, atau dibuat bila belum ada.
  - CRUD `/job-mappings`, dengan penerapan langsung ke akun karyawan dan pencabutan sesinya.
- `backend/src/modules/auth/auth.controller.js`, `auth.schema.js`, `auth.service.js`:
  - Isian tanpa "@" diarahkan ke login DBIS.
  - `GET /auth/options` memuat `dbis`.
  - `issueSession` diekspor.
- `backend/src/modules/users/*`: daftar memuat `dbisId`, `jabatan`, `roleManual`. Mengubah role karyawan membuatnya manual, dan `ikutiJabatan` mengembalikannya ke pemetaan.
- `backend/src/routes.js`, `backend/vitest.config.js` (mode mock dan kata sandi karyawan untuk test).
- `frontend/src/views/admin/JobMappingsView.vue` (baru), `api/job-mappings.js`, `router/index.js`, `lib/navigation.js`, `lib/status.js`: halaman Pemetaan jabatan untuk superadmin.
- `frontend/src/views/public/LoginView.vue`: label "Email atau username karyawan" bila login DBIS tersedia.
- `frontend/src/views/admin/UsersView.vue`: keterangan karyawan DBIS dan tombol Ikuti Pemetaan jabatan.
- Tes:
  - `backend/tests/employees.test.js` (6 tes baru).
  - `auth.test.js` (login tanpa "@" kini username).
  - `google-auth.test.js` (`/auth/options` memuat `dbis`).
  - `frontend/src/views/admin/JobMappingsView.test.js` (baru).
- `docs/instruksi-alur-pengeerjaan.md` (bagian 4), `docs/api.md`, `docs/DESIGN.md`, `docs/keamanan.md`, `docs/openapi.json`.

**Verifikasi:**
- Backend `npx vitest run`: 409 lulus dan 1 gagal (`google-auth.test.js`, karena opsi login kini memuat `dbis`). Setelah ekspektasinya diperbarui, file itu 6 lulus. `npx eslint src tests prisma` bersih.
- Frontend `npx vitest run`: 450 lulus, 0 gagal. `npx eslint src` bersih.
- Migration diterapkan ke database dev, dan `prisma migrate diff` terhadap schema kosong.
- Belum dicoba di browser.

**Catatan:**
- **[ASUMSI]** bentuk data karyawan DBIS (dbisId, username, nama, email, jabatan, kode perusahaan, divisi dan workshop beserta id) menunggu dokumentasi API dari tim E-PROC; saat itu hanya `verifyEmployee` mode api yang perlu diisi.
- Belum ada pemetaan jabatan di database dev; superadmin perlu memetakan "Staff HRD" dan "Supervisor Produksi"/"Kepala Divisi" dulu untuk mencoba karyawan contoh.
- Karyawan contoh (username `maya.hrd`, `budi.welding`, `rina.design`, `agus.cnc`, `sari.hrd`, `dedi.casting`) memakai kata sandi `SEED_DEV_PASSWORD` di `.env` dev.

## 2026-11-13: Kontak HRD sesi pembekalan dipisah menjadi nama dan nomor

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: isian Kontak HRD di form Buat sesi pembekalan seharusnya dua kolom, nama dan kontak.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261113120000_kontak_pembekalan_terpisah/migration.sql`: `kontak_hrd` diganti `kontak_nama` dan `kontak_nomor`.
  - Isian lama dipisah otomatis: deretan angka pertama yang mirip nomor telepon menjadi nomor, sisanya menjadi nama ("HRD" bila kosong).
  - Di database dev, 6 sesi menjadi "Maya Lestari (HRD)" dan "0812-3456-7801", dan 1 sesi menjadi "HRD" dan "08123456789".
- `backend/src/modules/orientations/orientations.schema.js`, `orientations.service.js`: validasi nama dan nomor kontak; undangan, perubahan jadwal, dan pembatalan menulis kontak "nama, nomor".
- `backend/prisma/seed-demo.js`: sesi demo memakai dua isian.
- `frontend/src/views/pembekalan/OrientationFormDialog.vue`: Nama kontak HRD dan Nomor HP kontak berdampingan mulai 768px.
- `frontend/src/views/pembekalan/OrientationDetailView.vue`: nomor kontak menjadi tautan telepon.
- Tes: `backend/tests/orientations.test.js` (validasi kontak), `frontend/src/views/pembekalan/OrientationFormDialog.test.js`.
- `docs/api.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/openapi.json`.

**Verifikasi:**
- Backend `npx vitest run`: 404 lulus, 0 gagal. `npx eslint src tests prisma` bersih.
- Frontend `npx vitest run`: 447 lulus, 0 gagal. `npx eslint src` bersih.
- Migration diterapkan ke database dev, dan `prisma migrate diff` terhadap schema kosong.
- Belum dicoba di browser.

**Catatan:** jadwal nurturing juga punya satu isian Kontak HRD gabungan; belum diubah karena permintaannya untuk pembekalan.

## 2026-11-13: Minta lengkapi data diri lewat WhatsApp atau email, termasuk untuk peserta yang sudah berjalan

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: banyak peserta, terutama hasil impor sheet, yang data dirinya belum lengkap. HRD ingin satu tombol yang mengirim tautan pembaruan data diri ke WhatsApp atau email peserta. Keputusan pengguna: isian lama boleh diubah peserta, kirim massal ditunda, dan satu tombol untuk semua status yang masih berjalan.

**Perubahan:**

- `backend/src/modules/participants/participants.service.js`:
  - `sendDataLink` mengirim ke email (WhatsApp ikut), atau langsung ke WhatsApp bila hanya ada nomor HP, lalu mengembalikan `{ url, email, whatsapp }`.
  - `requestDataLink` menggantikan `resendDataLink` untuk status Menunggu Data sampai Aktif, dan tercatat di audit `minta_data_diri`.
  - Form data diri terbuka untuk status itu juga, dengan `mode` `pembaruan`.
  - Form kini menerima NIK (tersimpan terenkripsi; kosong berarti tidak diubah) dan NISN/NIM.
  - Surat pernyataan kertas yang tercatat di sheet tidak lagi membuat tautan tetap berlaku.
- `participants.controller.js`, `participants.routes.js`, `participants.schema.js`: pesan hasil menyebut tujuan kiriman; isian `nik` dan `nisnNim` opsional.
- `backend/src/modules/notifications/templates/pembaruan-data-diri.txt` (baru): menyebut isian yang masih kosong.
- `frontend/src/views/peserta/ParticipantDetailView.vue`, `frontend/src/api/participants.js`: tombol Minta lengkapi data, dan dialog Tautan data diri berisi tujuan kiriman serta tombol Salin tautan.
- `frontend/src/views/public/DataFormView.vue`:
  - Kalimat pembuka untuk mode pembaruan.
  - Isian NISN atau NIM dan NIK.
  - Keterangan bila belum ada email.
- Tes:
  - `backend/tests/imported-participants.test.js` (3 tes baru: WhatsApp saja, tanpa kontak dan PKL berakhir, form pembaruan).
  - `participants.test.js` (setelah Data Lengkap kini mode pembaruan).
  - `notification-templates.test.js`.
  - `frontend/src/views/public/DataFormView.test.js` (baru).
- `docs/instruksi-alur-pengeerjaan.md`, `docs/api.md`, `docs/DESIGN.md`, `docs/openapi.json`.

**Verifikasi:**
- Backend `npx vitest run`: 404 lulus, 0 gagal. `npx eslint src tests` bersih.
- Frontend `npx vitest run`: 447 lulus, 0 gagal. `npx eslint src` bersih.
- Belum dicoba di browser, dan belum ada pesan WhatsApp sungguhan yang dikirim.

**Catatan:**
- Di database dev, dari 141 peserta impor yang masih berjalan, 56 punya nomor HP, 14 punya email, dan 85 tanpa kontak sama sekali. Untuk yang tanpa kontak, HRD memakai Salin tautan.
- Belum ada pemberitahuan ke HRD saat peserta mengirim pembaruan, sama seperti pengisian pertama; perubahannya terlihat di Riwayat perubahan.
- Kirim massal ditunda sesuai keputusan pengguna.

## 2026-11-13: Akun instansi perlu persetujuan untuk bergabung; sekolah dan jurusan bersama hanya diubah superadmin

**Ruang lingkup:** backend | frontend | docs

**Alasan:** keputusan pengguna atas dua temuan audit keamanan yang menunggu keputusan, mengikuti saran.

- Akun Google mana pun bisa menautkan diri ke instansi yang sudah ada lalu melihat semua data siswanya.
- HRD satu perusahaan bisa mengubah sekolah dan jurusan yang juga dipakai perusahaan lain.

Penyempurnaan dari saran: akun pertama hanya langsung aktif bila instansinya belum punya data. Banyak sekolah hasil impor sheet sudah punya peserta tanpa akun instansi.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261113110000_persetujuan_akun_instansi/migration.sql`: kolom `users.school_verified_at` dan `school_verified_by`. Akun instansi yang sudah tertaut sebelumnya diisi sebagai sudah disetujui.
- `backend/src/middleware/auth.js`, `backend/src/utils/institution.js`: akun instansi yang menunggu tidak membawa `schoolId` (memakai `pendingSchoolId`). `requireInstitution`/`verifiedInstitution` menjawab 403 `INSTITUTION_PENDING`.
- `backend/src/modules/institutions/institutions.service.js`, `institutions.routes.js`:
  - Penentuan disetujui atau menunggu saat menautkan instansi.
  - Email ke penyetuju.
  - Daftar akun, setujui, dan tolak.
  - Data induk sekolah hanya dilengkapi untuk instansi tanpa akun disetujui maupun data.
- `backend/src/modules/schools/schools.routes.js`: `GET /schools/:id/accounts` dan setujui/tolak untuk HRD.
- `backend/src/modules/applications/applications.service.js`, `applications.repository.js`: akun yang menunggu bisa mengirim pengajuan dan hanya melihat kirimannya sendiri.
- `backend/src/modules/student-monitoring/student-monitoring.routes.js`, `messages/messages.service.js`, `schools/mou.service.js`, `students/students.service.js`: data bersama instansi tertutup untuk akun yang menunggu.
- `backend/src/modules/users/users.repository.js`: profil memuat `institutionPending`.
- `backend/src/modules/notifications/templates/akun-instansi-*.txt` (4 template), `notifications.templates.js`: email minta bergabung, perlu persetujuan HRD, disetujui, dan ditolak.
- `backend/src/utils/shared-data.js`, `schools/schools.service.js`, `schools.controller.js`, `references/references.service.js`, `references.controller.js`: sekolah atau jurusan yang dipakai perusahaan lain hanya diubah superadmin (403 `SHARED_DATA`).
- `frontend/src/components/InstitutionAccountsSection.vue` (baru), `views/instansi/InstitutionView.vue`, `views/admin/SchoolDetailView.vue`:
  - Peringatan Menunggu persetujuan.
  - Kartu Akun instansi dengan tombol Setujui dan Tolak, di Identitas instansi dan detail sekolah.
- `frontend/src/lib/navigation.js`, `router/index.js`, `lib/use-chat-notifications.js`, `api/my.js`, `api/schools.js`, `lib/status.js`: menu Monitoring siswa dan Chat HRD disembunyikan untuk akun yang menunggu, rute dialihkan, dan penanda chat tidak berjalan.
- Tes: `backend/tests/institutions.test.js` (3 tes baru), `companies.test.js` (2 tes baru), `helpers.js` (akun instansi uji dengan instansi dianggap disetujui), `frontend/src/components/InstitutionAccountsSection.test.js`, `lib/navigation.test.js`.
- `docs/instruksi-alur-pengeerjaan.md` (peran `pemohon`), `docs/api.md`, `docs/DESIGN.md`, `docs/keamanan.md`, `docs/openapi.json`.

**Verifikasi:**
- Backend `npx vitest run`: 401 lulus, 0 gagal. `npx eslint src tests` bersih.
- Frontend `npx vitest run`: 445 lulus, 0 gagal. `npx eslint src` bersih.
- Migration diterapkan ke database dev, dan `prisma migrate diff` terhadap schema kosong.
- Belum dicoba di browser.

**Catatan:**
- Akun instansi yang sudah disetujui belum bisa mengeluarkan rekan yang sudah keluar dari instansinya; superadmin menonaktifkan akunnya di menu Pengguna.
- Panduan pendaftaran (`docs/panduan`) belum menyebut langkah persetujuan.
- Server ngrok perlu `prisma migrate deploy`.

## 2026-11-13: Audit keamanan sebelum rilis: celah akses data diperbaiki, riwayat Git dipindai, Dependabot dipasang

**Ruang lingkup:** backend | docs | infra

**Alasan:** persiapan rilis. Pengguna memilih tiga butir dari daftar pengamanan: audit akses data dan isi respons untuk fitur sesudah review Fase 8, pemindaian rahasia di riwayat Git, dan pemindaian dependency otomatis.

**Perubahan:**

- `backend/src/modules/schools/mou.service.js`, `mou-proposals.service.js`: berkas MOU dan proposal wajib unggahan akun itu sendiri dengan kategori yang sesuai. Sebelumnya HRD bisa menempelkan id berkas siapa pun lalu mengunduhnya.
- `backend/src/modules/messages/messages.service.js`, `messages.events.js`: hitungan chat belum dibaca HRD disaring per perusahaan, dan kanal SSE staf dipisah per perusahaan.
- `backend/src/modules/schools/schools.repository.js`, `schools.service.js`: ringkasan dan saringan MOU sekolah hanya memakai MOU perusahaan aktif.
- `backend/src/modules/participants/participants.repository.js`, `applications/applications.service.js`, `applications/applicants.service.js`:
  - Cek siswa yang pernah dikembalikan pada pengajuan instansi hanya mencocokkan email di instansi yang sama.
  - Pesan ke HRD tidak lagi menyebut kode peserta.
  - Surat pengajuan diperiksa sebelum isian siswa.
- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261113100000_log_dbis_per_perusahaan/migration.sql`, `backend/src/config/prisma.js`: log sinkronisasi DBIS punya `company_id` dan disaring per perusahaan.
- `backend/src/modules/evaluations/evaluations.service.js`, `nurturings/nurturings.service.js`: Divisi tidak lagi menerima email dan NISN peserta.
- `backend/src/modules/participants/extensions.service.js`: Divisi hanya bisa menolak perpanjangan yang masih `diajukan`.
- `backend/src/modules/audit/audit.service.js`, `users/users.service.js`: audit log perubahan akun memakai perusahaan akun itu.
- `backend/src/middleware/rate-limit.js` beserta route files, applications, students, institutions, dan messages: batas per akun untuk akun instansi dan mahasiswa (pengajuan, lamaran, unggah berkas, identitas atau profil, chat).
- `.github/dependabot.yml`: pembaruan minor dan patch npm setiap Senin ke `fondasi`. `package.json`: skrip `audit:prod`.
- Tes: `backend/tests/companies.test.js` (6 tes baru), `students.test.js`, `mou.test.js`, `proposals.test.js`, `helpers.js` (`createFile` menerima pengunggah).
- `docs/keamanan.md`: bagian "Audit sebelum rilis (2026-11-13)" berisi temuan, hasil pemindaian rahasia, dependency, dan hal yang menunggu keputusan. `docs/openapi.json` dibuat ulang.

**Verifikasi:**
- Backend `npx vitest run`: 396 lulus, 0 gagal. `npx eslint src tests` bersih. Frontend tidak berubah.
- Migration diterapkan ke database dev, dan `prisma migrate diff` terhadap schema kosong.
- Pemindaian rahasia: 95 commit di semua branch, tanpa temuan.
- `npm run audit:prod`: 5 temuan lama yang sudah diterima.

**Catatan:**
- Tiga temuan menunggu keputusan pengguna dan belum diubah:
  - Akun mana pun bisa menautkan diri ke instansi yang sudah ada lalu melihat datanya (tingkat tinggi).
  - Isian akun luar mengisi data induk sekolah.
  - HRD bisa mengubah sekolah dan jurusan yang dipakai bersama kedua perusahaan.
- Dependabot alerts perlu dinyalakan manual di pengaturan repositori GitHub.
- Server ngrok perlu `prisma migrate deploy`.

## 2026-11-13: Chat instansi otomatis ditangani saat dibuka HRD

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: chat instansi seharusnya otomatis ditandai ditangani begitu dibuka, tanpa harus menekan tombol Tandai ditangani.

**Perubahan:**

- `backend/src/modules/messages/messages.service.js`: `get` membuat chat `menunggu_hrd` menjadi `ditangani` bila dibuka akun HRD (`handledAt`, `handledBy`, audit `dibuka_hrd`). Penulisannya bersyarat pesan terakhir yang sama, supaya pesan instansi yang masuk tepat saat chat dibuka tetap menunggu. Perubahan status dan tanda baca diumumkan sekali. Admin yang membuka tidak dihitung. `markHandled` dihapus.
- `backend/src/modules/messages/messages.routes.js`: `POST /institution-messages/:id/handled` dihapus.
- `frontend/src/views/pesan/MessageThreadView.vue`, `frontend/src/api/messages.js`: tombol Tandai ditangani dihapus. Catatan di bawah pesan menjadi "Dibaca oleh <nama> pada <waktu>" dan kini juga tampil di chat instansi (dengan "(HRD)" di belakang nama), supaya instansi tahu pesannya sudah dibaca walau belum dibalas.
- `backend/tests/messages.test.js`, `frontend/src/views/pesan/MessageThreadView.test.js`: tes disesuaikan, ditambah cek admin tidak menandai, audit hanya sekali, dan catatan dibaca di sisi instansi.
- `docs/openapi.json` dibuat ulang. `docs/instruksi-alur-pengeerjaan.md` (tabel `message_threads` dan aturan chat HRD), `docs/api.md`, `docs/DESIGN.md`: aturan baru.

**Verifikasi:**
- Backend `npx vitest run`: 390 lulus, 0 gagal. `npx eslint src tests` bersih.
- Frontend `npx vitest run`: 442 lulus, 0 gagal. `npx eslint src` bersih.
- Belum dicoba di browser.

**Catatan:** saringan "Perlu dibalas" kini praktis berarti chat yang belum dibuka HRD sejak pesan instansi terakhir. Chat yang ditandai manual sebelum perubahan ini juga tampil dengan kalimat "Dibaca oleh".

## 2026-11-13: Draft surat bisa dicetak ulang dari data terbaru

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pertanyaan pengguna: bagaimana mengedit surat yang masih Draft (contoh surat pengembalian Salsabila) bila isinya tidak pas. Sebelumnya draft tidak bisa diubah sama sekali, karena PDF dicetak sekali saat surat dibuat. Pengguna memilih saran cetak ulang dari data terbaru, bukan form edit isian.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261113090000_cetak_ulang_surat/migration.sql`: kolom `letters.request_id` (kuota sumber surat permohonan), kosong untuk surat lama.
- `backend/src/modules/letters/letters.service.js`: pembuatan PDF dipisah ke `renderFile`. Isian surat disusun lewat `permohonanData`, `keteranganData`, dan `endLetterData`. Ditambah `reprint`: hanya Draft, nomor dan tanggal tetap, `version` bertambah, PDF lama dihapus, audit log `reprint`. Surat permohonan baru menyimpan `requestId`.
- `backend/src/modules/letters/letters.routes.js`: `POST /letters/:id/reprint` (admin, hrd).
- `backend/src/modules/participants/participants.service.js`: isian surat pengembalian dan pemberhentian memakai `letters.endLetterData`.
- `frontend/src/api/letters.js`, `frontend/src/views/surat/LettersView.vue`, `frontend/src/views/peserta/ParticipantDetailView.vue`: tombol **Cetak ulang** di surat Draft.
- `backend/tests/letters-reprint.test.js`, `frontend/src/views/surat/LettersView.test.js`: tes cetak ulang.
- `docs/openapi.json` dibuat ulang. `docs/instruksi-alur-pengeerjaan.md` (5.6), `docs/api.md`, `docs/DESIGN.md`: aturan cetak ulang.

**Verifikasi:**
- Backend `npx vitest run`: 389 lulus, 1 gagal (`openapi.test.js`, karena `openapi.json` belum dibuat ulang). Setelah `npm run docs:openapi`, `openapi.test.js` 5 lulus. `npx eslint src tests` bersih.
- Frontend `npx vitest run`: 441 lulus, 0 gagal. `npx eslint src` bersih.
- Migration diterapkan ke database dev (`prisma migrate deploy`), dan `prisma migrate diff` terhadap schema kosong.
- Belum dicoba di browser, karena server aplikasi tidak berjalan di mesin ini.

**Catatan:** server yang dipakai lewat ngrok perlu `prisma migrate deploy` dan dijalankan ulang. Surat permohonan yang dibuat sebelum perubahan ini tidak bisa dicetak ulang (di database dev hanya 1 yang masih Draft), karena kuotanya tidak tercatat (409 `REPRINT_UNAVAILABLE`). Isi kalimat surat tetap dari template di kode; yang berubah hanya data yang dimasukkan.

## 2026-11-13: Siswa yang dikembalikan tidak bisa mendaftar atau melamar lagi

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pertanyaan klien setelah uji coba: mahasiswa yang hasil nurturing-nya Dikembalikan, apakah masih bisa mendaftar lagi atau akunnya dikunci. Jawaban pengguna: instansinya masih boleh mendaftarkan siswa, tetapi siswa atas nama tersebut tidak boleh.

**Perubahan:**

- `backend/src/modules/participants/participants.repository.js`: `findBlockingReturns` mencari peserta berstatus `dikembalikan` di perusahaan mana pun lewat akun mahasiswa, NISN/NIM di instansi yang sama, atau email. Jenis ditarik instansi dikecualikan (dibaca dari audit log status). Ditambah `returnMatches` dan `findBlockingReturnForStudent`.
- `backend/src/modules/applications/applications.service.js`: pengajuan instansi menolak siswa yang pernah dikembalikan, per baris siswa ("Siswa ini pernah dikembalikan dari PKL (kode) dan tidak bisa didaftarkan lagi.").
- `backend/src/modules/students/students.service.js`: lamaran mahasiswa yang pernah dikembalikan ditolak 409 `PARTICIPATION_RETURNED`.
- `backend/src/modules/applications/applicants.service.js`: HRD tidak bisa menerima pengajuan yang masuk sebelum siswanya dikembalikan (409 `PARTICIPATION_RETURNED`).
- `backend/src/modules/auth/auth.service.js`: profil akun mahasiswa memuat `pklDikembalikan`.
- `frontend/src/lib/navigation.js`, `frontend/src/router/index.js`: menu Cari lowongan disembunyikan dan halaman lowongan dialihkan ke Lamaran saya bila `pklDikembalikan`.
- `frontend/src/views/mahasiswa/StudentApplicationsView.vue`: tombol Cari lowongan disembunyikan, keterangan "Tidak bisa melamar lagi" tampil, dan profil dimuat ulang saat ada lamaran yang pesertanya baru dikembalikan.
- `frontend/src/lib/student-lock.js`: `PARTICIPATION_RETURNED` masuk `LOCK_ERRORS`, jadi dialog lamaran memuat ulang profil saat galat ini muncul.
- `backend/tests/students.test.js`, `frontend/src/lib/navigation.test.js`: tes kunci lamaran, pengajuan kampus (NIM dan email), pengecualian ditarik instansi, penerimaan HRD, dan menu.
- `docs/instruksi-alur-pengeerjaan.md` (bagian 7.3), `docs/api.md`: aturan dan kode galat baru.

**Verifikasi:**
- Backend `npx vitest run`: 386 lulus, 0 gagal. `npx eslint src tests` bersih.
- Frontend `npx vitest run`: 440 lulus, 0 gagal (sebelum tes navigasi tambahan; `navigation.test.js` sesudahnya 9 lulus). `npx eslint src` bersih.
- Belum dicoba di browser.

**Catatan:** akun mahasiswa tidak dinonaktifkan, supaya riwayat lamarannya tetap bisa dilihat. Peserta impor tanpa NISN/NIM dan email tidak bisa dikenali. Nama saja tidak dipakai untuk mencocokkan karena nama yang sama bisa milik siswa lain. Pengajuan lain siswa itu yang masih diseleksi tidak ditolak otomatis; HRD menolaknya sendiri.

## 2026-11-12: Data demo dan seeder demo dikembalikan

**Ruang lingkup:** backend | docs

**Alasan:** permintaan pengguna: data demo ternyata masih dibutuhkan untuk demo dan uji alur, karena data asli tidak boleh dirusak, misalnya untuk mencoba mengembalikan satu peserta. Pengguna meminta data demo yang lengkap dibuat lagi. Entri sebelumnya ("Seeder hanya mengisi data awal; peserta demo dihapus dari database dev") dibatalkan.

**Perubahan:**

- `backend/prisma/seed-demo.js`, `backend/prisma/seed.js`, `backend/.env.example`, `README.md`: dikembalikan seperti commit 495f6ba. Seeder kembali membuat akun, divisi, jurusan, dan sekolah contoh di luar produksi, serta data demo lengkap bila `SEED_DEMO_DATA=true`.
- Database dev (bukan isi repo):
  - Dipulihkan dari cadangan sebelum penghapusan (`pg_restore --clean --single-transaction`). Sejak cadangan dibuat tidak ada perubahan lain, jadi tidak ada pekerjaan yang hilang. Keadaan sesudah penghapusan juga dicadangkan dulu.
  - Hasilnya kembali 159 peserta (17 demo), 15 pengajuan, dan 111 berkas.
- Berkas di `storage/`: 72 berkas yang terhapus dibuat ulang di path yang sama, lalu `size` dan `sha256` di tabel `files` diperbarui.
  - 23 surat (17 balasan, 3 keterangan PKL, 2 perpanjangan, 1 pengembalian) dicetak ulang dari template dengan nomor, tanggal, data peserta, dan kop perusahaan yang sama.
  - 49 dokumen contoh dibuat ulang seperti buatan seed demo ("Berkas contoh untuk …").

**Verifikasi:**
- Semua 111 baris `files` punya berkas di disk.
- Contoh surat balasan dan pengembalian hasil cetak ulang diperiksa sebagai gambar.
- Di aplikasi (superadmin contoh), saringan Balasan menampilkan 18 surat dan Lihat PDF membuka surat (HTTP 200, `application/pdf`).
- `npx eslint prisma` bersih.

**Catatan:** isi surat hasil cetak ulang mengikuti template dan data peserta saat ini. Untuk peserta yang diperpanjang, tanggal selesai di surat balasan diambil dari tanggal selesai sebelum perpanjangan pertama.

## 2026-11-12: Seeder hanya mengisi data awal; peserta demo dihapus dari database dev

**Ruang lingkup:** backend | docs

**Alasan:** permintaan pengguna: sistem mulai dicoba dengan data asli, jadi data peserta dari seeder dihapus dan seeder lain dirapikan. Setelah klarifikasi, yang dihapus dari database hanya peserta demo seeder beserta datanya. Akun seed, data uji pengguna, 141 peserta hasil impor sheet, kebutuhan, MOU, sekolah, dan chat tetap ada.

**Perubahan:**

- `backend/prisma/seed-demo.js`: dihapus.
- `backend/prisma/seed.js`: hanya mengisi pengaturan dan akun admin (`SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD`). Divisi, jurusan, sekolah, akun contoh, dan pemanggilan data demo dihapus.
- `backend/.env.example`: `SEED_DEV_PASSWORD` dan `SEED_DEMO_DATA` dihapus.
- `README.md`: bagian akun seed dan Data demo diganti penjelasan seed data awal, impor sheet, dan Ganti akun.
- `docs/DESIGN.md`: deskripsi divisi di beranda publik tidak lagi disebut berasal dari seed.
- Database dev (bukan isi repo; dicadangkan lebih dulu dengan `pg_dump -Fc` ke folder sementara sesi):
  - Dihapus 17 peserta demo (email `.test`) beserta 13 pengajuan contoh, 24 pelamar, 21 interview, 23 surat dan pengirimannya, 4 perpanjangan, 1 rolling, 36 dokumen, 14 kehadiran pembekalan, dan 72 berkas (baris `files` dan berkasnya di `storage/`).
  - Audit log, antrean notifikasi, token, dan log DBIS yang merujuk data itu ikut dihapus.
  - Sisa 142 peserta (141 hasil impor dan 1 data uji pengguna), 2 pengajuan uji, dan 19 akun.

**Verifikasi:** penghapusan dijalankan lebih dulu sebagai transaksi yang dibatalkan untuk memeriksa jumlahnya, lalu dijalankan sungguhan. Tidak ada peserta `.test` tersisa. `npm run prisma:seed` berjalan di database dev tanpa menimpa nilai yang ada. Backend `npx vitest run`: 35 file, 383 test lulus; `npx eslint` bersih. `GET /api/v1/health` 200.

**Catatan:**
- Akun seed `.test` (HRD, Divisi, sekolah, superadmin demo) masih ada di database dev atas pilihan pengguna dan perlu dihapus sebelum produksi. Seeder tidak akan membuatnya lagi.
- Sekolah, kebutuhan, MOU, dan sesi pembekalan contoh juga masih ada, karena pengguna memilih hanya data peserta yang dihapus.

## 2026-11-12: Monitoring siswa instansi menampilkan siswa yang berhenti lebih awal

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: Monitoring siswa milik instansi harus menampilkan riwayat semua siswa yang pernah PKL, termasuk yang dikeluarkan. Setiap siswa juga harus jelas statusnya: masih PKL, sudah selesai, atau berhenti karena pelanggaran. Sebelumnya hanya status Aktif dan Selesai yang tampil, jadi siswa yang Dikembalikan atau Mengundurkan diri hilang dari halaman instansi.

**Perubahan:**

- `backend/src/modules/student-monitoring/student-monitoring.service.js`:
  - Siswa `dikembalikan` dan `mengundurkan_diri` ikut tampil.
  - Daftar dikelompokkan `aktif`, `selesai`, `berhenti`, dan `semua`, dengan jumlah per kelompok.
  - Setiap siswa yang berhenti membawa `berakhir` (tanggal menurut zona perusahaan, jenis pengembalian, kategori pelanggaran) dari audit log status terakhir, tanpa alasan bebas.
  - Detail siswa yang berhenti bisa dibuka.
- `backend/src/modules/student-monitoring/student-monitoring.schema.js`: `status` menerima `berhenti` dan `semua`.
- `backend/src/modules/attendance/attendance.service.js`: `participantActivity` menerima `until`, supaya bulan dan hari ke- tidak melewati tanggal berhenti.
- `frontend/src/lib/status.js`: `endingLabel` dan `endingLine`.
- `frontend/src/views/instansi/StudentsMonitoringView.vue`:
  - Tab Sedang PKL, Selesai, Berhenti, Semua.
  - Lencana status di kartu.
  - Siswa yang berhenti mendapat batang `bahaya` sampai hari berhenti dan baris cara berhenti beserta tanggalnya.
- `frontend/src/views/instansi/StudentActivityView.vue`: kepala detail menyebut cara dan tanggal berhenti serta hari ke- terakhir.
- `docs/openapi.json`: dibuat ulang.
- Test: `backend/tests/student-monitoring.test.js`, `frontend/src/views/instansi/StudentsMonitoringView.test.js`, `frontend/src/views/instansi/StudentActivityView.test.js`.
- `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`: aturan baru.

**Verifikasi:**
- Backend `npx vitest run`: 35 file, 383 test lulus (OpenAPI dibuat ulang). Frontend `npx vitest run`: 62 file, 440 test lulus. `npx eslint` bersih.
- Di browser dengan akun instansi contoh (`sekolah@epkl.test`), tab Berhenti menampilkan siswa yang mengundurkan diri ("Berhenti 2 Nov 2026"), dan tab Semua menampilkan 4 siswa dengan lencana statusnya.
- Detail siswa itu menampilkan baris berhenti dan "Hari ke-41 dari 181", dan pilihan bulannya berhenti di November.

## 2026-11-12: Surat pengembalian dan pemberhentian menyebut jenis pelanggaran yang benar

**Ruang lingkup:** backend | frontend | docs

**Alasan:** laporan pengguna: nurturing seorang peserta berkategori Kedisiplinan, tetapi surat pengembaliannya menulis pelanggaran absensi. Template klien memang menulis kalimat tetap "mengenai pelanggaran absensi", dan template pemberhentian selalu mencetak paragraf catatan absensi. Ternyata pula isian "Pelanggaran yang ditulis di surat" yang ditambahkan pada entri sebelumnya tidak pernah tercetak, karena tabel surat hanya berisi NAMA dan DIVISI. Pengguna memilih:
- kata pelanggaran mengikuti kategori;
- isian tambahan dihapus;
- paragraf absensi pemberhentian hanya untuk kategori absensi.

**Perubahan:**

- `backend/src/config/letter-templates.js`:
  - `pengembalian_pelanggaran` menulis "mengenai pelanggaran {absensi | kedisiplinan | sikap dan etika | keselamatan kerja (K3)} yang dilakukan oleh siswa". Kategori Lainnya tanpa kata tambahan, dan surat tanpa kategori tetap "absensi".
  - `pemberhentian` mencetak kalimat catatan absensi hanya untuk kategori absensi atau tanpa kategori.
  - Ditambah `PELANGGARAN_KATEGORI`.
- `backend/src/modules/participants/participants.schema.js`, `participants.service.js`: Akhiri PKL menerima `kategori`, wajib untuk jenis `pelanggaran` dan `dikeluarkan` ("Pilih jenis pelanggaran."). Kategori diteruskan ke data surat dan dicatat di audit `newValue`.
- `backend/src/modules/nurturings/nurturings.schema.js`, `nurturings.service.js`: isian `pelanggaran` dihapus. Hasil Dikembalikan dan susulan hasil lama memakai kategori laporan untuk surat dan catatan HRD sebagai alasan di audit.
- `frontend/src/lib/status.js`: `violationSentence(kategori)`, kalimat surat yang sama dengan template backend.
- `frontend/src/views/nurturing/NurturingDetailView.vue`: isian Pelanggaran yang ditulis di surat dihapus. Peringatan Dikembalikan menyebut kalimat surat sesuai kategori.
- `frontend/src/views/peserta/ParticipantDetailView.vue`: dialog Akhiri PKL menampilkan select Jenis pelanggaran untuk Dikembalikan karena pelanggaran dan Dikeluarkan, dengan petunjuk kalimat suratnya. Isian teks untuk Dikeluarkan berganti label menjadi Pelanggaran yang ditulis di surat, supaya tidak sama dengan select.
- `docs/openapi.json`: dibuat ulang.
- Test: `backend/tests/settings-audit.test.js` (kalimat per kategori dan paragraf absensi), `backend/tests/monitoring.test.js` (kategori wajib di Akhiri PKL), `backend/tests/nurturing.test.js`, `frontend/src/views/nurturing/NurturingDetailView.test.js`.
- `docs/instruksi-alur-pengeerjaan.md` (7.7 butir 3), `docs/DESIGN.md`: aturan baru.

**Verifikasi:**
- Backend `npx vitest run`: 35 file, 382 test lulus. Frontend `npx vitest run`: 62 file, 438 test lulus. `npx eslint` bersih.
- Di browser (superadmin contoh), dialog Akhiri PKL dibuka lalu ditutup tanpa menyimpan. Memilih Dikembalikan karena pelanggaran dengan Kedisiplinan menampilkan petunjuk "mengenai pelanggaran kedisiplinan yang dilakukan oleh siswa". Memilih Dikeluarkan menampilkan petunjuk paragraf absensi.

**Catatan:** surat pengembalian peserta contoh yang sudah dibuat sebelum perubahan ini, dan sudah berstatus Terkirim, tetap menulis "absensi". Surat yang sudah jadi tidak dibuat ulang.

## 2026-11-12: Saringan jenis surat di halaman Surat selalu terlihat

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: di halaman Surat semua surat tampil bercampur, dan pembagiannya tersembunyi di dropdown "Semua asal surat", jadi tidak jelas surat mana masuk kelompok mana. Pengguna memilih saringan jenis surat yang selalu terlihat, tanpa menambah keterangan penerima per baris.

**Perubahan:**

- `frontend/src/views/surat/LettersView.vue`:
  - Dropdown asal surat di toolbar diganti deretan tombol pilih (`chipItem`, `aria-pressed`) di bawah toolbar: Semua jenis, Balasan, Perpanjangan, Pengembalian, Pengembalian (pelanggaran), Pemberhentian, Keterangan PKL, dan Permohonan, masing-masing dengan jumlahnya. Labelnya sama dengan judul baris surat.
  - Mulai 768px tombolnya turun baris, di HP digeser ke samping.
  - Chip filter aktif "Asal: …" di toolbar dihapus karena tombol yang aktif sudah menunjukkannya.
- `frontend/src/views/surat/LettersView.test.js`: test tombol jenis, jumlah, dan saringan menggantikan test dropdown.
- `docs/DESIGN.md`: aturan Asal surat diperbarui.

**Verifikasi:** `npx vitest run` frontend 62 file, 438 test lulus; `npx eslint src` bersih. Di browser (superadmin contoh): pada 1920×963 semua tombol muat satu baris dan menekan Pengembalian (pelanggaran) menyisakan satu surat. Pada 390×844 deretan tombol digeser ke samping tanpa membuat halaman melebar.

## 2026-11-12: Hasil nurturing Dikembalikan langsung mengakhiri PKL

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: memilih hasil nurturing "Dikembalikan ke instansi" harus langsung mengakhiri PKL peserta, tanpa HRD membuka detail peserta lalu menekan Akhiri PKL. Ini mengubah dokumen acuan 7.7 butir 3. Pengguna memilih dua hal: alasan di surat berasal dari isian baru yang terisi kronologi, dan hasil Dikembalikan lama yang pesertanya masih berjalan ikut diakhiri.

**Perubahan:**

- `backend/src/modules/participants/participants.service.js`: logika Akhiri PKL dipisah menjadi `endInTx` (transaksi pemanggil) dan `canEnd`, supaya bisa dipakai nurturing; `endParticipation` memakai fungsi yang sama.
- `backend/src/modules/nurturings/nurturings.schema.js`: `completeBody` menerima `pelanggaran`, wajib minimal 5 karakter bila hasil `dikembalikan`.
- `backend/src/modules/nurturings/nurturings.service.js`:
  - `complete` dengan hasil `dikembalikan` mengakhiri PKL dalam transaksi yang sama: status `dikembalikan`, jenis `pelanggaran`, dan draft surat `pengembalian_pelanggaran` berisi pelanggaran itu. Peserta yang sudah berhenti tidak diubah.
  - `endReturnedParticipants` untuk hasil lama: alasannya catatan HRD, pelakunya pencatat hasil.
- `backend/src/jobs/index.js`: `endReturnedParticipants` dijalankan sekali saat server menyala (`STARTUP_ONLY`) dan tidak dijadwalkan harian.
- `frontend/src/views/nurturing/NurturingDetailView.vue`:
  - Bila Dikembalikan dipilih, dialog Catat hasil menampilkan isian Pelanggaran yang ditulis di surat (terisi kronologi), peringatan bahwa PKL diakhiri, dan tombol `danger` Simpan dan akhiri PKL.
  - Toast dan kartu Tindak lanjut menyebut PKL diakhiri, dengan tautan ke menu Surat.
- `docs/openapi.json`: dibuat ulang (`npm run docs:openapi`).
- `backend/tests/nurturing.test.js`, `frontend/src/views/nurturing/NurturingDetailView.test.js`: test hasil Dikembalikan, validasi pelanggaran, hasil lain, dan susulan hasil lama.
- `docs/instruksi-alur-pengeerjaan.md` (7.7 butir 3), `docs/DESIGN.md`: aturan baru.

**Verifikasi:**
- Backend `npx vitest run`: 35 file, 382 test lulus (`openapi.test.js` lulus setelah `docs:openapi`). Frontend `npx vitest run`: 62 file, 439 test lulus. `npx eslint` bersih.
- Di dev, server yang restart menjalankan susulan: peserta contoh dengan nurturing Dikembalikan lama berubah menjadi Dikembalikan, dan draft surat `pengembalian_pelanggaran` terbuat. Detail nurturing di browser menampilkan "PKL peserta diakhiri dengan status Dikembalikan" dan tautan ke menu Surat.

**Catatan:** dialog Catat hasil dengan pilihan Dikembalikan hanya diuji lewat test komponen, karena di data dev tidak ada nurturing berstatus Dijadwalkan.

## 2026-11-12: Kartu Nurturing di Monitoring siswa menjelaskan bahwa hanya hasil yang tampil

**Ruang lingkup:** frontend | docs

**Alasan:** laporan pengguna: nurturing seorang siswa sudah dijadwalkan, tetapi tidak muncul di halaman instansi. Perilaku ini sesuai dokumen acuan (7.7 butir 5: instansi hanya melihat nurturing yang selesai), dan pengguna memilih mempertahankannya tanpa pemberitahuan ke instansi. Masalahnya ada di kalimat kosong kartu, yang membuat instansi mengira belum ada nurturing sama sekali.

**Perubahan:**

- `frontend/src/views/instansi/StudentActivityView.vue`: kalimat kosong kartu Nurturing menjadi "Belum ada hasil nurturing untuk siswa ini. Yang tampil di sini hanya nurturing yang sudah selesai: tanggal panggilan, kategori, hasil, dan catatan HRD."
- `frontend/src/views/instansi/StudentActivityView.test.js`: kalimat baru.
- `docs/instruksi-alur-pengeerjaan.md`: 7.7 butir 5 mencatat konfirmasi pengguna bahwa panggilan yang masih dijadwalkan tidak ditampilkan dan instansi tidak diberi tahu.

**Verifikasi:** `npx vitest run src/views/instansi/StudentActivityView.test.js` 31 test lulus; `npx eslint src/views/instansi` bersih.

## 2026-11-12: Rolling dan perbantuan tercatat di Keterangan PKL Berjalan; job harian disusulkan saat server menyala

**Ruang lingkup:** backend | frontend | docs

**Alasan:** laporan pengguna: rolling Mega Oktaviani sudah disetujui, tetapi kolom Keterangan di PKL Berjalan kosong. Ada dua penyebab. Pertama, Keterangan hanya diisi tangan oleh HRD, sedangkan rolling dan perbantuan tidak pernah mencatatnya. Kedua, rolling itu berlaku 12 Nov 2026, tetapi job harian penerapan rolling (pukul 00.15) tidak berjalan karena server baru menyala pagi hari. Akibatnya penempatannya pun belum pindah.

**Perubahan:**

- `backend/src/modules/placement-changes/placement-changes.service.js`:
  - Rolling yang diterapkan menambah baris "Rolling dari {divisi, workshop asal} mulai {tanggal}" ke Keterangan peserta, dan baris ini ikut tercatat di audit `update_penempatan`.
  - Perbantuan yang disetujui HRD menambah baris "Perbantuan ke {divisi, workshop tujuan} {mulai} sampai {selesai}" dengan audit baru `perbantuan`.
  - `appendNote`: catatan HRD yang ada tetap di depan dan catatan baru masuk di baris berikutnya. Bila gabungannya melewati 500 karakter, hanya catatan baru yang disimpan (nilai lama ada di audit log).
- `backend/src/jobs/index.js`: job harian yang aman diulang (`participant-status`, `mou-expire`, `rolling-apply`) dijalankan sekali saat server menyala (`catchUpDailyJobs`), supaya yang terlewat karena server mati pada jam jadwalnya tidak menunggu sampai besok. Pengingat email tidak ikut.
- `backend/prisma/migrations/20261112110000_keterangan_rolling_perbantuan/migration.sql`: mengisi Keterangan untuk rolling yang sudah diterapkan dan perbantuan yang sudah disetujui sebelum perubahan ini, dengan format yang sama. Baris yang sudah tertulis dilewati.
- `frontend/src/views/peserta/ParticipantDetailView.vue`: label riwayat "Perbantuan disetujui". Baris perubahan dalam satu catatan riwayat diurutkan menurut daftar label, bukan urutan kunci jsonb, jadi Divisi dan Workshop tampil sebelum Keterangan.
- `backend/tests/placement-changes.test.js`: keterangan rolling (langsung dan terjadwal, dengan catatan HRD yang sudah ada), perbantuan, `appendNote`, dan susulan job saat server menyala.
- `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`: keterangan otomatis.

**Verifikasi:**
- Backend `npx vitest run`: 35 file, 380 test lulus. Frontend `npx vitest run`: 62 file, 438 test lulus. `npx eslint` frontend dan backend bersih.
- `npx prisma migrate deploy` di database dev.
- Di browser (superadmin contoh): Mega Oktaviani kini di Integrator Electrical, WORKSHOP NOBOREJO, dengan Keterangan "Rolling dari INVENTORY PF, WORKSHOP BENER mulai 12 Nov 2026". Riwayatnya menampilkan Divisi, Workshop, lalu Keterangan.

**Catatan:**
- Saat pengujian di dev, server sempat restart dan menerapkan rolling lebih dulu, lalu versi pertama migration menambah baris yang sama sekali lagi. Migration diperbaiki agar melewati baris yang sudah ada. Keterangan di dev dikembalikan ke satu baris dan migration diterapkan ulang (belum pernah di-push).
- Pengisian lewat migration tidak menulis audit log.

## 2026-11-12: Riwayat perubahan di detail peserta ringkas dan dilipat

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: di detail peserta PKL Berjalan, kartu Riwayat perubahan di kolom kanan terlalu panjang. Kolom kanan memanjang jauh melewati kolom kiri, dan tiap catatan mengulang judulnya ("Status diubah" lalu "status: … menjadi …"), jadi rinciannya tidak rapi.

**Perubahan:**

- `frontend/src/views/peserta/ParticipantDetailView.vue`:
  - Riwayat tampil sebagai garis waktu (titik dan garis penyambung).
  - Perubahan ditulis "lama → baru", dan nama kolom tidak diulang bila judulnya sudah menyebut (Status diubah, Status akun DBIS diubah).
  - Alasan berwarna lebih lembut.
  - Hanya empat catatan terbaru yang tampil; sisanya lewat tombol Tampilkan n riwayat lebih lama atau Sembunyikan riwayat lama, dan lipatan kembali tertutup saat berpindah peserta.
- `docs/DESIGN.md`: bullet baru Riwayat perubahan di detail peserta.

**Verifikasi:** `npx eslint src` bersih; `npx vitest run` frontend 62 file, 438 test lulus (detail peserta belum punya test komponen). Di browser (superadmin contoh, 1920×963, peserta dengan 7 catatan riwayat): tinggi kartu riwayat turun dari 765px menjadi 544px saat terlipat. Tombol membuka dan menutup 3 catatan lama, dan garis waktu tersambung.

## 2026-11-12: Isian Peserta rolling dan nurturing bisa diketik, hasil muncul setelah huruf pertama

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: isian Peserta di dialog Ajukan rolling atau perbantuan bisa diketik, tidak perlu memilih dari dropdown, dan daftar tidak langsung tampil semua saat isian ditekan, tetapi baru muncul begitu huruf pertama diketik. Perilaku yang sama berlaku untuk isian Peserta nurturing yang sebelumnya sudah bisa diketik.

**Perubahan:**

- `frontend/src/components/FilterCombobox.vue`: prop baru `typeToSearch`. Pada mode ini isian berikon cari tanpa panah dropdown, dan daftar tidak terbuka saat isian ditekan atau saat panah bawah ditekan sebelum ada ketikan. Daftar terbuka saat huruf pertama diketik dan tertutup lagi bila ketikan dikosongkan. Pencarian di semua `FilterCombobox` kini mencocokkan setiap kata dengan urutan bebas.
- `frontend/src/views/rolling/PlacementChangesView.vue`: isian Peserta memakai `FilterCombobox` (`type-to-search`, placeholder "Ketik nama atau kode peserta"), menggantikan `<select>`. Penempatan peserta tampil sebagai keterangan di kanan tiap hasil. Setelah dipilih, penempatan dan periode PKL tertulis di bawah isian.
- `frontend/src/views/nurturing/NurturingsView.vue`: isian Peserta Laporkan pelanggaran memakai `type-to-search`.
- `backend/src/modules/nurturings/nurturings.service.js`: pencarian kandidat nurturing mencocokkan setiap kata ke nama atau kode peserta (AND per kata), bukan seluruh ketikan sebagai satu frasa.
- `frontend/src/components/FilterCombobox.test.js`, `frontend/src/views/nurturing/NurturingsView.test.js`, `backend/tests/nurturing.test.js`: test mode ketik dulu dan pencarian per kata.
- `docs/DESIGN.md`: bagian `FilterCombobox` ditambah mode ketik dulu.

**Verifikasi:** backend `npx vitest run` 35 file, 377 test lulus; frontend `npx vitest run` 62 file, 438 test lulus; `npx eslint` frontend dan backend bersih. Di browser (akun superadmin contoh, 1920×963): menekan isian Peserta rolling tidak membuka daftar; ketik "a" langsung menampilkan 50 pilihan, "akh" menyisakan satu peserta, dan Enter memilihnya dengan penempatan serta periode di bawah isian. Dialog ditutup tanpa menyimpan.

**Catatan:** kandidat rolling dimuat sekali dari server lalu disaring di browser, sedangkan kandidat nurturing dicari di server (paling banyak 50 hasil).

## 2026-11-12: Persyaratan peserta memakai isian per butir seperti tugas dan yang dipelajari

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: isian Persyaratan peserta di form kebutuhan harus sama bentuknya dengan Tugas dan Yang akan dipelajari, dan formulir tetap muat tanpa digulir.

**Perubahan:**

- `frontend/src/views/kebutuhan/RequestFormDialog.vue`: Persyaratan peserta memakai `ListItemsInput` (noun "Persyaratan", contoh "Misalnya Siswa kelas XI atau semester 5"), tetap opsional. Teks bantuan di bawahnya dihapus karena contohnya sudah di kotak pertama.
- `frontend/src/views/kebutuhan/RequestDetailView.vue`: persyaratan di detail kebutuhan tampil sebagai daftar berpoin; isian persyaratan di dialog buka kuota HRD ikut memakai `ListItemsInput`.
- `frontend/src/views/public/QuotaDetailView.vue`: Persyaratan peserta di detail lowongan publik tampil sebagai daftar berpoin, sama dengan Yang akan dikerjakan.
- `frontend/src/components/ListItemsInput.vue`: mulai 1024px baris isian dan tombol hapusnya 36px (di bawahnya tetap 44px), supaya tiga daftar di dialog kebutuhan muat.
- `frontend/src/views/public/QuotaDetailView.test.js`: memeriksa persyaratan tampil per butir.
- `docs/DESIGN.md`: bullet form kebutuhan Divisi diperbarui.

**Verifikasi:** `npx vitest run` frontend 62 file, 436 test lulus; `npx eslint src` bersih. Di browser (akun Divisi contoh, 1920×963): formulir kosong 716px dan setelah diisi 2 persyaratan, 3 tugas, dan 3 keterampilan tetap 716px, muat tanpa gulir (wadah 793px). Di 1366×680 masih perlu gulir (764 dari 510px). Formulir ditutup tanpa menyimpan.

**Catatan:** data lama tidak berubah: persyaratan tetap teks satu butir per baris, jadi persyaratan lama yang berupa satu paragraf tampil sebagai satu butir.

## 2026-11-12: Form kebutuhan PKL: tugas dan yang dipelajari seragam dan wajib, muat tanpa digulir

**Ruang lingkup:** backend | frontend | docs

**Alasan:** koreksi pengguna atas entri sebelumnya: isian Tugas dan Yang akan dipelajari harus sama bentuknya, Yang akan dipelajari wajib seperti Tugas, dan formulir harus muat tanpa digulir seperti keputusan 2026-11-10.

**Perubahan:**

- `backend/src/modules/requests/requests.service.js`, `requests.schema.js`: pengajuan ke HRD ditolak bila `kompetensi` kosong (`Tulis keterampilan yang akan dipelajari.`), sama seperti `tugas`. Draft tetap boleh kosong.
- `frontend/src/views/kebutuhan/RequestFormDialog.vue`: Yang akan dipelajari memakai `ListItemsInput` seperti Tugas, tidak lagi opsional. Tata letak: kiri Penempatan dan kebutuhan (Jenis kebutuhan dan Peserta yang dicari menjadi tombol pilih dengan keterangan satu baris, Jumlah dengan Usulan batas dan dua tanggal dalam kisi dua kolom, Alasan kebutuhan pindah ke kiri), kanan Isi lowongan (Jurusan, Persyaratan, Tugas, Yang akan dipelajari); textarea 2 baris, teks bantuan diringkas, Salin dari REQ-… menjadi tautan di baris judul Tugas.
- `frontend/src/components/ListItemsInput.vue`: prop `placeholder` untuk contoh isi di kotak pertama. `frontend/src/components/TagInput.vue` dari entri sebelumnya dihapus (tidak dipakai lagi), begitu pula test-nya.
- Test: `backend/tests/requests.test.js` (kompetensi wajib), data uji `students.test.js` dan `orientations.test.js` diberi kompetensi. `docs/DESIGN.md`: aturan form kebutuhan.

**Verifikasi:** backend `npx vitest run`: 377 lulus, `npx eslint .` bersih. Frontend `npx vitest run`: 436 lulus, `npx eslint src` bersih. Diukur di browser sebagai akun Divisi contoh pada 1920×963: tinggi isi dialog 764px kosong dan 788px setelah Salin (tiga tugas dan tiga keterampilan), sama dengan tinggi wadahnya sehingga tidak ada gulir; pada 1366×680 masih perlu gulir. Formulir ditutup tanpa disimpan.

## 2026-11-12: Isian tugas dan kompetensi kebutuhan PKL mengikuti bentuk tampilannya

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: isian Tugas selama PKL dan Yang akan dipelajari di form Ajukan kebutuhan PKL berupa kotak teks bebas, padahal hasilnya tampil sebagai daftar berpoin dan label. Pengguna memilih tugas per kotak, kompetensi sebagai label, dan tombol salin dari pengajuan sebelumnya.

**Perubahan:**

- `frontend/src/components/ListItemsInput.vue` (baru): satu kotak per butir; Enter menambah kotak, Backspace pada kotak kosong menghapusnya, tombol hapus per kotak dan Tambah. Nilai tetap teks satu butir per baris.
- `frontend/src/components/TagInput.vue` (baru): ketik lalu Enter atau koma menjadi label; tanpa duplikat; Backspace pada isian kosong menghapus label terakhir; ketikan tersimpan saat isian ditinggalkan.
- `frontend/src/views/kebutuhan/RequestFormDialog.vue`: Tugas selama PKL memakai `ListItemsInput`, Yang akan dipelajari memakai `TagInput`, petunjuk diperbarui. Selama keduanya kosong, tombol **Salin dari REQ-…** mengisi tugas dan kompetensi dari pengajuan terakhir divisi untuk workshop yang sama (dari `GET /requests`, tanpa perubahan backend).
- `frontend/src/components/ListItemsInput.test.js` (baru): test kedua komponen. `docs/DESIGN.md`: aturan isian form kebutuhan.

**Verifikasi:** frontend `npx vitest run`: 438 lulus (62 berkas), `npx eslint src` bersih. Dicoba di browser sebagai akun Divisi contoh: Salin dari REQ-2026-0016 mengisi tiga tugas dan tiga label, Enter menambah kotak tugas, keterampilan baru menjadi label; formulir ditutup tanpa disimpan.

## 2026-11-12: Kaki halaman publik berisi kontak HRD, lebih ringkas di HP

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: kaki halaman publik di HP terlalu besar; diisi kontak dan saran lain yang berguna.

**Perubahan:**

- `backend/src/modules/public/public.service.js`, `public.routes.js`: `GET /public/contact` (tanpa login) mengembalikan kontak HRD dari pengaturan `hrd_contact`; detail lowongan memakai fungsi yang sama (`hrdContact`).
- `frontend/src/api/public.js`: `getHrdContact`.
- `frontend/src/layouts/SiteLayout.vue`: kaki halaman berisi kolom Hubungi HRD (email dan telepon yang bisa diketuk) dan baris catatan "Pendaftaran PKL tidak dipungut biaya apa pun." Di bawah 768px daftar Informasi dan Akun disembunyikan (sudah ada di bilah bawah dan menu) dan logo lebih kecil tanpa tagline. Mulai 768px empat kolom.
- Test: `requests.test.js` (`/public/contact`), `openapi.test.js` (endpoint publik baru). `docs/openapi.json`, `docs/api.md`, `docs/DESIGN.md`.

**Verifikasi:** backend test terkait lulus (`requests`, `openapi`), `npx eslint .` bersih. Frontend `npx vitest run`: 434 lulus, `npx eslint src` bersih. Diperiksa di browser: kaki halaman di 412px tanpa daftar tautan dan tanpa gulir ke samping; di 1280px empat kolom dengan kontak.

**Catatan:** kontak yang tampil mengikuti pengaturan `hrd_contact` di server; di database dev isinya masih contoh (`hrd@epkl.test`, `021-5550-1234`).

## 2026-11-12: Halaman publik di HP dirampingkan

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: di HP semua isi versi desktop ikut tampil sehingga halaman publik terlalu padat. Pengguna memilih usulan perampingan; tampilan mulai 768px dan halaman di dalam aplikasi tidak berubah. Ketentuan selama PKL di beranda tetap seperti sebelumnya (tidak dipilih).

**Perubahan:**

- `frontend/src/views/public/PublicHomeView.vue`: di bawah 768px panel Segera ditutup di hero dan bagian Divisi dan kegiatan PKL tidak tampil; Siapa yang bisa mendaftar cukup dua butir inti per jalur; Alur pendaftaran hanya pelaku dan judul langkah.
- `frontend/src/layouts/SiteLayout.vue`: tautan Divisi di menu laci dan kaki halaman tidak tampil di bawah 768px (`hideOnPhone`).
- `frontend/src/views/public/QuotasView.vue`: halaman Lowongan publik di HP memakai daftar ringkas `QuotaList` dan jumlah hasil hanya di bilah pencarian; tab Lowongan di dalam aplikasi tetap memakai kartu.
- `frontend/src/views/public/QuotaDetailView.vue`: khusus halaman publik, pita fakta di bawah 640px menjadi baris rapat (label kiri, nilai kanan, tanpa meter kursi), dan kartu Waktu kerja dan shift serta Dokumen setelah diterima dilipat di bawah 768px; mulai 768px dan di dalam aplikasi selalu terbuka.
- `docs/DESIGN.md`: aturan HP beranda publik, detail lowongan, dan halaman Lowongan.

**Verifikasi:** frontend `npx vitest run`: 434 lulus, `npx eslint src` bersih. Diperiksa di browser pada 390px: tinggi beranda 7.180 menjadi 5.220px, Lowongan 4.725 menjadi 2.738px, detail lowongan 3.960 menjadi 3.426px, tanpa gulir ke samping; kartu Selama PKL terbuka saat diketuk. Pada 1280px kartu Selama PKL tetap terbuka setelah judulnya diklik dan tanpa ikon panah; pada 800px dan 1280px panel Segera ditutup dan bagian Divisi tetap tampil.

## 2026-11-12: Pesan penolakan hanya berisi pemberitahuan dan alasan

**Ruang lingkup:** backend | docs

**Alasan:** permintaan klien: kalimat terakhir pesan penolakan ("Anda tetap bisa mendaftar…") dihapus, sehingga pesan hanya berisi penolakan beserta alasannya. Berlaku untuk email dan WhatsApp, karena keduanya memakai templat yang sama.

**Perubahan:**

- `backend/src/modules/notifications/templates/hasil-ditolak.txt`: isian `{{lanjut}}` (ajakan melamar lowongan lain untuk mahasiswa, atau menghubungi sekolah untuk siswa) dihapus.
- `backend/src/modules/notifications/templates/hasil-ditolak-instansi.txt`: kalimat "Instansi Anda tetap bisa mendaftarkan siswa ke lowongan lain yang dibuka" beserta tautannya dihapus.
- `backend/src/modules/applications/applicants.service.js`: data `lanjut` dan `url` untuk kedua templat dihapus.
- Test: `selection.test.js` dan `students.test.js` memastikan pesan memuat alasan dan tidak memuat ajakan ke lowongan lain; `notification-templates.test.js` tanpa isian `lanjut`.
- `docs/panduan/pendaftaran-pkl.html` dan PDF-nya: tabel hasil seleksi Jalur A tidak lagi menyebut kalimat itu sebagai isi email sekolah; keterangan bahwa siswa tetap bisa didaftarkan ke lowongan lain dipindah ke bawah tabel.

**Verifikasi:** backend `npx vitest run`: 377 lulus (35 berkas), `npx eslint .` bersih. PDF panduan dicetak ulang (21 halaman).

**Catatan:** pesan yang sudah terkirim sebelumnya (seperti contoh di WhatsApp klien yang masih memakai teks lama "portal kuota PKL") tidak berubah.

## 2026-11-12: Panduan pendaftaran PKL mencakup jalur mandiri mahasiswa

**Ruang lingkup:** docs

**Alasan:** pengguna menanyakan pendaftaran yang dilakukan sendiri oleh siswa dan meminta jalur itu disatukan dalam PDF yang sama, dengan penanda jelas antara pendaftaran lewat instansi dan pendaftaran mandiri oleh mahasiswa. Di aplikasi, siswa SMK/SMA tidak bisa mendaftar sendiri; hanya mahasiswa aktif yang bisa melamar sendiri.

**Perubahan:**

- `docs/panduan/Panduan-Pendaftaran-PKL.pdf` (21 halaman) dan sumbernya `docs/panduan/pendaftaran-pkl.html` menggantikan `Panduan-Pendaftaran-PKL-Sekolah-dan-Kampus.pdf` dan `pendaftaran-instansi.html` dari entri sebelumnya (keduanya dihapus, belum pernah di-commit). Sampul berisi pilihan Jalur A (lewat instansi, biru) dan Jalur B (mandiri oleh mahasiswa, hijau) serta catatan bahwa siswa SMK/SMA didaftarkan sekolahnya. Setiap jalur punya halaman pembatas dengan alur singkat, dan setiap langkah berlabel jalur (A1 sampai A10, B1 sampai B7). Bagian akhir untuk kedua jalur: arti status, email per jalur, MOU per jalur, dan bantuan.
- Jalur B memuat: pilih lowongan untuk mahasiswa, masuk dan pilih Mahasiswa, profil mahasiswa, Lamar magang (surat pengantar kampus, jenis magang, periode, motivasi), Lamaran saya dan aturan satu lamaran dalam satu waktu, interview dan hasil, data diri sampai Siap Mulai (surat pernyataan tidak wajib), dan sertifikat di Lamaran saya.
- `docs/panduan/gambar/`: enam tangkapan layar baru (15 sampai 20). Halaman mahasiswa dirender dengan sesi dan data tiruan di browser (intersep `/auth/refresh`, `/my/mahasiswa/*`, `/majors`; endpoint publik diteruskan tanpa token), karena satu-satunya akun mahasiswa di database dev adalah akun pribadi pengguna. Dialog Lamar magang diisi lalu ditutup tanpa dikirim; tidak ada data yang ditulis ke database.

**Verifikasi:** isi Jalur B dicocokkan dengan teks halaman dan kode (`StudentProfileView.vue`, `StudentApplicationDialog.vue`, `StudentApplicationsView.vue`, `lib/student-lock.js`, `lib/navigation.js`, `students.service.js`, templat `bukti-lamaran`, penerima email di `applicants.service.js`, label sasaran di `QuotaDetailView.vue`). PDF dicetak ulang dan semua halamannya diperiksa sebagai gambar.

**Catatan:** alamat situs E-PKL untuk publik masih belum dicantumkan. Cara cetak ulang sama dengan entri sebelumnya, dengan berkas sumber `docs/panduan/pendaftaran-pkl.html`.

## 2026-11-12: Panduan pendaftaran PKL untuk instansi (PDF) dan teks MOU yang sudah tidak berlaku

**Ruang lingkup:** docs | frontend

**Alasan:** review klien butir 10 ("Flow pendaftaran instansi untuk melakukan pengajuan PKL", PDF untuk dibagikan ke instansi). Pengguna meminta satu PDF berbahasa sederhana dari halaman publik sampai pendaftaran selesai, disusun dari aplikasi dan kode, bukan hanya dokumen acuan.

**Perubahan:**

- `docs/panduan/Panduan-Pendaftaran-PKL-Sekolah-dan-Kampus.pdf` (baru, 15 halaman A4): sampul dengan alur singkat 10 tahap, persiapan, sepuluh langkah bergambar (halaman lowongan, pilih lowongan, masuk dengan Google dan pilih jenis akun, identitas instansi, daftarkan siswa, setelah terkirim, seleksi dan interview, hasil seleksi, data diri siswa, data lengkap sampai Siap Mulai), arti status, daftar email, cara melengkapi MOU, dan bantuan.
- `docs/panduan/pendaftaran-instansi.html` (baru): sumber PDF. `docs/panduan/gambar/` (baru): 14 tangkapan layar 1280px dari server dev. Data sekolah dan siswa berasal dari seed demo atau isian fiktif; halaman cek status dan data diri siswa dirender dengan respons API tiruan lewat intersep jaringan di browser, tanpa mengubah database. Formulir Daftarkan siswa diisi data fiktif lalu ditutup tanpa dikirim.
- `frontend/src/components/InstitutionMouSection.vue`, `frontend/src/views/public/PublicHomeView.vue`: tiga teks yang masih menyebut peserta baru bisa diterima setelah MOU berlaku (kartu MOU di Identitas instansi, kartu Sekolah atau kampus, dan tanya jawab MOU di beranda) disamakan dengan keputusan klien 2026-11-11 dan kode penerimaan: siswa tetap bisa diterima, MOU dilengkapi setelah siswa bergabung.

**Verifikasi:** isi panduan dicocokkan dengan teks halaman yang berjalan, templat email (`backend/src/modules/notifications/templates`), aturan duplikat siswa dan jurusan di `applications.service.js`, penerima email di `applicants.service.js`, dan pengaturan `data_form_ttl_days` (14 hari). PDF dicetak dengan Chromium (`page.pdf`, A4, huruf tertanam) dan semua halamannya diperiksa sebagai gambar. Frontend `npx vitest run`: 434 lulus, `npx eslint src` bersih.

**Catatan:**

- Cetak ulang PDF: buka `docs/panduan/pendaftaran-instansi.html` di Chromium lewat Playwright dan jalankan `page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true })` dengan kaki halaman bernomor. Huruf diambil dari `node_modules`, jadi jalankan dari repo yang sudah `npm install`.
- Alamat situs E-PKL untuk publik belum dicantumkan karena belum ada di repo.
- Masa berlaku tautan data diri (14 hari) mengikuti pengaturan saat ini; bila HRD mengubahnya, panduan perlu dicetak ulang.

## 2026-11-12: Sisa perbedaan surat dan sertifikat dengan template klien ditutup

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna meminta semua disamakan dengan template, tanpa pengecualian ("pertahankan template"), melanjutkan entri sebelumnya.

**Perubahan:**

- `backend/src/config/letter-templates.js`: surat keterangan tanpa judul "SURAT KETERANGAN" dan tanpa baris nomor (`nomor: false`); bagian kompetensi dan predikat selalu tampil, dengan nomor 1 sampai 5 dan predikat kosong bila penilaian belum diverifikasi; pengembalian ditarik instansi kembali ke kalimat template ("mengenai Dilakukan penarikan oleh ... atas nama: :", nama instansi menggantikan "Universitas" pada contoh).
- `backend/src/modules/letters/letters.pdf.js`, `letters.service.js`: opsi `title` diganti `showNumber`; baris daftar kosong tetap memakan satu baris; bagian tebal yang kosong dilewati.
- `backend/src/modules/participants/statement.pdf.js`: "PKLdengan" ditulis seperti template.
- Migration `20261112100000_kontak_perusahaan`, `schema.prisma`, `companies.routes.js`, `companies.service.js`, `evaluations.service.js`: `companies.telepon` dan `email` untuk kop sertifikat ("Telp. ... | Email: ..."); kosong berarti `hrd_contact`.
- `frontend/src/views/admin/CompanyProfileSection.vue`: isian Telepon dan Email di Identitas.
- Test: `settings-audit.test.js`, `letters-pdf.test.js`, `companies.test.js`.
- `docs/api.md`, `docs/openapi.json`.
- Di luar git: identitas DTECH di database dev diubah lewat `PATCH /companies/active` mengikuti template sertifikat: alamat "Jalan Nusantara 18 Canden, Salatiga 50742", telepon "(0298) 343 0015", email "support@dtech-engineering.com". Alamat ini juga tampil di blok Lokasi PKL portal.

**Verifikasi:** backend `npx vitest run`: 377 lulus setelah `npm run docs:openapi`, `npx eslint .` bersih. Frontend `npx vitest run`: 434 lulus, `npx eslint src` bersih, `npx vite build` berhasil. Surat DTECH dirender ulang (termasuk surat keterangan dengan dan tanpa penilaian), semua satu halaman; sertifikat dirender dengan identitas DTECH dari database dev dan kop teksnya sama dengan template.

**Catatan:** yang belum sama dengan template hanya gambar: logo "D", cap, dan tanda tangan direktur di sertifikat (perlu berkas asli), serta nama penanda tangan surat (menunggu pengguna). Pada entri sebelumnya, catatan tentang judul dan nomor surat keterangan serta penyesuaian "oleh Universitas" dan "atas nama: :" tidak berlaku lagi.

## 2026-11-12: Surat, surat pernyataan, dan sertifikat disamakan persis dengan template klien

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: semua surat dari sistem disamakan dengan template di spreadsheet review, karena E-PKL memakai template yang sama dengan surat manual sebelumnya. Penyesuaian istilah dan kalimat dari 2026-11-09 dibatalkan.

**Perubahan:**

- `backend/src/config/letter-templates.js`: kalimat ketujuh surat kata per kata seperti dokumen "SURAT PKL": "Magang Kerja" di permohonan (perihal "Surat Permohonan Magang Kerja", kalimat batas pendaftaran portal dihapus), periode "mulai A - B", periode tebal di permohonan dan perpanjangan, "pelanggaran absensi" dan tabel NO/NAMA/DIVISI di pengembalian pelanggaran (kolom Pelanggaran dihapus), kalimat catatan absensi di pemberhentian, "Kerja Praktek" dan "Periode Magang Kerja" di surat keterangan, judul kolom tabel persis template. Paragraf baru `{ runs }` untuk bagian tebal.
- `backend/src/modules/letters/letters.pdf.js`: Times New Roman 11pt hitam (Times-Roman bawaan PDF), margin 72pt, kop di kepala halaman, tanggal rata kanan di baris sendiri, tabel bergaris hitam dengan judul tebal di tengah, blok "Hormat Kami" 288pt dari kiri dengan tanda tangan dan logo/cap surat di belakang teks pada posisi template.
- Migration `20261112090000_tanda_tangan_surat`, `backend/prisma/schema.prisma`, `companies.service.js`: `companies.tanda_tangan_surat_file_id` dan `cap_surat_file_id`, jenis gambar `tanda_tangan_surat` dan `cap_surat`, dibawa `letterProfile`. Penanda tangan surat (HRD) berbeda dengan penanda tangan sertifikat.
- `backend/src/modules/participants/statement.pdf.js`, `participants.service.js`: surat pernyataan Arial 11pt (Helvetica), margin 1 cm, label dan kalimat persis template ("Asal Universitas/Sekolah", "Nama Orang tua", "Pekerjaan", "mentaati", "dibawah", "diatas", "periode yang tertera", "Orang tua/Wali Murid", "Guru Pembimbing"); kode peserta di kaki halaman dan periode di tabel uang saku dihapus.
- `backend/src/modules/evaluations/certificate.pdf.js`: "PRAKTEK KERJA INDUSTRI" dan "Praktek Kerja Industri" di depan, "DAFTAR NILAI PRAKTIK KERJA INDUSTRI" di belakang, huruf Helvetica (Arial).
- `backend/src/modules/letters/letters.service.js`: data `batas` permohonan dihapus.
- `frontend/src/views/admin/CompanyProfileSection.vue`, `api/companies.js`: unggah Tanda tangan surat dan Cap atau logo surat di Pengaturan, Identitas. `views/peserta/ParticipantDetailView.vue`: keterangan Dikembalikan karena pelanggaran menjadi "pelanggaran absensi", alasannya hanya di audit log.
- Test: `settings-audit.test.js` (kalimat dan judul kolom template), `letters-pdf.test.js` (tanda tangan dan cap surat, huruf Times), `helpers.js`.
- `docs/api.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/openapi.json`.
- Di luar git: tanda tangan dan logo DTECH-ENGINEERING dari dokumen "SURAT PKL" diunggah ke database dev sebagai `tanda_tangan_surat` dan `cap_surat` DTECH. Server lain perlu mengunggahnya sendiri.

**Verifikasi:** backend `npx vitest run`: 375 lulus (35 berkas), `npx eslint .` bersih. Frontend `npx vitest run`: 434 lulus, `npx eslint src` bersih, `npx vite build` berhasil. Ketujuh surat DTECH dan BMI dirender dengan data contoh template dan diperiksa sebagai gambar: semua satu halaman, kop, tabel, dan blok tanda tangan sesuai template. Surat pernyataan dirender dan diunduh lewat `GET /participants/:id/surat-pernyataan` sebagai HRD BMI (satu halaman). Sertifikat dirender: istilah dan huruf sesuai.

**Catatan:**

- Surat keterangan tetap punya judul "SURAT KETERANGAN" dan nomor (format `69.{nomor}/.../SKM/...` dari pengguna), padahal template tidak memuat keduanya; menunggu keputusan pengguna.
- Template "oleh Universitas" di pengembalian ditarik instansi diganti nama instansi supaya benar untuk sekolah; "atas nama: :" dan "PKLdengan" di template dianggap salah ketik.
- Alasan pelanggaran pada pengembalian pelanggaran tidak lagi tertulis di surat (template tidak memuatnya).
- Penanda tangan surat masih isian sementara (diisi nanti atas permintaan pengguna); gambar tanda tangan DTECH di database dev adalah tanda tangan HRD General Manager dari template.
- Logo, cap, dan tanda tangan sertifikat belum ada gambarnya; gambar di Excel review terlalu kecil untuk dipakai.

## 2026-11-12: Kop surat BMI dipasang

**Ruang lingkup:** docs (data di database lokal, di luar git)

**Alasan:** pengguna mengirim tautan berkas kop BMI ("KOP SURAT_PT BMI", Google Drive), melengkapi review klien butir 9. Sebelumnya surat BMI memakai kop teks karena folder "Kop BMI" meminta login.

**Perubahan:**

- Di luar git: berkas kop BMI (JPEG 2480×439 px, logo BMI, nama PT, alamat Noborejo, telepon) diunggah ke database dev lewat `PUT /companies/active/images/kop` sebagai superadmin dengan `X-Company: bmi`. Server lain perlu mengunggahnya sendiri di Pengaturan, Identitas, dengan BMI terpilih.
- `docs/multi-perusahaan.md`: butir identitas BMI yang masih dibutuhkan diperbarui (kop sudah ada; penanda tangan dan alamat belum).

**Verifikasi:** `letterProfile` untuk BMI membawa gambar kop (211.304 byte). Contoh surat balasan BMI dirender ke PDF dan diperiksa sebagai gambar: kop tampil selebar area tulis di atas nomor dan tanggal. Kop DTECH di database dibandingkan dengan gambar header Google Doc "SURAT PKL": sha256 sama.

**Catatan:** alamat di kop BMI (Nobowetan, Kel. Noborejo, Kec. Argomulyo) berbeda dengan alamat BMI di tabel `companies` (Jl. Hasanudin Gang Mangga, Mangunsari, Kec. Sidomukti) yang dipakai di blok Lokasi PKL portal dan kop teks cadangan; menunggu konfirmasi pengguna. Penanda tangan surat DTECH dan BMI di database masih isian sementara.

## 2026-11-12: Tema BMI disamakan dengan sistem internal BMI (E-PROC)

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: tema BMI di aplikasi setelah masuk dibuat seperti E-PROC, sistem internal BMI, khusus BMI. Tema DTECH tidak berubah.

**Perubahan:**

- `frontend/src/assets/main.css`: token `[data-perusahaan="bmi"]` terang dan gelap diganti palet E-PROC (sidebar maroon `#301213`/`#210D0D`, latar krem `#F4F1E8` dan teks biru tua `#131C33` di mode terang, abu-hitam `#111214`/`#18191C` di mode gelap, tombol merah `#DF161E` bertulisan putih di kedua mode). Token baru `nav-aktif`, `di-nav-aktif`, `ikon-nav-aktif` (nilai bawaan sama dengan tampilan DTECH sebelumnya). `[data-perusahaan="bmi"] .on-nav` membuat tombol utama di atas sidebar dan kartu sambutan tetap merah. Aksen BMI terang di portal (`data-aksen="bmi"`) ikut merah baru.
- `frontend/src/components/SidebarLink.vue`, `SidebarRail.vue`, `MobileTabBar.vue`: menu aktif memakai token `nav-aktif`, jadi BMI tampil sebagai latar maroon lebih terang bertulisan putih dengan ikon merah, DTECH tetap pil terang.
- `frontend/src/lib/active-company.js`: warna bilah browser HP untuk BMI menjadi `#301213`.
- `docs/warna.md`: token baru di bagian 2; bagian 7 ditulis ulang dengan palet dan tabel kontras baru.
- `docs/multi-perusahaan.md`: keterangan tema BMI.

**Verifikasi:** semua pasangan warna diuji dengan rumus WCAG (tabel di warna.md bagian 7, semua teks ≥ 4.5:1 dan batas komponen ≥ 3:1). `npx vitest run`: 434 lulus, 0 gagal. `npx vite build` berhasil. Diperiksa di browser dengan akun HRD BMI contoh: Beranda dan PKL Berjalan mode terang dan gelap, serta Beranda di lebar 390px (tanpa gulir ke samping). Menu aktif DTECH dicek lewat computed style: tetap `#DCE9FF` bertulisan `#203B68`.

**Catatan:** lencana jumlah chat BMI berwarna merah terang bertulisan maroon, bukan merah bertulisan putih seperti E-PROC, karena angka lencana memakai warna `nav` dan maroon di atas merah `#DF161E` hanya 3.50:1. Lencana merah bertulisan putih bisa dibuat dengan token teks lencana tambahan bila diminta. Logo E-PKL di sidebar masih bertitik biru (`BrandLogo`, warna logo tetap) di tema BMI.

## 2026-11-11: Pemeriksaan dan perbaikan semua pesan email dan WhatsApp

**Ruang lingkup:** backend | docs

**Alasan:** permintaan pengguna setelah anomali di pesan laporan nurturing: periksa semua pesan dan perbaiki semuanya, supaya tidak ditemukan satu per satu saat uji coba.

**Temuan yang diperbaiki:**

- Tidak ada pesan ke siswa, mahasiswa, atau instansi yang menyebut perusahaannya (DTECH atau BMI), dan kepala email hanya "E-PKL".
- Isian opsional kosong di tengah pesan (catatan, perubahan jadwal) meninggalkan baris kosong ganda di email teks dan WhatsApp; isian kosong di akhir juga.
- Pesan penolakan memakai teks yang sama untuk siswa dan instansi ("Halo Budi, terima kasih atas minat Budi…"), dan siswa SMK disuruh mendaftar sendiri ke kuota lain.
- Bukti pendaftaran dan lamaran bersubjek "… diterima", yang bisa terbaca lolos seleksi.
- Surat: "kami kirimkan surat Surat balasan PKL", tanpa nama peserta.
- Aturan MOU lama masih tertulis di pesan instansi baru, MOU akan berakhir ("tidak bisa diterima"), dan MOU divalidasi ("bisa langsung diterima"); "MOU sekolah" untuk semua instansi.
- Kampus yang tercatat dari profil mahasiswa dilaporkan seolah "didaftarkan" mahasiswa itu.
- Tautan data diri menyebut dokumen tetap (kartu pelajar/KTM dan KK), tidak sesuai pengaturan dan tidak membedakan mahasiswa.
- Permintaan perpanjangan ke Divisi tanpa tanggal selesai lama dan baru.
- Subjek pengingat nilai "peserta PKL Produksi".

**Perubahan:**

- `backend/src/modules/notifications/notifications.templates.js`: `render(name, data, { company })`: kepala email nama perusahaan; penutup "Salam, HRD <perusahaan>" untuk pesan ke pihak luar (daftar `INTERNAL` untuk pesan staf dan akun); spasi di ujung baris dan baris kosong berlebih dirapikan setelah isian diisi.
- `backend/src/modules/notifications/notifications.service.js`: perusahaan pesan dari `currentCompanyId()` (disimpan per proses); isian `perusahaan` dan `perusahaanSingkat` tersedia untuk semua template.
- `backend/src/modules/notifications/templates/_layout.html`: `{{brand}}`.
- Template diperbarui: `undangan-interview`, `hasil-diterima`, `surat-balasan` (tautan pantau untuk instansi), `hasil-ditolak` (untuk siswa/mahasiswa), `hasil-ditolak-instansi` (baru), `bukti-pendaftaran`, `bukti-lamaran`, `tautan-status`, `instansi-baru`, `mou-akan-berakhir`, `mou-divalidasi`, `mou-ditolak`, `surat-umum`, `tautan-data-diri`, `perpanjangan-menunggu`, `pengingat-penilaian`, `siap-mulai`, `sertifikat-siap`, `data-lengkap`, `undangan-pembekalan`, `panggilan-nurturing`, `pembatalan-nurturing`, `pembatalan-pembekalan`, `perubahan-pembekalan`.
- `backend/src/modules/applications/applicants.service.js`: `program` (magang untuk mahasiswa yang melamar sendiri, PKL lainnya); penolakan dikirim terpisah ke siswa/mahasiswa dan ke instansi; surat balasan instansi membawa tautan `/pendaftaran/:id`.
- `backend/src/modules/letters/letters.service.js`: `JENIS_SURAT` untuk kalimat pesan, nama peserta di subjek dan isi.
- `backend/src/modules/participants/participants.service.js`: daftar dokumen wajib dan opsional di tautan data diri dari `documentRules`.
- `backend/src/modules/participants/extensions.service.js`: tanggal selesai semula dan usulan.
- `backend/src/modules/institutions/institutions.service.js`: kalimat pencatat instansi (perwakilan instansi atau profil mahasiswa).
- `backend/tests/notification-templates.test.js` (baru): semua template dirender dengan isian contoh dan kosong; diperiksa sisa isian, baris kosong berlebih, penutup perusahaan pada pesan pihak luar saja, aturan MOU lama, kata ganda, subjek bukti tanpa "diterima", dan ajakan membalas di versi WhatsApp.
- Tes lain disesuaikan dan ditambah isi: `applications`, `selection` (dua pesan penolakan), `students` (penolakan mahasiswa, kampus baru), `participants` (daftar dokumen), `monitoring` (tanggal perpanjangan, kalimat surat), `institutions`, `evaluations`, `mou`, `orientations`, `nurturing`.
- `docs/instruksi-alur-pengeerjaan.md`: aturan isi pesan di bagian notifikasi.

**Verifikasi:** `npx vitest run` backend: 371 lulus (35 file); `npm run lint` bersih. Semua template dirender dan dibaca ulang satu per satu.

**Catatan:** pesan yang sudah ada di outbox tidak diubah. Pesan staf dan akun (lupa kata sandi, akun baru, instansi baru) tidak memakai penutup; pesan ke pihak luar yang terkirim tanpa konteks perusahaan ditutup "HRD E-PKL", tidak mengarang nama perusahaan.

---

## 2026-11-11: Email laporan nurturing menyebut pelapor dengan benar

**Ruang lingkup:** backend | docs

**Alasan:** laporan nurturing yang dibuat Superadmin Demo dikirim ke HRD dengan kalimat "HRD melaporkan pelanggaran …", karena semua pelapor selain Divisi tertulis "HRD" tanpa nama. Kategori juga tertulis huruf kecil ("kedisiplinan"), dan sekolah serta penempatan lengkap tidak ikut.

**Perubahan:**

- `backend/src/modules/notifications/templates/laporan-nurturing.txt`: kalimat pembuka "{pelapor} melaporkan pelanggaran peserta PKL berikut. Mohon jadwalkan pemanggilan siswa untuk nurturing."; baris Peserta, Sekolah/kampus, Penempatan, Kategori, Tanggal kejadian; tautan di baris sendiri "Buka laporan dan jadwalkan panggilan:".
- `backend/src/modules/nurturings/nurturings.service.js`: pelapor ditulis "Nama (Divisi X)", "Nama (HRD)", atau "Nama (Admin)"; kategori memakai label berhuruf besar seperti di aplikasi (`CATEGORY_TITLES`), sedangkan email panggilan siswa tetap huruf kecil karena berada di tengah kalimat; data sekolah dan penempatan (divisi, workshop).
- `backend/tests/nurturing.test.js`: isi email untuk pelapor Divisi dan pelapor admin.
- `docs/api.md`: baris `POST /nurturings`.

**Verifikasi:** `npx vitest run tests/nurturing.test.js tests/notifications.test.js`: 17 lulus; `npm run lint` bersih.

**Catatan:** email yang sudah terkirim (laporan Ferry Siagian) tidak diubah; perbaikan berlaku untuk laporan berikutnya.

---

## 2026-11-11: Laporan nurturing bisa diubah

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: detail nurturing perlu fitur ubah laporan.

**Perubahan:**

- `backend/src/modules/nurturings/nurturings.schema.js`: `updateBody` (kategori, tanggal kejadian, kronologi; aturan sama dengan laporan baru, tanpa peserta).
- `backend/src/modules/nurturings/nurturings.routes.js`, `nurturings.service.js`: `PATCH /nurturings/:id`. Hanya selama `dilaporkan` atau `dijadwalkan` (409 setelahnya); HRD dan admin untuk laporan siapa pun, Divisi hanya laporannya sendiri (403). Peserta tidak bisa diganti dan panggilan tidak dikirim ulang. Audit `update` hanya berisi isian yang berubah; tanpa perubahan tidak dicatat.
- `frontend/src/api/nurturings.js`: `updateNurturing`.
- `frontend/src/views/nurturing/NurturingDetailView.vue`: tombol **Ubah laporan** di kartu Laporan (sekunder ringkas, seperti Ubah data diri di detail peserta) dan dialog Ubah laporan: nama peserta dengan petunjuk batalkan lalu laporkan ulang bila salah, kategori, tanggal kejadian, kronologi, catatan bahwa panggilan tidak dikirim ulang (bila sudah dijadwalkan), dan Simpan perubahan yang aktif setelah ada perubahan.
- `frontend/src/views/nurturing/NurturingsView.vue`: kategori di form laporan baru bernilai awal `null` supaya pilihan bertuliskan "Pilih kategori", tidak kosong.
- Tes: `backend/tests/nurturing.test.js` (pelapor dan HRD mengubah, validasi tanggal dan kronologi, Divisi lain 403/404, setelah dijadwalkan, tanpa perubahan tidak menambah audit, selesai 409), `frontend/src/views/nurturing/NurturingDetailView.test.js` (siapa yang melihat tombol, isian terkirim).
- `docs/api.md`, `docs/instruksi-alur-pengeerjaan.md` (7.7 butir 4a), `docs/openapi.json` (dibuat ulang dengan `npm run docs:openapi`).

**Verifikasi:** `npx vitest run` backend: 366 lulus (34 file); frontend: 434 lulus (61 file); `npm run lint` bersih. Browser uji sebagai Akun HRD Contoh pada laporan Ferry Siagian di data dev (tanpa menyimpan perubahan): tombol dan dialog di 1366px dan 375px.

---

## 2026-11-11: Isian Peserta di laporan nurturing jadi satu dan bisa diketik

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: dialog Laporkan pelanggaran punya dua isian (Cari peserta dan pilihan Peserta). Cukup satu isian teks; saat nama diketik, peserta yang cocok langsung terlihat.

**Perubahan:**

- `frontend/src/components/FilterCombobox.vue`: mode pilih satu yang wajib (`all-option` false): tanpa baris Semua, nilai kosong `null`, prop `placeholder`, `invalid` (garis `bahaya`), `loading` (tulisan Memuat hanya bila belum ada hasil), `empty-text`, dan event `search` berisi ketikan (dikosongkan lagi saat memilih atau menutup). Pilihan diingat sendiri supaya tetap tertulis walau hasil pencarian server berganti, termasuk pilihan yang diisi dari luar. Model menerima angka.
- `frontend/src/views/nurturing/NurturingsView.vue`: isian Cari peserta dan `<select>` Peserta diganti satu `FilterCombobox` selebar dialog ("Ketik nama atau kode peserta", keterangan "Hanya peserta yang sedang PKL (status Aktif)."); ketikan mencari ke `/nurturings/candidates` dengan jeda 300 ms; opsi berupa nama dan kode dengan divisi di kanan.
- `frontend/src/components/FilterCombobox.test.js`: tes mode pilih satu (tanpa Semua, event search, pilihan tersimpan sebagai id, tetap tertulis saat opsi berganti, hapus ke null, teks kosong dan memuat).
- `frontend/src/views/nurturing/NurturingsView.test.js` (baru): satu isian Peserta, pencarian ke server, dan pilihan terkirim di laporan.
- `docs/DESIGN.md`: mode pilih satu `FilterCombobox`.

**Verifikasi:** `npx vitest run` frontend: 432 lulus (61 file); `npm run lint` bersih. Browser uji sebagai Akun HRD Contoh di data dev: ketik "fer" menampilkan Feri Irsa Setiawan dan Ferry Siagian dengan divisinya, Enter memilih; 1366px dan 375px.

---

## 2026-11-11: Mahasiswa hanya bisa punya satu lamaran yang sedang diproses

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: mahasiswa yang sudah melamar satu lowongan tidak boleh melamar lowongan lain sampai lamaran itu ditolak. Khusus peran mahasiswa; pengajuan instansi tidak berubah.

**Perubahan:**

- `backend/src/modules/users/users.repository.js`: `PENDING_APPLICANT`, `findPendingApplication(userId)` (lamaran mandiri Pengajuan Masuk atau Interview di perusahaan mana pun), dan `toPendingApplication`.
- `backend/src/modules/auth/auth.service.js`: profil mahasiswa memuat `lamaranAktif` (`id, requestId, noRegistrasi, perusahaan, penempatan` atau `null`).
- `backend/src/modules/students/students.service.js`: `apply` menolak 409 `APPLICATION_PENDING` dengan nomor, penempatan, dan perusahaan lamaran yang masih diproses. Di dalam transaksi, `pg_advisory_xact_lock` per akun lalu hitung ulang lamaran yang diproses, sehingga dua lamaran yang dikirim bersamaan hanya tercatat satu.
- `frontend/src/lib/student-lock.js` (baru): kalimat kunci bersama dan daftar kode galat yang berarti keadaan akun berubah.
- `frontend/src/components/StudentApplicationDialog.vue`: profil dimuat ulang setelah lamaran terkirim, dan saat server menolak karena lamaran lain diproses atau magang berjalan.
- `frontend/src/components/QuotaCard.vue`: tombol Lamar tidak tampil bila ada lamaran yang diproses; Lihat detail menjadi aksi utama.
- `frontend/src/views/public/QuotasView.vue`: banner "Lowongan lain terkunci" dengan lamaran yang diproses dan tautan Lihat lamaran saya.
- `frontend/src/views/public/QuotaDetailView.vue`: tombol Lamar magang (hero, kartu Cara mendaftar, bilah aksi HP) diganti keterangan dan Lihat lamaran saya; lowongan yang sedang dilamar berbunyi "Anda sudah melamar lowongan ini". Catatan MOU jalur instansi yang masih menyebut MOU diselesaikan sebelum siswa diterima diperbarui.
- `frontend/src/views/mahasiswa/StudentApplicationsView.vue`: tombol Cari lowongan juga disembunyikan selama ada lamaran yang diproses; profil dimuat ulang bila status lamaran tidak cocok dengan `lamaranAktif` (mis. HRD baru menolak).
- Tes: `backend/tests/students.test.js` (kunci, interview tetap terkunci, terbuka setelah ditolak, dua kiriman bersamaan, lamaran ganda di kuota yang sama kini `APPLICATION_PENDING`), `frontend/src/components/QuotaCard.test.js`, `frontend/src/views/public/QuotaDetailView.test.js`, `frontend/src/views/mahasiswa/StudentFlow.test.js`.
- `docs/api.md`, `docs/instruksi-alur-pengeerjaan.md`: aturan di atas.

**Verifikasi:** `npx vitest run` backend: 365 lulus (34 file); frontend: 428 lulus (60 file); `npm run lint` bersih. Tampilan Cari lowongan dan detail lowongan dengan `lamaranAktif` contoh (disuntik lewat intersepsi refresh di browser uji, data dev tidak diubah) di 1366px, 800px, dan 375px tanpa geser horizontal.

**Catatan:** setelah magang selesai atau diakhiri, mahasiswa bisa melamar lagi seperti sebelumnya.

---

## 2026-11-11: Jejak tahap di setiap lamaran mahasiswa

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: mahasiswa perlu melihat lamarannya sudah sampai tahap mana, cukup sebagai status.

**Perubahan:**

- `frontend/src/views/mahasiswa/StudentApplicationsView.vue`: setiap kartu Lamaran saya memuat Jejak Tahap gabungan (Pengajuan Masuk, Interview, Diterima, Data Lengkap, Siap Mulai, Aktif, Selesai). Menunggu Data ditampilkan sebagai Diterima karena keduanya terjadi bersamaan. Cabang berhenti Tidak diterima (dengan alasan HRD), Mengundurkan Diri, atau Dikembalikan. Di bawahnya satu kalimat langkah berikutnya per tahap (mis. lengkapi data diri, tunggu undangan pembekalan, tanggal mulai, magang berjalan sampai tanggal selesai). Alert penolakan dan kalimat Lengkapi data diri yang lama digantikan jejak ini; catatan MOU tidak tampil di lamaran yang ditolak.
- `frontend/src/views/mahasiswa/StudentFlow.test.js`: tes tahap sekarang dan kalimatnya untuk lamaran baru, diterima, aktif, dan ditolak; selector kartu dibatasi ke daftar Lamaran saya.
- `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md`: Jejak Tahap di Lamaran saya.

**Verifikasi:** `npx vitest run` frontend: 425 lulus (60 file); `npm run lint` bersih. Akun Ferry Siagian di data dev (peserta Aktif): enam tahap pertama bercentang sampai Aktif, kalimat "Magang Anda sedang berjalan sampai 14 Feb 2027."; tangkapan layar 1366px, 800px (mendatar), dan 375px (menurun) tanpa geser horizontal.

---

## 2026-11-11: Cari lowongan ditutup selama magang mahasiswa berjalan

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: mahasiswa yang lamarannya sudah diterima dan magangnya berjalan sudah bekerja di perusahaan, jadi menu Cari lowongan dan lamaran baru harus ditutup.

**Perubahan:**

- `backend/src/modules/users/users.repository.js`: `RUNNING_PARTICIPANT` (Menunggu Data, Data Lengkap, Siap Mulai, Aktif) dan `findRunningInternship(userId)`: peserta dari lamaran mandiri akun itu yang masih berjalan, di perusahaan mana pun.
- `backend/src/modules/auth/auth.service.js`: profil akun mahasiswa (`login`, `refresh`, `me`) memuat `pklBerjalan`.
- `backend/src/modules/students/students.service.js`: `apply` menolak 409 `INTERNSHIP_RUNNING` selama magang berjalan, dengan nama perusahaannya; komentar MOU lama di `listApplications` diperbarui.
- `frontend/src/lib/navigation.js`: menu bisa disembunyikan per keadaan akun (`hidden(user)`); Cari lowongan mahasiswa disembunyikan bila `pklBerjalan`. `menuFor`, `tabsFor`, `hasMoreMenu`, dan `menuGroupsFor` menerima `user`; tab yang menunya tersembunyi dilewati.
- `frontend/src/components/SidebarNav.vue`, `SidebarRail.vue`, `frontend/src/layouts/AppLayout.vue`: meneruskan `auth.user`.
- `frontend/src/router/index.js`: mahasiswa dengan `pklBerjalan` yang membuka `/cari-lowongan` atau detailnya dialihkan ke Lamaran saya.
- `frontend/src/views/mahasiswa/StudentApplicationsView.vue`: tombol Cari lowongan hanya bila belum magang (slot PageIntro bersyarat supaya tidak tersisa baris kosong); profil dimuat ulang bila status lamaran dan `pklBerjalan` tidak cocok (lamaran diterima saat mahasiswa sedang masuk); catatan MOU setelah diterima berbunyi "MOU wajib dilengkapi selama Anda magang" dan tidak tampil lagi setelah magang selesai.
- `backend/tests/students.test.js`: tes `pklBerjalan`, penolakan lamaran saat magang berjalan, dan lamaran kembali bisa setelah selesai.
- `frontend/src/lib/navigation.test.js`, `frontend/src/views/mahasiswa/StudentFlow.test.js`: tes menu dan tab mahasiswa, tombol tersembunyi, catatan MOU, dan muat ulang profil.
- `docs/api.md`, `docs/instruksi-alur-pengeerjaan.md`: aturan di atas.

**Verifikasi:** `npx vitest run` backend: 363 lulus (34 file); frontend: 424 lulus (60 file); `npm run lint` bersih. Di data dev, akun Ferry Siagian (mahasiswa, peserta Aktif): `/auth/me` berisi `pklBerjalan: true`, sidebar hanya Lamaran saya dan Profil, bilah bawah HP dua tab, `/cari-lowongan` dialihkan ke Lamaran saya; tangkapan layar 1366px dan 375px tanpa geser horizontal.

**Catatan:** lamaran lain milik mahasiswa yang sama yang masih diseleksi tidak ditarik otomatis saat ia diterima; HRD masih bisa memprosesnya.

---

## 2026-11-11: Mahasiswa yang melamar sendiri tampil di akun kampusnya setelah diterima

**Ruang lingkup:** backend | frontend | docs

**Alasan:** uji coba pengguna: Ferry Siagian melamar sendiri dengan kampus Institut Teknologi Del dan sudah diterima, tetapi tidak muncul sama sekali di akun instansi Del yang sudah ada. Datanya sudah tertaut ke kampus yang sama; akun instansi hanya menampilkan pengajuan `source = sekolah`, dan Monitoring siswa baru memuat peserta Aktif. Pengguna meminta mahasiswa itu tetap tampil di halaman instansinya walaupun bukan instansi yang mendaftarkan.

**Perubahan:**

- `backend/src/modules/applications/applications.repository.js`: `visibleToInstitution(schoolId)` dan `isVisibleToInstitution(id, schoolId)`: pengajuan instansi itu, ditambah lamaran `source = siswa` yang siswanya sudah `diterima`.
- `backend/src/modules/applications/applications.service.js`: `list` dan `get` untuk pemohon memakai aturan di atas; syarat pencarian digabung lewat `AND` supaya tidak menimpa `OR` dari aturan tampil.
- `backend/src/modules/files/files.repository.js`, `files.service.js`: surat pengajuan (kategori `surat_pengajuan`) bisa dibuka semua akun instansi yang melihat pengajuannya. Sebelumnya hanya akun pengunggah, jadi rekan satu instansi pun tidak bisa membuka surat pengajuan instansinya. CV, KTM, dan transkrip mahasiswa tetap tertutup untuk kampus.
- `backend/src/modules/students/students.service.js`: komentar lama yang masih menyebut penerimaan mensyaratkan MOU diperbarui.
- `frontend/src/views/instansi/InstitutionApplicationsView.vue`: tanda "Melamar sendiri" di bawah nomor (tabel dan kartu HP), keterangan halaman menyebut mahasiswa yang melamar sendiri tampil setelah diterima.
- `frontend/src/views/pendaftaran/ApplicationDetailView.vue`: untuk lamaran mandiri judul "Mahasiswa", label Pelamar, Email pelamar, Surat pengantar kampus, dan keterangan bahwa mahasiswa melamar sendiri serta absensi dan penilaiannya tampil di Monitoring siswa setelah PKL berjalan. Ikon surat sejajar baris pertama saat nama file panjang.
- `backend/tests/students.test.js`: tes baru lamaran mandiri tampil di akun kampus setelah diterima (daftar, pencarian, detail tanpa `studentDetail`, surat pengantar 200, CV 403, kampus lain 404/403); tes lama memastikan selama seleksi belum tampil dan surat 403.
- `backend/tests/applications.test.js`: rekan satu instansi bisa membuka surat pengajuan, instansi lain 403.
- `frontend/src/views/instansi/InstitutionApplicationsView.test.js`: tes tanda Melamar sendiri.
- `docs/instruksi-alur-pengeerjaan.md`: peran pemohon, scoping data, dan jalur mahasiswa (termasuk koreksi "penerimaan (MOU kampus wajib aktif)" yang tertinggal dari perubahan MOU).
- `docs/api.md`: baris `POST /applications` dan `GET /applications`.

**Verifikasi:** `npx vitest run` backend: 362 lulus (34 file); frontend: 421 lulus (60 file); `npm run lint` bersih. Data dev diperiksa lewat API dengan akun sgnferry@gmail.com (Institut Teknologi Del): REG-2026-0016 milik Ferry Siagian tampil, detail 200, surat pengantar 200. Tangkapan layar daftar dan detail di 1366px dan 375px tanpa geser horizontal.

**Catatan:** kampus belum diberi tahu lewat email atau WhatsApp saat mahasiswanya diterima; lamaran mandiri hanya muncul di aplikasi. Institut Teknologi Del di data dev tercatat berjenis `lainnya` walau punya id kampus, sehingga aturan sasaran kuota tidak berlaku untuknya.

---

## 2026-11-11: Peserta boleh diterima tanpa MOU, MOU ditagih setelah bergabung

**Ruang lingkup:** backend | frontend | docs

**Alasan:** keputusan klien (disampaikan pengguna): walaupun belum ada MOU, mahasiswa atau instansi tetap dapat mendaftar dan diterima, dengan syarat MOU tetap harus diunggah setelah peserta bergabung. Sebelumnya `accept` menolak dengan `MOU_INACTIVE` (keputusan 2026-11-02).

**Perubahan:**

- `backend/src/modules/applications/applicants.service.js`: syarat MOU aktif pada penerimaan dihapus. Bila MOU belum aktif, email surat balasan ke akun instansi meminta MOU diunggah di halaman Identitas instansi; email penerimaan mahasiswa yang melamar sendiri meminta disampaikan ke kampus. Email ke siswa SMK tanpa catatan MOU.
- `backend/src/modules/notifications/templates/surat-balasan.txt`, `hasil-diterima.txt`: variabel `{{catatanMou}}` (kosong bila MOU aktif).
- `backend/src/modules/schools/mou.service.js`, `mou.repository.js`: `schoolsWithoutMou()` (instansi dengan peserta berjalan tanpa MOU aktif hari ini).
- `backend/src/modules/dashboard/dashboard.service.js`: `tanpaMou` di ringkasan Monitoring.
- `backend/tests/selection.test.js`: tes MOU diganti (diterima tanpa MOU, isi email, daftar Monitoring hilang setelah MOU aktif). `backend/tests/students.test.js`: catatan MOU di email mahasiswa.
- `frontend/src/views/monitoring/MonitoringView.vue`: kartu Peserta tanpa MOU instansi.
- `frontend/src/views/seleksi/ApplicantDetailView.vue`: teks peringatan MOU baru dan peringatan di dialog Terima pelamar.
- `frontend/src/components/SchoolApplicationDialog.vue`, `InstitutionMouSection.vue`, `frontend/src/views/mahasiswa/StudentApplicationsView.vue`: teks untuk instansi dan mahasiswa tidak lagi menyebut "baru bisa diterima setelah MOU aktif"; catatan MOU di Lamaran saya tetap tampil setelah diterima.
- `docs/instruksi-alur-pengeerjaan.md` (tabel ruang lingkup dan 7.2), `docs/api.md`, `docs/DESIGN.md`.

**Verifikasi:** `npm test` backend: 361 lulus (34 file). `npx vitest run` frontend: 420 lulus. `npx eslint` bersih. Uji browser di server terpisah tanpa job (1366px dan 375px): dialog Terima pelamar menampilkan peringatan, bukan galat; kartu Monitoring berisi 23 instansi di data dev, tanpa luapan horizontal. Penerimaan tidak dijalankan di data dev.

**Catatan:** belum ada batas waktu atau pemblokiran bila MOU tidak kunjung diunggah. 23 instansi di data dev (sebagian besar dari impor sheet) muncul di kartu baru karena belum punya MOU aktif.

## 2026-11-11: Nama lengkap mahasiswa tidak lagi diambil dari akun Google

**Ruang lingkup:** backend | frontend | docs

**Alasan:** laporan pengguna: undangan interview lewat email dan WhatsApp memakai nama akun Google ("Siagian DoAu"). Kolom Nama lengkap di profil mahasiswa sudah ada, tetapi terisi otomatis nama akun Google sehingga mudah terlewat. Mengganti nama di profil setelah melamar juga tidak mengubah nama di lamaran.

**Perubahan:**

- `frontend/src/views/mahasiswa/StudentProfileView.vue`: Nama lengkap di profil pertama kosong (tidak lagi diisi nama akun Google); petunjuk menjadi "Sesuai KTM, bukan nama akun Google. Nama ini dipakai di undangan interview, surat balasan, dan sertifikat."
- `backend/src/modules/students/students.service.js`: menyimpan profil juga mengganti `application_students.nama` dan `applications.contact_name` pada lamaran mahasiswa itu yang masih `pengajuan_masuk` atau `interview`, di semua perusahaan.
- `backend/tests/students.test.js`, `frontend/src/views/mahasiswa/StudentFlow.test.js`: tes penerusan nama dan nama kosong di profil pertama.
- `docs/api.md`: perilaku `nama` di `PUT /my/mahasiswa/profil`.

**Verifikasi:** `npm test` backend: 360 lulus. `npx vitest run src/views/mahasiswa`: 7 lulus. `npx eslint` backend dan frontend bersih.

**Catatan:** undangan interview yang sudah terkirim tidak dikirim ulang. Data dev "Siagian DoAu" tidak diubah; namanya berganti setelah pemiliknya menyimpan profil dengan nama lengkap.

## 2026-11-11: Detail pelamar lebih rapi: data pelamar di kolom utama, kolom kanan pendek dan menempel

**Ruang lingkup:** frontend | docs

**Alasan:** keluhan pengguna (tangkapan layar): kartu kanan Detail pelamar aneh. Semua data ada di kolom 24rem, labelnya menumpuk di atas isi dengan jarak yang sama, sehingga kartunya jauh lebih tinggi dari kolom kiri dan pasangan label dan isi sulit dibedakan. Pengguna meminta modal dan isinya dibuat rapi dan mudah dilihat.

**Perubahan:**

- `frontend/src/views/seleksi/ApplicantDetailView.vue`: kartu baru **Data pelamar** di kolom utama (NISN/NIM, kontak, data studi dan berkas mahasiswa); kolom kanan hanya **Data pengajuan** dan menempel saat digulir mulai 1280px. Kuota dan pengajuan menulis nama dulu lalu nomor dan tanggal di baris kecil. Email dan HP dipisah per baris, email memakai `wrap-anywhere` (sebelumnya `break-all` memotong di tengah kata). Pemohon hanya untuk pengajuan sekolah/kampus. Jarak antarpasangan label 12px saat label menumpuk. Ikon berkas sejajar baris pertama nama file panjang, "terisi N dari M" tidak terpotong, spasi sebelum titik di tautan MOU dihapus.
- `docs/DESIGN.md`: susunan Detail pelamar.

**Verifikasi:** `npx vitest run` frontend: 419 lulus. `npx eslint src` bersih. Tangkapan layar di server uji terpisah pada 1920x1080, 1366x768, dan 375x800 untuk lamaran mahasiswa, lamaran instansi yang diterima, dan lamaran interview: tanpa luapan horizontal, kolom kanan tetap terlihat saat digulir ke bawah.

## 2026-11-11: Hapus akun pengguna permanen untuk akun tanpa jejak kerja

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: admin perlu menghapus akun langsung dari database, sehingga orang yang masuk lagi mulai dari awal, dengan tetap mempertahankan penonaktifan akun. Pengguna memilih aturan: akun yang sudah punya data PKL ditolak dengan alasan dan saran menonaktifkan, karena data itu (pengajuan, penilaian, chat, dan sebagainya) tertaut ke akun.

**Perubahan:**

- `backend/src/modules/users/users.service.js`: `historyOf(id)` memeriksa jejak kerja akun di semua perusahaan (pengajuan atau lamaran, kebutuhan, interview, chat, MOU, nurturing, penilaian, rolling atau perbantuan, validasi worktime). `remove(id, actor)` menolak akun sendiri (409 `INVALID_STATE`) dan akun berdata (409 `USER_HAS_HISTORY`, `details` berisi jenis datanya), lalu dalam satu transaksi menghapus profil mahasiswa, berkas pribadi (cv, ktm, transkrip, surat pengajuan, lainnya) yang tidak dipakai data lain, refresh token, token akun, dan akunnya, serta mencatat audit `delete`. File fisik dihapus setelah transaksi berhasil.
- `backend/src/modules/users/users.controller.js`, `users.routes.js`: endpoint `DELETE /users/:id` (admin).
- `backend/tests/users.test.js`: 4 tes baru: hapus akun tanpa data (audit tercatat, login Google berikutnya membuat akun baru), profil dan berkas mahasiswa ikut terhapus, akun berdata di perusahaan lain tetap ditolak, serta akun sendiri, HRD, dan id tidak ada.
- `frontend/src/api/users.js`: `deleteUser(id)`.
- `frontend/src/views/admin/UsersView.vue`: tombol Hapus akun di dialog Ubah akun (tidak untuk akun sendiri) dan dialog konfirmasi Hapus akun permanen; penolakan server tampil di dialog.
- `frontend/src/views/admin/UsersView.test.js`: tes baru untuk tombol, konfirmasi, dan penolakan.
- `docs/api.md`, `docs/openapi.json`, `docs/DESIGN.md`: endpoint dan pola dialog. `docs/instruksi-alur-pengeerjaan.md`: pengecualian aturan soft delete untuk akun tanpa jejak kerja.

**Verifikasi:** `npm test` backend: 359 lulus. `npx vitest run` frontend: 419 lulus (60 file). `npx eslint src` bersih. Uji browser di server terpisah tanpa job: akun uji tanpa data terhapus dan hilang dari daftar (1366px); akun instansi berdata ditolak dengan pesan "sudah punya data pengajuan atau lamaran PKL. Nonaktifkan akun ini sebagai gantinya." (375px), tanpa luapan horizontal.

**Catatan:** audit log lama milik akun yang dihapus tetap ada tanpa tautan pengguna (`audit_logs.user_id` ON DELETE SET NULL). Tidak ada migration.

## 2026-11-11: Isi lowongan lengkap: tugas, kompetensi, pembimbing, fasilitas, profil perusahaan, kontak HRD

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pertanyaan pengguna: detail lowongan belum berisi jobdesk. Riset isi lowongan magang (panduan lowongan magang, standar magang NACE, contoh lowongan magang Indonesia, MSIB, dan Permendikbud 50/2020) menunjukkan bagian yang lazim tetapi belum ada: tugas, yang dipelajari, pembimbing, fasilitas, profil perusahaan, kontak, dan pernyataan bebas biaya. Pengguna meminta yang paling masuk akal dimasukkan.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261111120000_isi_lowongan/migration.sql`: `placement_requests.tugas`, `placement_requests.kompetensi`, `companies.tentang`, `companies.fasilitas_pkl`.
- `backend/src/modules/requests/`: isian `tugas` dan `kompetensi`; `tugas` wajib saat diajukan; divisi dan workshop membawa `kompetensiKeahlian`.
- `backend/src/modules/public/public.service.js`: kuota publik membawa `tugas`, `kompetensi`, `kompetensiKeahlian`; detail membawa `kontakHrd`; daftar perusahaan publik membawa `tentang` dan `fasilitasPkl`.
- `backend/src/modules/companies/`: profil perusahaan memuat dan menyimpan `tentang` dan `fasilitasPkl`.
- `backend/prisma/seed-demo.js`: tugas dan kompetensi contoh per divisi (`JOBDESK`, diekspor) untuk kebutuhan demo DTECH dan BMI.
- `backend/tests/requests.test.js`, `students.test.js`, `orientations.test.js`: kebutuhan uji berisi tugas; isian wajib, kolom kuota publik, dan test isi lowongan publik.
- `frontend/src/views/public/QuotaDetailView.vue`: bagian Yang akan dikerjakan, Yang akan dipelajari (dengan kalimat pembimbing), Fasilitas (sertifikat selalu ada), kartu Tentang {perusahaan} beserta lokasi, serta kontak HRD dan pernyataan bebas biaya di kartu Cara mendaftar. Bagian Tentang penempatan ini digabung ke Yang akan dikerjakan.
- `frontend/src/views/kebutuhan/RequestFormDialog.vue` (isian Tugas selama PKL dan Yang akan dipelajari, bagian kanan berjudul Isi lowongan), `RequestDetailView.vue` (keduanya tampil sebagai daftar), `frontend/src/views/admin/CompanyProfileSection.vue` (Tentang perusahaan dan Fasilitas peserta PKL).
- Test `QuotaDetailView.test.js`. `docs/api.md`, `docs/openapi.json` (dibuat ulang), `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`.
- Database dev (skrip sekali jalan, di luar repo): 22 kebutuhan tanpa tugas diisi tugas dan kompetensi contoh `JOBDESK` per divisi.

**Verifikasi:** `npx prisma migrate deploy` ke DB dev berhasil. Backend `npx eslint src tests prisma` bersih, `npx vitest run`: 355 lulus (34 berkas). Frontend `npx eslint src` bersih, `npx vitest run`: 416 lulus (59 berkas). Seed dasar dan demo dari database sementara baru: selesai, 22 dari 22 kebutuhan bertugas dan berkompetensi; database lalu dihapus. Di browser lewat backend uji terpisah tanpa job: `/lowongan/13` (DTECH, terang) dan `/lowongan/19` (BMI, gelap) menampilkan semua bagian baru dengan aksen perusahaan, 1366px dan 375px tanpa gulir samping; form kebutuhan Divisi menampilkan Tugas selama PKL dan Yang akan dipelajari; Pengaturan admin menampilkan Tentang perusahaan dan Fasilitas peserta PKL.

**Catatan:** Tentang perusahaan dan Fasilitas peserta PKL masih kosong untuk DTECH dan BMI karena isinya harus dari klien (termasuk apakah nominal uang saku ditampilkan); sampai diisi, fasilitas hanya menampilkan sertifikat. Tugas di database dev adalah contoh. Server backend dev perlu dijalankan ulang supaya isian baru tampil.

## 2026-11-11: Teks pendaftaran publik disesuaikan dengan jalur mahasiswa, bahasa umum

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: deskripsi pendaftaran di detail lowongan masih menyebut instansi saja, padahal mahasiswa kini bisa melamar sendiri. Teks diminta memakai bahasa umum dan keterangan lain di portal ikut diperbarui.

**Perubahan:**

- `frontend/src/views/public/QuotaDetailView.vue`: langkah Cara mendaftar memakai pelaku "Sekolah atau kampus" (bukan "Instansi"), "Masuk dengan akun Google", dan "data sekolah atau kampus"; catatan MOU dijelaskan sebagai perjanjian kerja sama; tombol tamu Masuk sebagai sekolah/kampus. Grid isi dikunci `grid-cols-1` di HP (sebelumnya tombol panjang membuat halaman bergeser 21px di 320px).
- `frontend/src/views/public/PublicHomeView.vue`: hero ("Siswa didaftarkan oleh sekolahnya, mahasiswa bisa melamar sendiri."), bagian Siapa yang bisa mendaftar (dua panel setara, panel siswa dan mahasiswa kini punya tombol Masuk sebagai mahasiswa), pengantar Lowongan, langkah pertama dan pengantar Alur pendaftaran, serta tanya jawab (mendaftar sendiri, MOU, cara memantau status, interview, perpanjangan).
- `frontend/src/views/public/QuotasView.vue`: kalimat pembuka untuk tamu; `frontend/src/layouts/SiteLayout.vue`: kalimat kaki halaman.
- Test `PublicHomeView.test.js` dan `QuotaDetailView.test.js` disesuaikan dengan aturan baru.
- `docs/DESIGN.md`.

**Verifikasi:** frontend `npx eslint src` bersih, `npx vitest run`: 414 lulus (59 berkas). Di browser (server dev): beranda, `/lowongan`, `/lowongan/15`, dan `/lowongan/19` pada 320, 375, 768, dan 1366px tanpa gulir samping dan tanpa label tombol yang terpotong atau patah; kartu Cara mendaftar mode gelap dan bagian Siapa yang bisa mendaftar desktop serta HP diperiksa lewat tangkapan layar.

## 2026-11-11: Aksen warna perusahaan pada lowongan

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: lowongan yang tampil diberi aksen tema per perusahaan seperti portal rekrutmen Nala Dinamika, bukan hanya nama perusahaan. Sebelumnya hanya label `CompanyTag` yang berwarna perusahaan.

**Perubahan:**

- `frontend/src/assets/main.css`: atribut `data-aksen="dtech"`/`"bmi"` (terang, gelap, dan ikut sistem) yang hanya mengganti token merek (`primer`, `primer-hover`, `di-primer`, `primer-lembut`, `tautan`); netral halaman tetap.
- `frontend/src/components/QuotaCard.vue`: kartu memakai aksen perusahaan; bingkai `tautan` 30% (70% saat disentuh). Tombol utama, meter kursi, dan tautan judul ikut warna perusahaan. Berlaku juga di slider beranda.
- `frontend/src/components/QuotaList.vue`: baris lowongan HP memakai aksen; panah baris berwarna `tautan`.
- `frontend/src/views/public/QuotaDetailView.vue`: isi di bawah hero dan bilah aksi HP memakai aksen perusahaan (kartu Cara mendaftar, Jejak Tahap, tombol).
- `docs/DESIGN.md`, `docs/warna.md` (tabel kontras aksen BMI di atas netral bawaan).

**Verifikasi:** frontend `npx eslint src` bersih, `npx vitest run`: 414 lulus (59 berkas). Kontras semua pasangan aksen BMI di atas netral bawaan diuji dengan `contrast-check.py`: terendah 4.55:1, PASS. Di browser (server dev): `/lowongan` 1366px terang dan gelap menampilkan tombol Lihat detail dan meter kursi biru untuk DTECH serta merah untuk BMI berdampingan; detail BMI `/lowongan/19` dengan kartu Cara mendaftar merah; beranda 1366px dan 375px tanpa gulir samping.

## 2026-11-11: Detail lowongan publik: pita fakta di hero dan bagian Selama PKL

**Ruang lingkup:** frontend | docs

**Alasan:** masukan pengguna atas desain ulang sebelumnya: tata letak masih kurang rapi. Hero menyisakan celah lebar di tengah bila nama divisi pendek, kolom kiri hanya berisi persyaratan dan lokasi sehingga jauh lebih pendek dari kartu Cara mendaftar, dan ketentuan yang dibutuhkan siswa (jam kerja, dokumen) hanya ada di beranda.

**Perubahan:**

- `frontend/src/views/public/QuotaDetailView.vue`: judul dan aksi sebaris mulai 1024px, lalu pita fakta tiga sel selebar hero (kursi, batas daftar, periode) menggantikan panel samping; bagian baru Selama PKL (waktu kerja dan shift, dokumen setelah diterima, rekening uang saku) sebelum Lokasi PKL.
- `frontend/src/lib/ketentuan-pkl.js` (baru): jam kerja, daftar dokumen, dan aturan rekening dipakai bersama beranda dan detail lowongan. Daftar dokumen kini mencantumkan surat pernyataan bermaterai (wajib sejak 2026-11-10, tidak wajib untuk mahasiswa) yang sebelumnya belum ada di beranda.
- `frontend/src/views/public/PublicHomeView.vue`: memakai data ketentuan bersama dan menampilkan catatan dokumen.
- `docs/DESIGN.md`: uraian detail lowongan.

**Verifikasi:** frontend `npx eslint src` bersih, `npx vitest run`: 414 lulus (59 berkas). Di browser (server dev, `/lowongan/19`): lebar 2743px (setara layar 1920 di zoom 70%, seperti tangkapan layar pengguna), 1366px terang dan gelap, serta 375px tanpa gulir samping; tinggi kolom kiri 792px dan kartu Cara mendaftar 780px di desktop.

## 2026-11-11: Desain ulang detail lowongan publik

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: halaman detail lowongan publik dibuat lebih bagus. Sebelumnya judul dan fakta utama tenggelam di kartu putih yang lebar, kartu Cara mendaftar berisi tiga paragraf dan dua tombol setara sehingga lebih tinggi dari isi utama, dan lokasi baru terlihat setelah menggulir kolom samping.

**Perubahan:**

- `frontend/src/views/public/QuotaDetailView.vue`: hero biru navigasi seperti beranda publik (panel bersudut di dalam aplikasi) dengan sasaran, nama divisi besar, workshop, jurusan, aksi utama, dan Salin tautan; panel fakta kursi (meter), batas daftar (sisa hari), dan periode (lamanya). Isi utama: persyaratan, tentang penempatan, dan kartu Lokasi PKL. Cara mendaftar memakai Jejak Tahap empat langkah per jalur dengan pilihan Sekolah/kampus atau Mahasiswa bila keduanya terbuka; akun yang sudah masuk hanya melihat jalurnya. Bilah aksi HP: Bagikan dan Cara mendaftar untuk tamu.
- `frontend/src/views/public/QuotaDetailView.test.js` (baru): isi hero dan lokasi, pilihan jalur tamu, lowongan khusus SMK/SMA, dan jalur akun instansi serta mahasiswa.
- `docs/DESIGN.md`: uraian detail lowongan.

**Verifikasi:** frontend `npx eslint src` bersih, `npx vitest run`: 414 lulus (59 berkas). Di browser (server dev, `/lowongan/19`): 1920, 1366, dan 375px terang serta 1366px gelap tanpa gulir samping; tombol jalur setinggi 44px dan bisa dicapai dengan Tab; memilih Mahasiswa mengganti langkah dan tombol menjadi Masuk sebagai mahasiswa; sebagai akun instansi halaman `/cari-lowongan/19` tanpa pilihan jalur dan Daftar PKL ini membuka dialog Daftarkan siswa.

**Catatan:** beranda publik (hero, bagian Siapa mendaftar, alur, tanya jawab) dan kaki halaman masih menyebut bahwa pendaftaran hanya oleh sekolah atau kampus, padahal mahasiswa kini bisa melamar sendiri.

## 2026-11-11: Lowongan dan data demo memakai divisi dan workshop asli

**Ruang lingkup:** backend | docs

**Alasan:** permintaan pengguna: lowongan seed memakai nama divisi dan workshop yang sebenarnya, dan divisi rekaan dihapus. Lowongan BMI sudah memakai nama asli; lowongan dan data demo DTECH masih memakai divisi rekaan (Produksi, Maintenance, Quality Control, Logistik) dengan workshop rekaan (WS Perakitan, WS Pengecatan, WS Mekanik, WS Elektrik, WS Inspeksi, WS Gudang).

**Perubahan:**

- `backend/prisma/seed.js`: divisi contoh DTECH menjadi ASSEMBLY PART (WORKSHOP BENER, WORKSHOP NOBOREJO), Integrator Electrical (WORKSHOP NOBOREJO), dan OP CNC (WORKSHOP NOBOREJO), tanpa deskripsi dan kegiatan rekaan; workshop akun `divisi@epkl.test` menjadi WORKSHOP BENER.
- `backend/prisma/seed-demo.js`: satuan kerja demo `UNITS` memetakan cerita demo ke divisi dan workshop asli (perakitan dan pengecatan ke ASSEMBLY PART, mekanik dan elektrik ke Integrator Electrical, inspeksi ke OP CNC, gudang ke INVENTORY PF); peta workshop berkunci satuan kerja karena nama workshop asli dipakai banyak divisi. Surat pernyataan selalu ikut diunggah dan diverifikasi supaya peserta demo bisa Data Lengkap (seed demo dari database kosong gagal sejak surat pernyataan wajib 2026-11-10).
- Database dev (skrip sekali jalan, di luar repo): 16 kebutuhan, 17 peserta, 4 akun PIC, dan 1 rolling DTECH dipindah dari divisi dan workshop rekaan ke pasangan asli yang sama dengan `UNITS`; 4 divisi rekaan dan 6 workshop rekaan dihapus.

**Verifikasi:** `npx eslint prisma` bersih. Seed dasar dan seed demo dijalankan pada database sementara yang baru dimigrasi (penyimpanan berkas sementara, tanpa GOWA): selesai tanpa galat, lowongan dibuka DTECH dan BMI semuanya bernama asli, tidak ada divisi rekaan, peserta demo tersebar dari Menunggu Data sampai Selesai; database dan berkas sementara lalu dihapus. Uji kering skrip database dev cocok dengan inventaris sebelum diterapkan. `GET /public/quotas` di server dev: 10 lowongan, semuanya bernama asli.

**Catatan:** deskripsi divisi dan kegiatan workshop rekaan (tampil di beranda publik dan kartu lowongan) tidak dipindah ke divisi asli karena isinya bukan dari klien; kolomnya kosong sampai diisi HRD. Teks alasan kebutuhan demo tetap seperti semula. Email akun PIC demo (`maintenance@`, `qc@`, `logistik@epkl.test`) tidak diganti supaya login demo tetap sama. Surat dan sertifikat PDF demo yang sudah dibuat masih menyebut nama lama.

## 2026-11-11: Jalur mahasiswa melamar sendiri dan sasaran kuota

**Ruang lingkup:** backend | frontend | docs

**Alasan:** keputusan klien: pendaftaran lewat instansi khusus siswa SMK/SMA sederajat. Mahasiswa aktif boleh melamar sendiri dengan CV dan dokumen magang kampus pada umumnya; MOU tetap diurus kampus. Jawaban klien: surat pengantar kampus wajib; kampus tetap boleh mendaftarkan mahasiswanya; kampus tanpa MOU dihubungi HRD; surat pernyataan untuk mahasiswa opsional tetapi isiannya tetap ada; hanya mahasiswa aktif.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261111100000_jalur_mahasiswa/migration.sql`: peran `mahasiswa`; enum `request_audience`, `student_level`, `internship_type`; kolom `placement_requests.sasaran` (bawaan `semua`); tabel `student_profiles` dan `student_application_details`.
- `backend/src/modules/students/` (baru): pilih jenis akun mahasiswa, profil (kampus lewat `resolveSchool` tanpa menjadikan mahasiswa kontak kampus), pencarian kampus, lamaran (validasi kuota bersama, detail lamaran di transaksi yang sama), daftar lamaran, unduh sertifikat. `backend/src/routes.js`: dipasang di `/my/mahasiswa`.
- `backend/src/modules/institutions/institutions.service.js`: logika cari-atau-buat instansi dipisah menjadi `resolveSchool`.
- `backend/src/modules/applications/applications.service.js`: aturan sasaran kuota (`AUDIENCE_MISMATCH`), `createInTransaction` diekspor dengan kait `afterCreate`, lamaran mandiri tanpa tautan status terpisah dan memakai email `bukti-lamaran` (template baru), akun instansi tidak melihat lamaran mandiri.
- `applicants.repository.js`: detail pelamar membawa `studentDetail`. `files.schema.js`, `files.service.js`: kategori `cv`, `ktm`, `transkrip`; HRD membuka berkas lamaran perusahaannya saja.
- `participants.service.js`, `participants.repository.js`: surat pernyataan opsional untuk peserta universitas dan politeknik.
- `requests.schema.js`, `public.routes.js`, `public.service.js`: isian `sasaran` dan saringan `sasaran` di portal.
- `auth.service.js`, `users.*`: login Google dan daftar akun untuk peran mahasiswa; `/auth/me` memuat `studentProfile`.
- `backend/tests/students.test.js` (baru), `backend/tests/requests.test.js`: akun, profil, lamaran, sasaran, akses berkas, surat pernyataan.
- Frontend baru: `api/students.js`, `components/InstitutionNameInput.vue`, `components/StudentApplicationDialog.vue`, `views/mahasiswa/AccountTypeView.vue`, `StudentProfileView.vue`, `StudentApplicationsView.vue`, `lib/provinces.js` (dipindah dari Identitas instansi), test `StudentFlow.test.js`.
- Frontend diubah: `router/index.js` (rute dan guard jenis akun serta profil mahasiswa), `lib/navigation.js` (menu mahasiswa, menu aktif mencocokkan nama rute), `layouts/AppLayout.vue` (`meta.titleFor`), `QuotasView.vue`, `QuotaDetailView.vue`, `QuotaCard.vue` (dan test-nya), `RequestFormDialog.vue`, `RequestDetailView.vue` (Peserta yang dicari), `ApplicantDetailView.vue` (isian lamaran mahasiswa), `LoginView.vue`, `RoleSwitcher.vue`, `UsersView.vue`, `InstitutionView.vue`, `lib/status.js`.
- `docs/instruksi-alur-pengeerjaan.md`, `docs/api.md`, `docs/openapi.json` (dibuat ulang), `docs/DESIGN.md`.

**Verifikasi:** `npx prisma migrate deploy` ke DB dev berhasil. Backend `npx eslint src tests` bersih, `npx vitest run`: 354 lulus (34 berkas). Frontend `npx eslint src` bersih, `npx vitest run`: 410 lulus (58 berkas). Di browser lewat backend uji terpisah (tanpa job, tanpa API Indonesia, tanpa GOWA) dengan akun uji sementara: masuk diarahkan ke Pilih jenis akun, Lanjut sebagai mahasiswa membuka Profil, profil tersimpan dengan kampus yang sudah ada, Cari lowongan menampilkan 10 lowongan dengan tombol Lamar, dialog lamar mengirim lamaran REG-2026-0015, Lamaran saya menampilkan peringatan MOU kampus, dan HRD melihat studi, jenis magang, periode, CV, dan KTM di detail pelamar; 375px tanpa gulir samping. Email bukti lamaran uji dihapus dari antrean sebelum terkirim, lalu akun, profil, lamaran, berkas, dan audit uji dihapus dari DB dev.

**Catatan:** nomor registrasi REG-2026-0015 terpakai oleh lamaran uji. Server backend dev yang sedang berjalan perlu dijalankan ulang (Prisma Client dan rute baru). Pencarian kampus di halaman Identitas instansi dan profil mahasiswa masih dua salinan pola yang sama; `InstitutionNameInput` baru dipakai di profil mahasiswa. Surat balasan untuk lamaran mandiri dikirim ke mahasiswa (kontak pengajuan); tembusan ke kampus belum ada.

## 2026-11-11: Kuota final tidak melebihi usulan dan HRD bisa menutup pendaftaran

**Ruang lingkup:** backend | frontend | docs

**Alasan:** hasil pencocokan sistem dengan alur umum PKL 10 tahap. Tahap 2: kuota final boleh lebih kecil dari usulan, tetapi HRD bisa mengesahkan jumlah lebih besar. Tahap 3: kuota Dibuka → Terpenuhi saat penuh atau ditutup HRD, tetapi HRD belum bisa menutup secara manual.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261111080000_tutup_kuota_manual/migration.sql`: kolom `placement_requests.closed_by` (FK users), `closed_at`, `close_reason`.
- `backend/src/modules/requests/requests.service.js`: transisi `dibuka` → `terpenuhi` boleh oleh sistem atau HRD (`assertTransition` menerima daftar pihak); review menolak `jumlah` di atas usulan; `close` mengunci baris kuota, mengisi kolom penutupan, mencatat audit `close` dengan alasan, dan memberi tahu PIC Divisi; detail membawa `terisi` dan `pelamarMenunggu`.
- `requests.schema.js`, `requests.routes.js`, `requests.controller.js`, `requests.repository.js`: `POST /requests/:id/close` (admin, hrd) dengan body `{ alasan }`; detail menyertakan `closer`.
- `backend/tests/requests.test.js`: state machine baru, jumlah di atas usulan ditolak, alur tutup pendaftaran (409 sebelum Dibuka dan sesudah ditutup, 403 Divisi, 400 tanpa alasan, kolom, audit, email PIC, hilang dari portal).
- `frontend/src/api/requests.js`, `frontend/src/views/kebutuhan/RequestDetailView.vue`: tombol dan dialog Tutup pendaftaran, kotak info setelah ditutup, label tahap Ditutup HRD, batas jumlah di dialog Setujui. Test baru `RequestDetailView.test.js`.
- `docs/api.md`, `docs/openapi.json` (dibuat ulang), `docs/instruksi-alur-pengeerjaan.md` (6.1 dan 5.3), `docs/DESIGN.md`.

**Verifikasi:** `npx prisma migrate deploy` ke DB dev berhasil dan `prisma migrate diff` terhadap skema kosong. Backend `npx eslint src tests` bersih, `npx vitest run`: 348 lulus (33 berkas). Frontend `npx eslint src` bersih, `npx vitest run`: 403 lulus (57 berkas). Di browser lewat backend uji terpisah tanpa job (1366px dan 375px): dialog Tutup pendaftaran pada REQ-2026-0006 menyebut "Sudah diterima 2 dari 3 peserta"; dialog Setujui REQ-2026-0008 memberi `max` 2; tidak ada gulir samping di HP. Penutupan sungguhan tidak dicoba di DB dev karena server dev mengirim email dan WhatsApp ke PIC; perilakunya diuji di test backend dan frontend.

**Catatan:** server backend dev yang sedang berjalan perlu dijalankan ulang supaya memakai Prisma Client dan rute baru.

## 2026-11-11: PKL Berjalan berisi data PKL berjalan dengan kolom sheet, tidak lagi sama dengan Data Diri PKL

**Ruang lingkup:** backend | frontend | docs

**Alasan:** koreksi klien: halaman PKL Berjalan dan Data Diri PKL isinya sama. Sejak perombakan tampilan 2026-11-10 tombol bagian Data Diri (Uang saku, BPJS, Identitas sertifikat, Dokumen dan kontak) ikut tampil di PKL Berjalan karena syarat `v-if="dataDiri"` terhapus, dan kedua halaman memuat semua status (117 peserta, termasuk Menunggu Data, Selesai, Dikembalikan). Klien meminta PKL Berjalan berisi data PKL berjalan seperti di spreadsheet, dengan kolom yang sama dengan sheet. Data Diri PKL sudah sesuai dan tidak diubah.

**Perubahan:**

- `backend/src/modules/participants/participants.schema.js`: query `lingkup=berjalan` di daftar dan unduhan peserta.
- `participants.service.js`: `lingkup=berjalan` hanya memuat status `aktif` dan `siap_mulai` (status lain menghasilkan daftar kosong); `meta.statusCounts` hanya kedua status itu; keterangan filter Excel menyebut "status Aktif dan Siap Mulai".
- `participants.repository.js`: item daftar dan baris ekspor membawa `statusSertifikat` (status penilaian akhir, `null` bila belum dinilai); baris ekspor membawa `penanggungJawab`.
- `participants.xlsx.js`, `participants.controller.js`: Excel PKL Berjalan dengan kolom tab "PKL Berjalan 2026 (new)": No, Nama, Asal sekolah, Mulai magang, Selesai magang, Area workshop, Divisi, Keterangan, Sertifikat, Jurusan, PIC; lembar "PKL Berjalan", berkas `pkl-berjalan-{perusahaan}-{tanggal}.xlsx`.
- `backend/tests/participants-export.test.js`: test lingkup berjalan (isi, jumlah per status, status lain kosong, tanpa lingkup tetap semua status, kolom dan isi Excel).
- `frontend/src/views/peserta/ParticipantsView.vue`: tombol bagian Data Diri hanya di Data Diri PKL; PKL Berjalan mengirim `lingkup=berjalan`, tab status Semua, Aktif, Siap Mulai, Unduh Excel berkolom PKL Berjalan, pesan kosong sendiri.
- `frontend/src/views/peserta/ParticipantRows.vue`: kolom Status dilepas; judul Mulai magang dan Selesai magang; kolom Sertifikat setelah Keterangan; kartu HP menyesuaikan. Test `ParticipantRows.test.js` dan `ParticipantsView.test.js` diperbarui.
- `docs/api.md`, `docs/openapi.json` (dibuat ulang), `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md`.

**Verifikasi:** backend `npx eslint src tests` bersih, `npx vitest run`: 346 lulus (33 berkas). Frontend `npx eslint src` bersih, `npx vitest run`: 400 lulus (56 berkas). Di browser sebagai HRD DTECH (1536px): PKL Berjalan 106 peserta (Aktif 66, Siap Mulai 40) tanpa tombol bagian, kolom sesuai sheet; Data Diri PKL tetap 117 peserta semua status dengan tombol bagian; 375px tanpa gulir samping; `/peserta?status=selesai` menampilkan daftar kosong. Excel PKL Berjalan diuji lewat fungsi backend dengan data dev: 106 baris, 11 kolom sheet.

**Catatan:** server backend dev yang sedang berjalan (`node --watch`) berhenti memuat ulang sejak 08:10, jadi Unduh Excel PKL Berjalan di server itu masih galat 500 sampai server dijalankan ulang. Kolom Keterangan di sheet berisi nama perusahaan (DTECH/BMI/Kampus) dan catatan rolling ada di kolom SERTIFIKAT; di E-PKL Keterangan tetap catatan HRD (masih kosong untuk peserta impor) dan Sertifikat diisi status penilaian akhir. Peserta Menunggu Data dan Data Lengkap hanya tampil di Data Diri PKL.

## 2026-11-10: Modal tidak lagi menimpa sidebar

**Ruang lingkup:** frontend | docs

**Alasan:** koreksi klien: modal detail peserta yang dilebarkan menimpa sidebar. Modal lain yang lebar (detail biasa 1152px, formulir 1024px) juga menimpa sidebar di laptop.

**Perubahan:**

- `frontend/src/layouts/AppLayout.vue`: variabel CSS `--lebar-sidebar` (16rem; 4.5rem bila sidebar diciutkan) mulai 1024px.
- `frontend/src/components/BaseDialog.vue`: mulai 1024px dialog berada di tengah area isi (`left` = lebar sidebar) dengan lebar maksimal layar − sidebar − 48px; ukuran `wide` maksimal 1600px di dalam area itu.
- `frontend/src/views/peserta/ParticipantDetailView.vue`: susunan dua kolom kartu kiri dan kolom kanan 26rem memakai container query `@container/detail` (isi modal minimal 80rem), bukan breakpoint layar, karena lebar modal kini bergantung pada sidebar.
- `docs/DESIGN.md`.

**Verifikasi:** frontend `npx eslint src` bersih, `npx vitest run`: 399 lulus. Diukur di browser (admin), tepi kiri modal terhadap tepi kanan sidebar (256px): detail peserta dan detail kebutuhan di 1920, 1536, 1366, dan 1024px semuanya mulai di 280px atau lebih. Kartu Data diri dan rekening tetap utuh tanpa menggulir di 1920×1080 (bawah 805 dari 1048) dan 1536×864 (813 dari 832); 1366×768 masih perlu menggulir sedikit.

## 2026-11-10: Detail peserta dilebarkan dan kartunya disusun ulang supaya data terlihat tanpa menggulir

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan klien: modal detail peserta dilebarkan dan kartunya disesuaikan supaya data terlihat tanpa menggulir.

**Perubahan:**

- `frontend/src/components/BaseDialog.vue`: ukuran `wide` (seperti `xl`, lalu sampai 94% layar maks. 1600px mulai 1536px). `DetailOutlet.vue`: ukuran modal dari `meta.modalSize`. `router/index.js`: kedua rute detail peserta `modalSize: 'wide'`; detail lain tetap `xl`.
- `frontend/src/views/peserta/ParticipantDetailView.vue`: alur tahap pindah ke kepala detail (kanan mulai 1280px); kotak info impor diganti satu baris keterangan di bawah sekolah; kartu tahap menjadi kartu "Lengkapi data peserta" yang hanya tampil untuk Menunggu Data; Data diri dan rekening dipindah sebelum Dokumen; mulai 1536px kartu kiri mengalir ke dua kolom dan kolom kanan 26rem; setiap kartu kiri menjadi container sendiri; daftar data diri label 9rem mulai lebar kartu 24rem dengan jarak baris lebih rapat dan padding 20px mulai 1536px.
- `docs/DESIGN.md`: detail peserta lebar.

**Verifikasi:** frontend `npx eslint src` bersih, `npx vitest run`: 399 lulus. Diukur di browser (HRD), tepi bawah kartu Data diri dan rekening terhadap tepi bawah modal: 1920×1080 805 dari 1048 (terlihat utuh; sebelumnya kartu mulai di y=475 dan terpotong), 1536×864 829 dari 832 (utuh), 1366×768 833 dari 736 (tetap perlu menggulir sedikit; kartu naik dari y=455 ke 301). Peserta Menunggu Data di 1920 gelap dan 375 terang: kartu Lengkapi data peserta tampil, tanpa gulir samping dan tanpa error halaman.

**Catatan:** di laptop 1366×768 kartu data diri masih terpotong sekitar 100px di bawah.

## 2026-11-10: HRD bisa melengkapi data diri peserta (kolom sheet DATA DIRI PKL)

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pertanyaan klien: banyak isian Data Diri PKL masih kosong, tetapi belum ada tempat untuk mengeditnya. Sebelumnya HRD hanya bisa mengubah penempatan, tanggal, keterangan, dan mengunggah dokumen; NIK, nama KTP, email, NISN, dan rekening hanya bisa diisi peserta lewat tautan data diri, yang hanya terkirim bila peserta berstatus Menunggu Data dan punya email (kebanyakan peserta impor sudah Aktif dan tanpa email).

**Perubahan:**

- `backend/src/modules/participants/participants.schema.js`: `PATCH /participants/:id` menerima `nik` (16 angka), `namaKtp`, `email`, `nisnNim`, `noRekening` (6–20 angka), `bankName`, `namaPemilikRekening`; string kosong mengosongkan.
- `participants.service.js`: NIK dan rekening dienkripsi saat disimpan; audit log mencatat nilai lama dan baru keduanya tersamar (`•••• 1234`).
- `backend/tests/participants-export.test.js`: test simpan terenkripsi, detail terbuka untuk HRD, audit tersamar, isian salah 400 per field, kosong menghapus, Divisi 403.
- `frontend/src/views/peserta/DataDiriDialog.vue` (baru) dan test-nya: dialog Ubah data diri dengan kolom sheet dikelompokkan Data BPJS, Uang saku, Identitas sertifikat, Kontak darurat; hanya isian yang berubah yang dikirim; galat per isian.
- `frontend/src/views/peserta/ParticipantDetailView.vue`: tombol Ubah data diri di judul bagian Data diri dan rekening; dibuka dari Data Diri PKL (`?bagian=data-diri`) menggulir ke bagian itu dan memfokuskan tombolnya; riwayat menamai field baru.
- `frontend/src/views/peserta/DataDiriRows.vue`: tautan detail membawa `bagian=data-diri`.
- `docs/api.md`, `docs/openapi.json` (dibuat ulang), `docs/DESIGN.md`.

**Verifikasi:** backend `npx eslint src tests` bersih, `participants`, `participants-export`, `openapi`: 35 lulus. Frontend `npx eslint src` bersih, `npx vitest run`: 399 lulus (56 berkas). Di browser sebagai HRD (1366px): klik peserta di Data Diri PKL membuka `/peserta/data-diri/70?bagian=data-diri` dengan fokus di Ubah data diri; NIK 4 angka menampilkan "NIK berisi 16 angka."; NISN diisi lalu tampil di detail dan tabel Data Diri; dikosongkan lagi lewat dialog; DB dev memastikan NISN kembali kosong dan audit log mencatat kedua perubahan.

**Catatan:** riwayat peserta id 70 di DB dev memuat dua catatan uji NISN. Tautan data diri untuk peserta yang sudah Aktif (usulan nomor 3) belum dikerjakan.

## 2026-11-10: Data Diri PKL kembali diawali identitas dan tempat PKL, kolom kategori hanya kolom sheet

**Ruang lingkup:** backend | frontend | docs

**Alasan:** koreksi klien atas entri sebelumnya: urutan kolom Data Diri PKL sempat dibalik (kolom kategori, mis. BPJS, sebelum data diri) mengikuti saran riset, padahal klien meminta setiap kategori diawali data diri dan tempat PKL sejajar seperti sheet; selain itu ada kolom yang tidak ada di sheet DATA DIRI PKL, padahal sudah disepakati kolomnya hanya kolom sheet.

**Perubahan:**

- `frontend/src/views/peserta/DataDiriRows.vue`: urutan kembali No, Nama, Asal sekolah, Mulai, Selesai, Area workshop, Divisi, lalu kolom kategori; dua baris judul seperti sheet (kelompok "Identitas dan tempat PKL" dan nama kategori bersorot). Sel tetap sebaris dengan tooltip.
- `frontend/src/views/peserta/data-diri-kategori.js`: kolom hanya dari sheet dengan nama sheet. Dihapus: Pemilik rekening dan Pilihan uang saku (Uang saku), BPJS (BPJS), Jurusan dan Tempat lahir (Identitas sertifikat). Diganti nama: Nama (sesuai KTP/KK), Kartu keluarga (KK), BPJS Ketenagakerjaan, Nomor HP ortu. Keterangan tombol bagian disesuaikan.
- `backend/src/modules/participants/participants.xlsx.js`: kolom Excel per kategori sama dengan layar; Tanggal lahir DD-MM-YYYY dan Nomor HP diawali 08 tetap, judul kolom memakai nama sheet. Unduhan lengkap PKL Berjalan tidak berubah.
- Test: `DataDiriRows.test.js`, `backend/tests/participants-export.test.js`. `docs/DESIGN.md`: urutan dan kolom Data Diri PKL.

**Verifikasi:** backend `npx eslint src tests` bersih, `participants-export`: 9 lulus. Frontend `npx eslint src` bersih, `npx vitest run`: 396 lulus. Di browser (HRD, 1366px): judul kolom keempat tab sesuai sheet dan diawali identitas dan tempat PKL, tanpa gulir samping halaman dan tanpa error halaman.

## 2026-11-10: Perombakan UX halaman daftar berdasarkan riset (judul sendiri, toolbar satu baris, tabel sebaris)

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan klien: tampilan halaman daftar masih tidak enak dipakai (lebih dari separuh layar habis untuk kontrol, kolom yang dicari di ujung kanan, baris tinggi karena teks patah, sorotan biru bersaing), diminta diperbaiki untuk semua halaman berdasarkan referensi dari internet, dengan judul halaman di baris sendiri tanpa fungsi lain. Riset: GitLab Pajamas Filtering (cari kiri berlebar terbatas, 3–5 dropdown filter, tombol Filters berlencana di layar kecil), PatternFly Filters (label filter tidak dibuat bila kontrolnya sudah menunjukkan nilai; Clear filters setelah label terakhir), MoJ Filter a list, Atlassian page header, IBM Carbon data table toolbar (aksi tabel di toolbar), panduan tabel data 137foundry/setproduct/MOZE (urutan kolom mengikuti keputusan pengguna, potong teks panjang dengan tooltip, baris 40–56px).

**Perubahan:**

- `frontend/src/layouts/AppLayout.vue`: judul di baris sendiri tanpa tombol; padding atas isi dirapatkan.
- `frontend/src/components/PageIntro.vue`: aksi halaman dipindah ke ujung kanan toolbar daftar (`#aksi-daftar`) setelah halaman terpasang, atau tampil di baris sendiri rata kanan bila tidak ada toolbar; keterangan 14px rapat di bawah judul.
- `frontend/src/components/ListToolbar.vue`: ditulis ulang. Cari berlebar terbatas (penuh di HP), filter utama (`inline`, tanpa chip lewat `inlineKeys`), tombol Filter dengan lencana filter panel, jumlah hasil di kanan, slot `end`, wadah `#aksi-daftar`; di bawah 768px filter utama masuk panel Filter; "Hapus semua" menjadi "Hapus filter". Prop `panelActive` diganti `inlineKeys`.
- `frontend/src/components/StatusTabs.vue`: tab bergaris bawah dengan lencana jumlah (bukan chip berbingkai), ber-`relative`.
- `frontend/src/components/button-classes.js`: label tombol tidak patah (`whitespace-nowrap`, `shrink-0`); `segmentedGroup` ber-`relative`.
- `frontend/src/views/peserta/ParticipantsView.vue`: Unduh Excel lewat `PageIntro` ke toolbar; kartu bagian Data Diri diganti tombol bagian segmented berikon di baris sendiri (keterangan di tooltip); label "Status" dihapus.
- `frontend/src/views/peserta/ParticipantRows.vue`: sel sebaris dengan potongan dan tooltip; "N dokumen menunggu" sebaris dengan kode.
- `frontend/src/views/peserta/DataDiriRows.vue`: satu baris judul; kolom kategori setelah Nama dengan judul bersorot; sel sebaris bertooltip.
- `frontend/src/views/surat/LettersView.vue`: deret tab Asal surat diganti dropdown filter utama dengan jumlah per asal; baris surat 3 baris (jenis dan peserta; nomor, sekolah, tanggal; asal).
- `frontend/src/views/audit/AuditLogView.vue`: tindakan, data, dan pelaku sebaris (3 baris menjadi 2).
- `frontend/src/views/admin/NotificationsView.vue`: penerima, subjek, dan alasan gagal sebaris dengan tooltip.
- `frontend/src/views/rolling/PlacementChangesView.vue`: filter Jenis menjadi baris toolbar (tanpa label di atas), jumlah usulan, dan aksi Ajukan di kanan.
- `frontend/src/views/absensi/AttendanceRecapView.vue`: keterangan kode dilipat di semua ukuran dengan tombol sebaris rentang periode; pilihan periode dilebarkan.
- `frontend/src/components/BaseField.vue`, halaman dengan filter utama: `inlineKeys`. Test: `ListToolbar.test.js` (filter utama tanpa chip, lencana, jumlah), `DataDiriRows.test.js` (urutan kolom), `LettersView.test.js` (dropdown asal), `ParticipantsView.test.js`, `ParticipantRows.test.js`, `StudentsMonitoringView.test.js` (tombol aksi dicari di dokumen karena di-Teleport).
- `docs/DESIGN.md`: kepala halaman, ListToolbar, tab status, tombol bagian Data Diri, sel tabel sebaris.

**Verifikasi:** frontend `npx eslint src` bersih, `npx vitest run`: 396 lulus (55 berkas). Diukur di 1366×768 (admin/HRD), posisi baris data pertama sebelum → sesudah: Surat 387 → 283 (tinggi baris 111 → 94), Rolling 321 → 274, Pengguna 310 → 265, Rekap absensi 371 → 351, Audit log tinggi baris 101 → 71, Pesan keluar tinggi baris 79 → 59; PKL Berjalan dan Data Diri PKL 365 dengan judul dan tombol bagian di baris masing-masing (baris tabel 57 → 53). Semua halaman yang dicek: tidak ada tombol atau navigasi di baris judul, aksi di toolbar (Unduh Excel, Tambah sekolah, Buat surat permohonan, Tambah pengguna, Kirim uji coba, Ajukan rolling), tanpa gulir samping di 1366px dan 375px, tanpa error halaman; toolbar PKL Berjalan satu baris mulai 1280px. BMI gelap 1366px dicek lewat tangkapan layar.

**Catatan:** Seleksi pelamar turun ke dua baris toolbar di 1280px (satu baris mulai 1440px). Pembekalan memakai baris aksi sendiri karena tidak punya toolbar daftar.

## 2026-11-10: Judul halaman pindah ke isi, bilah atas hanya berisi kontrol

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan klien: judul halaman tidak sejajar dengan header, melainkan di dalam isi supaya rapi; header hanya berisi yang berfungsi; berlaku untuk semua halaman.

**Perubahan:**

- `frontend/src/layouts/AppLayout.vue`: `h1` dihapus dari bilah atas; kepala halaman baru di awal `main` (judul besar di kiri, wadah `#aksi-halaman` di kanan, `meta.hideTitle` menyembunyikan judul secara visual); `provide('aksiHalaman')`. Tombol tema selalu di bilah atas (tidak lagi dipindah ke panel Akun di HP karena judul sudah tidak di sana).
- `frontend/src/components/PageIntro.vue`: aksi dipindah ke `#aksi-halaman` lewat `Teleport` bila di dalam `AppLayout`, tampil di tempat bila tidak; kalimat keterangan tetap di tempat.
- `frontend/src/components/UserMenu.vue`: tombol tema di panel Akun (`themeInPanel`) dihapus karena tidak dipakai lagi.
- `frontend/src/router/index.js`: Beranda `hideTitle` (sudah ada sambutan "Halo, …").
- `docs/DESIGN.md`: bilah atas dan kepala halaman.

**Verifikasi:** frontend `npx eslint src` bersih, `npx vitest run`: 395 lulus. Di browser: Kebutuhan, Sekolah dan MOU, Surat, Pengguna, Data Diri PKL, Beranda (admin terang 1440px), Kebutuhan BMI gelap 1440px, Kebutuhan dan Beranda 375px: tidak ada `h1` di bilah atas, judul di isi, tombol Tambah sekolah, Buat surat permohonan, dan Tambah pengguna di kanan judul; tanpa gulir samping, tanpa error halaman dan peringatan Teleport.

## 2026-11-10: Halaman daftar memakai pola resource index (filter utama terlihat, ringkasan hasil)

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan klien: halaman daftar dengan banyak tombol dan filter diminta lebih rapi, dengan riset layout halaman admin lebih dulu (contoh E-PROC hanya sebagai saran). Riset: Shopify Polaris resource index dan IndexFilters (tampilan, cari, filter, urutan dalam satu kartu, filter aktif sebagai pill), IBM Carbon data table (toolbar khusus aksi tabel, maksimal 5 aksi terlihat), dan panduan filter tabel Innovaccer, Visa, Lollypop, Auckland (chip filter aktif di bawah pencarian, Hapus semua, jumlah hasil terlihat). Pengguna memilih pola resource index dibanding gaya E-PROC dan panel filter samping.

**Perubahan:**

- `frontend/src/components/ListToolbar.vue`: slot `inline` untuk 1–2 filter utama di baris pencarian; tombol panel menjadi "Filter lainnya" bila ada filter utama, lencananya dari `panelActive`; baris ringkasan dengan jumlah hasil (`total`, `noun`, `aria-live`), chip filter aktif, dan Hapus semua (hanya bila ada filter). Lebar dasar pencarian disesuaikan supaya baris muat di 1440px.
- `frontend/src/components/BaseField.vue`: prop `hideLabel` (label hanya untuk pembaca layar).
- Filter utama: `ParticipantsView.vue` (Area workshop, Divisi; keterangan "Hanya divisi di …" dihapus karena daftar divisi sudah menyempit), `ApplicantsView.vue` (Kuota), `AuditLogView.vue` (Jenis data), `AttendanceRecapView.vue` (Divisi), `SchoolsView.vue` (Status MOU), `UsersView.vue` (Peran), `QuotasView.vue` (Jurusan, Divisi).
- Jumlah hasil di baris ringkasan untuk 14 halaman daftar (PKL Berjalan, Data Diri PKL, Rekap absensi, Pesan keluar, Proposal MOU, Sekolah dan MOU, Pengguna, Audit log, Pengajuan PKL instansi, Monitoring siswa, Kebutuhan, Nurturing, Lowongan, Surat).
- `ParticipantRows.vue`, `DataDiriRows.vue`: wadah gulir tabel ber-`relative`; sebelumnya teks pembaca layar ", urutkan" lolos dan melebarkan halaman 12px di 1024px (masalah lama).
- `ParticipantsView.test.js`: pemeriksaan keterangan divisi dihapus. `docs/DESIGN.md`: pola resource index.

**Verifikasi:** frontend `npx eslint src` bersih, `npx vitest run`: 395 lulus. Di browser: PKL Berjalan, Data Diri PKL, Seleksi pelamar, Sekolah dan MOU, Audit log (DTECH terang 1440px), PKL Berjalan BMI gelap 1440px, 1024px, dan 375px; tanpa gulir samping halaman (termasuk Kebutuhan dan Surat di 1024px); baris toolbar satu baris di PKL Berjalan mulai 1440px dan Seleksi mulai 1280px; tanpa error halaman.

**Catatan:** Seleksi pelamar dan Penilaian belum menampilkan jumlah hasil di baris ringkasan karena kata bendanya berganti sesuai tampilan (kuota/pelamar, divisi/peserta).

## 2026-11-10: Bagian Data Diri PKL menjadi kartu bagian, saringan status berlabel

**Ruang lingkup:** frontend | docs

**Alasan:** koreksi klien atas entri sebelumnya: tab kategori Data Diri PKL dan chip status sama-sama berbentuk kapsul, sehingga tidak jelas mana yang pindah bagian halaman dan mana yang menyaring tabel.

**Perubahan:**

- `frontend/src/views/peserta/ParticipantsView.vue`: tab kategori diganti empat kartu bagian (ikon, judul, keterangan isi; aktif berbingkai 2px `tautan`, latar `primer-lembut`, ikon solid `primer`), dua kolom sampai 1279px dan empat mulai 1280px; penggeser tab aktif dihapus karena kartu tidak lagi digulir. `aria-label` navigasi menjadi "Bagian data diri".
- `frontend/src/views/peserta/data-diri-kategori.js`: ikon (dompet, palang kesehatan, sertifikat, dokumen berlampiran) dan keterangan per kategori.
- `frontend/src/components/StatusTabs.vue`: prop `caption` untuk label terlihat di depan deret; PKL Berjalan dan Data Diri PKL memakai "Status".
- `ParticipantsView.test.js`: pemilih navigasi disesuaikan. `docs/DESIGN.md`: kartu bagian dan label Status.

**Verifikasi:** frontend `npx eslint src` bersih, `npx vitest run`: 395 lulus. Di browser: Data Diri PKL untuk DTECH terang (1440px, 1024px, 375px) dan BMI gelap (1440px); kartu aktif mengikuti `kategori`, klik Dokumen dan kontak membuka `?kategori=dokumen`; tanpa gulir samping dan tanpa error halaman.

## 2026-11-10: Tab dan pilihan dibuat jelas sebagai tombol di semua halaman

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan klien: tombol pengelompokan halaman (tab kategori Data Diri PKL) kurang jelas, dan semua tombol sejenis diminta diperbarui. Tab bergaris bawah dan pilihan berlatar tipis tidak terbaca sebagai tombol.

**Perubahan:**

- `frontend/src/components/button-classes.js`: gaya bersama `segmentedGroup`/`segmentedItem` (pindah sub-halaman atau tampilan; aktif solid `primer`, opsi `dense`) dan `chipGroup`/`chipItem` (saringan; berbingkai, aktif `primer-lembut` berbingkai `tautan`).
- Segmented: tab kategori Data Diri PKL (`ParticipantsView.vue`), tab Pengajuan PKL instansi (`ApplicationTabs.vue`), tab divisi/workshop di dialog Kompetensi penilaian (`AspectSettingsDialog.vue`), Per divisi/Semua peserta (`ViewToggle.vue`), Asal data (`ParticipantsView.vue`, dua kolom pada 1024–1279px), jenis Periode PKL (`ParticipantPeriodFilter.vue`).
- Chip: tab status di semua daftar (`StatusTabs.vue`), saringan status Pesan instansi (`MessageThreadsView.vue`). Kartu filter perusahaan (`CompanyFilter.vue`) berbingkai lebih tegas dan bercincin saat aktif.
- `docs/DESIGN.md`: aturan kontrol pilihan.

**Verifikasi:** frontend `npx eslint src` bersih, `npx vitest run`: 395 lulus. Di browser: Data Diri PKL (tab kategori, chip status, panel Filter) dan Penilaian (chip status, Per divisi/Semua peserta) untuk DTECH terang 1440px, BMI gelap 1440px, dan DTECH 375px; pilihan Asal data muat tanpa terpotong di 1440, 1024, dan 375px; tanpa gulir samping halaman dan tanpa error halaman.

## 2026-11-10: Sidebar BMI merah seperti logo, palet mode gelap BMI diselaraskan dengan merah

**Ruang lingkup:** frontend | docs

**Alasan:** koreksi pengguna atas entri sebelumnya: yang diminta sidebar berwarna merah seperti logo BMI (bukan hanya menu aktif dan tombol), dengan palet mode gelap yang serasi dengan merahnya.

**Perubahan:**

- `frontend/src/assets/main.css`: nav BMI terang memakai merah logo `#E62129` (nav-panel `#C4161E`), teks, label kelompok, penanda fokus, dan lencana chat putih; mode gelap nav merah tua `#A3171D` (nav-panel `#861217`, label `#F5D9DA`, lencana kuning). Latar gelap BMI berona merah tipis: `dasar #161112`, `permukaan #201819`, `permukaan-2 #2B2122`, `garis #3D3132`, `garis-kuat #8A7B7C`, `primer-lembut #3D1C1F`. Aturan menu aktif merah di atas nav dihapus; menu aktif kembali berupa pil putih bertulisan merah.
- `docs/warna.md` bagian 7: token dan tabel kontras dihitung ulang.

**Verifikasi:** frontend `npx eslint src` bersih, `npx vitest run`: 395 lulus. Kontras: putih di atas `#E62129` 4.55:1, di atas `#A3171D` 7.78:1, merah di atas pil putih 4.55:1, latar gelap baru semua pasangan teks dan garis PASS. Di browser sebagai HRD BMI: sidebar, kartu sambutan, dan bilah bawah HP merah di terang (1440px) dan merah tua di gelap (1440px dan 375px); tanpa error halaman.

**Catatan:** huruf P di logo E-PKL tetap biru logo produk (`#009FE3`) di atas sidebar merah; belum diubah karena merupakan aset logo.

## 2026-11-10: Tombol dibuat langsung terlihat, palet BMI dari merah logo dengan mode gelap arang

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna setelah approve: beberapa tombol tidak langsung terlihat oleh pengguna (aksi yang hanya berupa tulisan berwarna), dan tema BMI diminta memakai merah dari logo BMI dengan palet yang lebih nyaman terutama di mode gelap.

**Perubahan:**

- `frontend/src/components/button-classes.js`: primary ditambah bayangan tipis; secondary berbingkai `tautan` (sebelumnya abu-abu); text menjadi tonal (latar `tautan` 10%, hover 20%), bukan tulisan bergaris bawah; danger memakai hover warna, bukan garis bawah; varian baru `danger-soft` (tonal `bahaya`). Hover dinonaktifkan untuk tombol nonaktif. `BaseButton.vue` membaca daftar varian dari sini.
- `danger-soft` untuk pembuka aksi berisiko: Akhiri PKL dan Tolak dokumen (`ParticipantDetailView.vue`), Arsipkan MOU (`SchoolDetailView.vue`), Hapus gambar (`CompanyImageField.vue`), Hapus siswa (`SchoolApplicationDialog.vue`), Tolak perpanjangan (`ExtensionsView.vue`).
- Tautan aksi yang tampil sebagai tulisan dijadikan tombol: kaki kartu Beranda (`QueueCard.vue`: Lihat semua, Buka di …), Hapus semua (`ListToolbar.vue`), Coba lagi (`RoleSwitcher.vue`), Validasi/Lihat di halaman sekolah (`ProposalDetailView.vue`), Kembali ke daftar (`StudentActivityView.vue`), Lihat semua kebutuhan dibuka dan Buka Pesan keluar (`MonitoringView.vue`), Lihat PDF surat balasan (`ApplicantDetailView.vue`), Lihat alur pendaftaran dan Buka di Google Maps (`QuotaDetailView.vue`). Tautan nama data, nama file, tautan di dalam kalimat, dan remah navigasi tetap tautan.
- Sisa label "Master Data" di layar diganti "PKL Berjalan" (Beranda, Monitoring, Seleksi, Perpanjangan).
- `frontend/src/assets/main.css`: palet BMI baru dari logo (merah `#E62129`, krem `#F8F2E8`) dengan netral abu-arang hangat; mode gelap `dasar #141111`, `permukaan #1D1919`, `primer #FF6166`, `tautan #FF8A8E`, `di-bahaya #1A1212`; nav arang `#1D1817` berteks krem; di atas nav BMI menu aktif dan tombol memakai merah logo dengan teks putih.
- `docs/warna.md` bagian 7 (token dan tabel kontras dihitung ulang), `docs/DESIGN.md` (aturan tombol, Batal tonal).

**Verifikasi:** frontend `npx eslint src` bersih, `npx vitest run`: 395 lulus (55 berkas). Kontras palet BMI dihitung dengan rumus WCAG untuk semua pasangan teks, nav, dan garis di kedua mode: semua PASS (merah logo dengan teks putih 4.55:1). Di browser: Beranda, PKL Berjalan, Data Diri PKL, detail peserta, dan dialog Kompetensi penilaian untuk DTECH (terang dan gelap) dan BMI (terang, gelap, 375px): tombol tonal dan berbingkai terlihat jelas, menu aktif BMI merah, cincin fokus keyboard tampil, tanpa gulir samping dan tanpa error halaman.

**Catatan:** palet DTECH tidak diubah; yang berubah untuk DTECH hanya gaya tombol. Logo E-PKL di sidebar tetap biru di kedua perusahaan karena merupakan logo produk.

## 2026-11-10: Data Diri PKL dibagi empat tab kategori dengan unduhan Excel per kategori

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan klien: Data Diri PKL diurutkan per kategori seperti data HRD, supaya rekening masuk Uang saku, identitas masuk BPJS (ditarik petugas BPJS), dan sisanya untuk identitas sertifikat; setiap kategori tetap memuat data diri dan tempat PKL, dan ekspornya per kategori. Pengguna memilih empat tab (Identitas sertifikat terpisah dari Dokumen dan kontak).

**Perubahan:**

- `backend/src/modules/participants/participants.xlsx.js`: kolom dasar (No, Nama, Asal sekolah, Mulai, Selesai, Area workshop, Divisi) dan `DATA_DIRI` empat kategori; `phone08` dan tanggal DD-MM-YYYY untuk kategori BPJS; `participantsWorkbook` menerima kolom, nama sheet, dan jumlah kolom beku.
- `participants.schema.js`: `kategori` (`uang-saku`, `bpjs`, `sertifikat`, `dokumen`) di unduhan Excel. `participants.controller.js`: judul "Data Diri PKL: {kategori}" dan nama berkas `data-diri-pkl-{kategori}-…`. `participants.service.js`: audit unduhan mencatat kategori. `participants.repository.js`: Data Diri membawa `hubunganPemilik`, `butuhUangSaku`, `major`, `tempatLahir`.
- `backend/tests/participants-export.test.js`: test kolom keempat kategori, format BPJS, nama berkas, audit, kategori tidak dikenal 400.
- `frontend/src/views/peserta/data-diri-kategori.js` (baru): definisi kolom empat kategori. `DataDiriRows.vue`: ditulis ulang menjadi kolom dasar Identitas dan tempat PKL lalu kolom kategori; kartu HP berisi label dan isi kategori.
- `frontend/src/views/peserta/ParticipantsView.vue`: tab sub-halaman kategori (query `kategori`, saringan ikut, halaman kembali ke 1, tab aktif digeser ke tampilan di HP); Unduh Excel mengirim kategori dan memberi nama berkas per kategori.
- Test: `DataDiriRows.test.js` ditulis ulang, `ParticipantsView.test.js` (tab, unduhan, Hapus semua mempertahankan tab).
- `docs/api.md`, `docs/openapi.json`, `docs/DESIGN.md`.

**Verifikasi:** backend `npx eslint src tests` bersih; `participants-export`, `participants`, `openapi`: 34 lulus. Frontend `npx eslint src` bersih, `npx vitest run`: 395 lulus (55 berkas). Di browser sebagai HRD dengan saringan area WORKSHOP BENER: keempat tab menampilkan 41 peserta dengan kolom kategorinya, alamat `?area=WORKSHOP+BENER&kategori=…`, dan Unduh Excel memberi `data-diri-pkl-uang-saku-…`, `…-bpjs-…`, `…-sertifikat-…`, `…-dokumen-dtech-2026-11-10.xlsx`; 375px tanpa gulir samping dan tab Dokumen dan kontak terlihat; tanpa error halaman.

**Catatan:** unduhan Excel lengkap (semua kolom) tetap ada di PKL Berjalan.

## 2026-11-10: Master Data dibagi menjadi PKL Berjalan dan Data Diri PKL mengikuti sheet klien, kolom Keterangan

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan klien: Master Data dipisah per kategori seperti spreadsheet klien (tab DATA DIRI PKL, PKL Berjalan, dan Data PKL), dengan kolom mengikuti sheet. Pengguna memilih dua menu terpisah di sidebar dan kolom Keterangan berupa catatan bebas HRD.

**Perubahan:**

- `backend/prisma/migrations/20261110070000_keterangan_peserta/`, `schema.prisma`: kolom `participants.keterangan` (TEXT, boleh kosong).
- `backend/src/modules/participants/`: `PATCH /participants/:id` menerima `keterangan` (maks. 500, kosong menghapus, tercatat di audit log tanpa alasan); daftar membawa `keterangan`; Excel mendapat kolom Keterangan. Endpoint baru `GET /participants/data-diri` (admin, hrd; query sama dengan daftar) berisi kolom sheet DATA DIRI PKL dengan NIK dan rekening tersamar `•••• 1234`, plus `meta.statusCounts`.
- `backend/tests/participants-export.test.js`: test Data Diri (kolom, penyamaran, Divisi 403) dan Keterangan (simpan, daftar, Excel, audit, hapus, Divisi 403).
- `frontend/src/router/index.js`, `lib/navigation.js`: menu Master Data diganti **PKL Berjalan** (`/peserta`, ikon tabel) dan **Data Diri PKL** (`/peserta/data-diri`, rute detail `/peserta/data-diri/:id`).
- `frontend/src/views/peserta/ParticipantsView.vue`: prop `mode` (`berjalan`/`data-diri`) memilih sumber data dan tabel; saringan, pencarian, urutan, pilihan baris, dan unduhan sama. `DataDiriView.vue` (baru): pembungkus rute Data Diri, karena `RouterView` tanpa key memakai ulang instansi komponen yang sama.
- `frontend/src/views/peserta/ParticipantRows.vue`: kolom PKL Berjalan mengikuti sheet: Penanggung jawab diganti Keterangan, Jurusan, PIC; kartu HP ikut.
- `frontend/src/views/peserta/DataDiriRows.vue` (baru): tabel dua baris judul (Identitas PKL, Uang saku, Data BPJS, Dokumen, NISN, Kontak darurat) dan kartu HP.
- `frontend/src/views/peserta/ParticipantDetailView.vue`: bagian Keterangan (Tambah/Ubah, Simpan, Batal) di Penempatan dan periode; riwayat menamai field keterangan; tombol kembali menuju menu asal.
- `frontend/src/api/participants.js`: `listDataDiri`. Test: `DataDiriRows.test.js` (baru), `ParticipantRows.test.js`, `ParticipantsView.test.js`.
- `docs/api.md`, `docs/openapi.json` (176 operasi), `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md` (tabel `participants`).

**Verifikasi:** backend `npx eslint src tests` bersih, `npx vitest run tests`: 343 lulus (33 berkas); migration diterapkan ke DB dev. Frontend `npx eslint src` bersih, `npx vitest run`: 393 lulus (55 berkas). Di browser sebagai HRD: judul dan menu aktif PKL Berjalan dengan kolom No, Nama, Status, Asal sekolah, Mulai, Selesai, Area workshop, Divisi, Keterangan, Jurusan, PIC; pindah ke Data Diri PKL lewat sidebar memuat 117 peserta dengan kelompok kolom sheet; tidak ada angka 15 digit (NIK/rekening lengkap) di tabel; saringan area ikut (41 peserta WORKSHOP BENER); detail terbuka di `/peserta/data-diri/70`, Keterangan disimpan dan tampil di kolom PKL Berjalan, modal kembali ke daftar Data Diri dengan saringannya; mode gelap dan 375px tanpa gulir samping; tanpa error halaman. Keterangan uji di peserta id 70 dikosongkan lagi; entri riwayatnya tetap ada di audit log DB dev.

**Catatan:** nomor HP peserta hasil impor sheet tersimpan tanpa angka 0 di depan (mis. 81572131096) karena kolom di sheet berformat angka; perlu dibetulkan di impor atau data. Isi kolom Keterangan di sheet klien belum diimpor; HRD mengisinya dari detail peserta.

## 2026-11-10: Filter Master Data memakai Area workshop bernama unik, saling mempersempit dengan Divisi

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan klien: pilihan Workshop di filter Master Data mengulang area yang sama untuk setiap divisinya (WORKSHOP BENER dengan ASSEMBLY PART, BENDING, BUBUT, …), sehingga tidak bisa memilih satu area saja. Klien juga meminta filter lain dirapikan.

**Perubahan:**

- `backend/src/modules/participants/participants.schema.js`, `participants.service.js`: filter `area` (nama area workshop, tidak membedakan huruf besar, mencakup workshop bernama sama di semua divisi) untuk daftar dan unduhan Excel; baris filter Excel menyebut "area …". `workshopId` tetap diterima.
- `backend/tests/participants-export.test.js`: test filter area (dua divisi, gabungan dengan divisi, ekspor).
- `frontend/src/views/peserta/ParticipantsView.vue`: Workshop diganti **Area workshop** (nama unik, query `area`) dan ditaruh sebelum Divisi seperti urutan kolom tabel. Area dan Divisi saling mempersempit; keterangan "Hanya divisi di {area}." Chip filter aktif berawalan jenisnya (Area, Divisi, Sekolah, Jurusan).
- `ParticipantsView.test.js`: test area unik, saling mempersempit, dan chip.
- `docs/api.md`, `docs/openapi.json` (175 operasi), `docs/DESIGN.md`.

**Verifikasi:** backend `npx eslint src tests` bersih; `openapi`, `participants`, `participants-export`, `imported-participants`: 37 lulus. Frontend `npx eslint src` bersih, `npx vitest run`: 390 lulus. Di browser sebagai HRD: pilihan area "KANTOR CANDEN, WORKSHOP BENER, WORKSHOP NOBOREJO, WS …" tanpa nama divisi; memilih WORKSHOP BENER memberi `?area=WORKSHOP+BENER`, 41 peserta, semua berarea WORKSHOP BENER; pilihan Divisi menyusut ke 14 divisi di area itu; 375px tanpa gulir samping; tanpa error halaman.

**Catatan:** data area memuat "CANDEN" dan "KANTOR CANDEN" sebagai dua nama berbeda; kalau keduanya tempat yang sama, nama workshop perlu diseragamkan di Pengaturan. Tautan lama dengan `?workshop=` tidak lagi menyaring di Master Data.

## 2026-11-10: Dialog kompetensi penilaian disederhanakan, pilihan 20/50/100 baris di setiap daftar

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan klien: dialog kompetensi penilaian membingungkan (tiga lapis aturan umum/divisi/workshop, tombol "Salin kompetensi umum untuk diubah", dua istilah mirip, daftar awal kosong). Klien memilih bentuk tab per divisi dan workshop, dengan daftar yang langsung terisi kompetensi umum. Pilihan baris per halaman yang sebelumnya hanya di Master Data diminta ada di setiap halaman yang menampilkan daftar.

**Perubahan:**

- `frontend/src/views/penilaian/AspectSettingsDialog.vue`: ditulis ulang satu kolom (ukuran `md`). Tab "Divisi {nama}" dan satu tab per workshop (pola WAI-ARIA dengan panah, Home, End). Divisi tanpa daftar sendiri langsung terisi kompetensi umum; disimpan tanpa diubah tetap dikirim kosong supaya terus ikut kompetensi umum. "Kompetensi keahlian" diganti "Judul di sertifikat". Workshop memakai centang "Sama dengan divisi"; dilepas, daftarnya diisi dari daftar divisi. Validasi daftar kosong, nama kembar, dan nama < 2 huruf membuka tab yang bermasalah.
- `frontend/src/views/penilaian/AspectListEditor.vue`: props `fallback`/`fallbackLabel` dan keadaan kosong berbingkai dihapus; penghitung "n dari 12" pindah ke judul daftar; di bawah 640px tombol naik/turun/hapus turun ke baris kedua.
- `AspectSettingsDialog.test.js`, `AspectListEditor.test.js`: disesuaikan; test baru untuk isi otomatis dari kompetensi umum, daftar kosong ditolak, centang Sama dengan divisi, dan navigasi tab dengan keyboard.
- `frontend/src/lib/use-url-list.js`: `PAGE_SIZES = [20, 50, 100]`, otomatis aktif bila `limit` salah satunya; mengembalikan `pageSizes`. Opsi `pageSizes` per pemanggil dihapus.
- 15 halaman daftar yang memakai `useUrlList` meneruskan `:page-sizes` dan `@size` ke `ListPager`. `AuditLogView.vue`: bawaan 30 menjadi 50. `NotificationsView.vue` (Pesan keluar): query `per` dan pilihan yang sama. Lowongan publik (12), kartu siswa instansi (24), kotak pesan (30), dan daftar per kelompok tidak diubah.
- `docs/DESIGN.md`: dialog kompetensi penilaian dan aturan pilihan baris per halaman.

**Verifikasi:** frontend `npx eslint src` bersih, `npx vitest run`: 389 lulus (54 berkas). Di browser: dialog kompetensi sebagai HRD (1440px terang) dan Divisi (1440px gelap, 375px terang) tanpa gulir samping dan tanpa error; tab workshop tercentang menampilkan daftar divisi. Pilihan 50 per halaman: Master Data (1–50 dari 117), Pesan keluar (1–50 dari 239, `?per=50`), Surat (1–26 dari 26), Sekolah (1–36 dari 36); Audit log tampil "1–50 dari 548" dengan pilihan; Pengguna, Seleksi, dan Kebutuhan hanya satu halaman sehingga kaki daftar tidak tampil.

**Catatan:** pilihan ukuran tidak berlaku untuk daftar per kelompok di dalam halaman (pelamar per kuota, peserta per tahap Divisi, nilai per divisi), karena tiap kelompok punya paginasi sendiri yang tidak tersimpan di alamat.

## 2026-11-10: Paginasi panah dengan "Hal. x / y" di semua daftar, pilihan 20/50/100 baris di Master Data

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan klien dengan contoh tangkapan layar: kaki daftar memakai panah dan nomor halaman, bukan tombol Sebelumnya dan Berikutnya, dan Master Data punya pilihan 20, 50, atau 100 data per halaman.

**Perubahan:**

- `frontend/src/components/ListPager.vue`: ditulis ulang. Kiri rentang baris ("1–20 dari 72 peserta", atau total saja tanpa `perPage`); kanan `select` "N / halaman" bila `pageSizes` diisi (label tersembunyi "Baris per halaman", event `size`), panah kiri dan kanan 44px dengan `aria-label`, dan "Hal. x / y". Tetap tampil di satu halaman bila pilihan ukuran masih mengubah isi.
- `frontend/src/lib/use-url-list.js`: opsi `pageSizes`; ukuran dibaca dari query `per` (selain bawaan), `perPage` dan `setPerPage` dikembalikan. `setPerPage` membuka halaman yang memuat baris teratas sebelumnya. `clear()` mempertahankan `per`. `perPage` tidak ikut dikirim ke fetcher.
- `frontend/src/views/peserta/ParticipantsView.vue`: `pageSizes: [20, 50, 100]`, bawaan 100.
- 17 daftar lain yang memakai `useUrlList` mengirim `:per-page="perPage"`; `DivisionStage.vue`, `ApplicantGroup.vue`, `EvaluationDivision.vue` mengirim `:per-page="limit"`.
- `frontend/src/views/admin/NotificationsView.vue`: paginasi buatan sendiri diganti `ListPager`.
- `docs/DESIGN.md`: susunan halaman daftar butir 3 (paginasi) dan Master Data.

**Verifikasi:** frontend `npx eslint src` bersih, `npx vitest run`: 386 lulus (54 berkas). Di browser sebagai HRD: Master Data awal "1–100 dari 117 peserta, Hal. 1 / 2" dengan request `limit=100`; panah berikutnya ke `?halaman=2` (17 baris); pilih 20 dari halaman 2 ke `?halaman=6&per=20` (baris 101–117 tetap terlihat); panah sebelumnya ke halaman 5; reload mempertahankan pilihan; panah bawah dari keyboard pada select ke 50 ("51–100 dari 117"). Terang dan gelap dicek lewat tangkapan layar; 320px dan 390px tanpa gulir samping, panah dan nomor halaman tetap sebaris; tanpa error halaman.

## 2026-11-10: Master Data 100 baris per halaman, tema jadi satu tombol di bilah atas

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan klien: Master Data PKL menampilkan 100 peserta per halaman (sebelumnya 20), dan tema Terang/Gelap diganti satu tombol di kiri menu profil, tanpa pilihan "Ikuti sistem" karena tema awal otomatis mengikuti sistem.

**Perubahan:**

- `frontend/src/views/peserta/ParticipantsView.vue`: `useUrlList` memakai `limit: 100`, batas terbesar yang sudah diterima server, jadi backend tidak berubah. Daftar lain tetap 20.
- `frontend/src/stores/theme.js`: pilihan tersimpan hanya `light` atau `dark`; tanpa pilihan (termasuk nilai lama `system`) `data-theme="system"` sehingga mengikuti sistem. `isDark` membaca `prefers-color-scheme` dan ikut berubah saat mode sistem berganti; `toggle()` berganti ke kebalikan tema yang tampil lalu menyimpannya.
- `frontend/src/components/ThemeToggle.vue` (baru): tombol ikon 44px (bulan saat terang, matahari saat gelap) dengan `aria-label` dan tooltip "Pakai mode gelap/terang"; nada `app` dan `nav`.
- `frontend/src/layouts/AppLayout.vue`: `ThemeToggle` di kiri `UserMenu`. Bila bilah atas penuh (Ganti akun atau Kembali) di bawah 640px, tombol disembunyikan dan muncul di panel Akun.
- `frontend/src/components/UserMenu.vue`: tiga radio Tema dihapus; tombol tema di panel hanya untuk kondisi penuh di atas (`themeInPanel`).
- `frontend/src/layouts/SiteLayout.vue`: tombol tema beranda publik memakai `ThemeToggle tone="nav"` (dua mode, bukan tiga).
- `frontend/src/assets/main.css`: komentar mode gelap disesuaikan, aturan CSS tidak berubah.
- `docs/DESIGN.md`: bilah atas, header beranda publik, bagian 9 Tema, dan Master Data (100 baris per halaman).

**Verifikasi:** frontend `npx vitest run`: 386 lulus (54 berkas), `npx eslint` berkas yang diubah bersih, `npx vite build` berhasil. Backend `tests/openapi.test.js` lulus (backend tidak diubah). Di browser (Playwright, superadmin dan HRD): request Master Data `limit=100`, 100 baris di halaman 1 ("Halaman 1 dari 2, total 117 peserta"). Sistem terang tanpa pilihan: `data-theme=system`, tombol "Pakai mode gelap"; klik mengubah ke gelap dan tersimpan setelah reload; Enter dari keyboard mengganti tema. Sistem gelap: tampil gelap sejak awal, tombol "Pakai mode terang". Panel Akun tidak lagi memuat radio tema. HP 320px: HRD tombol di bilah atas (judul 195px), superadmin tombol di panel Akun (judul 107px) dan berfungsi; 640px tombol kembali di bilah atas; tanpa gulir samping dan tanpa error halaman.

**Catatan:** pengguna yang sebelumnya memilih "Ikuti sistem" kembali ke perilaku bawaan (mengikuti sistem); yang memilih Terang atau Gelap tetap memakai pilihannya. `docs/instruksi-alur-pengeerjaan.md` (checklist fase, menyebut tiga pilihan tema) tidak diubah karena berupa catatan fase lama.

## 2026-11-10: HRD mengoreksi nilai dan kompetensi saat finalisasi, sebelum sertifikat terbit

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: saat HRD memfinalisasi sertifikat, HRD perlu bisa membetulkan kompetensi (nama, jumlah, urutan, nilai) dan kompetensi keahlian peserta itu langsung, tanpa harus mengembalikan nilai ke Divisi.

**Perubahan:**

- `backend/prisma/migrations/20261110060000_koreksi_penilaian_hrd/`, `schema.prisma`: kolom `participant_evaluations.kompetensi_keahlian`, `corrected_by`, `corrected_at` (relasi `corrector` ke users).
- `backend/src/modules/evaluations/evaluations.service.js`, `.routes.js`, `.schema.js`: `PUT /evaluations/:participantId/correction` (admin, hrd; hanya status menunggu verifikasi). Kompetensi 1–12 tanpa kembar, nama dan urutan unsur kepribadian tetap, nilai akhir dihitung ulang, audit `koreksi_penilaian` dengan nilai lama dan baru. Divisi menilai: kompetensi keahlian disalin ke nilai dan koreksi sebelumnya dikosongkan. Sertifikat memakai kompetensi keahlian yang tersimpan bersama nilai, jadi pengaturan divisi yang berubah sesudahnya tidak ikut.
- `backend/tests/evaluations.test.js`: test koreksi (salin kompetensi keahlian, hak akses, validasi, hitung ulang, audit, terkunci setelah terbit).
- `frontend/src/views/penilaian/EvaluationCorrectionForm.vue` (baru): form koreksi berisi kompetensi keahlian, baris kompetensi (nama, nilai, naikkan, turunkan, hapus, tambah), nilai unsur kepribadian, nilai akhir yang dihitung ulang, galat per baris.
- `EvaluationDetailView.vue` dan testnya: tombol **Koreksi nilai** bagi HRD; selama koreksi, Verifikasi dan Kembalikan ke Divisi nonaktif; riwayat menyebut "Dikoreksi HRD"; ringkasan menyebut kompetensi keahlian tersimpan. `api/evaluations.js`: `correctEvaluation`.
- `docs/api.md`, `docs/openapi.json` (175 operasi), `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md` (tabel `participant_evaluations`).

**Verifikasi:** backend `npx vitest run`: 340 lulus (33 berkas), `npx eslint src tests` bersih; migration diterapkan ke DB dev dan `prisma migrate diff` kosong. Frontend `npx vitest run`: 386 lulus (54 berkas), `npx eslint src` bersih. Di browser sebagai HRD (tanpa menyimpan): form koreksi untuk nilai yang menunggu verifikasi tampil di 1366px dan 390px tanpa gulir samping, tombol Verifikasi tertahan selama koreksi terbuka.

**Catatan:** nilai lama yang dinilai sebelum migration belum punya kompetensi keahlian tersimpan; form koreksi dan sertifikat memakai pengaturan divisi/workshop untuk nilai itu. Divisi tidak diberi tahu otomatis saat HRD mengoreksi; jejaknya ada di riwayat modal dan audit log.

## 2026-11-10: Divisi mengatur sendiri kompetensi penilaian divisinya dan workshop-nya

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: kompetensi penilaian berbeda per divisi dan workshop, jadi setiap Divisi perlu bisa menambah, mengubah, dan menghapus kompetensinya sendiri. Sebelumnya hanya HRD yang bisa mengatur, lewat isian teks satu baris per kompetensi, dan form nilai Divisi hanya menyuruh menghubungi HRD.

**Perubahan:**

- `backend/src/modules/evaluations/evaluations.service.js`, `evaluations.routes.js`, `evaluations.schema.js`: `GET /evaluations/aspects` (divisi aktif beserta workshop, kompetensi umum, unsur kepribadian; Divisi hanya divisinya) dan `PUT /evaluations/aspects/:divisionId` (kompetensi dan kompetensi keahlian divisi beserta workshop dalam satu transaksi; Divisi lain 404, workshop milik divisi lain ditolak, nama 2–60 huruf, maks. 12, tanpa kembar). Setiap perubahan tercatat di audit log `divisions` `aspek_penilaian` dengan daftar lama dan baru.
- `backend/src/modules/references/references.schema.js`, `references.service.js`: `aspekPenilaian` dan `kompetensiKeahlian` dilepas dari `PATCH /divisions/:id` dan `/workshops/:id`, supaya hanya ada satu jalur ubah yang tercatat di audit log.
- `backend/tests/evaluations.test.js`: test aspek memakai endpoint baru, termasuk batas divisi, workshop asing, audit log, dan PATCH referensi yang kini menolak isian kompetensi.
- `frontend/src/views/penilaian/AspectListEditor.vue` (baru) dan testnya: daftar bernomor dengan isian per baris, tombol naikkan, turunkan, hapus, Tambah kompetensi (maks. 12), tanda nama kembar, keadaan kosong yang menyebut kompetensi yang berlaku dengan tombol salin.
- `frontend/src/views/penilaian/AspectSettingsDialog.vue` (ditulis ulang) dan testnya: memakai endpoint baru; Divisi langsung melihat divisinya, HRD memilih divisi; simpan sekaligus divisi dan workshop.
- `EvaluationsView.vue`: tombol **Kompetensi penilaian** juga untuk Divisi. `EvaluationDetailView.vue` dan testnya: tombol **Atur kompetensi** di form nilai Divisi; setelah disimpan, form memuat kompetensi baru dan nilai yang sudah diketik untuk nama yang sama tetap.
- `frontend/src/api/evaluations.js` (`getAspectSettings`, `saveAspectSettings`); `api/references.js` tanpa `updateDivision`/`updateWorkshop` (tidak dipakai lagi). `AuditLogView.vue`: label Divisi dan "Kompetensi penilaian diubah".
- `docs/api.md`, `docs/openapi.json` (174 operasi), `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md` (peran Divisi, tabel `divisions`).

**Verifikasi:** backend `npx vitest run`: 339 lulus (33 berkas), `npx eslint src tests` bersih. Frontend `npx vitest run`: 383 lulus (54 berkas), `npx eslint src` bersih. Di browser sebagai akun Divisi Maintenance (tanpa menyimpan): dialog tanpa pilihan divisi, salin kompetensi umum, tambah baris (fokus pindah ke baris baru), nama kembar ditandai, workshop menyebut kompetensi divisi yang berlaku; 1366px dua kolom, 390px satu kolom tanpa gulir samping.

**Catatan:** nilai yang sudah dikirim menyimpan kompetensinya sendiri, jadi perubahan kompetensi hanya berlaku untuk penilaian berikutnya atau saat Divisi memperbaiki nilai yang dikembalikan HRD. Unsur kepribadian tetap sama untuk semua divisi dan diatur admin di Pengaturan sistem.

## 2026-11-10: Halaman Data PKL digabung ke Master Data sebagai saringan Periode PKL

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: setelah Master Data berbentuk tabel seperti sheet, isi halaman Data PKL hampir sama (kolom, sumber data, pengguna). Satu-satunya yang tidak ada di Master Data adalah saringan rentang waktu PKL Berjalan (tahunan) dan PKL Kunci (cut-off). Data PKL cukup satu halaman, dengan filter yang diperbarui dan dirapikan. Unduhan cukup satu tombol Excel; CSV tidak dipertahankan.

**Perubahan:**

- `backend/src/modules/participants/participants.schema.js`, `participants.service.js`: query `periode` di `GET /participants` dan `/participants/export` (`YYYY` = PKL Berjalan, `YYYY-MM` = PKL Kunci dengan hari cut-off dari settings), berupa irisan tanggal masuk dan selesai yang bisa digabung dengan filter lain. `meta.periode` membawa jenis, rentang, dan judul; baris filter di Excel menyebut periode dan rentangnya.
- `participants.controller.js`: dengan periode, judul Excel "Data PKL Kunci periode …"/"Data PKL Berjalan …" dan nama berkas memuat `pkl-kunci-YYYY-MM` atau `pkl-berjalan-YYYY`.
- Dihapus: modul `backend/src/modules/reports/` (`/reports/pkl-berjalan`, `/reports/pkl-kunci`, unduhan CSV) dan pendaftarannya di `routes.js`.
- `backend/tests/monitoring.test.js`, `imported-participants.test.js`: test laporan dipindah ke `/participants?periode=` (irisan lintas tahun, cut-off dari settings, gabungan filter, scoping divisi, judul dan nama berkas Excel, `/reports` sudah 404).
- `frontend/src/views/peserta/ParticipantPeriodFilter.vue` (baru): baris pertama panel Filter berisi tombol Semua, Tahunan (PKL Berjalan), Cut-off (PKL Kunci), lalu tombol sebelum/sesudah dan select seperti Rekap absensi, rentang tanggal dari server, dan keterangan irisan.
- `frontend/src/views/peserta/ParticipantsView.vue` dan testnya: query `periode` (nilai salah bentuk diabaikan), chip "PKL Kunci periode …", nama berkas unduhan memuat periode.
- Dihapus: `frontend/src/views/laporan/ReportsView.vue`, `frontend/src/api/reports.js`, menu Data PKL di `lib/navigation.js`. `router/index.js`: `/laporan` dialihkan ke Master Data dengan periode dan filter lamanya (test di `router/index.test.js`). `MonitoringView.vue`: tautan "Daftar lengkap" kini ke Master Data status Aktif urut tanggal selesai.
- `docs/instruksi-alur-pengeerjaan.md` (7.6, ruang lingkup, peran Divisi, fase, daftar endpoint), `docs/DESIGN.md`, `docs/api.md`, `docs/openapi.json` (172 operasi).

**Verifikasi:** backend `npx vitest run`: 339 lulus (33 berkas), `npx eslint src tests` bersih. Frontend `npx vitest run`: 376 lulus (53 berkas), `npx eslint src` bersih. Di browser sebagai HRD DTECH: `/laporan?jenis=kunci&periode=2026-10` terbuka sebagai `/peserta?periode=2026-10` dengan chip periode dan jumlah per status di dalam periode; panel di 1366px dan 390px tanpa gulir samping halaman.

**Catatan:** Divisi sejak 2026-11-03 tidak memakai Data PKL (menunya Peserta divisi), jadi tidak ada akses yang hilang. Hari awal cut-off di pemilih bawaan memakai 26 untuk menentukan periode berjalan; rentang yang tampil tetap dari settings server.

## 2026-11-10: Master Data seperti spreadsheet klien, menggantikan tampilan per angkatan

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan klien lewat pengguna: tampilan per angkatan menyulitkan mencari nama siswa karena harus membuka tanggal masuk dulu, dan PIC divisi baru terlihat setelah membuka detail. Klien ingin tampilan seperti spreadsheet-nya (NAMA, ASAL SEKOLAH, MULAI MAGANG, SELESAI MAGANG, AREA WORKSHOP, DIVISI, PENANGGUNG JAWAB) supaya semua informasi langsung terlihat. Keputusan pengguna: tampilan lama dihapus (data peserta tetap), kolom sheet ditambah Status, tanpa warna baris, penanggung jawab dari PIC sheet lalu PIC kebutuhan.

**Perubahan:**

- `backend/src/modules/participants/participants.repository.js`: daftar membawa `penanggungJawab` (PIC dari sheet impor, atau nama PIC Divisi yang mengajukan kebutuhan). `participants.service.js`: nama dan id sebagai pengurut kedua supaya urutan stabil antarhalaman; data kerja untuk Divisi ikut membawa penanggung jawab.
- Dihapus karena tidak dipakai lagi: `GET /participants/groups` (route, controller, service, repository, schema) beserta testnya.
- `backend/tests/participants.test.js`: test penanggung jawab dan urutan tanggal masuk lalu nama.
- `frontend/src/views/peserta/ParticipantRows.vue` (ditulis ulang) dan test baru: kolom No, Nama (kode peserta dan dokumen menunggu verifikasi di bawahnya), Status, Asal sekolah, Mulai, Selesai, Area workshop, Divisi, Penanggung jawab; kepala kolom Nama, Mulai, Selesai mengurutkan naik atau turun dengan `aria-sort`; kolom nama tetap terlihat saat digulir ke samping; kartu di HP berisi informasi yang sama.
- `frontend/src/views/peserta/ParticipantsView.vue` dan testnya: tabel datar urut tanggal mulai (query `urut`), tombol Unduh Excel tanpa pilihan tampilan. Dihapus: `ParticipantCohort.vue` dan testnya, `listParticipantGroups`.
- `docs/DESIGN.md` (aturan Master Data per angkatan diganti), `docs/api.md`, `docs/openapi.json`.

**Verifikasi:** backend `npx vitest run`: 339 lulus (33 berkas), `npx eslint .` bersih. Frontend `npx vitest run`: 372 lulus (53 berkas), `npx eslint src` bersih. Di browser sebagai HRD DTECH: 1920px tabel muat tanpa gulir samping; 1366px kolom nama dan status terlihat, sisanya digulir di dalam tabel; 390px kartu tanpa gulir samping halaman.

**Catatan:** dari 100 peserta impor DTECH di database lokal, hanya 13 yang punya penanggung jawab di sheet saat diimpor, jadi sebagian besar kolom itu masih "–". BMI terisi 40 dari 41. Bila sheet DTECH terbaru sudah berisi PENANGGUNG JAWAB, kolomnya bisa diisi dengan impor ulang isian PIC saja.

## 2026-11-10: Nomor surat dan sertifikat per perusahaan per jenis, mengikuti nomor klien

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna memberi nomor yang biasa dipakai klien. DTECH: 11.001/DTECH-HRD/XI/2026 (balasan, permohonan, perpanjangan), 13.001/DTECH/XI/2026 (sertifikat), 69.001/DTECH/SKM/XI/2026 (surat keterangan), 15.006/DTECH-HR/XI/2026 (pengembalian dan PKL dikeluarkan). BMI: 09.001/BMI/HR/IX/2026 (balasan), 15.001/BMI/HR/VIII/2026 (permohonan, perpanjangan, pengembalian). Jawaban klien: urutan kembali ke 001 setiap tahun; satu kode dipakai bersama per kategori; sertifikat 4 digit dan BMI sama dengan DTECH; format BMI lainnya dan nomor awal tiap kode menyusul. Sebelumnya hanya ada satu format global untuk semua surat dan satu untuk sertifikat.

**Perubahan:**

- Migration `20261110040000_format_nomor_surat` dan `20261110050000_nomor_sertifikat_4_digit`, `backend/prisma/schema.prisma`: `companies.format_nomor` (JSON per jenis surat dan `sertifikat`) dengan format DTECH dan BMI di atas; pengaturan `letter_number_format` dan `certificate_number_format` dihapus. Format BMI untuk surat keterangan (`69.{nomor}/BMI/SKM/...`) dan PKL dikeluarkan (kode 15) masih sementara.
- `backend/src/modules/companies/companies.service.js`: `nextOfficialNumber` (isian `{nomor}`, `{nomor4}`, `{perusahaan}`, `{jenis}`, `{bulan_romawi}`, `{tahun}`; urutan per perusahaan per format per tahun, jadi jenis dengan format sama berbagi urutan) dan `setNumberFormats`. `companies.routes.js`: `PUT /companies/active/number-formats` (admin), setiap format wajib memuat `{nomor}` atau `{nomor4}`, audit `format_nomor`.
- `backend/src/modules/letters/letters.service.js` dan `evaluations/evaluations.service.js`: nomor surat dan sertifikat dari format perusahaan. `config/settings-definitions.js`: dua kunci lama dihapus.
- Test backend: `companies.test.js` (format per perusahaan, endpoint baru), `monitoring.test.js` (kode 69 dan 11 berbagi urutan sesuai kategori, pengembalian dan PKL dikeluarkan berbagi kode 15), `selection.test.js`, `evaluations.test.js`; `helpers.js` mengosongkan `kop_file_id` saat reset.
- `frontend/src/views/admin/CompanyProfileSection.vue` dan testnya: bagian **Format nomor surat dan sertifikat** di Identitas (delapan isian, contoh nomor langsung di bawah isian, disimpan terpisah); pratinjau gambar setelah unggah kini ikut memperbarui kop. `views/admin/SettingsView.vue`: dua isian format lama dihapus. `api/companies.js`: `updateNumberFormats`.
- `docs/api.md`, `docs/openapi.json`, `docs/instruksi-alur-pengeerjaan.md` (A17).

**Verifikasi:** backend `npx vitest run`: 339 lulus (33 berkas), `npx eslint .` bersih. Frontend `npx vitest run`: 369 lulus (53 berkas), `npx eslint src` bersih. Migration diterapkan di database lokal (checksum migration yang sudah diterapkan dicek tetap sama). Di browser sebagai admin: delapan format DTECH dengan contoh 11.001/DTECH-HRD/XI/2026 sampai 13.0001/DTECH/XI/2026.

**Catatan:** nomor awal tiap kode belum diisi, jadi surat pertama tahun ini mulai dari 001 (sertifikat 0001) walau klien sudah memakai nomor manual (mis. 15.006). Bila nomor awal sudah dikirim klien, urutan bisa dilanjutkan dengan mengisi `document_sequences` atau lewat isian baru. Nomor surat dan sertifikat yang sudah terbit tidak berubah.

## 2026-11-10: Kop surat berupa gambar per perusahaan, kop DTECH dari template klien

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna menyesuaikan kop DTECH dan kop BMI dari tautan di Excel review (butir 9). Kop DTECH adalah gambar header di semua tab dokumen Google Docs "SURAT PKL" (banner DTECH-ENGINEERING, "Value | Idea | Innovation", alamat Salatiga). Kop BMI ada di folder Google Drive klien yang belum bisa dibuka tanpa login, jadi belum dipasang.

**Perubahan:**

- Migration `20261110030000_kop_surat`, `backend/prisma/schema.prisma`: `companies.kop_file_id`.
- `backend/src/modules/companies/companies.service.js`: jenis gambar `kop` di `PUT/DELETE /companies/active/images/:jenis`; `letterProfile` membawa gambar kop (gambar hilang atau rusak dilewati).
- `backend/src/modules/letters/letters.pdf.js`: kop gambar selebar area tulis di atas surat; tanpa gambar atau gambar rusak tetap kop teks nama dan alamat.
- `backend/tests/letters-pdf.test.js` (baru) dan `evaluations.test.js`: kop dimuat ke PDF, gambar rusak dilewati, unggah dan hapus kop.
- `frontend/src/views/admin/CompanyProfileSection.vue`: kotak **Kop surat** di bagian "Gambar surat dan sertifikat" (empat kotak, dua kolom di tablet).
- `docs/api.md`, `docs/openapi.json`.
- Di luar git: gambar kop DTECH dari dokumen klien diunggah ke database dev lewat `PUT /companies/active/images/kop` sebagai admin (perusahaan `dtech`). Server lain perlu mengunggahnya sendiri di Pengaturan, Identitas.

**Verifikasi:** backend `npx vitest run`: 338 lulus (33 berkas), `npx eslint .` bersih. Frontend `npx vitest run`: 368 lulus, `npx eslint src` bersih. Contoh surat balasan dengan kop DTECH dirender ke PDF dan diperiksa sebagai gambar (satu halaman, kop selebar area tulis). Migration diterapkan di database lokal; server dev dimulai ulang supaya client Prisma baru terpakai.

**Catatan:** kop BMI menunggu akses folder Drive klien (dibuka untuk siapa saja yang punya tautan, atau berkasnya dikirim). Dokumen klien juga memuat gambar tanda tangan dan logo kecil; keduanya tidak dipakai karena permintaannya hanya kop. Sertifikat dan surat pernyataan tidak memakai kop ini (template klien keduanya berbeda).

## 2026-11-10: Surat pernyataan PKL bermaterai di form data diri

**Ruang lingkup:** backend | frontend | docs

**Alasan:** review klien butir 7 ("Penambahan: Surat Pernyataan PKL, bermaterai"). Dokumen instruksi dulu mencatat surat pernyataan ada di DBIS; pengguna menjelaskan DBIS khusus karyawan dan E-PKL untuk PKL dan magang, jadi klien meminta surat ini ada di E-PKL. Template dari tautan Google Docs di Excel review ("SURAT PERNYATAAN PKL"): identitas, delapan butir pernyataan, pilihan butuh atau tidak butuh uang saku dengan alasan, tanda tangan orang tua/wali, siswa di atas materai 10.000, dan guru pembimbing, kode formulir HRD-FRM-SKM-45-2026. Keputusan pengguna: siswa mengunduh surat terisi lalu mengunggah scan; wajib terverifikasi sebelum Data Lengkap; pilihan uang saku hanya keterangan; tanda "Sudah" dari sheet impor tetap berlaku.

**Perubahan:**

- Migration `20261110020000_surat_pernyataan`, `backend/prisma/schema.prisma`: jenis dokumen `surat_pernyataan`; `participants.nama_orang_tua`, `pekerjaan_orang_tua`, `butuh_uang_saku`, `alasan_uang_saku`; `companies.kode_formulir_pernyataan` (DTECH diisi HRD-FRM-SKM-45-2026); `surat_pernyataan` ditambahkan ke daftar dokumen wajib tersimpan bila belum ada di daftar mana pun.
- `backend/src/config/settings-definitions.js`: jenis dokumen baru dan bawaan dokumen wajib.
- `backend/src/modules/participants/statement.pdf.js` (baru): PDF A4 satu halaman mengikuti template klien; kotak pilihan uang saku diberi tanda silang, tanggal dikosongkan untuk ditulis saat tanda tangan, kode peserta dan kode formulir di kaki halaman.
- `backend/src/modules/participants/participants.service.js`, `.controller.js`, `.routes.js`, `.schema.js`: isian surat pernyataan di form data diri; `POST /public/participant-form/:token/surat-pernyataan` (pratinjau PDF dari isian yang sedang diketik, tanpa memakai tautan); data diri boleh dikirim sebelum scan ada dan tautan tetap berlaku sampai scan diunggah (`menungguSuratPernyataan`); `GET /participants/:id/surat-pernyataan` dan `POST /participants/:id/documents/:type` (HRD mengunggah dokumen, langsung terverifikasi, audit `unggah_hrd`); syarat Data Lengkap menerima tanda sheet untuk peserta impor.
- `backend/src/modules/participants/participants.xlsx.js`: kolom Surat pernyataan Master Data membaca dokumen yang diunggah lebih dulu, lalu tanda sheet; kolom baru orang tua/wali, pekerjaan, pilihan uang saku, dan alasannya.
- `backend/src/modules/attendance/`: pilihan uang saku sebagai keterangan di Rekap absensi (HRD dan admin) dan kolom "Pilihan di surat pernyataan" di Excel uang saku.
- `backend/src/modules/companies/`: isian `kodeFormulirPernyataan`.
- Test backend: `participants.test.js` (empat tes baru, tes lama disesuaikan dengan dokumen wajib ketiga), `attendance.test.js`, `dashboard.test.js` (dokumen wajib baru), `openapi.test.js` (endpoint publik baru).
- `frontend/src/views/public/DataFormView.vue`: bagian **Surat pernyataan** (nama dan pekerjaan orang tua/wali, pilihan uang saku, alasan, **Unduh surat pernyataan (PDF)**, unggah scan) dan pesan khusus bila data tersimpan tanpa scan. `lib/data-form-progress.js` dan testnya: penanda kemajuan lima bagian.
- `frontend/src/views/peserta/ParticipantDetailView.vue`: **Unduh surat pernyataan** dan **Unggah dokumen** (dialog jenis dan file) di kartu Dokumen; baris Orang tua/wali dan Uang saku di data diri.
- `frontend/src/views/absensi/AttendanceRecapView.vue` dan testnya: keterangan "Memilih tidak membutuhkan" di bawah nominal.
- `frontend/src/api/client.js` (`apiBlob` menerima opsi), `api/public.js`, `api/participants.js`, `lib/status.js`, `views/admin/SettingsView.vue`, `views/admin/CompanyProfileSection.vue`.
- `docs/api.md`, `docs/openapi.json`, `docs/instruksi-alur-pengeerjaan.md` (ruang lingkup, A14; baris "Surat pernyataan digital: ada di DBIS" dihapus).

**Verifikasi:** backend `npx vitest run`: 336 lulus (32 berkas), `npx eslint .` bersih, `npm run docs:openapi` diperbarui. Frontend `npx vitest run`: 368 lulus (53 berkas), `npx eslint src` bersih. Contoh PDF dirender dan diperiksa sebagai gambar (satu halaman). Migration diterapkan di database lokal. Di browser sebagai admin: kartu Dokumen dengan dua tombol baru, baris orang tua dan uang saku, dan unduhan surat pernyataan berhasil. Form data diri siswa tidak dicoba di browser karena membuat tautan baru mengirim email dan WhatsApp sungguhan dari database dev; alurnya diuji di test backend dan test frontend.

**Catatan:** peserta berstatus Menunggu Data yang mengirim data diri sebelum perubahan ini sekarang juga perlu surat pernyataan untuk Data Lengkap; HRD bisa mengirim tautan baru atau mengunggahkan scan-nya. Kota di surat memakai kota perusahaan (Pengaturan, Identitas).

## 2026-11-10: Perhitungan uang saku per periode cut-off dan unduhan Excel untuk Tutup Buku DBIS

**Ruang lingkup:** backend | frontend | docs

**Alasan:** review klien butir 16 ("Uang saku masuk ke Tutup Buku DBIS"). Klien memberi rumus: uang saku = (worktime PKL ÷ worktime periode bulan tersebut) × Rp600.000, dengan worktime PKL = total worktime aktual peserta dan worktime periode = total worktime efektif periode berjalan. Keputusan pengguna: ke DBIS lewat unduhan Excel dulu, nominal tidak dibulatkan, tanpa potongan e-meterai, dan hanya HRD serta admin yang melihat nominalnya.

**Perubahan:**

- `backend/src/utils/worktime.js`: `uangSaku(totalMenit, worktimePeriodeMenit, maksimal)`, disimpan sampai sen tanpa pembulatan lain.
- `backend/src/config/settings-definitions.js`: pengaturan `uang_saku_maksimal` (bawaan 600000).
- `backend/src/modules/attendance/attendance.service.js`: `GET /attendance/recap` untuk admin dan hrd membawa `uangSaku: { maksimal, worktimePeriodeMenit }` dan `uangSaku` per peserta. Worktime PKL = `totalMenit` yang sudah ada (worktime terjadwal dalam masa PKL dikurangi lost time); worktime periode = worktime terjadwal seluruh periode cut-off 26–25, jadi peserta yang masuk atau selesai di tengah periode mendapat bagian proporsional. Validasi menyimpan `worktimePeriodeMenit`, `uangSakuMaksimal`, dan `uangSaku` per peserta, dan audit mencatat total uang saku. `allowanceFile`: berkas Excel dari hasil validasi, dengan rekening terdekripsi, tercatat di audit `unduh_uang_saku`.
- `backend/src/modules/attendance/attendance.routes.js`: `GET /attendance/recap/:periode/uang-saku` (admin, hrd), 409 bila periode belum divalidasi.
- `backend/src/modules/attendance/attendance.xlsx.js`: `allowanceWorkbook` (judul, dasar hitung, rumus, kolom kode, nama, sekolah, divisi, bank, nomor rekening teks, worktime, lost time, total, worktime periode, uang saku, baris total).
- `backend/tests/attendance.test.js`: tiga tes baru (nominal dan proporsional, Divisi tanpa nominal; nominal dari Pengaturan dan tersimpan saat validasi; Excel hanya setelah validasi dan hanya HRD/admin).
- `frontend/src/views/absensi/AttendanceRecapView.vue` dan test baru `AttendanceRecapView.test.js`: kolom **Uang saku (Rp)** sampai sen untuk HRD dan admin, rumus dengan worktime periode dan nominal maksimal di keterangan, tombol **Unduh uang saku (Excel)** setelah validasi. Periode berjalan menampilkan "–" karena worktime-nya sudah menghitung hari yang belum terjadi.
- `frontend/src/api/attendance.js`: `downloadAllowance`. `frontend/src/views/admin/SettingsView.vue`: isian **Uang saku maksimal** di grup Periode cut-off dan uang saku.
- `docs/api.md`, `docs/openapi.json`, `docs/instruksi-alur-pengeerjaan.md` (ruang lingkup, A7).

**Verifikasi:** backend `npx vitest run`: 332 lulus (32 berkas), `npx eslint .` bersih, `npm run docs:openapi` diperbarui. Frontend `npx vitest run`: 367 lulus (53 berkas), `npx eslint src` bersih. Di browser sebagai admin, Rekap absensi cut-off Oktober 2026: kolom uang saku tampil (mis. total 149,75 jam dari 165 jam = Rp544.545,45; peserta yang masuk di tengah periode 132 jam = Rp480.000,00). Validasi dan unduhan tidak dijalankan di database dev supaya data demo tidak berubah; keduanya diuji di test backend.

**Catatan:**

- Libur nasional dan cuti bersama belum dikurangkan dari worktime periode, karena E-PKL belum punya daftar hari libur (worktime terjadwal hanya mengenal Minggu libur). Bila DBIS mencatat hari libur sebagai lost time, peserta tidak dirugikan karena pembilang dan penyebut sama-sama terjadwal; bila tidak, perlu daftar libur.
- Pengiriman otomatis ke Tutup Buku DBIS menunggu spesifikasi API-nya.
- Validasi lama (sebelum fitur ini) belum menyimpan uang saku; unduhannya menghitung dari total tersimpan dan Pengaturan saat ini. Validasi ulang menyimpan angkanya.

## 2026-11-10: Formulir di modal dilebarkan dan disusun berdampingan supaya tidak perlu digulir

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna. Modal yang isiannya banyak harus digulir dulu sebelum sampai ke tombol simpan. Pengguna memilih modal formulir dilebarkan ke 1024px dengan isian dua kolom, dan modal penilaian dengan dua kelompok nilai berdampingan. Keputusan ini mengubah aturan DESIGN.md (formulir 768px satu kolom), jadi DESIGN.md ikut diperbarui.

**Perubahan:**

- `frontend/src/components/BaseDialog.vue`: ukuran `lg` menjadi 1024px mulai layar 1024px (768px di 768–1023px). Ukuran baru `media` (tetap 768px) untuk kamera.
- `frontend/src/components/CameraDialog.vue`: memakai ukuran `media`.
- `frontend/src/views/penilaian/EvaluationDetailView.vue`: saat Divisi mengisi, formulir selebar modal. Kompetensi dan unsur kepribadian berdampingan mulai 1024px, catatan di kiri bawah, nilai akhir dan tombol kirim di kanan bawah, kartu sertifikat turun ke bawah formulir. Kotak nilai di samping labelnya di semua lebar (HP: tinggi isi 1804px menjadi 1516px).
- `frontend/src/views/kebutuhan/RequestFormDialog.vue`: bagian Penempatan dan Jurusan dan persyaratan berdampingan mulai 1024px.
- `frontend/src/components/SchoolApplicationDialog.vue`: kuota dan pemohon berdampingan di atas, daftar siswa selebar dialog di bawah; data tiap siswa tiga kolom mulai 1024px. Urutan bagian di semua lebar menjadi Kuota, Pemohon, Siswa. Label "Nomor HP atau WhatsApp pemohon" dipendekkan menjadi "HP atau WhatsApp pemohon" supaya sebaris.
- `frontend/src/views/rolling/PlacementChangesView.vue`: dua pilihan jenis usulan berdampingan; divisi, workshop, dan tanggal sebaris mulai 1024px.
- `frontend/src/views/penilaian/AspectSettingsDialog.vue`: divisi dengan kompetensi keahlian, dan kompetensi divisi dengan kompetensi workshop, berdampingan mulai 1024px.
- `frontend/src/components/SchoolForm.vue`: di wadah ≥768px (dialog Tambah sekolah) nama dengan jenis sebaris, dan tiga isian kontak sebaris.
- `frontend/src/views/admin/UsersView.vue`: dialog Tambah/Ubah pengguna naik ke ukuran `lg` dengan isian dua kolom.
- `docs/DESIGN.md`: aturan ukuran dialog dan susunan formulir di dialog diperbarui.

**Verifikasi:** `npx eslint src`: bersih. `npx vitest run`: 52 berkas, 364 tes lulus. Diukur di browser (Playwright, layar 1920×960, tinggi isi dibanding tinggi area isi modal): Kebutuhan PKL 716/716, rolling 480/480, Tambah pengguna 312/312, Aspek penilaian 516/516, Tambah sekolah 346/346, penilaian Divisi seluruh formulir sampai tombol kirim terlihat, Daftarkan siswa dengan satu siswa 1080 menjadi 863/790. Tanpa gulir menyamping di 390px, 900px, dan 1366px.

**Catatan:** Daftarkan siswa masih menyisakan gulir sekitar 70px untuk satu siswa dan bertambah per siswa. Di laptop 1366×657 formulir panjang tetap perlu digulir karena tinggi layarnya. Dialog kecil (512px) yang isinya sudah pendek tidak diubah.

## 2026-11-10: Modal penilaian tertutup setelah nilai terkirim ke HRD

**Ruang lingkup:** frontend

**Alasan:** permintaan pengguna. Setelah Divisi menekan "Kirim ke HRD" atau "Simpan dan kirim ulang ke HRD", modal penilaian tetap terbuka sehingga Divisi harus menutupnya sendiri padahal pengisian sudah selesai.

**Perubahan:**

- `frontend/src/lib/detail-modal.js`: berkas baru, kunci `CLOSE_DETAIL` untuk provide/inject fungsi penutup modal detail.
- `frontend/src/components/DetailOutlet.vue`: menyediakan fungsi `close()` lewat `provide(CLOSE_DETAIL, …)` supaya view detail bisa menutup modalnya sendiri; perilaku tutup sama dengan tombol ×, yaitu kembali ke halaman asal dan daftar memuat ulang datanya.
- `frontend/src/views/penilaian/EvaluationDetailView.vue`: setelah nilai berhasil dikirim, modal ditutup (toast sukses tetap muncul). Bila gagal, modal tetap terbuka dengan pesan galat. Tanpa `DetailOutlet` (mis. di tes), view memuat ulang detail seperti sebelumnya.
- `frontend/src/views/penilaian/EvaluationDetailView.test.js`: dua tes baru, modal ditutup setelah kirim berhasil dan tetap terbuka saat kirim gagal.

**Verifikasi:** `npx vitest run` di `frontend`: 52 berkas, 364 tes lulus. `npx eslint` pada berkas yang diubah: bersih.

**Catatan:** verifikasi dan pengembalian nilai oleh HRD tidak ikut menutup modal, karena setelah verifikasi HRD masih perlu melihat sertifikat yang terbit di modal yang sama.

## 2026-11-10: Sertifikat PKL mengikuti template klien: depan bertanda tangan dan cap, belakang daftar nilai dua kelompok

**Ruang lingkup:** backend | frontend | docs

**Alasan:** review klien butir 11, 18, dan 19. File `docs/Review E-PKL.xlsx` memuat dua gambar template: depan (kop berlogo, "SERTIFIKAT / PRAKTEK KERJA INDUSTRI", nomor `13.0128/DTECH/VII/2026`, nama dan instansi, periode, predikat, tanda tangan direktur dengan cap, kode formulir) dan belakang (daftar nilai: tabel kompetensi/sub kompetensi dan tabel unsur kepribadian dengan angka dan predikat huruf serta rata-rata, kompetensi keahlian, penanggung jawab). Pengguna menyetujui susunan ini.

**Perubahan:**

- Migration `20261110010000_sertifikat_template_klien`, `backend/prisma/schema.prisma`: `companies.penanda_tangan_sertifikat`, `jabatan_penanda_tangan_sertifikat`, `kode_formulir_sertifikat`, `cap_file_id`, `tanda_tangan_file_id`; `divisions`/`workshops.kompetensi_keahlian`. Pengaturan `evaluation_aspects` dan `certificate_number_format` bawaan lama diganti (hanya bila belum diubah admin). Nama penanda tangan tidak ditulis di repo.
- `backend/src/config/settings-definitions.js`: `evaluation_personality` (Disiplin, Tanggung Jawab, Komunikasi, Etos Kerja, Antusias Belajar); `evaluation_predicates` berformat "nilai_minimal huruf nama" (bawaan 90 A Sangat Baik, 80 B Baik, 70 C Cukup, 0 D Kurang); kompetensi umum bawaan tanpa unsur kepribadian; nomor sertifikat bawaan `13.{nomor4}/{perusahaan}/{bulan_romawi}/{tahun}` dengan token baru `{nomor4}`.
- `backend/src/utils/predicate.js`: `gradeOf` (huruf dan nama), `predicateOf`.
- `backend/src/modules/evaluations/`: nilai dua kelompok (`kelompok` kompetensi atau kepribadian, keduanya wajib), nilai akhir = rata-rata dari rata-rata kedua kelompok, `aspekKepribadian` dan `kompetensiKeahlian` di detail; `certificate.pdf.js` ditulis ulang menjadi dua halaman sesuai template, aksen mengikuti tema perusahaan, gambar logo, cap, dan tanda tangan bila diunggah.
- `backend/src/modules/companies/`: isian penanda tangan dan kode formulir sertifikat; `PUT`/`DELETE /companies/active/images/:jenis` (logo, cap, tanda_tangan; PNG atau JPG). `files/files.service.js`: HRD boleh membuka gambar identitas perusahaannya. `references/`: `kompetensiKeahlian` di divisi dan workshop.
- `frontend/src/views/penilaian/EvaluationDetailView.vue`: formulir dan tampilan nilai dua kelompok dengan rata-rata per kelompok. `AspectSettingsDialog.vue`: kompetensi keahlian per divisi dan workshop, label "kompetensi". `views/admin/CompanyProfileSection.vue` dan `CompanyImageField.vue` (baru): isian sertifikat dan unggah gambar. `views/admin/SettingsView.vue`: unsur kepribadian, predikat berhuruf, petunjuk format nomor sertifikat. `api/companies.js`: unggah dan hapus gambar.
- `backend/tests/helpers.js`: `resetDb` mengembalikan isian sertifikat dan gambar perusahaan (id gambar menunjuk ke tabel files yang dikosongkan; kebocoran ini sempat membuat test berkas lain gagal).
- Test: `backend/tests/evaluations.test.js` (dua kelompok, nomor sertifikat, predikat berhuruf, identitas dan gambar sertifikat, sertifikat dua halaman), `imported-participants.test.js`; `frontend`: `EvaluationDetailView.test.js`, `CompanyImageField.test.js` (baru), `AspectSettingsDialog.test.js`.
- `docs/api.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`, `docs/openapi.json`.

**Verifikasi:** backend `npx vitest run`: 329 lulus (32 berkas), `npx eslint .` bersih, migration diterapkan dan `prisma migrate diff` tanpa selisih. Frontend `npx vitest run`: 362 lulus (52 berkas), `npx eslint src` bersih, `npm run build` berhasil. Contoh sertifikat biru dan merah dirender ke PDF dan diperiksa sebagai gambar; lengkung hiasan digeser supaya tidak menimpa teks dan kode formulir diberi latar putih. Di browser sebagai superadmin: isian sertifikat dan tiga kotak gambar di Pengaturan, Identitas.

**Catatan:** istilah di sertifikat tetap "Praktik Kerja Lapangan" seperti surat (template klien menulis "Praktek Kerja Industri"). Arti kode 13 di nomor sertifikat belum dikonfirmasi, sama seperti kode 11 dan 15 di nomor surat. Logo, cap, dan tanda tangan perlu diunggah superadmin; database lokal sudah diisi nama penanda tangan, jabatan, dan kode formulir DTECH dari template klien. Database test sempat menyimpan identitas DTECH yang diubah test lama, dan sudah dikembalikan.

## 2026-11-10: Aspek penilaian per divisi dan workshop, predikat di sertifikat dan surat keterangan

**Ruang lingkup:** backend | frontend | docs

**Alasan:** review klien butir 11 ("Sertifikat: divisi menguji kompetensi dan nilai"); penilaian setiap divisi berbeda, sedangkan aspek penilaian hanya satu daftar untuk semua divisi. Pengguna menduga daftar penilaian per divisi dan workshop ada di tautan review klien; semua tautan diperiksa (sheet DTECH termasuk tab SERTIF, sheet BMI, template surat, surat pernyataan) dan daftar itu tidak ada. Template surat keterangan klien (tab SK PKL) hanya menyediakan "Kompetensi Keahlian yang Dipelajari" kosong dan "Predikat Umum: BAIK". Atas persetujuan pengguna ("gas semua"), aspek dibuat bisa diatur HRD per divisi dan per workshop, dengan predikat berentang bawaan.

**Perubahan:**

- `backend/prisma/schema.prisma`, migration `20261109110000_aspek_penilaian_per_divisi`: kolom `aspek_penilaian` (JSON, boleh kosong) di `divisions` dan `workshops`.
- `backend/src/modules/references/`: `PATCH /divisions/:id` dan `/workshops/:id` menerima `aspekPenilaian` (maks. 12, tanpa nama ganda; kosong disimpan NULL).
- `backend/src/config/settings-definitions.js`: pengaturan `evaluation_predicates` (bawaan 86 Sangat Baik, 71 Baik, 56 Cukup, 0 Kurang).
- `backend/src/utils/predicate.js` (baru): `predicateOf`.
- `backend/src/modules/evaluations/evaluations.service.js`: `aspectsFor` (workshop, lalu divisi, lalu umum), `sumberAspek` di detail, `predikat` di daftar dan detail, predikat ke sertifikat. `certificate.pdf.js`: baris Predikat di bawah Nilai akhir.
- `backend/src/config/letter-templates.js`, `letters/letters.service.js`, `letters/letters.pdf.js`: surat keterangan PKL memuat "Kompetensi Keahlian yang Dipelajari" (daftar bernomor dari aspek yang dinilai) dan "Predikat Umum" bila penilaian sudah diverifikasi, mengikuti template klien; blok daftar bernomor baru; jarak antarblok 0,7 baris dan cadangan blok tanda tangan 106pt supaya surat dengan lima kompetensi tetap satu halaman.
- `frontend/src/views/penilaian/AspectSettingsDialog.vue` (baru) dan testnya, `EvaluationsView.vue`: tombol **Aspek penilaian** untuk HRD/admin. `EvaluationDetailView.vue`: keterangan asal aspek untuk Divisi dan predikat di samping nilai akhir. `views/admin/SettingsView.vue`: isian Predikat nilai akhir; aspek umum diberi label baru. `api/references.js`: `updateDivision`, `updateWorkshop`.
- `frontend/src/components/FilterCombobox.vue`: teks pilihan terpilih semua saat fokus, supaya ketikan baru menggantikannya (ditemukan saat uji browser).
- Test: `backend/tests/evaluations.test.js` (aspek per workshop dan divisi, validasi, predikat, sertifikat, surat keterangan), `frontend/src/components/FilterCombobox.test.js`.
- `docs/api.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`, `docs/openapi.json`.

**Verifikasi:** backend `npx vitest run`: 327 lulus (32 berkas), `npx eslint .` bersih, migration diterapkan dan `prisma migrate diff` tanpa selisih. Frontend `npx vitest run`: 357 lulus (50 berkas), `npx eslint src` bersih, `npm run build` berhasil. Contoh surat keterangan (lima kompetensi, predikat) dan sertifikat (lima aspek, nilai akhir, predikat) dirender ke PDF lalu diperiksa sebagai gambar: surat satu halaman, sertifikat rapi. Di browser sebagai HRD DTECH: dialog Aspek penilaian menyimpan aspek divisi Produksi ke database; aspek contoh itu dikosongkan lagi sesudahnya.

**Catatan:** daftar kompetensi per divisi dan workshop belum ada dari klien; HRD mengisinya di halaman Penilaian. Cap dan tanda tangan pada sertifikat (butir 18 dan 19) menunggu gambar cap serta tanda tangan HRD dan Divisi.

## 2026-11-09: Perpanjangan dari HRD terhubung ke Divisi dan instansi; rekap absensi instansi semua periode

**Ruang lingkup:** backend | frontend | docs

**Alasan:** review klien butir 15 ("HRD bisa mengajukan perpanjangan periode PKL terhubung kepada instansi dan divisi"). Alurnya sudah ada, tetapi pemeriksaan menemukan tiga celah yang diminta pengguna diperbaiki: Divisi tidak diberi tahu untuk peserta tanpa kuota (hasil impor), persetujuan akhir gagal bila sekolah belum punya email kontak, dan instansi tidak melihat surat perpanjangan di aplikasi. Di sesi yang sama pengguna meminta unduhan rekap absensi instansi bisa semua periode atau bulan tertentu, bukan hanya enam bulan terakhir satu per satu.

**Perubahan:**

- `backend/src/modules/participants/extensions.service.js`: pengajuan oleh HRD memberi tahu PIC kuota, atau semua akun Divisi aktif di divisi peserta bila tidak ada. Persetujuan akhir tetap jalan bila sekolah belum punya email kontak; surat perpanjangan tertahan berstatus Disetujui dan respons membawa `suratTertunda`.
- `backend/src/modules/letters/letters.service.js`: `hasSchoolContact`. `participants.controller.js`: pesan yang meminta HRD mengisi email sekolah lalu mengirim dari menu Surat.
- `frontend/src/views/perpanjangan/ExtensionsView.vue`: pesan surat tertahan tetap di halaman, dengan tautan ke menu Surat.
- `backend/src/modules/student-monitoring/student-monitoring.service.js`: detail siswa untuk instansi memuat `surat` (surat tentang siswa yang sudah dikirim). `files/files.service.js`, `files.repository.js`: akun instansi boleh membuka berkas surat itu; instansi lain ditolak.
- `frontend/src/views/instansi/StudentActivityView.vue`: bagian **Surat** dengan tombol **Lihat surat** (pratinjau).
- `backend/src/modules/student-monitoring/`: `periode=semua` dan `meta.periodePertama`. `attendance/attendance.xlsx.js`: `recapAllWorkbook` (sheet Ringkasan lalu satu sheet per periode, urut naik); `attendance.service.js`: `nextMonth` diekspor.
- `frontend/src/views/instansi/StudentsMonitoringView.vue`: pilihan **Semua periode (n bulan)** sebagai bawaan, lalu setiap bulan dari periode berjalan sampai bulan pertama siswa PKL (paling banyak 36), dengan keterangan isi berkas.
- Test: `backend/tests/imported-participants.test.js` (alur HRD sampai instansi membuka surat), `student-monitoring.test.js` (semua periode), `frontend/src/views/instansi/StudentActivityView.test.js`, `StudentsMonitoringView.test.js`.
- `docs/api.md`, `docs/openapi.json`.

**Verifikasi:** backend `npx vitest run`: 325 lulus (32 berkas), `npx eslint .` bersih. Frontend `npx vitest run`: 353 lulus (49 berkas), `npx eslint src` bersih, `npm run build` berhasil. Di browser sebagai `sekolah@epkl.test`: dialog rekap menawarkan Semua periode lalu November, Oktober, September 2026; unduhan semua periode berisi sheet Ringkasan, Sep 2026, Okt 2026, Nov 2026 dengan total per siswa.

## 2026-11-09: Data PKL 20 baris per halaman, isi angkatan Master Data mengikuti semua filter

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna meminta tabel daftar berisi 20 orang per halaman, bukan 50. Hanya halaman Data PKL yang masih 50; Master Data sudah 20. Saat memeriksa ditemukan bahwa isi angkatan yang dibuka di Master Data belum memakai filter baru (workshop, jurusan, rentang masuk, asal data), sehingga bisa memuat peserta yang seharusnya tersaring.

**Perubahan:**

- `frontend/src/views/laporan/ReportsView.vue`: 20 baris per halaman (sebelumnya 50).
- `frontend/src/views/peserta/ParticipantCohort.vue`: isi angkatan meneruskan semua filter halaman.
- `backend/src/modules/participants/participants.service.js`: tanggal angkatan (`tanggalMasuk`) menang atas rentang masuk bila keduanya dikirim.
- Test: `frontend/src/views/peserta/ParticipantCohort.test.js` (baru), `backend/tests/participants-export.test.js` (angkatan dengan rentang masuk).

**Verifikasi:** backend `npx vitest run`: 323 lulus, `npx eslint .` bersih. Frontend `npx vitest run`: 350 lulus (49 berkas), `npx eslint src` bersih, `npm run build` berhasil. Di browser sebagai HRD DTECH: Data PKL menampilkan 20 baris, "Halaman 1 dari 5, total 89 peserta".

## 2026-11-09: Panel filter Master Data yang bisa dicari dan ekspor urut naik

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna meminta filter Master Data dibuat lebih bagus dan data di Excel urut naik supaya rapi. Setelah impor sheet ada lebih dari 30 divisi dan 26 sekolah, sehingga dropdown biasa sulit dipakai.

**Perubahan:**

- `frontend/src/components/FilterCombobox.vue` (baru) dan testnya: pilihan satu nilai yang bisa dicari dengan mengetik (pola combobox WCAG), isian kosong "Semua {nama}", tombol hapus pilihan, keterangan di kanan opsi.
- `frontend/src/views/peserta/ParticipantsView.vue`: panel filter berisi Divisi, Workshop (mengikuti divisi; mengganti divisi melepas workshop yang bukan miliknya), Sekolah atau kampus, Jurusan, rentang Tanggal masuk, Asal data (Semua, Pengajuan, Impor), dan Dokumen menunggu verifikasi sebagai tombol pilih. Semua filter tersimpan di alamat, tampil sebagai chip, dan ikut ke unduhan Excel.
- `backend/src/modules/participants/participants.schema.js`, `participants.service.js`: filter daftar `masukDari`, `masukSampai`, dan `asal`; kalimat filter di Excel menyebut workshop, jurusan, rentang masuk, dan asal data.
- `backend/src/modules/participants/participants.repository.js`: Excel urut naik, tanggal masuk terlama dulu lalu nama A sampai Z.
- Test: `backend/tests/participants-export.test.js` (urutan naik, filter baru di daftar dan ekspor), `frontend/src/views/peserta/ParticipantsView.test.js` (chip, workshop mengikuti divisi, asal data, dokumen).
- `docs/api.md`, `docs/DESIGN.md`, `docs/openapi.json`: filter baru dan pola `FilterCombobox`.

**Verifikasi:** backend `npx vitest run`: 323 lulus (32 berkas) setelah `npm run docs:openapi`, `npx eslint .` bersih. Frontend `npx vitest run`: 349 lulus (48 berkas), `npx eslint src` bersih, `npm run build` berhasil. Dicek di browser sebagai HRD DTECH: mengetik "pro" di Divisi menyaring daftar; memilih Produksi lalu Unduh Excel menghasilkan 7 peserta urut tanggal masuk lalu nama, dengan baris "Filter: divisi Produksi."; mode gelap; 390px tanpa luapan horizontal setelah tanggal masuk dibuat bertumpuk di HP.

## 2026-11-09: Unduh Excel di halaman Master Data, mengikuti filter

**Ruang lingkup:** backend | frontend | docs

**Alasan:** review klien butir 1 ("Master Data bisa diunduh Excel secara lengkap"). Pengguna meminta unduhan ada di halaman Master Data, bukan Data PKL, supaya semua status (menunggu data, mengundurkan diri, dikembalikan, dan lainnya) ikut terlihat, dan isi file mengikuti filter yang sedang dipakai.

**Perubahan:**

- `backend/src/modules/participants/participants.xlsx.js` (baru): 30 kolom mengikuti sheet data diri HRD (identitas, NIK, kontak, sekolah, jurusan, penempatan, PIC, periode, rekening, BPJS, surat pernyataan, akun DBIS, status dokumen, nomor registrasi, asal data). Baris kedua menyebut filter yang dipakai; kolom No, Kode, dan Nama dibekukan, kepala tabel punya penyaring Excel.
- `backend/src/modules/participants/participants.service.js` (`exportRows`), `participants.repository.js` (`findForExport`), `participants.controller.js` (`exportXlsx`), `participants.schema.js` (`exportParticipantsQuery`), `participants.routes.js`: `GET /participants/export` untuk HRD dan admin, memakai filter yang sama dengan daftar (`listWhere`), tanpa halaman, urut tanggal masuk terbaru lalu nama. NIK dan rekening didekripsi; setiap unduhan dicatat di audit log (`participants`, `export`, filter dan jumlah baris). Nama berkas `master-data-pkl-{perusahaan}-{tanggal}.xlsx`, `Cache-Control: no-store`.
- `backend/src/utils/dates.js`: `formatDateLong` untuk judul berkas.
- `frontend/src/views/peserta/ParticipantsView.vue`: tombol **Unduh Excel** di toolbar Master Data, meneruskan status, divisi, sekolah, dokumen, dan pencarian yang aktif. Di HP hanya ikon (label tetap dibacakan), sebaris dengan pilihan tampilan. Galat tampil di halaman. `frontend/src/api/participants.js`: `exportParticipants`.
- Test: `backend/tests/participants-export.test.js` (baru: semua status, kolom, NIK dan rekening, audit log, filter, hak akses, pemisahan perusahaan), `frontend/src/views/peserta/ParticipantsView.test.js` (baru).
- `docs/api.md`, `docs/keamanan.md`, `docs/openapi.json`: endpoint baru dan perlakuan NIK serta rekening di unduhan.

**Verifikasi:** backend `npx vitest run`: 321 lulus (32 berkas), `npx eslint .` bersih, `npm run docs:openapi` diperbarui (168 operasi). Frontend `npx vitest run`: 343 lulus (47 berkas), `npx eslint src` bersih, `npm run build` berhasil. Dicek di browser sebagai HRD DTECH: tab Menunggu Data lalu Unduh Excel menghasilkan `master-data-pkl-dtech-2026-11-09.xlsx` berisi 4 peserta (sama dengan angka tab), baris kedua "4 peserta. Filter: status Menunggu Data.", 30 kolom. Tampilan 1440px dan 390px tanpa luapan; tombol ikon di HP 44px.

**Catatan:** NIK dan rekening di file Excel ditulis lengkap atas keputusan sesi ini (file pengganti sheet data diri HRD). Bila perlu disamarkan, cukup ubah `exportRows`.

## 2026-11-09: Data demo lowongan BMI

**Ruang lingkup:** backend | docs

**Alasan:** pengguna meminta lowongan BMI diisi supaya tampilan portal dan halaman BMI tidak kosong.

**Perubahan:**

- `backend/prisma/seed-demo.js`: `seedDemoData` mengisi DTECH lalu BMI, masing-masing dalam konteks perusahaannya dan dilewati bila perusahaan itu sudah punya pengajuan kebutuhan. `BMI_QUOTAS` dan `runBmi`: lima lowongan dibuka (PRODUKSI WORKSHOP MUHASA dan WORKSHOP NOBOREJO, CDI WORKSHOP PELITA, AV Moto WORKSHOP NP, Marketing WORKSHOP CANDEN) dan satu pengajuan menunggu review (PRODUKSI WORKSHOP BENER), lewat alur aplikasi (Divisi mengajukan, HRD BMI menyetujui dan membuka). Divisi dan workshop memakai nama di sheet PKL BMI, dibuat tanpa deskripsi bila belum ada. Divisi selain milik `divisi-bmi@epkl.test` mendapat akun PIC contoh (`cdi-bmi@`, `avmoto-bmi@`, `marketing-bmi@epkl.test`). Jurusan baru: Teknik dan Bisnis Sepeda Motor, Bisnis Daring dan Pemasaran.
- `backend/prisma/seed.js`: divisi akun Divisi BMI adalah PRODUKSI (nama di sheet), dibuat bila belum ada.
- `README.md`: isi data demo BMI dan akun PIC contohnya.

**Verifikasi:** seed dengan `SEED_DEMO_DATA=true` di database baru terpisah: BMI 5 lowongan dibuka dan 1 diajukan, DTECH tetap seperti sebelumnya; seed kedua melewati keduanya; database uji dihapus. Seed di database lokal: lowongan BMI dibuat dengan nomor REQ-2026-0017 sampai 0022, `GET /public/companies` mengembalikan DTECH 5 dan BMI 5 lowongan dibuka. Notifikasi yang terbentuk (20) semuanya ke alamat `.test` akun demo, tanpa WhatsApp. Dicek di browser: "Segera ditutup" memuat lowongan BMI, pilihan BMI menampilkan 5 lowongan. `npx eslint prisma` bersih.

**Catatan:** nomor pengajuan kebutuhan masih satu urutan untuk kedua perusahaan (lowongan BMI melanjutkan nomor DTECH); urutan per perusahaan baru diterapkan untuk nomor surat dan sertifikat.

## 2026-11-09: Akun demo BMI dan seed yang sadar dua perusahaan

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna meminta akun demo BMI. Saat memeriksa seed ditemukan bahwa seed belum menyesuaikan diri dengan dua perusahaan: di database baru seed gagal (nama divisi unik per perusahaan) dan akun HRD serta Divisi contoh tidak punya perusahaan sehingga ditolak `NO_COMPANY`. Seed demo juga gagal sejak `jenis` pengembalian wajib.

**Perubahan:**

- `backend/prisma/seed.js`: perusahaan DTECH dan BMI dicari dari tabel `companies`; divisi contoh dibuat untuk DTECH; `hrd@epkl.test` dan `divisi@epkl.test` milik DTECH (akun lama tanpa perusahaan diisi). Akun baru `hrd-bmi@epkl.test` dan `divisi-bmi@epkl.test` milik BMI; Divisi BMI memakai divisi BMI pertama yang ada, atau divisi Produksi tanpa deskripsi bila belum ada.
- `backend/prisma/seed-demo.js`: data demo dijalankan dalam konteks DTECH, akun Divisi demo milik DTECH, divisi Logistik dicari per perusahaan, dan pengembalian contoh memakai jenis `ditarik_instansi`.
- `backend/src/modules/auth/auth.service.js`: `GET /auth/switch-targets` membawa `company`.
- `frontend/src/components/RoleSwitcher.vue`: label DTECH atau BMI di akun HRD dan Divisi pada daftar Ganti akun.
- `backend/tests/role-switch.test.js`: daftar akun tujuan membawa perusahaan.
- `README.md`, `docs/api.md`: akun seed BMI, urutan migrate lalu seed, dan bentuk respons `switch-targets`.

**Verifikasi:** seed dengan `SEED_DEMO_DATA=true` dijalankan di database baru terpisah (`epkl_seedcheck`, sesudah `prisma migrate deploy`) dan selesai tanpa galat: DTECH 4 divisi, 16 kebutuhan, 15 peserta, 21 surat; BMI 1 divisi. Seed kedua tidak membuat data ganda. Database uji dan folder berkasnya dihapus sesudahnya. Seed dijalankan di database lokal: akun BMI dibuat, Divisi BMI memakai divisi PRODUKSI hasil impor. Lewat API dan browser: HRD BMI bertema merah dan hanya melihat 41 peserta BMI, Divisi BMI hanya melihat 13 peserta divisinya, menu Ganti akun superadmin menampilkan label perusahaan. Backend `npx vitest run`: 318 lulus (31 berkas), `npx eslint .` bersih. Frontend `npx vitest run`: 340 lulus (46 berkas), `npx eslint src` bersih, `npm run build` berhasil.

**Catatan:** nomor WhatsApp HRD BMI contoh belum diisi; bila perlu uji WA untuk BMI, isi nomor HP akunnya di menu Pengguna.

## 2026-11-09: Portal publik gabungan DTECH dan BMI, seperti portal rekrutmen grup

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna meminta halaman pilih perusahaan dihapus dan portal disatukan, dengan penanda perusahaan di setiap lowongan, mengikuti rekrutmen.naladinamika.com. Tema merah BMI hanya untuk aplikasi setelah masuk, bukan halaman publik.

**Perubahan:**

- `frontend/src/router/index.js`: `/` langsung beranda gabungan; `/lowongan` dan `/lowongan/:id` tanpa kode perusahaan. Alamat `/dtech`, `/bmi`, `/{perusahaan}/lowongan` (menjadi `?perusahaan=`), dan `/{perusahaan}/lowongan/:id` dialihkan. Rute `lowongan-detail-lama` dan `beranda-perusahaan` dihapus.
- `frontend/src/views/public/CompanyPickerView.vue` dan test-nya: dihapus.
- `frontend/src/components/CompanyTag.vue` (baru): penanda nama singkat perusahaan, satu-satunya elemen publik yang memakai warna perusahaan.
- `frontend/src/views/public/PublicHomeView.vue`: judul menyebut semua perusahaan, penanda di "Segera ditutup", kartu, dan tab divisi, penyaring Perusahaan (divisi disaring per perusahaan dan nama), foto latar dipakai lagi. Bagian daftar perusahaan sempat dibuat lalu dihapus atas permintaan pengguna: nama PT dan alamat cukup di detail lowongan.
- `frontend/src/components/CompanyFilter.vue` (baru) dan testnya: pilihan perusahaan berupa tombol **Semua**, **DTECH**, **BMI** dengan jumlah lowongan, menggantikan menu pilihan Perusahaan di beranda dan di halaman lowongan (permintaan pengguna: filter seperti portal rekrutmen grup). Tautan **Lihat semua lowongan** di beranda membawa perusahaan terpilih.
- `frontend/src/views/public/QuotasView.vue`: pilihan perusahaan untuk pengunjung dan akun instansi, judul mengikuti perusahaan terpilih, pilihan divisi mengikuti perusahaan terpilih.
- `frontend/src/views/public/QuotaDetailView.vue`: penanda perusahaan di kepala, blok Lokasi PKL dari perusahaan pemilik lowongan, deskripsi divisi dicocokkan per perusahaan.
- `frontend/src/layouts/SiteLayout.vue`: navigasi bagian selalu tampil, kepala dan kaki halaman tanpa nama atau alamat perusahaan.
- `frontend/src/App.vue`, `stores/company.js`, `api/public.js`: tema perusahaan hanya di layout aplikasi; penyaringan perusahaan otomatis di API publik dihapus.
- `frontend/src/components/QuotaCard.vue`, `QuotaList.vue`, `QuotaCarousel.vue`, `views/kebutuhan/RequestDetailView.vue`: tautan detail tanpa kode perusahaan, penanda perusahaan selalu tampil.
- `backend/src/modules/public/public.service.js`, `references/references.repository.js`, `requests/requests.repository.js`, `companies/companies.service.js`: divisi publik dan pilihan divisi membawa perusahaannya; `GET /public/companies` membawa alamat dan tautan peta.
- `backend/prisma/migrations/20261109100000_identitas_bmi/`: nama PT Bakti Maju Inovasi, alamat, kota, dan tautan peta BMI (serta tautan peta DTECH bila kosong) dari direktori perusahaan portal rekrutmen grup, hanya menimpa isian sementara.
- Test: `frontend/src/router/index.test.js`, `views/public/PublicHomeView.test.js`, `backend/tests/companies.test.js`, `backend/tests/requests.test.js`.
- `docs/multi-perusahaan.md`, `docs/DESIGN.md`, `docs/warna.md`, `docs/api.md`: portal gabungan, penanda perusahaan, dan bentuk respons publik.

**Verifikasi:** backend `npx vitest run`: 318 lulus (31 berkas), `npx eslint .` bersih, `prisma migrate deploy` menerapkan identitas BMI di database lokal, `npm run docs:openapi` tanpa perubahan. Frontend `npx vitest run`: 340 lulus (46 berkas), `npx eslint src` bersih, `npm run build` berhasil. Dicek di browser 1440px dan 390px: beranda gabungan bertema bawaan, penanda DTECH biru dan BMI merah (lowongan BMI ditiru lewat mock jaringan karena belum ada di database lokal), tombol pilihan perusahaan di mode terang dan gelap, blok Lokasi PKL di detail lowongan, `/bmi/lowongan` ke `/lowongan?perusahaan=bmi`, `/dtech/lowongan/:id` ke `/lowongan/:id`, tanpa luapan horizontal di HP. Superadmin dengan BMI terpilih: `/beranda` bertema merah, `/lowongan` kembali bertema bawaan.

**Catatan:** penanda tangan surat BMI masih isian sementara dan perlu diisi di Pengaturan, Identitas. Logo perusahaan belum dipakai karena berkasnya belum diterima.

## 2026-11-09: Dua perusahaan tahap 5: impor peserta berjalan dari sheet DTECH dan BMI

**Ruang lingkup:** backend | frontend | docs

**Alasan:** review klien butir 17 dan tahap 5 `docs/multi-perusahaan.md`. Pengguna meminta peserta di sheet klien diimpor dan sistem disesuaikan dengan datanya. Keputusan pengguna: hanya peserta yang masih berjalan beserta data diri, impor langsung tanpa tahap uji terpisah, NIK dan rekening dienkripsi, berkas sheet tidak masuk repo. "Kampus" di sheet adalah jenis instansi, bukan perusahaan.

**Perubahan:**

- `backend/prisma/migrations/20261109090000_peserta_impor_sheet/`, `backend/prisma/schema.prisma`: `application_student_id`, `request_id`, `major_id`, `nisn_nim`, dan `email` di `participants` boleh kosong (relasi tetap `RESTRICT`). Kolom baru `nik` (terenkripsi), `nama_ktp`, `status_bpjs`, `surat_pernyataan`, `pic`, `imported_at`.
- `backend/scripts/impor-sheet-pkl.js` (baru): membaca sheet DTECH dan BMI, mengambil satu baris per orang (periode terbaru), menentukan perusahaan, membuat divisi, workshop, sekolah, dan jurusan yang belum ada, mengenkripsi NIK dan rekening, dan mencatat audit `import`. Tanpa `--terapkan` hanya melaporkan ringkasan tanpa data pribadi. Jalan ulang melewati peserta yang sudah ada.
- `backend/src/modules/notifications/notifications.service.js`: `enqueue` melewati penerima kosong.
- `backend/src/modules/letters/letters.service.js`, `evaluations/evaluations.service.js`, `participants/extensions.service.js`, `participants/participants.service.js`, `reports/reports.service.js`: aman untuk peserta tanpa pengajuan, kuota, jurusan, atau email. `resendDataLink` menolak dengan `NO_EMAIL`. Detail HRD membuka NIK; data kerja Divisi memuat `pic`.
- `frontend/src/views/peserta/ParticipantDetailView.vue`: penanda data impor, NIK tersamar dengan tombol Tampilkan, nama sesuai KTP/KK, status BPJS, surat pernyataan, PIC di Penempatan, pengajuan "Tidak ada, data impor", riwayat "Diimpor dari spreadsheet PKL", dan isian kosong tampil "Belum diisi".
- `frontend/src/views/peserta/ParticipantRows.vue`, `views/divisi/DivisionStage.vue`, `views/divisi/DivisionParticipantDetailView.vue`: jurusan kosong tidak membuat halaman galat.
- `backend/tests/imported-participants.test.js` (baru): detail HRD dan Divisi, surat keterangan, sertifikat, perpanjangan, dan laporan untuk peserta impor. `backend/tests/participants.test.js`: data kerja Divisi memuat `pic`.
- `docs/multi-perusahaan.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/keamanan.md`, `docs/api.md`: catatan tahap 5, model data `participants`, perlakuan NIK, dan bentuk respons detail peserta.

**Verifikasi:** backend `npx vitest run`: 318 lulus (31 berkas), `npx eslint .` bersih. Frontend `npx vitest run`: 338 lulus, `npx eslint src` bersih, `npm run build` berhasil. Impor di database lokal: 141 peserta (DTECH 100, BMI 41), 33 divisi, 38 workshop, 26 sekolah, 5 jurusan; jalan ulang melewati 141 peserta. NIK (14) dan rekening (56) tersimpan berawalan `v1:`. Dicek di browser sebagai superadmin: detail peserta impor DTECH dan BMI, tema merah BMI, PIC tampil.

**Catatan:** impor belum dijalankan di server; cadangkan dulu dengan `pg_dump`. Dari 27 sekolah peserta impor baru 1 yang punya email kontak, jadi surat ke sekolah tertahan (`NO_RECIPIENT`) sampai emailnya diisi. Dokumen peserta tidak ikut diimpor. Berkas sheet berisi data pribadi siswa dan tidak boleh masuk repo.

## 2026-11-09: Dua perusahaan tahap 4: surat dan sertifikat memakai identitas perusahaannya

**Ruang lingkup:** backend | frontend | docs

**Alasan:** tahap 4 dari `docs/multi-perusahaan.md`: surat BMI masih berkop DTECH karena kop dan penanda tangan diambil dari satu pengaturan `company_profile`. Identitas BMI belum diterima, jadi superadmin perlu tempat untuk mengisinya.

**Perubahan:**

- `backend/src/modules/companies/companies.service.js`: `getActive`, `letterProfile`, `updateActive` (dengan audit). `companies.routes.js` (baru): `GET /companies/active` (admin, hrd), `PATCH /companies/active` (admin). `backend/src/routes.js`: mount `/companies`.
- `backend/src/modules/letters/letters.service.js`, `evaluations/evaluations.service.js`: kop dan penanda tangan dari perusahaan pemilik surat; token `{perusahaan}` di format nomor surat dan sertifikat.
- `backend/src/config/settings-definitions.js`: `company_profile` dihapus; deskripsi format nomor menyebut `{perusahaan}` dan kode jenis PGL, PBH.
- `backend/tests/companies.test.js`: 2 test tahap 4.
- `frontend/src/views/admin/CompanyProfileSection.vue` (baru) dan testnya, `api/companies.js` (baru): bagian Identitas di Pengaturan, dengan peringatan isian sementara. `views/admin/SettingsView.vue`: parameter `company_profile` dihapus, grup menjadi Surat dan kontak.
- `docs/api.md`, `docs/DESIGN.md`, `docs/multi-perusahaan.md`, `docs/openapi.json`.

**Verifikasi:** `npm test` backend: 313 lulus, 0 gagal. `npm test` frontend: 338 lulus, 0 gagal; `eslint` keduanya bersih; `vite build` berhasil. Di browser lokal, superadmin dengan BMI aktif melihat Identitas BMI berisi isian sementara dan peringatannya.

**Catatan:** identitas BMI di database lokal masih isian sementara sampai diisi di Pengaturan. Kop surat belum memakai logo. Baris `company_profile` lama di tabel `settings` dibiarkan dan tidak dipakai.

## 2026-11-09: Dua perusahaan tahap 3: portal pilih perusahaan, /dtech dan /bmi, serta MOU dan Chat HRD per perusahaan

**Ruang lingkup:** backend | frontend | docs

**Alasan:** tahap 3 dari `docs/multi-perusahaan.md`: pengunjung memilih DTECH atau BMI dulu seperti portal Nala Dinamika (permintaan pengguna), lowongan BMI tampil merah, dan akun instansi berurusan dengan HRD masing-masing perusahaan.

**Perubahan:**

- `backend/src/modules/public/`: `?perusahaan=` menyaring lowongan, filter, divisi, dan identitas; `GET /public/companies` (jumlah lowongan dibuka per perusahaan); lowongan publik dan `/public/company` membawa perusahaan.
- `applications.service.js`, `applications.repository.js`, `participants.service.js`: status pengajuan, form data diri, dan daftar pengajuan instansi membawa perusahaan. `companies.service.js`: `cardById`.
- `backend/src/middleware/auth.js`: akun instansi boleh memilih perusahaan lewat `X-Company`; `messages.service.js` dan `schools/mou.service.js` memakainya, menggantikan perusahaan bawaan sementara dari tahap 1.
- `backend/tests/companies.test.js`: 3 test tahap 3; `tests/openapi.test.js` dan `tests/requests.test.js` disesuaikan dengan endpoint dan kolom baru.
- `frontend/src/views/public/CompanyPickerView.vue` (baru) dan testnya; `frontend/src/lib/companies.js` (baru); `router/index.js`: `/` pilih perusahaan, `/:perusahaan`, `/:perusahaan/lowongan`, `/:perusahaan/lowongan/:id`, alamat lama dialihkan, perusahaan portal dipasang di `beforeResolve`; `router/index.test.js` ditulis ulang.
- `frontend/src/stores/company.js` (ditulis ulang), `api/public.js`: perusahaan portal dan `?perusahaan=` otomatis. `App.vue`: tema dari perusahaan akun di aplikasi, dari alamat atau pengajuan di halaman publik. `assets/main.css`: token BMI juga berlaku per elemen.
- `layouts/SiteLayout.vue`, `AuthLayout.vue`, `PublicLayout.vue`, `views/public/PublicHomeView.vue` (foto hanya untuk DTECH), `QuotasView.vue` (saringan Perusahaan untuk instansi), `QuotaDetailView.vue` (alamat lama dan perusahaan yang tidak cocok dialihkan), `ApplicationStatusView.vue`, `DataFormView.vue`, `components/QuotaCard.vue`, `QuotaList.vue`, `SchoolApplicationDialog.vue`, `views/kebutuhan/RequestDetailView.vue`.
- `frontend/src/views/pesan/InstitutionChatView.vue`: tab HRD DTECH dan HRD BMI; `api/messages.js`: `X-Company` untuk chat instansi. `components/InstitutionMouSection.vue`, `views/instansi/InstitutionView.vue`, `api/my.js`: satu bagian MOU per perusahaan.
- `docs/DESIGN.md`, `docs/api.md`, `docs/multi-perusahaan.md`, `docs/openapi.json`.

**Verifikasi:** `npm test` backend: 311 lulus, 0 gagal. `npm test` frontend: 336 lulus, 0 gagal; `eslint` keduanya bersih; `vite build` berhasil. Di browser lokal: `/` menampilkan panel DTECH (biru, 5 lowongan) dan BMI (marun, belum ada lowongan); `/bmi` bertema merah tanpa foto DTECH; `/lowongan/6` dan `/bmi/lowongan/6` pindah ke `/dtech/lowongan/6`; `/dtech/lowongan` berjudul Lowongan PKL DTECH dengan 5 lowongan; sebagai akun instansi demo: Chat HRD punya tab DTECH (percakapan lama) dan BMI (kosong), Identitas instansi menampilkan MOU dengan DTECH dan MOU dengan BMI, tab Lowongan menyebut perusahaan dan punya saringan Perusahaan; konsol tanpa galat selain 401 refresh saat belum masuk.

**Catatan:** identitas dan foto BMI masih menunggu data dari pengguna; kepala percakapan Chat HRD masih bertuliskan "HRD" tanpa nama perusahaan (tab di atasnya sudah menyebutnya).

## 2026-11-09: Dua perusahaan tahap 2: pemilih perusahaan, tema merah BMI, dan pemisahan outbox, audit, serta berkas

**Ruang lingkup:** frontend | backend | docs

**Alasan:** tahap 2 dari `docs/multi-perusahaan.md`: aplikasi internal mengikuti perusahaan aktif dan tema BMI berwarna merah (permintaan pengguna). Saat diperiksa di browser, Beranda BMI menampilkan 13 email gagal milik DTECH, jadi outbox, audit log, dan unduh berkas ikut dipisah.

**Perubahan:**

- `frontend/src/assets/main.css`: token tema BMI (terang, gelap, ikuti sistem) di bawah `[data-perusahaan="bmi"]`; kontras dihitung untuk semua pasangan dan lolos.
- `frontend/src/lib/active-company.js` (baru), `frontend/src/stores/auth.js`: perusahaan aktif (akun untuk HRD/Divisi, pilihan tersimpan untuk superadmin), atribut `data-perusahaan`, warna `theme-color`, dan `chooseCompany`. `frontend/src/api/client.js`: header `X-Company` untuk superadmin.
- `frontend/src/components/CompanySwitcher.vue` (baru) di `layouts/AppLayout.vue`; `components/SidebarNav.vue`: nama perusahaan aktif; `views/admin/UsersView.vue`: keterangan perusahaan untuk akun HRD dan Divisi.
- `frontend/src/stores/auth.company.test.js` (baru, 3 test).
- `backend/src/modules/auth/auth.service.js`: daftar `companies` superadmin di setiap profil (login, refresh, me).
- `backend/prisma/schema.prisma`, migration `20261109080000_outbox_audit_per_perusahaan`: `company_id` boleh kosong di `notification_outbox` dan `audit_logs`, baris lama milik DTECH. `backend/src/config/prisma.js`, `utils/company-context.js`, `middleware/auth.js`: keduanya diisi dan disaring per perusahaan; superadmin juga melihat catatan tanpa perusahaan.
- `backend/src/modules/files/files.service.js`: HRD hanya mengunduh berkas yang tertaut ke data perusahaannya atau unggahannya sendiri. `backend/tests/files.test.js` disesuaikan; `tests/companies.test.js`: test outbox, audit, dan berkas.
- `docs/warna.md` (bagian 7 baru), `docs/DESIGN.md` (bagian 9), `docs/api.md`, `docs/keamanan.md`, `docs/multi-perusahaan.md`, `docs/openapi.json`.

**Verifikasi:** `npm test` backend: 308 lulus, 0 gagal; `npm test` frontend: 333 lulus, 0 gagal; `eslint` keduanya bersih; `vite build` berhasil. Di browser lokal (superadmin demo): pilih BMI → sidebar dan pita beranda marun, angka 0 dan tanpa email DTECH; mode gelap BMI terbaca; di 390px pemilih muat tanpa gulir mendatar; kembali ke DTECH → biru dengan data DTECH; konsol tanpa galat.

**Catatan:** identitas BMI di sidebar masih isian sementara `[NAMA PT BMI]`, dan warna merahnya belum dicocokkan dengan logo resmi BMI. Kata sandi admin lokal tidak sama dengan `SEED_ADMIN_PASSWORD`; pemeriksaan browser memakai akun superadmin demo.

## 2026-11-09: Dua perusahaan tahap 1: fondasi backend pemisahan data DTECH dan BMI

**Ruang lingkup:** backend | docs

**Alasan:** keputusan pengguna: E-PKL dipakai DTECH dan BMI dengan data terpisah, lowongan per perusahaan masuk ke HRD perusahaan itu, dan tema BMI merah. Rancangan disetujui pengguna (`docs/multi-perusahaan.md`); ini tahap 1 dari 5.

**Perubahan:**

- `backend/prisma/schema.prisma`, migration `20261109060000_multi_perusahaan`: tabel `companies` (DTECH dari pengaturan `company_profile`, BMI isian sementara bertanda [ ]), kolom `company_id` di `users`, `divisions`, `placement_requests`, `applications`, `participants`, `letters`, `mou`, `mou_proposals`, `message_threads`, `orientation_sessions`, `worktime_validations`; data lama diisi DTECH. Kunci unik nama divisi, nomor surat, chat per instansi, dan periode validasi menjadi per perusahaan.
- Migration `20261109070000_urutan_nomor_per_perusahaan`: urutan nomor surat dan sertifikat yang sudah berjalan menjadi milik DTECH.
- `backend/src/utils/company-context.js` (baru), `backend/src/config/prisma.js`: perusahaan aktif per request dan ekstensi Prisma yang menyaring baca, ubah, hapus, serta mengisi perusahaan saat membuat data. Tabel turunan disaring lewat induknya.
- `backend/src/middleware/auth.js`: perusahaan aktif dari akun (HRD, Divisi) atau header `X-Company` (superadmin); HRD atau Divisi tanpa perusahaan ditolak `NO_COMPANY`.
- `backend/src/modules/companies/companies.service.js` (baru); `auth`: `GET /auth/me` memuat `company`, `activeCompany`, dan `companies` untuk superadmin; `users`: daftar dan pembuatan HRD/Divisi per perusahaan aktif, `findActiveByRole` hanya HRD perusahaan aktif.
- `applications.service.js`: pengajuan instansi dibuat di perusahaan pemilik lowongan. `schools/mou.service.js` dan `messages.service.js`: MOU dan chat dari instansi memakai DTECH sampai tahap 3. `placement-changes.service.js`: penerima HRD per perusahaan.
- `backend/src/jobs/index.js`: job harian dijalankan per perusahaan, kecuali outbox. `backend/src/utils/document-number.js`: `nextCompanySequence` untuk nomor surat dan sertifikat.
- `backend/tests/companies.test.js` (baru, 8 test); `tests/helpers.js`: HRD dan Divisi bawaan DTECH, tabel `companies` tidak dikosongkan; penyesuaian kecil di `attendance` dan `selection`.
- `docs/multi-perusahaan.md`, `docs/api.md`, `docs/keamanan.md`, `docs/openapi.json`.

**Verifikasi:** `npm test` backend: 306 lulus, 0 gagal; `eslint` bersih. Migration dijalankan di database lokal: 2 perusahaan, semua data lama milik DTECH, 5 akun HRD/Divisi mendapat DTECH, `prisma migrate diff` kosong. Backend yang berjalan sehat (`/health` 200).

**Catatan:** frontend belum berubah; superadmin tanpa header tetap bekerja di DTECH, jadi aplikasi berjalan seperti sebelumnya. Migration pertama sempat gagal karena SQL yang saya susun terpotong; tidak ada perubahan yang masuk, migration ditandai rolled back lalu dijalankan ulang setelah diperbaiki. Di lingkungan test, data yang dibuat test tanpa perusahaan aktif menjadi DTECH; alur aplikasi tanpa perusahaan aktif diuji dengan BMI supaya cadangan ini tidak menutupi bug.

## 2026-11-09: Antrean laporan nurturing di Beranda HRD

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna, lanjutan fitur nurturing: HRD melihat laporan dari Divisi yang belum dijadwalkan langsung di Beranda, tidak hanya dari email dan menu Nurturing.

**Perubahan:**

- `frontend/src/views/HomeView.vue`: kartu **Laporan nurturing menunggu dijadwalkan** untuk HRD dan admin, setelah kartu perpanjangan. Isinya laporan berstatus Dilaporkan, yang terlama di atas, dan setiap baris membuka detail nurturing. Jumlah antrean staf menjadi 15.
- `frontend/src/views/HomeView.test.js`: mock `api/nurturings`.
- `docs/DESIGN.md`: antrean HRD di bagian Halaman beranda per peran.

**Verifikasi:** `npm test` frontend: 330 lulus, 0 gagal; `eslint` bersih. Jumlah kartu antrean staf di template dihitung 15, sama dengan `queueCount`.

## 2026-11-09: Nurturing di E-PKL: laporan pelanggaran, panggilan siswa, hasil, dan tampil di Monitoring instansi

**Ruang lingkup:** backend | frontend | docs

**Alasan:** keputusan pengguna (review klien butir 6 dan 12): nurturing dibuat di E-PKL, menggantikan keputusan 2026-11-02 bahwa laporan pelanggaran lewat DBIS. Jawaban pengguna: Divisi melapor dan HRD menindaklanjuti; hasil berupa tingkat (pembinaan, SP 1-3, dikembalikan) dengan catatan, sedangkan SP tetap diajukan di DBIS; panggilan dikirim ke siswa; instansi melihat tanggal, kategori, hasil, dan catatan HRD tanpa kronologi.

**Perubahan:**

- `backend/prisma/schema.prisma`, migration `20261109050000_nurturing`: tabel `nurturings` dan enum `nurturing_status`, `nurturing_category`, `nurturing_result`.
- `backend/src/modules/nurturings/` (baru): `GET /nurturings`, `GET /nurturings/candidates`, `POST /nurturings`, `GET /nurturings/:id`, `POST /nurturings/:id/schedule`, `/complete`, `/cancel`. Divisi hanya divisinya dan hanya melapor; HRD menjadwalkan, mencatat hasil, dan membatalkan. Semua langkah tercatat di audit log. `backend/src/routes.js`: mount `/nurturings`.
- `backend/src/modules/notifications/templates/`: `laporan-nurturing.txt` (ke HRD), `panggilan-nurturing.txt` dan `pembatalan-nurturing.txt` (ke siswa, ikut WhatsApp bila GOWA aktif).
- `backend/src/modules/student-monitoring/student-monitoring.service.js`: aktivitas siswa untuk instansi membawa `nurturing` (yang selesai, tanpa kronologi).
- `backend/tests/nurturing.test.js` (baru): 6 test, gagal dulu sebelum modul dibuat.
- `frontend/src/views/nurturing/NurturingsView.vue` dan `NurturingDetailView.vue` (baru) beserta test detailnya: daftar dengan tab status dan pencarian, dialog **Laporkan pelanggaran**, detail dengan jejak tahap, **Jadwalkan panggilan**, **Ubah jadwal**, **Catat hasil**, dan **Batalkan laporan**. Hasil Dikembalikan mengarahkan HRD ke Akhiri PKL selama peserta masih Aktif.
- `frontend/src/router/index.js`, `frontend/src/lib/navigation.js`: menu **Nurturing** di kelompok Peserta untuk admin, HRD, dan Divisi. `frontend/src/lib/status.js`: status Dilaporkan dan Dibatalkan, label kategori dan hasil. `frontend/src/api/nurturings.js` (baru).
- `frontend/src/views/peserta/ParticipantDetailView.vue`: bagian **Nurturing** berisi riwayat dan tombol **Laporkan pelanggaran** untuk peserta Aktif.
- `frontend/src/views/instansi/StudentActivityView.vue` dan testnya: bagian **Nurturing** untuk instansi, tetap tampil walau DBIS belum tersambung.
- `docs/instruksi-alur-pengeerjaan.md` (bagian 1.3, 4, 5.7, 7.7 baru, 9, A18), `docs/api.md`, `docs/openapi.json`.

**Verifikasi:** `npm test` backend: 298 lulus, 0 gagal. `npm test` frontend: 330 lulus, 0 gagal; `eslint` frontend dan backend bersih. Migration dijalankan di database lokal dan `prisma migrate diff` terhadap database lokal kosong.

**Catatan:** belum dicoba di browser. Beranda HRD belum punya antrean "laporan nurturing menunggu dijadwalkan"; HRD melihatnya lewat menu Nurturing dan email. Hasil Dikembalikan tidak otomatis mengakhiri PKL, supaya jenis surat pengembaliannya tetap dipilih HRD di Akhiri PKL.

## 2026-11-09: Review klien bagian 1: pengingat H-30, ubah dan hapus sesi pembekalan, unduh rekap absensi instansi, dan template surat klien

**Ruang lingkup:** backend | frontend | docs

**Alasan:** review klien (`docs/Review E-PKL.xlsx`, 19 butir). Dikerjakan butir yang tidak menunggu keputusan: 5 (edit dan hapus sesi pembekalan), 9 (template surat sesuai dokumen Google Docs "SURAT PKL"), 13 (unduh Excel rekap absensi di Monitoring instansi), dan 14 (notifikasi Divisi 1 bulan sebelum PKL selesai). Keputusan pengguna di sesi: template surat ditanam di kode dan dihapus dari halaman Pengaturan.

**Perubahan:**

- Butir 14, `backend/src/config/settings-definitions.js`, migration `20261109030000_pengingat_h30`: `reminder_days_before_end` bawaan 30 (sebelumnya 14). Migration hanya mengganti nilai 14 yang belum diubah admin. Pengaturan ini mengatur pengingat kebutuhan pengganti, pengingat penilaian, dan dibukanya penilaian.
- Butir 14, `backend/src/modules/evaluations/evaluations.service.js`: `hariSebelumSelesai` di `GET /evaluations` (meta), `GET /evaluations/groups` (meta), dan detail, serta pesan galat memakai nilai pengaturan. `frontend/src/views/penilaian/EvaluationsView.vue`, `EvaluationDetailView.vue`, `kebutuhan/RequestFormDialog.vue`: teks "14 hari" diganti nilai dari API atau "sebulan".
- Butir 5, `backend/src/modules/orientations/`: `PATCH /orientations/:id` dan `DELETE /orientations/:id`, hanya selama kehadiran belum dicatat. Perubahan tanggal, jam, atau lokasi memberi tahu peserta yang diundang; hapus membatalkan undangan dan memberi tahu peserta. Template email baru `perubahan-pembekalan.txt` dan `pembatalan-pembekalan.txt`.
- Butir 5, `frontend/src/views/pembekalan/OrientationFormDialog.vue` (baru) dan testnya: formulir sesi dipakai untuk buat dan ubah, hanya mengirim isian yang berubah. `OrientationsView.vue` memakai komponen ini; `OrientationDetailView.vue` mendapat **Ubah sesi** dan bagian **Hapus sesi** dengan dialog konfirmasi. `frontend/src/api/orientations.js`: `updateOrientation`, `deleteOrientation`.
- Butir 13, `backend/src/modules/attendance/attendance.xlsx.js` (baru), `attendance.service.js` (`recapForSchool`), `student-monitoring/`: `GET /my/students/rekap-absensi?periode=` mengembalikan Excel satu periode cut-off untuk semua siswa instansi; `meta.periodeBerjalan` di `GET /my/students`.
- Butir 13, `frontend/src/views/instansi/StudentsMonitoringView.vue` dan testnya, `frontend/src/api/my.js`: tombol **Unduh rekap absensi** dengan pilihan periode berjalan dan lima periode sebelumnya.
- Butir 9, `backend/src/config/letter-templates.js`: ditulis ulang sebagai template di kode mengikuti dokumen klien (balasan, permohonan, perpanjangan, pengembalian ditarik instansi, pengembalian pelanggaran, pemberhentian, surat keterangan). `letters.pdf.js`: tabel bernomor bergaris, "Kepada ... Di tempat", judul di tengah untuk surat keterangan, dan "Hormat Kami" dengan nama perusahaan. `letters.service.js`: `generate` memakai template kode, `kepadaFor` (Kepala Sekolah atau Kaprodi), dan `letterDate`.
- Butir 9, `backend/prisma/schema.prisma`, migration `20261109040000_jenis_surat_klien`: jenis surat `pengembalian_pelanggaran` dan `pemberhentian` (kode nomor PGL dan PBH). `POST /participants/:id/end` menerima `jenis` (`ditarik_instansi`, `pelanggaran`, `dikeluarkan`) yang wajib untuk Dikembalikan.
- Butir 9, dihapus: `letter-templates.service.js`, `GET/PUT /letters/templates`, seed template, tab **Template surat** di `frontend/src/views/admin/SettingsView.vue`, dan fungsi API-nya. Tabel `letter_templates` dibiarkan untuk rujukan surat lama.
- Butir 9, `frontend/src/views/peserta/ParticipantDetailView.vue`: dialog **Akhiri PKL** memilih ditarik instansi, pelanggaran, dikeluarkan, atau mengundurkan diri; label alasan mengikuti pilihan. `frontend/src/lib/status.js`: label dan asal dua jenis surat baru.
- Test backend: `evaluations`, `orientations`, `student-monitoring`, `monitoring`, `settings-audit` (test template API diganti test template kode).
- `docs/api.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/openapi.json`: semua perubahan di atas.
- `.gitignore`: `docs/Review E-PKL.xlsx`, karena berisi tautan ke sheet data pribadi siswa.

**Verifikasi:** `npm test` backend: 292 lulus, 0 gagal (test baru gagal dulu sebelum diterapkan). `npm test` frontend: 325 lulus, 0 gagal; `eslint` frontend dan backend bersih. Ketujuh jenis surat dirender ke PDF lalu diperiksa sebagai gambar. Migration dijalankan di database lokal dan `prisma migrate diff` terhadap database lokal kosong.

**Catatan:**

- Penanda tangan surat masih `[NAMA PENANDA TANGAN]` dari profil perusahaan. Template klien ditandatangani HRD General Manager; isi nama dan jabatannya di Pengaturan, Profil perusahaan, di setiap server.
- Format nomor surat belum diubah. Contoh di dokumen klien `11.054/DTECH-HRD/X/2026` dan `15.052/DTECH-HRD/X/2026`; arti kode 11 dan 15 serta cara urutannya perlu dikonfirmasi.
- Penyesuaian dari dokumen klien: istilah "Magang Kerja" dan "Kerja Praktek" disamakan menjadi Praktik Kerja Lapangan; surat permohonan tetap menyebut batas pendaftaran lewat portal E-PKL; surat pengembalian pelanggaran mendapat kolom Pelanggaran; kalimat khusus pelanggaran absensi dibuat umum.
- Surat keterangan belum memuat daftar kompetensi dan predikat seperti di template klien, karena menunggu keputusan butir 11 (kompetensi per keahlian dan aturan predikat).
- Status peserta untuk ketiga jenis pengembalian tetap `dikembalikan`; jenisnya tercatat di audit log dan jenis surat.

## 2026-11-09: Panduan GOWA mencatat bahwa penyimpanan chat tidak bisa dimatikan

**Ruang lingkup:** docs

**Alasan:** saat hendak mematikan penyimpanan chat GOWA (karena nomor pengirim juga dipakai untuk chat pribadi), ternyata `WHATSAPP_CHAT_STORAGE` tidak dibaca oleh kode GOWA dan tidak ada pengaturan lain untuk mematikannya.

**Perubahan:**

- `docs/whatsapp-gowa.md`: risiko baru: semua chat nomor yang ditautkan tersimpan di `gowa/storages/chatstorage.db` dan tidak bisa dimatikan, jadi nomor pengirim sebaiknya tidak dipakai untuk chat pribadi.

**Verifikasi:** `grep` di `gowa/src` untuk `WHATSAPP_CHAT_STORAGE` dan `chat_storage` hanya menemukan `CHAT_STORAGE_MAX_OPEN_CONNS`. `gowa/src/.env` tidak diubah.

## 2026-11-09: WhatsApp instansi memakai nomor dari pengajuan terbaru, test tidak memakai GOWA dari .env

**Ruang lingkup:** backend | docs

**Alasan:** keputusan pengguna: nomor WhatsApp instansi diambil dari nomor kontak di formulir Pengajuan PKL, tanpa isian baru di formulir instansi, karena pengaju dari satu instansi bisa berganti orang. Ternyata pengajuan mengisi email kontak dengan email akun, sehingga pencarian menemukan akun itu dulu dan memakai kontak instansi yang diisi HRD (terjadi di 4 dari 7 akun instansi). Saat menguji, dua test WhatsApp gagal karena membaca `GOWA_BASE_URL` dari `backend/.env` yang kini terisi, sehingga test berisiko mengirim WhatsApp sungguhan.

**Perubahan:**

- `backend/src/modules/notifications/notifications.repository.js`: di `findWhatsappNumber`, nomor kontak pengajuan terbaru kini dicari sebelum kontak instansi akun.
- `backend/tests/whatsapp.test.js`: test baru untuk urutan itu (gagal dulu sebelum diperbaiki).
- `backend/vitest.config.js`: `GOWA_BASE_URL`, `GOWA_BASIC_AUTH`, dan `GOWA_DEVICE_ID` dikosongkan untuk test, sama seperti `SMTP_HOST`.
- `docs/instruksi-alur-pengeerjaan.md`: urutan pencarian nomor dan alasannya.

**Verifikasi:** `npm test` backend: 282 lulus, 0 gagal. `eslint src tests` bersih. Penyimpanan chat GOWA diperiksa: tidak ada pesan yang dikirim oleh test.

## 2026-11-09: GOWA dinyalakan di mesin pengembangan, panduan menutup isian bawaan yang berbahaya

**Ruang lingkup:** infra | docs

**Alasan:** permintaan pengguna: menyalakan GOWA. Saat disiapkan, contoh `.env` GOWA ternyata meneruskan setiap pesan masuk ke webhook.site milik pihak luar dan membalas otomatis semua pesan, padahal panduan menyuruh menyalinnya apa adanya.

**Perubahan:**

- `docs/whatsapp-gowa.md`: cara memasang Docker di Ubuntu 24.04, langkah baru untuk mengosongkan `WHATSAPP_WEBHOOK` dan `WHATSAPP_AUTO_REPLY` serta mematikan `WHATSAPP_AUTO_DOWNLOAD_MEDIA` dan `MCP_ENABLED`, `restart: unless-stopped`, dan catatan bahwa `npm run dev` tidak memantau `.env`.
- `docs/keamanan.md`: `WHATSAPP_WEBHOOK` wajib kosong.
- Di luar git (tidak ikut repo): Docker 29.1.3 dan Compose 2.40.3 dipasang; `gowa/src/.env` dibuat sesuai panduan dengan kata sandi acak; `gowa/docker-compose.yml` memakai `127.0.0.1:3000:3000` dan `unless-stopped`; `backend/.env` diisi `GOWA_BASE_URL` dan `GOWA_BASIC_AUTH`.

**Verifikasi:** container GOWA v3.6.1 berjalan dan hanya mendengar di `127.0.0.1:3000`. Permintaan tanpa kata sandi dijawab 401. Dengan kata sandi dari `backend/.env`, `POST /send/message` dijawab `DEVICE_ID_REQUIRED`, artinya kata sandi diterima dan hanya belum ada nomor tertaut. Backend dimulai ulang dan membaca `GOWA_BASE_URL`.

**Catatan:** nomor pengirim belum ditautkan (pindai QR di `http://localhost:3000`), jadi belum ada pesan WhatsApp yang benar-benar terkirim. Belum ada akun internal yang punya Nomor HP. Selama nomor belum ditautkan, setiap email baru membuat baris WhatsApp yang akan berstatus Gagal setelah tiga kali coba. Pemakai Docker perlu masuk ulang supaya grup `docker` berlaku tanpa `sudo`.

## 2026-11-07: Notifikasi email ikut dikirim lewat WhatsApp (GOWA)

**Ruang lingkup:** backend | frontend | docs

**Alasan:** keputusan pengguna: semua notifikasi email ikut dikirim ke WhatsApp memakai GOWA, mendampingi email, bukan menggantikannya.

**Perubahan:**

- `backend/prisma/schema.prisma`, migration `20261107074200_whatsapp_channel`: nilai `whatsapp` di enum `notification_channel`.
- `backend/src/config/env.js`, `backend/.env.example`: `GOWA_BASE_URL`, `GOWA_BASIC_AUTH`, `GOWA_DEVICE_ID`, `GOWA_SEND_DELAY_MS`. WhatsApp mati selama `GOWA_BASE_URL` kosong.
- `backend/src/modules/notifications/gowa.client.js`: klien API GOWA untuk kirim teks dan file.
- `backend/src/utils/phone.js`: `toWhatsappNumber` mengubah nomor HP Indonesia ke format `628...` dan menolak nomor kantor.
- `backend/src/modules/notifications/notifications.service.js`: setiap baris email membuat baris `whatsapp`, lampiran menjadi baris sendiri, worker mengurutkan baris dan memberi jeda acak antarpesan WhatsApp, serta `sendTestWhatsapp`.
- `notifications.repository.js`: `findWhatsappNumber` mencari nomor dari email penerima (akun, peserta, siswa pengajuan, kontak instansi, kontak pengajuan).
- `notifications.channels.js`, `notifications.templates.js`, `templates/uji-coba-whatsapp.txt`: channel `whatsapp`, `toWhatsappText` dengan judul tebal dan frasa "email ini" dipadankan untuk WhatsApp.
- `notifications.routes.js`, `notifications.controller.js`, `notifications.schema.js`: `POST /notifications/test-whatsapp` (admin) dan filter outbox `channel=whatsapp`.
- `backend/src/modules/users/users.schema.js`, `users.service.js`: kolom nomor HP opsional saat membuat dan mengubah akun.
- `frontend/src/api/notifications.js`, `views/admin/NotificationsView.vue`: tombol Kirim WhatsApp uji coba dan label channel di daftar outbox.
- `frontend/src/views/admin/UsersView.vue`: isian Nomor HP di formulir akun.
- `backend/tests/whatsapp.test.js`: 27 test baru.
- `docs/whatsapp-gowa.md` (baru), `docs/instruksi-alur-pengeerjaan.md`, `docs/keamanan.md`, `docs/api.md`, `docs/openapi.json`: panduan menyalakan GOWA, aturan channel, dan endpoint baru.

**Verifikasi:** `npm test` backend: 281 lulus, 0 gagal. `npm test` frontend: 320 lulus, 0 gagal; `eslint` bersih; `vite build` berhasil.

**Catatan:** belum diuji dengan GOWA yang berjalan dan HP yang ditautkan. Migration perlu dijalankan di server (`prisma migrate deploy`). Nomor pengirim ditentukan HP yang ditautkan ke GOWA dan tidak dicatat di repo.

## 2026-11-07: Repo GOWA disiapkan untuk pengiriman WhatsApp

**Ruang lingkup:** infra

**Alasan:** permintaan pengguna: GOWA akan dipakai untuk pengiriman WhatsApp otomatis, menambah pengiriman email yang sudah ada.

**Perubahan:**

- `gowa/`: clone `aldinokemal/go-whatsapp-web-multidevice` (commit `07c20ff`, lisensi MIT). Repo terpisah, tidak masuk git E-PKL.
- `.gitignore`: menambahkan `gowa/`.

**Verifikasi:** `git check-ignore gowa` mengenali foldernya dan `git status` tidak menampilkan isinya. Kode GOWA belum dijalankan.

**Catatan:** belum ada integrasi. `docs/instruksi-alur-pengeerjaan.md` bagian 1.1 masih menulis notifikasi hanya lewat DBIS dan email, tanpa WhatsApp, jadi perlu diperbarui saat integrasi dikerjakan. Mesin ini belum punya Go maupun Docker, dan GOWA butuh salah satunya untuk berjalan (`src/go.mod` meminta Go 1.26). Tautan repo tidak tertulis di permintaan, jadi repo dipilih dari nama GOWA dan perlu dikonfirmasi.

## 2026-11-07: Pengalaman di HP untuk semua halaman, terutama halaman publik

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: memperbaiki pengalaman saat sistem dibuka dari HP, terutama halaman publik, tanpa mengubah tampilan desktop. Audit awal di 375px menemukan tidak ada halaman yang rusak, tetapi layar pertama tidak langsung berguna, navigasi jauh dari jempol, dan beranda publik sepanjang 8.445px. Di tengah pengerjaan pengguna memutuskan slider lowongan tidak dipakai di HP, sedangkan di desktop tetap.

**Perubahan:**

- `frontend/src/components/MobileTabBar.vue` dan testnya: bilah bawah di bawah 768px untuk aplikasi internal dan halaman publik.
- `frontend/src/lib/navigation.js` dan testnya: `tabsFor` (paling banyak empat tujuan per peran) dan `hasMoreMenu`.
- `frontend/src/assets/main.css`: variabel `--bilah-bawah`, bilah disembunyikan saat mengetik, dan tanda tekan di layar sentuh.
- `frontend/index.html`: `viewport-fit`, `interactive-widget=resizes-content`, dan `theme-color`.
- `frontend/src/layouts/AppLayout.vue`, `SiteLayout.vue`, `AuthLayout.vue`, `PublicLayout.vue`: bilah bawah, kepala HP satu baris, dan kaki publik dua kolom.
- `frontend/src/components/QuotaList.vue` dan testnya: daftar lowongan pengganti slider di HP.
- `frontend/src/views/public/PublicHomeView.vue` dan testnya: hero ringkas dengan dua angka, pilihan panel siapa mendaftar, filter terlipat, daftar lowongan dengan Tampilkan N lainnya, panel divisi tanpa gulir ganda, tabel ketentuan menjadi blok berlabel, dan jarak bagian lebih rapat.
- `frontend/src/views/public/QuotaDetailView.vue`: bilah aksi menempel dengan Bagikan (lembar bagikan bawaan HP, atau salin tautan) dan aksi utama.
- `frontend/src/views/public/DataFormView.vue`, `frontend/src/lib/data-form-progress.js` dan testnya: penanda kemajuan empat bagian yang menempel di formulir siswa.
- `frontend/src/components/PasswordInput.vue` dan testnya, `LoginView.vue`, `ResetPasswordView.vue`: tombol tampilkan kata sandi di HP.
- `frontend/src/components/BaseDialog.vue`: dialog kecil menjadi lembar dari bawah di HP.
- `frontend/src/components/SelectionBar.vue`, `ToastRegion.vue`, `ListToolbar.vue`, `QuotaCard.vue`: tidak tertutup bilah bawah, pencarian dan Filter sebaris, tombol kartu selebar baris.
- `frontend/src/views/HomeView.vue`, `views/absensi/AttendanceRecapView.vue`, `views/surat/LettersView.vue`, `views/public/QuotasView.vue`, `ApplicationStatusView.vue`: pita ringkasan padat, kolom menempel lebih sempit dan keterangan kode terlipat, tombol surat sebaris, jarak dan label yang lebih padat.
- `frontend/src/views/pesan/InstitutionChatView.vue`, `MessageThreadsView.vue`: chat selebar layar dan mengikuti tinggi keyboard.
- `frontend/src/router/index.js`: `meta.noTabBar` dan jarak gulir tautan bagian di HP.
- `docs/DESIGN.md`: semua aturan di atas.

**Verifikasi:** `npm test` frontend: 320 lulus, 0 gagal (26 test baru; test logika baru gagal dulu sebelum diterapkan); `eslint` bersih; `vite build` berhasil. Backend tidak berubah. Uji browser di salinan database dengan email log-only dan DBIS mock. Desktop dan tablet dibandingkan per piksel dengan foto sebelum perubahan: 1366px 49 dari 52 halaman sama persis, 768px 50 dari 52, dan semua sisanya hanya berbeda pada jam (waktu login terakhir dan waktu ambil DBIS), diperiksa lewat potongan gambar. Foto pembanding diambil sebelum perbaikan kecil terakhir pada label `MobileTabBar`, yang hanya tampil di bawah 768px. Uji sentuh di 375px: 61 cek lulus, 0 gagal, tanpa error browser atau respons 5xx, mencakup bilah bawah tiap peran, laci Menu, daftar lowongan, filter, pencarian kosong, Bagikan, tampilkan kata sandi, penanda kemajuan, bilah pilihan massal, lembar dialog, dan isi terakhir halaman yang tidak tertutup. Sapuan 170 tampilan di 320, 360, 414, 600, dan 767px tanpa overflow halaman; label bilah bawah yang terpotong di 320px diperbaiki lalu diuji ulang (71 label, 0 terpotong). Tema gelap diperiksa pada lima layar di 375px. Panjang beranda publik di 375px turun dari 8.445px sesudah slider diganti daftar; angka pastinya mengikuti jumlah lowongan.

**Catatan:** belum diuji di HP asli, jadi lembar bagikan bawaan HP, keyboard sungguhan, area aman layar berponi, dan `interactive-widget` belum terbukti di perangkat; `interactive-widget` belum didukung Safari iOS, jadi perilaku kolom ketik chat di iPhone perlu dicek. Bagian Segera ditutup di hero dan daftar lowongan di HP menampilkan tiga lowongan teratas yang sama. Salinan database `pkl_db_uji` sudah dihapus.

## 2026-11-05: Surat yang perlu ditindak di urutan teratas

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: surat yang harus disetujui berada paling atas supaya halaman Surat rapi dan mudah digunakan. Sebelumnya surat urut tanggal dibuat, jadi Draft bercampur dengan Terkirim.

**Perubahan:**

- `backend/src/modules/letters/letters.service.js`, `letters.schema.js`, `backend/tests/selection.test.js`: `GET /letters` menerima `sort=antrean`: Draft, Diperiksa, Disetujui, lalu Terkirim, dan terbaru lebih dulu di tiap status.
- `frontend/src/views/surat/LettersView.vue` dan testnya: halaman Surat memakai urutan itu.
- `docs/api.md`, `docs/DESIGN.md`: disesuaikan.

**Verifikasi:** `npm test` backend: 236 lulus, 0 gagal; `npm test` frontend: 294 lulus, 0 gagal (masing-masing 1 test baru, gagal dulu sebelum diterapkan); `eslint` bersih di kedua sisi; `vite build` berhasil. Uji browser di salinan database dengan akun HRD: keempat Draft di urutan teratas halaman pertama, surat yang disetujui turun ke bawah Draft, dan surat yang dikirim masuk ke kelompok Terkirim sesuai tanggalnya. Halaman kedua, filter Asal surat, dan tab Terkirim tetap benar. Tidak ada error konsol atau respons 5xx.

**Catatan:** urutan status memakai urutan nilai enum `letter_status` di database, jadi tidak ada migration. Bila enum itu kelak disusun ulang, urutan ini ikut berubah.

## 2026-11-05: Kartu rekap menandai tanggalnya di kalender

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: saat kartu rekap ditekan, tanggal di kalender ikut tertekan, supaya terlihat hari apa saja siswa absen atau izin.

**Perubahan:**

- `frontend/src/views/instansi/StudentActivityView.vue` dan testnya: tanggal yang dihitung kartu terpilih memakai cincin dan `aria-pressed` yang sama dengan tanggal terpilih. Menekan salah satunya membuka rincian hari itu. Saat kartu ditekan yang dibawa ke layar kini kalender, bukan daftar di bawahnya, sedangkan saat tanggal ditekan tetap kartu Absensi harian.
- `docs/DESIGN.md`: aturan tanda di kalender.

**Verifikasi:** `npm test` frontend: 293 lulus, 0 gagal (7 test baru dan 1 test diubah; 5 di antaranya gagal dulu sebelum diterapkan, sisanya mengunci perilaku yang sudah benar); `eslint` bersih; `vite build` berhasil. Backend tidak berubah. Uji browser di salinan database pada Oktober 2026: Izin menandai tanggal 28, Terlambat tanggal 14, Alfa tidak menandai apa pun, Hadir tepat waktu 25 tanggal, Kehadiran 26 tanggal, dan Worktime tanggal 14 dan 28. Menekan tanggal tertanda membuka rincian hari itu. Akun HRD menandai 2 tanggal lewat kartu Worktime, sama dengan jumlah di daftarnya. Sesudah kartu ditekan, kalender utuh terlihat di 1920x1080, 1366x768, 1024x700, dan 375x740 tanpa kepala modal bergeser, termasuk tema gelap di 1366 dan 375px. Di 320x568 kalender 20px lebih tinggi dari ruang tampil, jadi bagian bawahnya perlu digulir. Tidak ada respons 5xx; error konsol hanya 401 yang wajar di halaman Masuk.

## 2026-11-05: Kartu rekap di Aktivitas siswa bisa ditekan

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: kartu rekap di atas kalender juga harus bisa ditekan, melanjutkan perubahan Absensi harian per tanggal.

**Perubahan:**

- `frontend/src/views/instansi/StudentActivityView.vue` dan testnya: keenam kartu rekap menjadi tombol. Menekan kartu menampilkan tabel hari yang dihitung kartu itu di kartu Absensi harian: Kehadiran untuk hari masuk, Hadir tepat waktu, Terlambat dan pulang awal, Izin, sakit, dan kegiatan, Alfa, serta Worktime untuk hari yang punya lost time. Kartu rekap dan tanggal saling menggantikan, dan pilihan dilepas saat bulan atau siswa berganti.
- `docs/DESIGN.md`: aturan kartu rekap.

**Verifikasi:** `npm test` frontend: 286 lulus, 0 gagal (12 test baru, gagal dulu sebelum diterapkan); `eslint` bersih; `vite build` berhasil. Backend tidak berubah. Uji browser di salinan database dengan akun instansi pada Oktober 2026: Kehadiran 26 baris, Hadir tepat waktu 25, Terlambat 1, Izin 1, Alfa 0 dengan penjelasan kosong, dan Worktime 2 hari dengan jumlah lost time sama dengan kartu (7 jam 28 menit). Menekan lagi menutup, Enter dan Spasi berjalan, dan tanggal menggantikan kartu. Di 1366 sampai 320px tanpa overflow atau geser, termasuk tema gelap di 1366 dan 375px. Kepala modal tetap di tempatnya dari 1920x1080 sampai 320x480. Tidak ada error konsol atau respons 5xx.

**Catatan:** uji pada 320x568 menemukan modal bergeser 16px karena margin gulir di kartu Absensi harian; marginnya dihapus. Uji kartu rekap hanya memakai akun instansi. Akun staf memakai komponen yang sama, jadi HRD, admin, dan Divisi kini bisa membuka daftar per kategori dari kartu rekap.

## 2026-11-05: Absensi harian tampil per tanggal yang ditekan

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: di Aktivitas siswa semua tanggal langsung terlihat di tabel Absensi harian. Seharusnya rincian baru muncul saat salah satu tanggal ditekan.

**Perubahan:**

- `frontend/src/views/instansi/StudentActivityView.vue`, `StudentActivityView.test.js` (baru): setiap tanggal di Kalender kehadiran menjadi tombol, dan kartu Absensi harian hanya berisi tanggal, status, jam masuk, jam pulang, dan lost time hari yang ditekan. Sebelum ditekan kartu berisi petunjuk, dan tanggal tanpa catatan menjelaskan sebabnya. Menekan tanggal yang sama menutupnya, pilihan dilepas saat bulan atau siswa berganti, dan kartu dibawa ke layar seperlunya.
- `docs/DESIGN.md`: aturan Kalender kehadiran dan Absensi harian.

**Verifikasi:** `npm test` frontend: 274 lulus, 0 gagal (8 test baru, dibuktikan gagal terhadap versi lama); `eslint` bersih; `vite build` berhasil. Backend tidak berubah. Uji browser di salinan database dengan akun instansi dan HRD: tanggal Telat, Izin, Hadir, dan Libur menampilkan rinciannya masing-masing, menekan lagi menutupnya, Enter dan Spasi berjalan, dan ganti bulan melepas pilihan. Sesudah tanggal ditekan kartu terlihat utuh di 1920x1080, 1366x768, dan 375x740. Di 1366 sampai 320px tanpa overflow atau geser, termasuk tema gelap di 1366 dan 375px. Tidak ada respons 5xx; error konsol hanya 401 yang wajar di halaman Masuk.

**Catatan:** tampilan ini dipakai bersama, jadi HRD, admin, dan Divisi di Rekap absensi ikut berubah dan tidak lagi melihat daftar semua hari sekaligus. Tombol tanggal di HP lebih sempit dari 44px (42px di 375px dan 34px di 320px) karena kalender tujuh kolom, tetapi tingginya 56px dan bersela 4px.

## 2026-11-05: Pengajuan PKL instansi menjadi tabel bernomor

**Ruang lingkup:** frontend | docs

**Alasan:** laporan pengguna: halaman Pengajuan PKL seharusnya berbentuk tabel dan belum punya nomor. Halaman ini satu-satunya daftar pengajuan yang masih memakai daftar baris tanpa nomor, padahal DESIGN mewajibkan nomor baris di semua daftar.

**Perubahan:**

- `frontend/src/views/instansi/InstitutionApplicationsView.vue`, `InstitutionApplicationsView.test.js` (baru): mulai 768px berupa tabel dengan kolom No, Nomor, Penempatan, Siswa, Status siswa, dan Diajukan, dengan nama pengaju di bawah tanggal supaya tabel tidak perlu digeser di lebar laptop. Di HP berupa kartu bernomor. Nomor berlanjut antarhalaman, dan menekan baris membuka detail. Selnya lebih lega dari tabel HRD (`py-4 px-4`, teks `text-base`) setelah pengguna menilai tabelnya terlalu sempit, karena pengguna instansi tidak perlu kepadatan seperti HRD.
- `docs/DESIGN.md`: Pengajuan PKL masuk daftar nomor baris, isi tabnya disesuaikan, dan ukuran sel tabel lega ditambahkan.

**Verifikasi:** `npm test` frontend: 266 lulus, 0 gagal (5 test baru, gagal dulu sebelum diterapkan); `eslint` bersih; `vite build` berhasil. Backend tidak berubah. Uji browser di salinan database dengan akun instansi: 3 pengajuan tampil dengan nomor 1 sampai 3, menekan baris membuka modal detail, Escape menutupnya, Enter pada nomor registrasi membuka detail, dan pencarian kosong dengan Hapus pencarian berjalan. Di 1920 sampai 768px tabel enam kolom tanpa geser dengan tinggi baris 77 sampai 89px, di 767 sampai 320px kartu, tanpa overflow, termasuk tema gelap di 1024 dan 375px. Tidak ada error konsol atau respons 5xx. Nomor di halaman kedua hanya diuji lewat test otomatis, karena data dev belum sampai dua halaman.

## 2026-11-05: Asal surat di halaman Surat

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: halaman Surat perlu menunjukkan surat itu berasal dari mana, misalnya dari pendaftaran atau yang lain, supaya pengguna tidak bingung.

**Perubahan:**

- `frontend/src/lib/status.js`: `letterOrigins`, peta jenis surat ke asalnya.
- `frontend/src/views/surat/LettersView.vue`, `LettersView.test.js` (baru): filter Asal surat berisi jumlahnya (Pendaftaran, Perpanjangan, Pengembalian peserta, Detail peserta, Permohonan HRD) menggantikan dropdown Jenis surat, dan setiap baris menyebut asalnya. Surat dari pendaftaran menyertakan nomor registrasi. Kolom kiri baris boleh menyusut dan tombol Lihat PDF tidak, supaya tombol tetap satu baris.
- `backend/src/modules/letters/letters.service.js`, `letters.repository.js`, `backend/tests/selection.test.js`: `GET /letters` menambah `meta.typeCounts`.
- `docs/DESIGN.md`, `docs/api.md`: disesuaikan.

**Verifikasi:** `npm test` backend: 235 lulus, 0 gagal (1 test diperluas, gagal dulu sebelum diterapkan); `npm test` frontend: 261 lulus, 0 gagal (4 test baru, dibuktikan gagal terhadap versi lama `LettersView.vue`); `eslint` bersih di kedua sisi; `vite build` berhasil. Uji browser di salinan database: kelima asal menyaring `jenis` yang benar dengan jumlah baris sama dengan jumlah di tab, jumlah asal mengikuti filter status, pencarian kosong dan Hapus filter berjalan, dan Enter di tab berjalan. Di 1440 sampai 320px tanpa overflow halaman, nomor registrasi tidak terpatah, dan Lihat PDF tetap satu baris; tema gelap dicek di 1024 dan 375px. Tidak ada error konsol atau respons 5xx.

**Catatan:** tidak ada migration. Setiap jenis surat punya satu asal, jadi filter Asal tetap memakai query `jenis`. Bila kelak satu jenis surat bisa datang dari dua jalur, perlu kolom asal tersendiri. Baris Asal belum menjadi tautan ke sumbernya.

## 2026-11-05: Pita ringkasan di beranda Divisi

**Ruang lingkup:** frontend | docs

**Alasan:** laporan pengguna: beranda Divisi terlihat kosong, dan sebaiknya diisi kartu yang perlu atau dihapus. Antreannya berguna saat ada tugas, jadi beranda tidak dihapus. Masalahnya, saat antrean kosong tidak ada apa pun selain kartu Semua beres, padahal HRD punya pita ringkasan.

**Perubahan:**

- `frontend/src/views/HomeView.vue` dan `HomeView.test.js` (baru): pita ringkasan untuk Divisi dengan tiga angka: Sedang PKL, Akan masuk, dan Kebutuhan berjalan, ditambah tanggal dan nama divisi. Kalimat sapaan lama digantikan pita ini.
- `frontend/src/views/divisi/DivisionParticipantsView.vue` dan `DivisionParticipantsView.test.js` (baru): `tahap` di alamat ikut membuka kelompok tujuannya.
- `docs/DESIGN.md`: aturan pita Divisi.

**Verifikasi:** `npm test` frontend: 257 lulus, 0 gagal (8 test baru; 6 di antaranya gagal dulu sebelum diterapkan, 2 mengunci perilaku lama); `eslint` bersih; `vite build` berhasil. Backend tidak berubah. Uji browser di salinan database dengan keempat akun Divisi: angka sama dengan query database per divisi. Sedang PKL membuka `/peserta-divisi`, Akan masuk membuka `/peserta-divisi?tahap=akan_masuk` dengan kelompoknya terbuka, Kebutuhan berjalan membuka `/kebutuhan`, dan Enter di kartu berjalan. Lebar 1024 dan 768px tiga kolom, 375 dan 320px satu kolom, tanpa overflow, termasuk tema gelap di 375px. Tidak ada error konsol atau respons 5xx dari beranda; satu-satunya error adalah 401 yang wajar di halaman Masuk sebelum login.

**Catatan:** tidak ada endpoint baru. Angka memakai `GET /participants/stages` dan `meta.statusCounts` dari `GET /requests`, jadi pembatasan datanya sama dengan daftar yang dituju.

## 2026-11-05: Label jadwal interview yang ditutup dan data Yoga Mahendra dirapikan

**Ruang lingkup:** frontend | docs

**Alasan:** keputusan diserahkan pengguna. Status `dijadwal_ulang` kini juga dipakai untuk pelamar yang diterima atau ditolak, jadi label "Dijadwal Ulang" menyesatkan, dan data lama perlu mengikuti perbaikan penerimaan pelamar.

**Perubahan:**

- `frontend/src/lib/status.js` dan testnya: label `dijadwal_ulang` menjadi Jadwal Ditutup dengan nada netral. Nilai di database dan API tidak berubah.
- `frontend/src/views/seleksi/ApplicantDetailView.vue`: kalimat di dialog jadwal ulang disesuaikan.
- Database dev `pkl_db`: interview id 16 milik Yoga Mahendra (Diterima) dari `dijadwalkan` menjadi `dijadwal_ulang`, langsung lewat SQL sehingga tidak tercatat di Audit log.

**Verifikasi:** `npm test` frontend: 249 lulus, 0 gagal (1 test baru, gagal dulu sebelum diterapkan); `eslint` bersih; `vite build` berhasil. Query baca sesudahnya: satu-satunya jadwal `dijadwalkan` adalah id 20 milik pelamar yang masih Interview. Label belum dicek lewat browser.

**Catatan:** untuk mengembalikan data, ubah status interview id 16 menjadi `dijadwalkan`.

## 2026-11-05: Catatan ditangani, jadwal interview saat diterima, dan judul di HP

**Ruang lingkup:** backend | frontend | docs

**Alasan:** butir 3, 4, dan 5 dari audit 2026-11-04, atas persetujuan pengguna. Butir 1 dan 2 dibatalkan pengguna: chat dan pelamar yang dicurigai sebagai data uji adalah percakapan pengguna dengan klien, jadi tidak disentuh.

**Perubahan:**

- `frontend/src/views/pesan/MessageThreadView.vue` dan testnya: catatan "Ditandai ditangani" hanya tampil selama percakapan berstatus `ditangani`.
- `backend/src/modules/applications/applicants.service.js`, `backend/tests/selection.test.js`: menerima pelamar mengubah jadwal yang masih `dijadwalkan` menjadi `dijadwal_ulang`, sama seperti saat ditolak. Kehadiran yang sudah dicatat tidak berubah.
- `frontend/src/layouts/AppLayout.vue`, `frontend/src/components/UserMenu.vue`: di bawah 640px jarak antartombol dirapatkan, panah Akun tidak tampil, dan kata Menu hanya untuk pembaca layar saat ada tombol Kembali atau pengalih peran. Kata judul yang tetap tidak muat dipatahkan, bukan dipotong.
- `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/api.md`: disesuaikan.

**Verifikasi:** `npm test` backend: 235 lulus, 0 gagal (1 test baru, 1 test diperluas); `npm test` frontend: 248 lulus, 0 gagal (2 test baru); test yang mengunci kedua bug gagal dulu sebelum diterapkan; `eslint` bersih di kedua sisi; `vite build` berhasil. Uji browser di salinan database, tanpa SMTP dan job: catatan hilang saat instansi mengirim pesan dan muncul lagi saat pesan itu ditarik, tanpa muat ulang. Pelamar diterima lewat API: jadwal menjadi `dijadwal_ulang` dan tombol Catat hadir hilang. Judul diukur untuk HRD dan superadmin di lebar 430, 375, 360, dan 320px pada 6 halaman: sebelumnya lebar judul superadmin di 320px hanya 46px dan terpotong di semua halaman yang diukur, sesudahnya 48 pengukuran tanpa judul terpotong atau overflow. Lebar terkecil 83px. Menu membuka laci, Escape menutupnya, Akun membuka panel, Kembali berjalan, dan semua target setinggi 44px. Tidak ada error konsol atau respons 5xx.

**Catatan:** perbaikan judul tidak punya test otomatis karena jsdom tidak mengukur tata letak. Audit menyarankan `send` mengosongkan `handledAt`, tetapi itu merusak aturan "tanda ditangani yang lebih baru tetap berlaku" saat instansi menarik pesan barunya, jadi perbaikan dilakukan di tampilan dan `handledAt` tetap tersimpan. Label `dijadwal_ulang` kurang tepat untuk pelamar yang diterima dan ditolak, karena jadwalnya ditutup, bukan diganti. Data lama seperti Yoga Mahendra tetap Dijadwalkan sampai dirapikan terpisah.

## 2026-11-04: Audit sebelum demo klien dan daftar lanjutan

**Ruang lingkup:** docs

**Alasan:** permintaan pengguna: sistem dicek sebelum ditunjukkan ke klien, dan hasilnya dicatat supaya pekerjaan bisa dilanjutkan di sesi berikutnya. Demo dijadwalkan 2026-11-05.

**Perubahan:**

- `docs/riwayat-pengerjaan.md`: hasil audit dan daftar lanjutan. Tidak ada perubahan kode atau data.

**Verifikasi:** penjelajahan otomatis 109 tampilan halaman di salinan database untuk HRD, admin, Divisi, dan instansi, di desktop dan HP: tidak ada error, tampilan meluber, atau teks `undefined`. Halaman publik, halaman salah alamat, dan tautan kedaluwarsa aman. 12 akun demo bisa login. Alur mendaftar, interview, terima, dan surat balasan berjalan. Formulir data diri terbuka di HP dan validasinya berjalan. Query baca di database dev: tidak ada kuota berlebih, status yang tidak cocok dengan tanggal, atau file hilang dari 88 file. Test terakhir: backend 234 lulus, frontend 246 lulus. Belum diuji: mengirim formulir data diri sampai berhasil, login Google, pengiriman email sungguhan, HP asli, serta tombol aksi Divisi, Penilaian, Perpanjangan, dan Rolling lewat browser.

**Catatan:** daftar di bawah belum dikerjakan.

Menunggu persetujuan pengguna, dikerjakan lebih dulu:

1. Bersihkan data uji di database dev. Buat cadangan database dulu, karena penghapusan permanen dan termasuk chat pengguna sendiri. Isinya: chat Institut Teknologi Del (54 pesan santai), pesan "pelit" dan "Gamau diperpanjang" di chat SMK Negeri 2 Sukamaju, dan pelamar `wr3qwerweqr` dengan interview 2026-11-05 pukul 09.00. Ganti dengan percakapan yang wajar.
2. Siapkan satu pelamar yang bisa diterima lewat akun `sekolah@epkl.test` ke lowongan yang dibuka. Saat ini tidak ada: empat pelamar ada di kuota REQ-2026-0005 yang penuh, dan `wr3qwerweqr` instansinya tanpa MOU aktif.
3. Perbaiki bug: catatan "Ditandai ditangani" tetap tampil setelah instansi mengirim pesan baru, karena `send` di `messages.service.js` tidak mengosongkan `handledAt`.
4. Perbaiki bug: menerima pelamar tidak menutup jadwal interview. Contohnya Yoga Mahendra, Diterima tetapi interviewnya masih Dijadwalkan.
5. Perbaiki tampilan: judul "Pesan instansi" terpotong di HP saat ada angka notifikasi.

Catatan untuk demo:

- Klien melihat halaman peringatan ngrok saat pertama membuka tautan. Laptop dan `npm run online` harus tetap menyala.
- Absensi masih data contoh karena `DBIS_MODE` kosong (`mock`).
- Pesan keluar dan Monitoring menampilkan 3 pesan gagal dari data contoh tanggal 2 November.
- Email benar-benar terkirim, jadi pakai alamat asli saat mendaftarkan siswa.
- Demokan PDF dari laptop, karena HP Android umumnya tidak punya penampil PDF di dalam modal.

Keputusan yang masih terbuka:

- Push ke `main`: tertinggal 4 commit dari `fondasi`, ditambah catatan ini yang belum di-commit.
- Status Selesai ikut dikunci. Perlu dipastikan apakah HRD masih perlu mengoreksi tanggal peserta Selesai.
- Cek di Audit log apakah ada peserta berstatus akhir yang terlanjur diubah penempatannya sebelum perbaikan.
- Cara menyambungkan DBIS sebelum rilis: API asli atau mode `manual`. Perlu ditanyakan ke klien.
- Tambahkan tahap verifikasi HRD di Alur pendaftaran halaman publik.
- Konfirmasi ke klien alur perpanjangan, karena dokumen workflow hanya menyebut suratnya.
- Fitur opsional: jumlah hadir dan alfa di kartu Monitoring siswa, sedang mengetik di daftar Pesan instansi, kamera di form data diri, dan PDF.js untuk HP.
- Koneksi SSH ke GitHub tidak stabil: push sering ditolak atau habis waktu sebelum berhasil. Penyebab belum diketahui; cek jaringan atau VPN.
- Sebelum produksi: server sekarang `NODE_ENV=development` sehingga respons error API menampilkan stack trace, dan akun demo memakai kata sandi yang sama.

## 2026-11-04: Penempatan peserta berstatus akhir dikunci

**Ruang lingkup:** backend | frontend | docs

**Alasan:** laporan pengguna: peserta yang sudah Mengundurkan Diri masih bisa diubah penempatannya. Layar dan backend sama-sama tidak memeriksa status. Saat ditelusuri, perpanjangan dan rolling yang masih berjalan punya celah yang sama.

**Perubahan:**

- `backend/src/modules/participants/participants.service.js`: `update` menolak perubahan penempatan dan tanggal untuk status akhir (Selesai, Mengundurkan Diri, Dikembalikan); data kontak tetap bisa diubah.
- `backend/src/modules/participants/extensions.service.js`: pengajuan perpanjangan untuk peserta yang sudah berhenti tidak bisa disetujui, hanya bisa ditolak.
- `backend/src/modules/placement-changes/placement-changes.service.js`: usulan rolling dan perbantuan yang masih menunggu tidak bisa disetujui bila peserta tidak lagi Aktif atau Siap Mulai, dan job harian melewati rolling untuk peserta yang sudah berhenti.
- `backend/tests/participants.test.js`, `monitoring.test.js`, `placement-changes.test.js`: test untuk ketiga jalur.
- `frontend/src/views/peserta/ParticipantDetailView.vue`: tombol Ubah penempatan atau tanggal hanya tampil untuk peserta yang masih berjalan.
- `docs/instruksi-alur-pengeerjaan.md`, `docs/api.md`: aturan status akhir.

**Verifikasi:** `npm test` backend: 234 lulus, 0 gagal (6 test baru, gagal dulu sebelum diterapkan); `npm test` frontend: 246 lulus, 0 gagal; `eslint` bersih di kedua sisi; `vite build` berhasil. Uji browser di salinan database dengan akun HRD: tombol Ubah penempatan atau tanggal tidak tampil untuk peserta Mengundurkan Diri, Dikembalikan, dan Selesai, dan tetap tampil untuk peserta Aktif. Tidak ada error konsol atau respons 5xx.

**Catatan:** rolling yang sudah disetujui untuk peserta yang berhenti tetap berstatus Disetujui tanpa diterapkan. Status Selesai ikut dikunci mengikuti aturan sistem; bila tanggal peserta Selesai perlu dikoreksi, itu harus lewat database atau fitur baru.

## 2026-11-04: File terbuka di modal di seluruh aplikasi

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: file seperti PDF yang ditekan tidak boleh langsung terunduh atau membuka halaman baru, melainkan tampil di modal, di semua fitur.

**Perubahan:**

- `frontend/src/components/FilePreviewDialog.vue` (baru) dan testnya, `frontend/src/stores/file-preview.js` (baru): satu penampil file untuk seluruh aplikasi, dipasang di `App.vue`.
- `frontend/src/api/files.js`, `api/public.js`: `saveBlob` untuk tombol Unduh di modal; sertifikat publik dimuat sebagai file.
- `frontend/src/views/peserta/ParticipantDetailView.vue`, `views/surat/LettersView.vue`, `views/admin/SchoolDetailView.vue`, `views/admin/ProposalDetailView.vue`, `views/penilaian/EvaluationDetailView.vue`, `views/pendaftaran/ApplicationDetailView.vue`, `views/seleksi/ApplicantDetailView.vue`, `components/InstitutionMouSection.vue`, `views/public/ApplicationStatusView.vue`: memakai penampil; label Unduh PDF menjadi Lihat PDF, dan pesan galat unduhan pindah ke dalam modal.
- `frontend/src/components/ChatAttachment.vue` dan testnya: modal gambar dan PDF sendiri diganti penampil bersama; pesan yang dihapus tetap menutup penampil file itu.
- `docs/DESIGN.md`: aturan penampil file.

**Verifikasi:** `npm test` frontend: 246 lulus, 0 gagal (test baru gagal dulu sebelum diterapkan); `eslint` bersih; `vite build` berhasil. Backend tidak berubah. Uji browser di salinan database dengan file asli: dokumen dan surat di detail peserta, Surat, MOU di Sekolah, Proposal MOU, surat pengajuan dan surat balasan pelamar, sertifikat di Penilaian, surat pengajuan dan MOU di akun instansi, sertifikat publik lewat token sungguhan, serta gambar di chat. Semua tampil di modal tanpa unduhan otomatis atau tab baru. Escape hanya menutup modal teratas, Unduh menyimpan dengan nama file asli, dan menghapus pesan menutup modal di sisi penerima. Di lebar 375px tanpa overflow. Tidak ada error konsol atau respons 5xx.

**Catatan:** belum diuji di HP sungguhan. Browser HP yang tidak punya penampil PDF, seperti Chrome Android pada umumnya, menampilkan penjelasan dan tombol Unduh. Judul di bilah penampil PDF berasal dari metadata PDF, jadi file tanpa judul memakai id sementara browser. Ekspor CSV dan Excel serta lampiran Word dan Excel di chat tetap terunduh.

## 2026-11-04: Rekap absensi dihapus dari akun instansi

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: menu instansi terlalu banyak, dan absensi siswa sudah ada di Monitoring siswa. Menggantikan keputusan 2026-11-03. HRD, admin, dan Divisi tetap memakai Rekap absensi karena HRD memvalidasi worktime dari sana.

**Perubahan:**

- `frontend/src/lib/navigation.js` dan testnya: menu Rekap absensi dihapus dari akun instansi, jadi menunya tinggal empat.
- `frontend/src/router/index.js` dan testnya: `/absensi` dan `/absensi/:id` hanya untuk staf; instansi dialihkan ke Monitoring siswa dan detail siswanya.
- `frontend/src/views/absensi/AttendanceRecapView.vue`, `views/instansi/StudentActivityView.vue`: cabang khusus instansi dihapus.
- `backend/src/modules/attendance/attendance.routes.js`, `attendance.service.js`, `backend/tests/attendance.test.js`: `GET /attendance/recap` menolak instansi.
- `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/api.md`, `docs/openapi.json`: disesuaikan.

**Verifikasi:** `npm test` backend: 228 lulus, 0 gagal; `npm test` frontend: 239 lulus, 0 gagal (3 test baru; 3 test termasuk yang diubah gagal dulu sebelum diterapkan); `eslint` bersih di kedua sisi; `vite build` berhasil. Uji browser di salinan database: menu dan sidebar kecil instansi berisi empat item, API rekap untuk instansi 403, `/absensi` dan `/absensi/:id` dialihkan ke Monitoring siswa dan detail siswanya; HRD dan Divisi tetap melihat menu, tabel, kolom asal sekolah, dan modal detail. Tidak ada error konsol atau respons 5xx.

**Catatan:** instansi tidak lagi punya tampilan absensi semua siswa dalam satu tabel maupun periode cut-off 26 sampai 25; absensi dibuka per siswa dan per bulan kalender di Monitoring siswa.

## 2026-11-04: Tanda sedang mengetik di chat

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: saat HRD atau instansi mengetik, penerima perlu tahu, dalam bentuk tulisan atau ikon titik yang bergerak, dengan pilihan diserahkan ke pengerjaan. Dipilih gelembung tiga titik dengan nama, karena satu pihak bisa terdiri dari beberapa akun.

**Perubahan:**

- `backend/src/modules/messages/messages.events.js`: event kini berupa objek, ditambah `publishTyping` yang hanya mengirim ke pihak lawan bicara.
- `backend/src/modules/messages/messages.service.js`, `messages.routes.js`, `messages.schema.js`: `POST /my/messages/typing` dan `POST /institution-messages/:id/typing`.
- `backend/tests/messages.test.js`: suite `sinyal mengetik`.
- `frontend/src/lib/chat-events.js` dan testnya: `subscribeTyping`; sinyal mengetik dipisah supaya tidak memicu muat ulang chat.
- `frontend/src/views/pesan/MessageThreadView.vue` dan testnya: pengiriman sinyal paling sering tiap 3 detik, sinyal berhenti, dan gelembung penerima yang hilang sendiri setelah 6 detik.
- `frontend/src/assets/main.css`: animasi tiga titik; dihentikan eksplisit untuk `prefers-reduced-motion`, karena aturan durasi 0.01ms membuat animasi berulang berkedip.
- `frontend/src/api/messages.js`, `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/api.md`, `docs/openapi.json`: disesuaikan. DESIGN mencatat tiga titik sebagai pengecualian aturan tanpa animasi berulang, atas permintaan pengguna.

**Verifikasi:** `npm test` backend: 228 lulus, 0 gagal (6 test baru); `npm test` frontend: 236 lulus, 0 gagal (16 test baru); test baru gagal dulu sebelum diterapkan, kecuali satu yang memastikan data chat tidak berubah; `eslint` bersih di kedua sisi; `vite build` berhasil. Uji browser di salinan database: sinyal sampai ke HRD dalam 59 ms, 7 detik mengetik menghasilkan 3 POST dan 0 GET chat di penerima, gelembung hilang saat teks dihapus dan saat pesan tiba, admin melihat sinyal instansi, instansi lain tidak, pengetik tidak melihat dirinya sendiri, sinyal HRD tidak sampai ke admin, tab yang tertutup mendadak menghilangkan gelembung dalam sekitar 6 detik, animasi berhenti pada `prefers-reduced-motion`, dan lebar 375px tanpa overflow dengan tema gelap. Tidak ada error konsol atau respons 5xx.

**Catatan:** seperti event chat lain, sinyal mengetik disimpan di memori proses, jadi backend harus berjalan satu proses. Cuplikan di daftar Pesan instansi belum menampilkan sedang mengetik.

## 2026-11-04: Emoji di chat dengan HRD

**Ruang lingkup:** frontend | backend (test saja) | docs

**Alasan:** permintaan pengguna: chat dengan HRD perlu bisa mengirim emoticon, dengan tombol di dalam kolom ketik sebelah kiri, dan bisa memilih beberapa emoji sekaligus.

**Perubahan:**

- `frontend/src/lib/chat-emoji.js` (baru): daftar emoji pilihan dengan nama Bahasa Indonesia, tanpa paket tambahan.
- `frontend/src/components/EmojiPicker.vue` (baru) dan testnya: tombol dan panel yang tetap terbuka setelah emoji dipilih, dengan dukungan keyboard.
- `frontend/src/views/pesan/MessageThreadView.vue` dan testnya: tombol di dalam kolom ketik, emoji masuk di posisi kursor; di bawah 360px kolom ketik mendapat barisnya sendiri.
- `backend/tests/messages.test.js`: suite `emoji di chat`. Backend tidak diubah, karena emoji adalah teks biasa dan database memakai UTF-8; test ini lulus tanpa perubahan kode.
- `docs/DESIGN.md`: aturan emoji, dan penegasan bahwa larangan emoji berlaku untuk teks antarmuka, bukan isi pesan pengguna.

**Verifikasi:** `npm test` frontend: 220 lulus, 0 gagal (16 test baru; yang menguji kode baru gagal dulu sebelum diterapkan); `npm test` backend: 222 lulus, 0 gagal (2 test baru); `eslint` bersih di kedua sisi; `vite build` berhasil. Uji browser dua akun di salinan database: tombol 44px berada di dalam kolom di sisi kiri, empat emoji terpilih berurutan dengan panel tetap terbuka, teks bisa dilanjutkan, pesan sampai ke HRD lewat SSE dengan emoji utuh, panel tertutup setelah kirim, emoji masuk di posisi kursor pada sisi HRD, klik di luar menutup panel, dan panah, Enter, Escape, serta Tab berjalan. Lebar 320 dan 375px pada emulasi sentuh tanpa overflow, panel tetap di dalam layar; tema gelap diperiksa. Tidak ada error konsol atau respons 5xx.

**Catatan:** tampilan emoji mengikuti font perangkat, jadi bentuknya bisa berbeda antar-HP dan laptop. Daftar di panel terbatas 40 emoji; emoji lain tetap bisa dikirim dari keyboard HP.

## 2026-11-04: Sidebar bisa disusutkan dengan panel per grup

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: logo E-PKL ditekan membuat sidebar menyusut, dengan desain seperti gambar acuan, yaitu halaman dibagi per grup supaya tidak semua halaman muncul saat sidebar diperkecil.

**Perubahan:**

- `frontend/src/components/SidebarRail.vue` (baru) dan testnya: ikon langsung, ikon grup, dan panel grup untuk kursor, klik, dan keyboard.
- `frontend/src/components/SidebarLink.vue` (baru): baris menu yang dipakai bersama sidebar lebar dan panel.
- `frontend/src/components/SidebarNav.vue` dan testnya: logo menjadi tombol penyusut pada sidebar tetap; laci HP tidak berubah.
- `frontend/src/components/BrandLogo.vue`: bentuk `compact` dari huruf E dan P logo yang sama.
- `frontend/src/stores/sidebar.js` (baru) dan testnya: menyimpan pilihan di browser.
- `frontend/src/lib/navigation.js`: ikon grup, serta `menuLink`, `isMenuActive`, dan `chatMenus` yang dipakai bersama.
- `frontend/src/layouts/AppLayout.vue`: lebar sidebar dan jarak isi mengikuti pilihan.
- `docs/DESIGN.md`: aturan sidebar kecil.

**Verifikasi:** `npm test` frontend: 204 lulus, 0 gagal (15 test baru, gagal dulu sebelum diterapkan); `eslint` bersih; `vite build` berhasil. Uji browser di salinan database: sidebar 256px menjadi 72px dan isi ikut bergeser, pilihan bertahan setelah muat ulang, HRD melihat 2 ikon langsung dan 4 ikon grup, panel terbuka lewat kursor, berpindah antargrup, tetap terbuka saat kursor pindah ke panel, tertutup saat kursor pergi, klik di luar, dan pindah halaman; keyboard (Enter, Tab, Escape, Tab keluar) berjalan; panel tidak melewati layar setinggi 500px; lencana chat tampil di grup Mitra sekolah; tombol Kembali tetap tidak muncul untuk tautan dari panel; laci di lebar 375px tetap berisi 17 tautan; instansi melihat 5 ikon tanpa grup; tema gelap diperiksa. Tidak ada error konsol atau respons 5xx.

**Catatan:** pilihan sidebar disimpan per browser, bukan per akun. Saat menyusut, nama perusahaan di bawah logo tidak ditampilkan.

## 2026-11-04: Tombol Kembali hanya tampil bila ada halaman untuk dituju

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: tombol Kembali di tiap halaman terlihat kurang bagus. Tombol seharusnya ada bila pengguna berpindah dari satu halaman ke halaman lain, dan tidak ada bila pindah lewat sidebar.

**Perubahan:**

- `frontend/src/lib/back-navigation.js` (baru) dan testnya: `recordArrival` mencatat cara tiba, `showsBack` menentukan tombol. Filter dan modal mewarisi tanda sidebar ke riwayat browser.
- `frontend/src/components/SidebarNav.vue` dan `SidebarNav.test.js` (baru): tautan menu membawa `state.fromMenu`.
- `frontend/src/router/index.js`: `recordArrival` dipanggil di `afterEach`.
- `frontend/src/layouts/AppLayout.vue`: memakai `showsBack`; chat yang dibuka dari daftarnya hanya punya tombol di bawah 1024px.
- `docs/DESIGN.md`: aturan tombol Kembali.

**Verifikasi:** `npm test` frontend: 189 lulus, 0 gagal (13 test baru, gagal dulu sebelum diterapkan); `eslint` bersih; `vite build` berhasil. Uji browser di salinan database dengan akun HRD dan instansi: tanpa tombol di Beranda, menu sidebar, sesudah mencari, sesudah muat ulang, sesudah Back browser, di bawah modal, dan di tab Pengajuan PKL; dengan tombol di halaman yang dibuka dari tautan Beranda dan detail lowongan, termasuk yang dibuka langsung dan kembali ke daftarnya. Di lebar 375px menu dari laci tanpa tombol, chat Pesan instansi dengan tombol dan kembali ke daftar. Tidak ada error konsol atau respons 5xx.

**Catatan:** muat ulang di halaman menu yang dibuka lewat tautan menghilangkan tombolnya, karena asal kedatangan disimpan di memori. Pada halaman yang dibuka lewat tautan, Kembali lebih dulu membatalkan filter yang baru dipasang, sama seperti Back browser.

## 2026-11-04: Kamera di chat untuk memfoto dan mengirim dokumen

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: chat dengan HRD perlu fitur membuka kamera, untuk saat ini khusus foto, supaya dokumen bisa difoto dan dikirim dengan cepat.

**Perubahan:**

- `frontend/src/components/CameraDialog.vue` (baru) dan testnya: kamera di dalam aplikasi dengan langkah ambil, periksa, ulangi, dan gunakan, serta penjelasan bila kamera gagal terbuka.
- `frontend/src/lib/chat-photo.js` (baru) dan testnya: mengecilkan foto menjadi JPEG 2.000px dan memberi nama file dari waktu pengambilan.
- `frontend/src/views/pesan/MessageThreadView.vue` dan testnya: tombol kamera di kolom ketik; layar sentuh memakai kamera bawaan lewat `input capture`, perangkat lain memakai `CameraDialog`. Placeholder kolom ketik instansi dipendekkan menjadi Tulis pesan… dan dibatasi satu baris supaya muat di 320px.
- `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md`: disesuaikan.

**Verifikasi:** `npm test` frontend: 176 lulus, 0 gagal (17 test baru, gagal dulu sebelum diterapkan); `eslint` bersih; `vite build` berhasil. Uji browser di lingkungan terpisah memakai kamera palsu Chromium: video 1920x1080 tampil, ambil, ulangi, dan gunakan foto berjalan, foto sampai ke HRD lewat SSE, HRD bisa mengirim foto, dan kamera mati setelah foto dipakai, setelah Esc, dan setelah halaman ditinggalkan. Pada emulasi HP 320 dan 375px, tombol membuka pemilih `capture=environment`; berkas 4000x3000 berukuran 13,4 MB terkirim sebagai JPEG 1,44 MB tanpa overflow. Izin ditolak disimulasikan, dan Pilih file membuka pemilih file. Tidak ada error konsol atau respons 5xx.

**Catatan:** belum diuji dengan webcam, HP, Safari, atau Firefox sungguhan. Kamera di dalam aplikasi butuh `https`, kecuali `localhost`. Hanya chat yang punya kamera; unggahan dokumen di form data diri belum.

## 2026-11-04: Konfirmasi hapus pesan dipersingkat

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: peringatan saat menghapus pesan tidak perlu terlalu spesifik, cukup menanyakan yakin atau tidak.

**Perubahan:**

- `frontend/src/views/pesan/MessageThreadView.vue` dan testnya: dialog berjudul Hapus pesan berisi satu kalimat Yakin ingin menghapus pesan ini?, tanpa penjelasan dan tanpa nama file.
- `docs/DESIGN.md`: disesuaikan.

**Verifikasi:** `npm test` frontend: 159 lulus, 0 gagal; `eslint` bersih; `vite build` berhasil. Tidak diuji ulang di browser karena hanya teks dialog yang berubah.

## 2026-11-04: Hapus pesan di chat dengan tanda Pesan dihapus

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: pengirim perlu bisa menghapus pesan, karena ada kemungkinan salah upload file di chat, dengan tanda "Pesan dihapus" yang tertinggal. Aturan lama "pesan tidak bisa dihapus" diganti atas persetujuan pengguna, begitu pula keputusan hanya pengirim yang bisa menghapus dan isi serta file dihapus permanen.

**Perubahan:**

- `backend/prisma/migrations/20261104140000_hapus_pesan_chat/`, `schema.prisma`: kolom `messages.deleted_at`.
- `backend/src/modules/messages/messages.service.js`: `removeMessage` (hanya pengirim, idempotent, audit tanpa isi pesan), status chat dihitung ulang dari pesan terakhir yang tersisa, `unread` mengabaikan pesan terhapus.
- `backend/src/modules/messages/messages.routes.js`: `DELETE /my/messages/:id` dan `DELETE /institution-messages/messages/:id`.
- `backend/src/modules/files/files.service.js`, `files.repository.js`: `purge` menghapus baris dalam transaksi dan berkas setelah commit.
- `backend/tests/messages.test.js`: suite `hapus pesan chat`.
- `frontend/src/views/pesan/MessageThreadView.vue` dan testnya: tombol hapus, dialog konfirmasi, tanda Pesan dihapus; muat ulang diam-diam kini mengenali pesan yang dihapus, karena jumlah pesannya tidak berubah.
- `frontend/src/components/BaseDialog.vue`: event `closed`, dipakai untuk memindahkan fokus sesudah dialog benar-benar tertutup.
- `frontend/src/lib/use-chat-notifications.js`, `stores/toast.js` dan testnya: toast pesan yang dihapus ditarik dari layar penerima.
- `frontend/src/lib/chat-files.js`, `views/pesan/MessageThreadsView.vue`, `views/HomeView.vue`, `api/messages.js`: cuplikan Pesan dihapus; antrean beranda kini juga menampilkan cuplikan pesan yang hanya berisi file.
- `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`, `docs/api.md`, `docs/openapi.json`: disesuaikan.

**Verifikasi:** `npm test` backend: 220 lulus, 0 gagal (9 test baru); `npm test` frontend: 159 lulus, 0 gagal (10 test baru); test baru gagal dulu sebelum diterapkan; `eslint` bersih di kedua sisi; `vite build` berhasil. Uji dua browser di lingkungan terpisah dengan akun instansi dan HRD: tanda sampai ke HRD dalam 158 ms, angka notifikasi HRD turun, isi lama hilang dari layar HRD, HRD tidak punya tombol hapus untuk pesan instansi, gambar yang sedang dibuka HRD tertutup sendiri, file hilang dari disk, balasan HRD yang dihapus hilang di instansi, toast ditarik dalam 161 ms, Esc membatalkan, tombol bisa dicapai dengan Tab dan Enter, tombol 44px terlihat di layar sentuh 320 dan 375px tanpa overflow, kontras tanda 6,58:1 (terang) dan 7,50:1 (gelap). Tidak ada error konsol atau respons 5xx.

**Catatan:** server lain perlu `npm run prisma:deploy` sebelum kode baru dijalankan. Penghapusan permanen tidak mencakup cadangan database atau penyimpanan bila ada. Toast hanya mencatat pemberitahuan terakhir, jadi bila dua instansi mengirim dalam 10 detik dan pesan yang lebih dulu dihapus, toast pesan itu hilang saat batas waktunya habis, bukan langsung. Pesan yang sudah dibaca atau disalin pihak lain tidak bisa ditarik. Bila berkas gagal dihapus dari disk, kegagalannya dicatat di log dan barisnya tetap hilang, jadi file tidak bisa dibuka lewat aplikasi.

## 2026-11-04: Halaman publik menegaskan hanya instansi yang mendaftar

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: seluruh bagian halaman publik diperbarui, dengan sorotan utama pada bagian siapa yang mendaftar, karena sekarang hanya instansi yang bisa mendaftar. Audit menemukan beberapa isi yang bertentangan dengan keputusan itu: hero menyebut instansi yang sudah bekerja sama padahal instansi tanpa MOU boleh mendaftar, tombol kartu berbunyi Lihat detail dan daftar, dan bagian Siapa yang mendaftar berada di urutan kelima tanpa tautan menu.

**Perubahan:**

- `frontend/src/views/public/PublicHomeView.vue`: bagian siapa yang mendaftar dipindah tepat setelah hero dan disusun ulang menjadi satu jalur dengan judul Hanya sekolah atau kampus yang bisa mendaftar; tombol Pilih lowongan dulu diganti Lihat lowongan; kalimat hero, Lowongan, dan Alur pendaftaran diperbarui; tahap pertama alur berwarna penuh; dua tanya jawab baru di urutan teratas; latar bagian Tanya jawab disesuaikan dengan urutan baru.
- `frontend/src/views/public/PublicHomeView.vue`: baris peran di Alur pendaftaran kini sejajar antarkolom, dan cincin fokus tombol Masuk sebagai instansi kini terlihat di panel biru.
- `frontend/src/views/public/PublicHomeView.test.js` (baru): urutan bagian, judul, dan isi yang harus hilang.
- `frontend/src/components/QuotaCard.vue` dan `QuotaCard.test.js` (baru): pengunjung hanya mendapat Lihat detail; akun instansi mendapat Daftar sebagai aksi utama dan Lihat detail sebagai aksi kedua.
- `frontend/src/layouts/SiteLayout.vue`: tautan menu Siapa mendaftar di header dan footer; kalimat footer tidak lagi menyebut mitra; tanda aktif menu dilepas saat kembali ke hero.
- `frontend/src/views/public/QuotasView.vue`, `QuotaDetailView.vue`: kalimat disamakan, dan detail lowongan memberi tahu siswa untuk mengirim tautannya ke sekolah atau kampus.
- `docs/DESIGN.md`: urutan beranda publik dan aturan tombol kartu.

**Verifikasi:** `npm test` frontend: 149 lulus, 0 gagal (7 test baru, gagal dulu sebelum diterapkan); `eslint` bersih; `vite build` berhasil. Uji browser di lingkungan terpisah: tidak ada overflow di 1440, 1280, 1024, 768, 375, dan 320px; semua tautan menu, tombol hero, tombol bagian Siapa mendaftar, tab divisi (termasuk panah keyboard), filter dan keadaan kosongnya, kontrol slider, tanya jawab, menu HP, tautan footer, serta detail lowongan diklik dan menuju tujuan yang benar, tanpa error konsol selain 401 pengecekan sesi pengunjung. Tombol Daftar dan Lihat detail diuji dengan akun instansi. Tema gelap diperiksa di bagian Siapa mendaftar dan Alur pendaftaran. Kontras teks panel 5,94:1 (terang) dan 7,48:1 (gelap); cincin fokus tombol instansi sama dengan kedua angka itu setelah diperbaiki, sebelumnya 1:1.

**Catatan:** isi bagian Divisi dan Ketentuan tidak diubah, hanya mengikuti urutan baru. Alamat `#jalur` tetap dipakai.

## 2026-11-04: Pengajuan PKL dan Lowongan PKL digabung untuk instansi

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: halaman dan fitur Pengajuan PKL serta Lowongan PKL di akun instansi sebaiknya disatukan, karena mendaftarkan siswa dan memantau pengajuannya adalah satu pekerjaan.

**Perubahan:**

- `frontend/src/components/ApplicationTabs.vue` (baru) dan `ApplicationTabs.test.js`: dua tab berupa tautan, Pengajuan dan Lowongan dibuka.
- `frontend/src/lib/navigation.js` dan `navigation.test.js` (baru): menu Lowongan PKL dihapus dari menu instansi.
- `frontend/src/router/index.js` dan `index.test.js`: `/cari-lowongan` dan detailnya menandai menu Pengajuan PKL; alamat lama tetap hidup; `meta.parent` menunjuk daftar lowongan.
- `frontend/src/components/BackButton.vue`: tombol Kembali memakai `meta.parent` bila ada, jadi detail lowongan tetap kembali ke tab Lowongan dibuka.
- `frontend/src/layouts/AppLayout.vue`: tab Lowongan dibuka tidak memakai tombol Kembali.
- `frontend/src/views/instansi/InstitutionApplicationsView.vue`: memakai tab; tombol Daftarkan siswa diganti petunjuk ke tab Lowongan dibuka.
- `frontend/src/views/public/QuotasView.vue` dan `QuotaDetailView.vue`: memakai tab di dalam aplikasi; setelah pengajuan terkirim, instansi dibawa ke tab Pengajuan.
- `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md`: disesuaikan.

**Verifikasi:** `npm test` frontend: 142 lulus, 0 gagal (5 test baru, gagal dulu sebelum diterapkan); `eslint` bersih; `vite build` berhasil. Uji browser di salinan database dengan akun instansi: pindah tab, menu aktif, filter bertahan lewat Back browser, Kembali dari detail lowongan, pengalihan `/lowongan` dan `/lowongan/:id`, kirim satu pengajuan sungguhan lalu berpindah ke tab Pengajuan, modal detail pengajuan, lebar 320px dan 375px tanpa overflow dengan tab setinggi 44px, serta tema gelap. Tidak ada error konsol atau respons 5xx. Halaman publik `/lowongan` tidak diubah tampilannya dan tidak diuji ulang di browser.

**Catatan:** batas 60 permintaan per menit per IP di endpoint publik sempat tersentuh saat skrip uji memuat halaman beruntun. Satu kali buka tab Lowongan dibuka memakai sekitar 4 permintaan; ini perilaku lama, tetapi perlu diingat bila banyak akun memakai jaringan sekolah yang sama. Selama pengujian, backend dev di port 3010 mati sekitar satu menit karena `pkill` yang terlalu luas, lalu dipulihkan lewat `--watch`; tidak ada perubahan kode atau data dari kejadian itu.

## 2026-11-04: Notifikasi untuk superadmin dan PDF terbuka di modal

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna meminta superadmin ikut mendapat notifikasi, dan PDF di chat terbuka di modal karena harus mengunduh menyusahkan pengguna.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261104130000_baca_admin/migration.sql`: kolom `message_threads.admin_read_at`. Pesan yang sudah ada dianggap terbaca, supaya admin hanya diberi tahu pesan baru.
- `backend/src/modules/messages/messages.service.js`, `backend/tests/messages.test.js`: admin menghitung chat belum dibaca sendiri, tanpa mengubah hitungan HRD atau centang instansi.
- `frontend/src/lib/use-chat-notifications.js`, `.test.js`: pemberitahuan aktif untuk peran admin, termasuk superadmin.
- `frontend/src/components/ChatAttachment.vue`, `.test.js`: PDF terbuka di modal dengan penampil bawaan browser dan tombol Unduh; browser tanpa penampil mendapat penjelasan dan Unduh.
- `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`, `docs/api.md`: aturan baru.

**Verifikasi:** backend `npx vitest run`: 211 lulus, 0 gagal. Frontend `npx vitest run`: 137 lulus, 0 gagal. `eslint src` bersih di keduanya; `vite build` berhasil. Di lingkungan uji terpisah dengan tiga browser: toast superadmin sekitar 198 ms, membuka chat mengosongkan angka superadmin tanpa mengubah angka HRD, centang instansi tetap satu sampai HRD membuka, dan PDF asli tampil di modal tanpa unduhan otomatis. Endpoint chat diperiksa langsung di server yang berjalan lewat tunnel.

**Catatan:** berlaku untuk semua akun berperan admin, karena superadmin adalah peran admin. Word dan Excel tetap diunduh karena browser tidak bisa menampilkannya.

## 2026-11-04: Lampiran gambar dan file di chat

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna meminta chat bisa mengirim gambar dan file seperti aplikasi pesan pada umumnya.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261104120000_lampiran_chat/migration.sql`: kolom `messages.file_id`.
- `backend/src/modules/messages/messages.service.js`, `messages.routes.js`, `messages.schema.js`: pesan menerima file multipart, isi boleh kosong bila ada file, dan file ikut di detail, daftar, serta chat belum dibaca.
- `backend/src/modules/files/files.service.js`, `files.repository.js`: `CHAT_EXTRA_MIMES` (WEBP, Word, Excel) khusus chat, dan akses file chat untuk semua akun instansi di chat itu.
- `backend/tests/messages.test.js`: test lampiran, termasuk akses lintas instansi, id file dari browser, jenis berbahaya, dan batas ukuran.
- `frontend/src/lib/chat-files.js`, `.test.js`: aturan jenis file di browser dan teks pratinjau.
- `frontend/src/components/ChatAttachment.vue`, `.test.js`: pratinjau gambar, lightbox, dan kartu dokumen.
- `frontend/src/views/pesan/MessageThreadView.vue`, `.test.js`: pilih file, seret, tempel, antrean sebelum dikirim, pengiriman per file, dan chat tetap di paling bawah saat gambar selesai dimuat.
- `frontend/src/views/pesan/MessageThreadsView.vue`, `frontend/src/lib/use-chat-notifications.js`, `frontend/src/api/files.js`, `frontend/src/api/messages.js`: pratinjau dan pengiriman.
- `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`, `docs/api.md`, `docs/openapi.json`: model data, aturan, dan kontrak baru.

**Verifikasi:** backend `npx vitest run`: 209 lulus, 0 gagal. Frontend `npx vitest run`: 128 lulus, 0 gagal. `eslint src` bersih di keduanya; `vite build` berhasil. Di lingkungan uji terpisah dengan dua browser: gambar, PDF, dan Excel terkirim dan sampai tanpa muat ulang, keterangan menempel di file pertama, lightbox dan unduhan berjalan di kedua pihak, exe dan file 6 MB ditolak, tempel dan seret berjalan, tanpa overflow di HP, dan tampilan gelap dicek. Migration sudah diterapkan ke database dev.

**Catatan:** file chat memakai batas `upload_max_size_mb` yang saat ini 5 MB. Migration perlu `npm run prisma:deploy` di lingkungan lain.

## 2026-11-04: Notifikasi tetap benar setelah Ganti akun

**Ruang lingkup:** frontend

**Alasan:** pengguna melihat pesan belum dibaca di Pesan instansi tanpa notifikasi. Akar masalah: pemberitahuan hanya dimulai ulang saat berubah dari tidak aktif ke aktif. Ganti akun dari instansi ke HRD sama-sama aktif, jadi jumlah tetap milik akun lama dan stream tetap di kanal instansi sampai halaman dimuat ulang. Backend tidak bermasalah.

**Perubahan:**

- `frontend/src/lib/use-chat-notifications.js`, `.test.js`: pemberitahuan mengikuti id akun.
- `frontend/src/lib/chat-events.js`, `chat-events.test.js`: opsi `restart` supaya koneksi lama yang masih dipakai panel lain ikut berganti.

**Verifikasi:** alur dicoba ulang di lingkungan uji terpisah: instansi ke HRD lewat Ganti akun, angka langsung 1, stream berpindah ke kanal HRD, pesan baru memunculkan toast sekitar 183 ms, juga saat pindah langsung dari halaman chat. Frontend `npx vitest run`: 95 lulus, 0 gagal; `eslint src` bersih; `vite build` berhasil. Mengembalikan bug dan melepas `restart` masing-masing menggagalkan test.

## 2026-11-04: Notifikasi pesan masuk di aplikasi, chat tanpa email

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna meminta notifikasi saat ada pesan masuk. Angkanya menghitung pengirim, bukan pesan, jadi dua instansi tetap tampil dua. Ikon email di bilah atas diminta dihilangkan supaya penandanya tidak ganda, dan chat tidak lagi dikirim ke email karena pesannya sudah ada di sistem.

**Perubahan:**

- `backend/src/modules/messages/messages.service.js`, `messages.routes.js`: `GET /my/messages/unread` dan `GET /institution-messages/unread`; pengiriman email chat dihapus.
- `backend/src/modules/notifications/templates/pesan-instansi.txt`, `balasan-hrd.txt`: dihapus.
- `backend/tests/messages.test.js`: test chat belum dibaca dan chat tanpa email.
- `frontend/src/lib/use-chat-notifications.js`, `.test.js`, `frontend/src/stores/chat-inbox.js`: pemberitahuan di seluruh aplikasi lewat SSE; pesan baru dikenali dari id pesan terakhir.
- `frontend/src/stores/toast.js`, `toast.test.js`, `frontend/src/components/ToastRegion.vue`: toast pesan masuk dengan cuplikan dan Buka chat; pesan beruntun dari chat yang sama memperbarui satu toast.
- `frontend/src/components/ChatAlert.vue`, `.test.js`, `SidebarNav.vue`, `frontend/src/layouts/AppLayout.vue`: penanda di bilah atas, menu, dan tombol Menu.
- `frontend/src/components/OutboxAlert.vue`, `frontend/src/stores/outbox.js`: dihapus; `frontend/src/views/admin/NotificationsView.vue` disesuaikan. Pesan gagal tetap ada di Beranda dan Pesan keluar.
- `frontend/src/api/messages.js`, `frontend/src/views/pesan/MessageThreadView.vue`, `MessageThreadsView.vue`: API dan teks yang menjanjikan balasan lewat email.
- `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`, `docs/api.md`, `docs/openapi.json`: aturan dan kontrak baru.

**Verifikasi:** backend `npx vitest run`: 201 lulus, 0 gagal. Frontend `npx vitest run`: 89 lulus, 0 gagal. `eslint src` bersih di keduanya; `vite build` berhasil. Di lingkungan uji terpisah dengan tiga browser: lima pesan dari satu instansi menampilkan 1, instansi kedua menampilkan 2, membuka chat menurunkan angka sampai hilang, instansi yang menerima tiga balasan menampilkan 1, dan toast muncul sekitar 175 ms. Jumlah baris outbox tetap 232 sebelum dan sesudah chat. Pesan keluar dan kirim ulang tetap berjalan.

**Catatan:** penerima yang tidak sedang membuka E-PKL tidak mendapat pemberitahuan sampai masuk lagi. Admin tidak mendapat penanda, karena membuka chat tidak mengurangi jumlah milik HRD. Setiap tab aplikasi kini memakai satu koneksi SSE; di server HTTP/1.1 browser membatasi enam koneksi per situs, jadi produksi sebaiknya memakai HTTP/2.

## 2026-11-04: Uji aksi menulis, chat dua akun, dan perbaikan sambung ulang SSE

**Ruang lingkup:** frontend | docs

**Alasan:** menutup butir R-35 antislop dan tes dua akun yang tertunda. Pengujian memakai lingkungan terpisah: salinan database, salinan folder file, port sendiri, dan email log-only, sehingga data dev tidak berubah dan tidak ada email terkirim.

**Perubahan:**

- `frontend/src/lib/chat-events.js`, `chat-events.test.js`: perbaikan bug yang ditemukan tes dua akun. Setelah koneksi putus lalu online lagi, pesan terlewat baru muncul setelah batas diam 60 detik. Kini event `online` browser langsung menyambung ulang stream.
- `docs/instruksi-alur-pengeerjaan.md`: perilaku sambung ulang.

**Verifikasi:** chat dua akun di dua browser: pesan sampai sekitar 195 ms, centang dua sesudah dibaca, satu centang saat belum dibuka, daftar HRD berubah sendiri, tab tersembunyi tidak dihitung membaca, pesan terlewat tampil 98 ms setelah online lagi, tanpa muat ulang. Aksi menulis diverifikasi di database salinan: jadwalkan massal, tolak massal, setujui surat satu dan massal, verifikasi nilai massal, serta terima pelamar (tanpa MOU aktif ditolak, dengan MOU aktif diterima dan peserta tercatat). Robot mengklik 241 dari 390 kontrol di 34 rute untuk tamu, admin, divisi, dan sekolah: tanpa error console, tanpa 5xx, tanpa klik gagal; 15 kontrol tanpa reaksi semuanya tab yang sudah aktif. Sisanya kontrol berulang di baris daftar atau melewati batas 26 klik per halaman. Backend `npx vitest run`: 196 lulus, 0 gagal. Frontend `npx vitest run`: 67 lulus, 0 gagal. `eslint src` bersih di keduanya; `vite build` berhasil.

**Catatan:** salinan database `pkl_db_uji` sudah dihapus. Kata sandi akun demo belum diganti.

## 2026-11-04: Halaman semua lowongan untuk publik

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna meminta tombol Lihat semua lowongan di beranda publik yang membuka satu halaman penuh berisi semua lowongan, tanpa perlu masuk. Halamannya sudah ada di `/kuota` tetapi tidak ditautkan dari beranda, jadi halaman itu dibenahi, bukan dibuat ganda.

**Perubahan:**

- `frontend/src/router/index.js`, `index.test.js`: rute `/lowongan` dengan kerangka situs publik; `/kuota` dialihkan ke sana beserta filternya. Nama rute `kuota` tetap supaya tautan yang ada tidak berubah.
- `frontend/src/views/public/QuotasView.vue`: judul halaman, `ListToolbar`, dan istilah lowongan. Di dalam aplikasi instansi judulnya tidak tampil.
- `frontend/src/views/public/PublicHomeView.vue`: tombol Lihat semua lowongan.
- `frontend/src/views/public/QuotaDetailView.vue`: tautan Semua lowongan kini menuju `/lowongan`.
- `frontend/src/layouts/SiteLayout.vue`: target sentuh tautan alamat di kaki situs.
- `docs/DESIGN.md`: pola halaman daftar lowongan.

**Verifikasi:** Frontend `npx vitest run`: 64 lulus, 0 gagal; `eslint src` bersih; `vite build` berhasil. Di Chromium tanpa login: tombol beranda membuka `/lowongan`, pencarian menyaring kartu, `/kuota?cari=Logistik` dialihkan beserta filternya, dan detail kembali ke daftar. Kontras tanpa gagal dan tanpa overflow di lebar 390px, 768px, dan 1280px pada kedua tema. Akun sekolah tetap diarahkan ke `/cari-lowongan` di dalam aplikasi.

## 2026-11-04: Warna tema kembali ke biru perusahaan

**Ruang lingkup:** frontend | backend | docs

**Alasan:** pengguna menilai desain keseluruhan sudah bagus, tetapi tema perusahaan berwarna biru. Hanya warna yang dikembalikan; huruf, bentuk, dan penyederhanaan halaman tetap.

**Perubahan:**

- `frontend/src/assets/main.css`: token warna terang dan gelap kembali ke nilai commit `f939922`, dengan tambahan `tautan` dan `di-bahaya`. Kelas `.on-nav` mengganti `primer` menjadi warna terang, karena biru hanya 1.87:1 terhadap `nav`.
- `frontend/src/components/SectionPhoto.vue`: foto latar bagian terang dibuat lebih tipis supaya teks tetap lolos kontras.
- `frontend/src/views/public/PublicHomeView.vue`: label pelaku di Alur pendaftaran memakai `teks-lembut`, karena informasinya penting.
- `backend/src/modules/notifications/templates/_layout.html`, `notifications.templates.js`: warna email kembali biru.
- `docs/warna.md`, `docs/DESIGN.md`: palet biru, aturan `.on-nav`, dan tabel kontras hasil perhitungan.

**Verifikasi:** Semua pasangan warna lolos 4.5:1 untuk teks dan 3:1 untuk batas komponen; nilai `docs/warna.md` cocok dengan `main.css`. Audit Chromium: 8.258 teks di 78 tampilan (publik dan HRD, tema terang dan gelap, lebar 390px dan 1280px) tanpa kontras gagal; audit ini dijalankan sebelum dua perbaikan beranda di bawah. Teks di atas foto beranda diukur per piksel: mode gelap pada empat lebar terendah 5.13:1, dan mode terang setelah perbaikan terendah 5.13:1. Backend `npx vitest run`: 196 lulus, 0 gagal. Frontend `npx vitest run`: 61 lulus, 0 gagal. `eslint src` bersih di keduanya; `vite build` berhasil.

**Catatan:** PDF surat dan sertifikat tidak berubah. Butir R-30 antislop soal kemiripan warna dengan Wise selesai dengan sendirinya.

## 2026-11-04: Aturan MOU diselaraskan dan audit antislop tampilan baru

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna meminta teks MOU yang usang diperbaiki, dua penjelasan yang hilang dikembalikan, dan memastikan tampilan baru mengikuti antislop. Delivery Gate belum dijalankan saat tampilan baru diserahkan, jadi audit ini menutup kekurangan itu.

**Perubahan:**

- `docs/instruksi-alur-pengeerjaan.md`, `frontend/src/views/admin/SchoolsView.vue`: MOU wajib aktif sebelum peserta diterima; instansi tanpa MOU aktif tetap boleh mendaftar, sesuai keputusan klien 2026-11-02.
- `frontend/src/views/pembekalan/OrientationsView.vue`, `frontend/src/views/kebutuhan/RequestsView.vue`: kalimat "Peserta yang hadir dan aktif di DBIS menjadi Siap Mulai." dan, untuk Divisi, "Kuota dibuka HRD setelah pengajuan disetujui." dikembalikan.
- `frontend/src/components/ListToolbar.vue`, `ViewToggle.vue`, `frontend/src/views/pesan/MessageThreadsView.vue`: target sentuh 44px di bawah 1024px.

**Verifikasi:** frontend `npx vitest run`: 61 lulus, 0 gagal; `eslint src` bersih; `vite build` berhasil. Audit Chromium: 8.362 teks di 78 tampilan (publik dan HRD, tema terang dan gelap, lebar 390px dan 1280px) tanpa kontras gagal; teks di atas foto diukur per piksel di beranda publik, terendah 4.95:1; alur keyboard di Seleksi lulus (Tab, Enter, Esc, fokus kembali, penanda fokus); dialog Jadwalkan interview dan Tolak terbuka lalu dibatalkan tanpa menulis data.

**Catatan:** PDF surat dan sertifikat tetap navy sesuai keputusan pengguna. Titik carousel lowongan 24x44px; tombol sebelum dan sesudah 44px menjadi jalan utamanya. Bilah pilihan Penilaian belum dicoba karena data demo tidak punya nilai yang menunggu verifikasi.

## 2026-11-04: Halaman daftar disederhanakan supaya lebih mudah dipakai

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna menilai halaman admin ribet karena satu halaman memuat terlalu banyak fungsi, dengan Seleksi pelamar sebagai contoh, dan meminta perbaikan di semua halaman. Fitur tidak dikurangi; yang jarang dipakai dilipat dan yang menjelaskan diri sendiri dibuang.

**Perubahan:**

- `frontend/src/components/ListToolbar.vue`, `ListToolbar.test.js`: pencarian otomatis, panel Filter, dan chip filter aktif.
- `frontend/src/components/SelectionBar.vue`, `SelectionBar.test.js`: bilah aksi massal mengambang, tampil hanya saat ada pilihan.
- `frontend/src/lib/row-link.js`, `row-link.test.js`: seluruh baris tabel bisa diklik.
- `frontend/src/lib/format.js`, `format.test.js`: `formatMonth` untuk label chip.
- `frontend/src/components/PageIntro.vue`: `description` menjadi opsional.
- `frontend/src/views/seleksi/ApplicantsView.vue`, `ApplicantGroup.vue`: pola acuan; kepala kuota dipadatkan menjadi dua baris dan kalimat instruksi dibuang.
- `frontend/src/views/kebutuhan/RequestsView.vue`, `peserta/ParticipantsView.vue`, `ParticipantRows.vue`, `ParticipantCohort.vue`, `absensi/AttendanceRecapView.vue`, `perpanjangan/ExtensionsView.vue`, `pembekalan/OrientationsView.vue`, `penilaian/EvaluationsView.vue`, `EvaluationDivision.vue`, `EvaluationRows.vue`, `rolling/PlacementChangesView.vue`, `surat/LettersView.vue`: pola yang sama.
- `frontend/src/views/admin/UsersView.vue`, `SchoolsView.vue`, `ProposalsView.vue`, `NotificationsView.vue`, `audit/AuditLogView.vue`, `laporan/ReportsView.vue`, `divisi/DivisionParticipantsView.vue`, `DivisionStage.vue`, `instansi/InstitutionApplicationsView.vue`, `StudentsMonitoringView.vue`: pola yang sama. Status di Pesan keluar kini memakai tab.
- `frontend/src/views/penilaian/EvaluationRows.vue`: perbaikan bug lama, tabel desktop punya kepala kolom centang tanpa selnya, sehingga kolom bergeser dan centang per baris tidak bisa dilakukan.
- `docs/DESIGN.md`: prinsip kemudahan pakai dan pola halaman daftar.

**Verifikasi:** frontend `npx vitest run`: 61 lulus, 0 gagal; `eslint src` bersih; `vite build` berhasil. Di Chromium, 92 pembukaan halaman (46 rute peran HRD, admin, divisi, dan sekolah pada lebar 390px dan 1280px): tanpa overflow, tanpa error console, dan tanpa pesan galat. Klik baris, panel filter, pencarian, chip, dan bilah pilihan dicoba di Seleksi, Kebutuhan, Master Data, Rekap absensi, Data PKL, Surat, dan Audit log. Aksi yang menulis data tidak dijalankan. Menu Chat HRD akun sekolah dan `/pendaftaran/baru` tidak ikut disapu.

**Catatan:** periode di Rekap absensi serta jenis data dan tahun di Data PKL sengaja tetap terbuka karena menentukan isi halaman. Filter jenis di Rolling tetap sebaris karena hanya satu filter. Tab Pesan keluar belum berangka karena endpoint belum mengirim `meta.statusCounts`. Pesan kosong di `SchoolsView.vue` masih menyebut pendaftaran tanpa MOU aktif ditolak, padahal keputusan klien 2026-11-02 membolehkannya; belum diubah.

## 2026-11-04: Tampilan baru bergaya Wise dari koleksi Awesome Design

**Ruang lingkup:** frontend | backend | docs

**Alasan:** client menilai tampilan lama jelek, dan pengguna meminta `DESIGN.md` diganti memakai Awesome Design supaya lebih menarik dan segar. Dari koleksinya dipilih bahasa desain Wise: lime dengan teks gelap segar sekaligus kontrasnya tinggi, hijau hutan cocok dengan logo berhuruf putih, dan warna statusnya lengkap untuk aplikasi tabel dan formulir.

**Perubahan:**

- `frontend/src/assets/main.css`: seluruh token warna terang dan gelap, sudut lewat `--radius-*`, spasi kata, placeholder, dan penanda fokus. Token baru `tautan` dan `di-bahaya`.
- `frontend/src/main.js`, `frontend/package.json`, `package-lock.json`: huruf antarmuka diganti Plus Jakarta Sans; `@fontsource/ibm-plex-sans` dihapus, IBM Plex Mono tetap untuk nomor dokumen.
- 54 file di `frontend/src`: `text-`, `border-`, `ring-`, `outline-`, dan `accent-primer` menjadi `tautan`, karena lime tidak terbaca di atas putih.
- `frontend/src/components/button-classes.js`, `StatusChip.vue`, `SidebarNav.vue`, `StageTrail.vue`, `OutboxAlert.vue`, `SeatMeter.vue`, `QuotaCarousel.vue`, `SectionPhoto.vue`: tombol dan chip kapsul, menu aktif lime, dan bar memakai `tautan`.
- `frontend/src/views/public/PublicHomeView.vue`, `frontend/src/layouts/SiteLayout.vue`, `AuthLayout.vue`, `AppLayout.vue`: judul besar, tombol lime, dan panel lime untuk instansi.
- `backend/src/modules/notifications/templates/_layout.html`, `notifications.templates.js`: warna email mengikuti palet baru.
- `docs/DESIGN.md`: kesan visual, dial, huruf, skala, sudut, tombol, chip, dan alasan keputusan. Pola halaman dan perilaku tidak berubah.
- `docs/warna.md`: ditulis ulang dengan tabel kontras hasil perhitungan.

**Verifikasi:** semua pasangan warna lolos 4.5:1 untuk teks dan 3:1 untuk batas komponen, di kedua mode; nilai `docs/warna.md` cocok dengan `main.css`. 23 rute dibuka di Chromium pada lebar 390px dan 1280px, 4 rute publik saat belum masuk: tanpa overflow horizontal. Beranda, login, dashboard, tabel seleksi, chat, dan detail peserta dilihat lewat tangkapan layar, sebagian di mode gelap dan HP. Backend `npx vitest run`: 196 lulus, 0 gagal. Frontend `npx vitest run`: 42 lulus, 0 gagal. `eslint src` bersih di keduanya; `vite build` berhasil.

**Catatan:** PDF surat dan sertifikat (`letters.pdf.js`, `certificate.pdf.js`) sengaja tetap navy karena dokumen resmi. Logo tetap, termasuk biru `#009FE3`. Hanya bahasa visual Wise yang diambil, bukan merek, logo, atau isinya.

## 2026-11-04: Skill desain dan Playwright CLI untuk Claude Code

**Ruang lingkup:** infra | docs

**Alasan:** pengguna meminta skill Taste Skill, Web Design Guidelines, Image to Code, Awesome Design, dan Playwright CLI ditambahkan ke sistem.

**Perubahan:**

- `.claude/skills/design-taste-frontend/`: dari `Leonxlnx/taste-skill` commit `12af471f627f866411b4bd785b19646d3672784c`, ditambah `LICENSE`. Satu perubahan lokal: `disable-model-invocation: true`, supaya skill tidak otomatis mengganti arah desain E-PKL.
- `.claude/skills/image-to-code/`: dari `Leonxlnx/imagegen-skills` commit `beb16b0d0f4dae9a6f5cb04ea41e97b93a54ab8e` (pindah dari `taste-skill`), ditambah `LICENSE`, dengan `disable-model-invocation: true`.
- `.claude/skills/web-design-guidelines/`: dari `vercel-labs/agent-skills` commit `1a2c79d4e6c4a2283dc2c614b6538cbe1ed5ca62`, tanpa perubahan.
- `.claude/skills/playwright-cli/`, `.playwright/cli.config.json`: hasil `playwright-cli install --skills` versi 0.1.23.
- `.gitignore`: `.playwright-cli/` dan `.taste-skill/`.
- `README.md`: daftar skill dan cara memakainya.

**Verifikasi:** Chromium lewat `playwright-cli` membuka `http://localhost:5190/` dan tangkapan layar beranda tampil normal. Satu error console hanya 401 dari `/auth/refresh`, wajar untuk pengunjung yang belum masuk. Pemanggilan skill belum diuji karena baru terbaca di sesi berikutnya.

**Catatan:** Awesome Design (`VoltAgent/awesome-design-md`) tidak dipasang: repo itu bukan skill, melainkan koleksi `DESIGN.md` situs merek lain yang akan menggantikan `docs/DESIGN.md`. Playwright CLI terpasang di `~/.local`, di luar repo. WebKit dan Firefox tidak dipakai; dependensi sistemnya tidak dipasang.

## 2026-11-04: Chat HRD diperbarui lewat SSE

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna ingin chat terasa langsung tanpa jeda polling 15 detik, dan memilih SSE daripada WebSocket.

**Perubahan:**

- `backend/src/modules/messages/messages.events.js`: pengumuman perubahan chat per instansi dan untuk staf, di memori proses.
- `backend/src/modules/messages/messages.service.js`: `announce` setelah transaksi kirim, balas, dan ditangani, serta saat tanda baca berubah; `subscribe` menentukan kanal menurut peran.
- `backend/src/modules/messages/messages.routes.js`: `GET /my/messages/stream` dan `GET /institution-messages/stream`, dengan heartbeat 25 detik.
- `backend/tests/messages.test.js`: test stream lewat server sungguhan: penerima event, pemisahan antarinstansi, tanda baca tanpa perulangan, dan hak akses.
- `frontend/src/lib/chat-events.js`, `frontend/src/lib/chat-events.test.js`: pembaca stream lewat `fetch` dengan satu koneksi bersama, sambung ulang bertahap, dan deteksi koneksi mati.
- `frontend/src/api/client.js`, `frontend/src/api/messages.js`: `apiStream` dan `openChatStream`.
- `frontend/src/views/pesan/MessageThreadView.vue`: polling diganti SSE; tab di latar belakang menyusul saat terlihat; respons lama tidak menimpa data baru.
- `frontend/src/views/pesan/MessageThreadsView.vue`: daftar instansi ikut diperbarui lewat SSE.
- `frontend/src/views/pesan/MessageThreadView.test.js`: test polling diganti test event.
- `docs/DESIGN.md`, `docs/instruksi-alur-pengeerjaan.md`, `docs/api.md`, `docs/openapi.json`: aturan dan kontrak baru.

**Verifikasi:** backend `npx vitest run`: 196 lulus, 0 gagal; `eslint src` bersih. Frontend `npx vitest run`: 42 lulus, 0 gagal; `eslint src` bersih; `vite build` berhasil. Enam mutasi pada logika SSE di frontend semuanya terbukti menggagalkan test. Stream dibuka lewat tunnel ngrok: tersambung seketika dan heartbeat tiba di detik ke-25 tanpa tertahan. Pengiriman event antarakun di browser belum dicoba.

**Catatan:** backend harus berjalan satu proses, karena pengumuman ada di memori. Bila kelak lebih dari satu proses, ganti dengan LISTEN/NOTIFY PostgreSQL.

## 2026-11-04: Satu perintah untuk menyalakan aplikasi lewat ngrok

**Ruang lingkup:** infra | docs

**Alasan:** menyalakan tunnel dan aplikasi di dua terminal dengan `APP_BASE_URL` membingungkan pengguna, dan restart yang menyisakan server lama membuat alamat ngrok tidak terpakai.

**Perubahan:**

- `package.json`: skrip `npm run tunnel` diganti `npm run online`, yang menyalakan backend, frontend, dan ngrok sekaligus dengan `APP_BASE_URL` berisi domain ngrok.
- `frontend/vite.config.js`: komentar mengikuti nama skrip baru.
- `README.md`: cara memakai ngrok diperbarui.

**Verifikasi:** `npm run online` dijalankan: lewat tunnel halaman dan `/api/v1/health` 200, dan alamat kembali ke Google memakai domain ngrok. Saat dihentikan, ketiga proses ikut berhenti dan port kembali kosong.

## 2026-11-04: Aplikasi bisa diakses dari luar lewat ngrok

**Ruang lingkup:** frontend | infra | docs

**Alasan:** pengguna ingin membuka aplikasi dari luar mesin pengembangan lewat ngrok.

**Perubahan:**

- `frontend/vite.config.js`: `server.allowedHosts` mengizinkan domain ngrok, karena Vite menolak host yang tidak dikenal.
- `package.json`: skrip `npm run tunnel` untuk membuka tunnel ke port frontend.
- `README.md`: cara memakai ngrok, syarat Masuk dengan Google, dan peringatan tentang server pengembangan yang terbuka.

**Verifikasi:** lewat tunnel: halaman dan `/api/v1/health` 200; masuk, refresh token, daftar chat, dan keluar berhasil; `backend/.env` tertolak 403.

**Catatan:** `backend/.env` tidak diubah. Tautan email dan Masuk dengan Google lewat ngrok baru benar bila aplikasi dijalankan dengan `APP_BASE_URL` berisi alamat ngrok dan alamat kembali sudah didaftarkan di Google Cloud Console.

## 2026-11-04: Status chat HRD memakai centang satu dan dua

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna meminta status seperti aplikasi chat: satu centang di samping jam saat pesan terkirim tetapi belum dibaca, dua centang saat sudah dibaca. Ini menggantikan teks "Terbaca" di pesan terakhir.

**Perubahan:**

- `frontend/src/views/pesan/MessageThreadView.vue`: ikon `checkmark` dan `checkmark--double` di setiap pesan pihak akun ini, dengan teks status di `aria-label` dan tooltip.
- `frontend/src/views/pesan/MessageThreadView.test.js`: test diganti mengikuti centang di kedua sisi dan perubahannya lewat polling.
- `frontend/src/lib/chat-read.js`, `frontend/src/lib/chat-read.test.js`: dihapus, karena centang tidak lagi perlu mencari pesan terakhir yang terbaca.
- `docs/DESIGN.md`: aturan tampilan centang.

**Verifikasi:** frontend `npx vitest run`: 26 lulus, 0 gagal; `eslint src` bersih; `vite build` berhasil. Test polling terbukti gagal saat pemicunya dilepas. Backend tidak berubah. Tampilan belum dicek di browser karena tidak ada browser di lingkungan pengerjaan.

## 2026-11-04: Status terbaca di chat instansi dengan HRD

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna meminta status terbaca di Chat HRD supaya pengirim tahu pesannya sudah dibaca. Pengguna menyetujui status per pihak, satu akun sudah cukup, dan admin tidak dihitung sebagai HRD membaca.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261104090000_pesan_terbaca/migration.sql`: kolom `hrd_read_at` dan `instansi_read_at` di `message_threads`.
- `backend/src/modules/messages/messages.service.js`: `markRead` mencatat waktu pesan terakhir yang diterima pembaca saat chat dibuka; polling tanpa pesan baru tidak menulis ke database. `get` menerima `user` supaya admin tidak dihitung.
- `backend/src/modules/messages/messages.routes.js`: `req.user` diteruskan ke `service.get`.
- `backend/tests/messages.test.js`: test status terbaca per pihak dan polling tanpa penulisan.
- `frontend/src/lib/chat-read.js`, `frontend/src/lib/chat-read.test.js`: `lastReadId` memilih pesan yang diberi label.
- `frontend/src/views/pesan/MessageThreadView.vue`: teks "Terbaca" setelah jam di pesan sendiri terakhir yang sudah dibaca; polling juga memuat ulang tampilan saat waktu baca pihak lain berubah.
- `frontend/src/views/pesan/MessageThreadView.test.js`: test label di kedua sisi dan kemunculannya lewat polling.
- `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`, `docs/api.md`: aturan, tampilan, dan kontrak API status terbaca. `docs/openapi.json` dibuat ulang dan isinya tidak berubah.

**Verifikasi:** backend `npx vitest run`: 192 lulus, 0 gagal. Frontend `npx vitest run`: 29 lulus, 0 gagal; `eslint src` bersih; `vite build` berhasil. Test polling terbukti gagal saat pemicunya dilepas. Tampilan belum dicek di browser karena tidak ada browser di lingkungan pengerjaan.

**Catatan:** migration perlu diterapkan dengan `npm run prisma:deploy` di setiap lingkungan. Jumlah pesan belum dibaca di menu belum dikerjakan. Chat lama tetap tanpa label sampai pihak lain membukanya lagi.

## 2026-11-03: Chat HRD disederhanakan menjadi satu chat per instansi

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna menilai formulir pesan baru (topik, siswa terkait, subjek, isi) terlalu banyak dan meminta chat yang sederhana seperti aplikasi chat biasa. Pengguna memilih satu chat berkelanjutan per instansi: instansi langsung mengetik, dan HRD melihat satu baris per instansi.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261103090000_pesan_instansi/migration.sql`: migration fitur ini (belum di-commit) ditulis ulang.
  - `message_threads.school_id` unik.
  - Status hanya `menunggu_hrd`/`ditangani`, ditambah `handled_at/by`.
  - Topik, subjek, siswa terkait, pembuat, dan penutup dihapus beserta enum `message_topic`.
  - Database dev dan test dibersihkan dari migration lama (hanya tabel dan enum pesan, ditambah baris `_prisma_migrations`-nya) lalu migration baru diterapkan.
- `backend/src/modules/messages/`: `GET`/`POST /my/messages` (chat instansi akun ini, dibuat saat pesan pertama). `GET /institution-messages`, `GET /:id`, `POST /:id/replies`, dan `POST /:id/handled` untuk HRD. Email hanya untuk pesan pertama sejak giliran berpindah.
- `backend/src/modules/notifications/templates/pesan-instansi.txt`, `balasan-hrd.txt`: tanpa topik dan subjek.
- `backend/tests/messages.test.js`: ditulis ulang untuk satu chat per instansi, pembagian antarakun instansi, akses peran, email sekali per giliran, dan tanda ditangani.
- `backend/prisma/seed-demo.js`: dua chat contoh (ditangani, menunggu HRD).
- `frontend/src/views/pesan/InstitutionChatView.vue` (baru): halaman Chat HRD untuk instansi, langsung berisi chat.
- `frontend/src/views/pesan/MessageThreadView.vue`: panel chat untuk kedua sisi. Kepala chat instansi berisi "HRD", sedangkan kepala chat HRD berisi nama instansi dan tombol Tandai ditangani.
- `frontend/src/views/pesan/MessageThreadsView.vue`: khusus HRD. Dialog Tulis pesan, topik, dan subjek dihapus, dan daftar berisi satu baris per instansi.
- `frontend/src/api/messages.js`, `frontend/src/router/index.js`, `frontend/src/lib/navigation.js`, `frontend/src/lib/status.js`, `frontend/src/views/HomeView.vue`:
  - Endpoint baru.
  - `/pesan-hrd` tanpa rute anak.
  - Menu "Chat HRD".
  - Status `ditangani` (label topik dihapus).
  - Antrean beranda menampilkan nama instansi dan cuplikan pesan.
- `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`, `docs/api.md`, `docs/openapi.json`: model data, keputusan, tampilan, dan endpoint.

**Verifikasi:** `npx vitest run` di backend: 190 lulus, 0 gagal (27 file). Frontend: 22 lulus. Lint backend dan frontend bersih, `npx vite build` berhasil. Dicek di browser sebagai `sekolah@epkl.test` dan `hrd@epkl.test` pada 1440×900 dan 390×844: tidak ada gulir samping dan tidak ada galat halaman. Kirim pesan instansi diuji dengan respons tiruan (Playwright `page.route`): isi dua baris terkirim, gelembung muncul di bawah, dan kolom kosong kembali. Database tidak berubah dan tidak ada email di outbox.

**Catatan:** dua chat contoh di database dev dimasukkan langsung lewat Prisma tanpa outbox, karena SMTP dev aktif. Tautan email lama `/pesan-hrd/:id` tidak dipakai lagi; email balasan sekarang menaut ke `/pesan-hrd`.

## 2026-11-03: Batas masuk tidak menghitung login berhasil, dan Masuk dengan Google punya jatah sendiri

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna tertahan dengan layar JSON "Terlalu banyak percobaan masuk" saat kembali dari Google. Pemicunya login berulang dari skrip uji browser di mesin yang sama, tetapi akarnya ada di desainnya:
- Login email/sandi, mulai Google, dan callback Google berbagi satu jatah 10 per 15 menit per IP.
- Login yang berhasil ikut dihitung, dan satu kali Masuk dengan Google memakai dua permintaan.
- Akun-akun instansi di balik satu IP sekolah bisa saling mengunci.
- Penolakan di callback Google tampil sebagai JSON mentah, bukan halaman.

**Perubahan:**

- `backend/src/middleware/rate-limit.js`: `build` menerima opsi tambahan. `loginLimiter` hanya menghitung percobaan gagal (`skipSuccessfulRequests`). `googleLimiter` baru (30 per 15 menit) mengalihkan ke `/masuk?alasan=google-terlalu-sering`.
- `backend/src/modules/auth/auth.routes.js`: `/auth/google` dan `/auth/google/callback` memakai `googleLimiter`.
- `frontend/src/views/public/LoginView.vue`: pesan untuk `google-terlalu-sering`.
- `backend/tests/rate-limit.test.js` (baru): 12 login berhasil tetap diterima dan percobaan gagal ke-11 ditolak 429; callback Google ke-31 dialihkan ke halaman Masuk.
- `backend/scripts/openapi.js`, `docs/openapi.json`, `docs/keamanan.md`: keterangan batas yang baru.

**Verifikasi:** `npx vitest run` di backend: 190 lulus, 0 gagal (27 file). `npm run lint` backend dan `npx eslint src` frontend bersih. Server dev memuat ulang setelah perubahan (penghitung di memori ikut kosong), dan `GET /auth/google/callback` tidak lagi menjawab 429.

**Catatan:** penghitung limiter disimpan di memori proses, jadi kosong setiap kali server dimulai ulang. Bila nanti backend berjalan lebih dari satu instance, perlu store bersama (mis. Redis).

## 2026-11-03: Tampilan Pesan instansi bergaya aplikasi chat

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna meminta tampilan pesan seperti aplikasi messenger pada umumnya, bukan daftar dengan modal detail. Polanya umum untuk aplikasi chat, dengan warna dan komponen E-PKL sendiri.

**Perubahan:**

- `frontend/src/views/pesan/MessageThreadsView.vue`: ditulis ulang menjadi dua panel setinggi layar, yaitu daftar percakapan di kiri dan percakapan terbuka di kanan lewat `RouterView`, menggantikan `DetailOutlet`. Di bawah 1024px hanya satu panel yang tampil. Ada filter status berupa tombol, pencarian, avatar inisial instansi (HRD), waktu singkat, cuplikan pesan terakhir, dan penanda percakapan yang menunggu akun ini. Filter selalu kembali ke rute daftar.
- `frontend/src/views/pesan/MessageThreadView.vue`: ditulis ulang menjadi panel chat. Gelembung kanan/kiri per pihak, label per hari, nama penulis per rangkaian, kolom ketik yang tumbuh (Enter kirim dengan keyboard fisik), gulir otomatis ke pesan terbaru, dan pengambilan pesan baru setiap 15 detik selama tab terlihat. Perubahan memancarkan `changed` supaya daftar ikut diperbarui.
- `frontend/src/lib/format.js`: `formatClock` (jam tanpa WIB) dan `dateKey` (tanggal kalender WIB).
- `frontend/src/router/index.js`: `modalTitle` dihapus dari rute percakapan karena tidak lagi dibuka sebagai modal.
- `docs/DESIGN.md`: bagian Pesan instansi ke HRD ditulis ulang sesuai tata letak chat.

**Verifikasi:** `npx eslint src` bersih, `npx vitest run` di frontend 22 lulus, `npx vite build` berhasil. Dicek di browser sebagai `sekolah@epkl.test` dan `hrd@epkl.test` pada 1440×900 dan 390×844: tinggi halaman pas layar tanpa gulir samping, dan tidak ada galat halaman. Pengiriman diuji dengan respons tiruan (Playwright `page.route`, permintaan tidak sampai ke backend): Shift+Enter menambah baris dan kolom tumbuh, Enter mengirim isi dua baris, gelembung baru muncul di bawah dengan gulir ke bawah, dan kolom kosong kembali dengan fokus tetap di kolom.

**Catatan:** backend tidak berubah. Pengambilan pesan baru memakai polling 15 detik, bukan koneksi real-time.

## 2026-11-03: Pesan instansi ke HRD

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna meminta fitur kontak HRD supaya instansi bisa menghubungi HRD, dan memilih bentuk pesan masuk di E-PKL (percakapan tercatat) dibanding form email atau kartu kontak. Chat HR di DBIS hanya untuk siswa; akun instansi tidak masuk DBIS.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261103090000_pesan_instansi/migration.sql`: enum `message_topic` dan `message_thread_status`, tabel `message_threads` (percakapan per instansi, siswa terkait opsional) dan `messages`.
- `backend/src/modules/messages/` (baru): daftar, detail, pesan baru (instansi), balas, dan tandai selesai. Cakupan instansi lewat `schoolId`, status mengikuti pengirim terakhir, balasan membuka lagi percakapan yang selesai, email ke pihak lain lewat outbox, serta audit `create` dan `close`.
- `backend/src/routes.js`: mount `/my/messages` (pemohon) dan `/institution-messages` (admin, hrd).
- `backend/src/modules/notifications/templates/pesan-instansi.txt`, `balasan-hrd.txt` (baru): email ke HRD dan ke akun instansi.
- `backend/tests/messages.test.js` (baru): cakupan per instansi, validasi siswa terkait, akun tanpa instansi, perpindahan status, email ke penerima yang benar, dan akses peran.
- `backend/prisma/seed-demo.js`: tiga percakapan contoh (dibalas, menunggu HRD, selesai) lewat service.
- `frontend/src/api/messages.js`, `frontend/src/views/pesan/MessageThreadsView.vue`, `MessageThreadView.vue` (baru): daftar dengan tab status, filter topik, dan pencarian; dialog Tulis pesan ke HRD; modal percakapan dengan form balasan dan Tandai selesai. Halaman yang sama dipakai instansi dan HRD.
- `frontend/src/router/index.js`, `frontend/src/lib/navigation.js`, `frontend/src/lib/status.js`: rute `/pesan-hrd` dan `/pesan-instansi` beserta detailnya, menu Pesan ke HRD (pemohon) dan Pesan instansi (Mitra sekolah), label status `menunggu_hrd`/`dibalas`, dan label topik.
- `frontend/src/views/HomeView.vue`: antrean HRD "Pesan instansi menunggu balasan" (14 antrean).
- `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`, `docs/api.md`, `docs/openapi.json`: ruang lingkup, peran pemohon, model data, keputusan, tampilan, dan endpoint. `openapi.json` dibuat ulang.

**Verifikasi:** `npx vitest run` di backend: 188 lulus, 0 gagal (26 file). `npx vitest run` di frontend: 22 lulus. `npm run lint` backend dan `npx eslint src` frontend bersih, `npx vite build` berhasil. Migration diterapkan ke database dev dengan `prisma migrate deploy`. Dicek di browser sebagai `sekolah@epkl.test` dan `hrd@epkl.test` (lebar 1440px dan 390px): daftar, modal percakapan, dialog tulis pesan, dan antrean beranda HRD tampil tanpa galat konsol, dan halaman tidak bergeser ke samping. Kontras teks di latar pesan HRD (`primer-lembut`) terendah 6,54:1.

**Catatan:**
- Database dev diisi tiga percakapan contoh langsung lewat Prisma tanpa outbox, karena SMTP di `.env` dev aktif. Fungsi `setupMessages` di seed demo baru berjalan pada database kosong dan belum dijalankan.
- Pengiriman dan balasan lewat browser tidak dicoba supaya tidak ada email sungguhan yang terkirim. Alur itu dicakup tes backend.

## 2026-11-03: Rekap absensi untuk akun instansi

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna meminta menu Rekap absensi juga terlihat oleh instansi. Sebelumnya instansi hanya bisa melihat absensi lewat Monitoring siswa, dengan membuka siswa satu per satu. Tabel ringkas per periode cut-off hanya ada untuk HRD dan Divisi.

**Perubahan:**

- `backend/src/modules/attendance/attendance.routes.js`: `GET /attendance/recap` sekarang juga untuk `pemohon`. Validasi, antrean validasi, dan detail peserta staf tetap hanya untuk peran sebelumnya.
- `backend/src/modules/attendance/attendance.service.js`: cakupan `pemohon` memakai `schoolId` akunnya, filter `divisionId` hanya berlaku untuk admin/HRD, dan `validation` selalu `null` untuk pemohon.
- `backend/tests/attendance.test.js`: tes baru untuk instansi. Hanya siswa sekolahnya yang tampil, filter divisi diabaikan, status validasi tersembunyi, sedangkan validasi, antrean validasi, dan detail staf menjawab 403.
- `frontend/src/lib/navigation.js`, `frontend/src/router/index.js`: menu dan rute Rekap absensi (beserta modal detail) dibuka untuk pemohon, ditaruh setelah Monitoring siswa.
- `frontend/src/views/absensi/AttendanceRecapView.vue`: untuk instansi, teks pengantar memakai nama sekolahnya dan kata "siswa", serta kolom Asal sekolah disembunyikan. Filter divisi dan tombol validasi sudah tersembunyi untuk non-HRD.
- `frontend/src/views/instansi/StudentActivityView.vue`: bila dibuka instansi dari rekap, detail mengambil data dari `/my/students/:id/activity` (sama dengan Monitoring siswa) dan tombol kembali menuju Rekap absensi.
- `docs/instruksi-alur-pengeerjaan.md`, `docs/DESIGN.md`, `docs/api.md`, `docs/openapi.json`: keputusan, tampilan, dan peran endpoint diperbarui. `openapi.json` dibuat ulang dengan `npm run docs:openapi`.

**Verifikasi:** `npx vitest run` di backend: 185 lulus, 0 gagal (25 file). `npm run lint` backend dan `npx eslint src` frontend bersih, `npx vite build` berhasil. Dicek di browser sebagai `sekolah@epkl.test`: menu Rekap absensi muncul, tabel hanya berisi dua siswa SMK Contoh tanpa kolom asal sekolah, filter divisi, dan pita validasi, detail siswa terbuka di modal, dan pada lebar 390px halaman tidak bergeser ke samping.

## 2026-11-03: Menu Peserta divisi untuk akun Divisi

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna meminta halaman disesuaikan dengan kebutuhan tiap peran. Hasil pencocokan menu dengan `Workflow_Digitalisasi_PKL.docx` bagian C:
- Instansi dan HRD sudah sesuai.
- Divisi belum punya daftar kerja untuk "melihat peserta di divisinya". Yang ada hanya Data PKL, yaitu laporan HRD per tahun dan cut-off.
- Backend sudah mengizinkan Divisi mengajukan perpanjangan, tetapi tombolnya hanya ada di detail Master Data milik HRD.

Keputusan pengguna:
- Buat halaman Peserta divisi yang menggantikan Data PKL di menu Divisi.
- Menu admin tetap semua (superuser).

**Perubahan:**

- Backend (`modules/participants`):
  - Filter `tahap` di `GET /participants` (`akan_masuk`, `segera_selesai`, `berjalan`, `selesai`), dan `sort=tanggalSelesai`.
  - `GET /participants/stages`: jumlah per tahap dengan cakupan divisi akun.
- Frontend:
  - `views/divisi/DivisionParticipantsView.vue` (baru, `/peserta-divisi`): kelompok per tahap memakai `GroupSection`, dengan pencarian. Pencarian dibekukan selama modal terbuka.
  - `views/divisi/DivisionStage.vue` (baru): isi tiap tahap, dengan "Selesai/Masuk N hari lagi".
  - `views/divisi/DivisionParticipantDetailView.vue` (baru, modal `/peserta-divisi/:id`):
    - Data kerja dan riwayat perpanjangan.
    - Status penilaian akhir.
    - Tindakan Nilai akhir, Lihat absensi, Ajukan perpanjangan, dan Usulkan rolling.
  - `views/peserta/ExtensionDialog.vue` (baru): dialog perpanjangan dipakai bersama Master Data (HRD) dan Peserta divisi. Pesannya menyebut persetujuan berikutnya (Divisi atau HRD).
  - `ParticipantDetailView.vue`: memakai `ExtensionDialog`.
  - `rolling/PlacementChangesView.vue`: query `usul=<id>` membuka formulir rolling dengan peserta terpilih, lalu query itu dibuang.
  - `router/index.js` dan `lib/navigation.js`: menu dan rute Peserta divisi untuk Divisi. Data PKL (`/laporan`) hanya untuk admin dan HRD.
  - `HomeView.vue`: antrean Divisi "Peserta selesai dalam 14 hari" menaut ke Peserta divisi, dan tiap baris membuka detailnya.
- Dokumen:
  - `docs/instruksi-alur-pengeerjaan.md` (peran Divisi).
  - `docs/DESIGN.md` (pola Peserta divisi).
  - `docs/api.md` dan `docs/openapi.json` (dibuat ulang).

**Verifikasi:**

- Backend: 184 tes lulus, termasuk tes baru di `participants.test.js`: jumlah dan isi per tahap untuk Divisi, dan HRD melihat semua divisi.
- Frontend: eslint bersih, vitest lulus (22), build berhasil.
- Playwright sebagai `divisi@epkl.test`, desktop terang dan HP gelap:
  - Menu: Beranda, Kebutuhan PKL, Peserta divisi, Rekap absensi, Penilaian dan sertifikat, Rolling dan perbantuan, Perpanjangan.
  - Kelompok yang tampil: Sedang PKL, Akan masuk, dan Sudah selesai atau berhenti (masing-masing 2 peserta).
  - Detail menampilkan keempat tindakan dan navigasi "1 dari 2".
  - Dialog perpanjangan menyebut "langsung diteruskan ke HRD" (dibatalkan, tidak dikirim).
  - "Usulkan rolling" membuka formulir rolling dengan Raka Aditya Pratama terpilih.
  - `/laporan` mengarah ke halaman Tanpa akses.
  - Tidak ada geser samping dan tidak ada galat konsol.

**Catatan:**

- `GET /reports/*` tetap mengizinkan Divisi di backend. Yang dihapus hanya menu dan rutenya.
- Detail Divisi mengambil status penilaian dan `bisaDinilai` dari `GET /evaluations/:participantId`, sehingga tombol Nilai akhir menjadi tombol utama hanya bila nilai sudah bisa diisi. Rentangnya mengikuti pengaturan `reminder_days_before_end`.

## 2026-11-03: Navigasi detail di semua modal, Master Data per angkatan, Penilaian per divisi, dan aksi massal Surat

**Ruang lingkup:** backend | frontend | docs

**Alasan:** setelah Seleksi pelamar per kuota, pengguna meminta halaman lain dibuat lebih rapi dan mudah dipakai, tidak harus dengan pola yang sama, dan menyerahkan pilihannya ke Claude. Yang dipilih:
- Sebelumnya/Berikutnya di semua modal detail.
- Master Data per angkatan, karena tenggat HRD adalah hari pertama peserta.
- Penilaian per divisi untuk HRD, supaya terlihat divisi yang menunggu verifikasi atau belum menilai, plus verifikasi massal.
- Setujui dan kirim massal di Surat.

Kebutuhan PKL sengaja tidak dikelompokkan, karena pekerjaan HRD di sana (meninjau yang Diajukan) sudah dilayani tab status.

**Perubahan:**

- Navigasi detail:
  - `components/DetailOutlet.vue`: "N dari M" dan tombol Sebelumnya/Berikutnya di kepala modal. Urutan dibaca dari tautan detail yang terlihat di daftar; perpindahan memakai `replace`.
  - `components/BaseDialog.vue`: slot `actions` di kepala dialog, di kiri tombol tutup.
  - Navigasi khusus Seleksi dihapus: `stores/detail-sequence.js` dan bagian di `ApplicantDetailView.vue`, `ApplicantGroup.vue`, `ApplicantsView.vue`.
- Komponen bersama:
  - `components/GroupSection.vue` (baru): kelompok yang bisa dilipat dengan `v-model:open`.
  - `components/ViewToggle.vue` (baru): pilihan tampilan, rata kanan saat turun baris.
  - `ApplicantGroup.vue` dan `ApplicantsView.vue` memakai keduanya.
- Master Data per angkatan:
  - Backend: `GET /participants/groups` dan filter `tanggalMasuk` di `GET /participants`. Filter dipisah ke `listWhere`.
  - Frontend:
    - `ParticipantsView.vue`: tampilan "Per angkatan" (bawaan) dan "Semua peserta"; daftar dimuat ulang diam-diam setelah modal ditutup.
    - `ParticipantCohort.vue` (baru).
    - `ParticipantRows.vue` (baru): baris dipisah dari halaman; kartu HP daftar biasa kini juga menyebut periode.
- Penilaian per divisi:
  - Backend: `GET /evaluations/groups` dan `POST /evaluations/bulk/verify`. Filter dipisah ke `baseWhere`.
  - Frontend:
    - `EvaluationsView.vue`: "Per divisi" untuk HRD/admin, daftar biasa untuk Divisi.
    - `EvaluationDivision.vue` (baru): kelompok divisi dengan verifikasi massal dan dialog konfirmasi yang menyebut nilai.
    - `EvaluationRows.vue` (baru): baris dengan kotak centang opsional.
- Surat:
  - Backend: `POST /letters/bulk/approve-send`.
  - Frontend `LettersView.vue`: kotak centang untuk Draft dan Disetujui, bilah "Pilih semua", dan dialog konfirmasi berisi nomor surat. Surat yang gagal dilaporkan beserta alasannya.
- API client: `api/participants.js`, `api/evaluations.js`, `api/letters.js`.
- Dokumen: `docs/api.md`, `docs/openapi.json` (dibuat ulang), `docs/DESIGN.md` (daftar berkelompok, aksi massal Surat, navigasi detail).

**Verifikasi:**

- Backend: 183 tes lulus. Tes baru:
  - `participants.test.js`: urutan angkatan, dokumen menunggu, filter status, `tanggalMasuk`, cakupan divisi.
  - `evaluations.test.js`: urutan divisi, terlambat, akses peran; verifikasi massal dengan peserta belum selesai dan belum dinilai.
  - `monitoring.test.js`: kirim massal dengan sekolah tanpa email kontak, surat sudah terkirim, akses peran.
- Frontend: eslint bersih, vitest lulus (22), build berhasil.
- Playwright, desktop mode terang dan HP mode gelap:
  - Sebelumnya/Berikutnya berpindah baris di:
    - HRD: Seleksi, Kebutuhan, Master Data, Penilaian, Rekap absensi, Sekolah dan MOU, Proposal MOU, Pembekalan.
    - Divisi: Kebutuhan dan Rekap absensi.
    - Instansi: Pengajuan PKL dan Monitoring siswa.
  - Master Data menampilkan 6 angkatan dengan angkatan terdekat terbuka. Penilaian menampilkan 2 divisi, dan "2 peserta sudah selesai PKL tetapi belum dinilai Divisi" tampil `warn`.
  - Dialog "Setujui dan kirim 3 surat" dan "Jadwalkan interview 4 pelamar" terbuka lalu dibatalkan.
  - Tampilan "Semua" memuat 15 peserta, 3 penilaian, dan 20 pelamar. Tidak ada geser samping dan tidak ada galat konsol.
  - Aksi massal tidak dikirim dari browser supaya data demo tidak berubah; pengirimannya dicek di tes backend.

**Catatan:**

- Galat yang sempat muncul saat uji (`ParticipantRows.vue` masih merujuk `list.items`) sudah diperbaiki sebelum entri ini.
- Rolling tidak teruji navigasinya karena data demo tidak punya usulan untuk HRD maupun Divisi.
- Pengelompokan Master Data dan Penilaian dihitung di server dari baris minimal semua data yang cocok filter. Cukup untuk ribuan baris; bila jauh lebih besar, ganti dengan query `GROUP BY`.

## 2026-11-03: Seleksi pelamar per kuota, aksi massal, dan pindah pelamar di detail

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna merasa Seleksi pelamar sulit dipakai saat datanya banyak. Sebelumnya semua pelamar dari semua kuota tercampur dalam satu daftar, dan setiap interview atau penolakan harus dilakukan satu per satu dari modal detail. Keputusan pengguna: tampilan dikelompokkan per kuota; fitur tambahan dipilih Claude (aksi massal dan Sebelumnya/Berikutnya di detail).

**Perubahan:**

- Backend (`modules/applications`):
  - `GET /application-students/groups`: ringkasan per kuota (kursi terisi, jumlah per status), kuota yang masih punya pelamar menunggu di atas.
  - `POST /application-students/bulk/interviews` dan `/bulk/reject`: aksi massal maksimal 100 pelamar, tiap pelamar di transaksinya sendiri, hasil berupa daftar berhasil dan gagal beserta alasannya. Interview massal hanya untuk Pengajuan Masuk.
  - `applicants.service.js`: filter daftar dipisah ke `listWhere`; langkah jadwal dan tolak per pelamar dipisah (`scheduleOne`, `rejectOne`) supaya dipakai aksi satuan dan massal.
- Frontend:
  - `views/seleksi/ApplicantsView.vue`: pilihan tampilan "Per kuota" (bawaan) dan "Semua pelamar" (`tampilan=semua`); "Hapus filter" mempertahankan tampilan; daftar dimuat ulang diam-diam setelah modal ditutup.
  - `views/seleksi/ApplicantGroup.vue` (baru): kelompok kuota yang bisa dilipat, tabel dengan kotak centang, bilah aksi massal, paginasi per kelompok.
  - `views/seleksi/ApplicantBulkDialog.vue` (baru): dialog jadwal interview atau tolak untuk beberapa pelamar.
  - `views/seleksi/ApplicantDetailView.vue`: navigasi "Sebelumnya/Berikutnya" dengan keterangan "Pelamar N dari M".
  - `stores/detail-sequence.js` (baru): urutan baris yang sedang terlihat untuk navigasi detail.
  - `lib/use-url-list.js`: `load({ quiet: true })` memuat ulang tanpa keadaan memuat.
  - `api/applicants.js`: tiga fungsi untuk endpoint baru.
- Dokumen: `docs/api.md`, `docs/openapi.json` (dibuat ulang), `docs/DESIGN.md` (pola Seleksi pelamar per kuota).

**Verifikasi:**

- Backend: 179 tes lulus, termasuk tes baru di `selection.test.js` (urutan dan jumlah per kuota, filter status, akses peran, interview massal dengan pelamar yang sudah Interview, tolak massal dengan pelamar yang sudah ditolak dan id yang tidak ada).
- Frontend: eslint bersih, vitest lulus (22), build berhasil.
- Playwright sebagai HRD, desktop mode terang dan HP mode gelap:
  - 6 kelompok kuota tampil, yang pertama (REQ-2026-0005, masih ada pelamar menunggu) terbuka.
  - Centang semua memilih 7 pelamar; bilah menampilkan "Jadwalkan interview 4" dan "Tolak 7"; dialog tolak terbuka lalu dibatalkan.
  - Detail menampilkan "Pelamar 1 dari 10 di kuota REQ-2026-0005"; Berikutnya pindah dari `/seleksi/12` ke `/seleksi/13`; Escape kembali ke `/seleksi` dengan kelompok tetap terbuka.
  - Tampilan "Semua pelamar" menampilkan 20 baris; tidak ada geser samping.
  - Aksi massal tidak dikirim dari browser supaya data demo tidak berubah.

**Catatan:**

- Pengelompokan menghitung di server dari baris minimal (status, kuota, waktu pengajuan) semua pelamar yang cocok filter. Cukup untuk ribuan pelamar; bila jauh lebih besar, ganti dengan query `GROUP BY`.
- Navigasi Sebelumnya/Berikutnya terbatas pada baris di halaman yang sedang terbuka (maksimal 20), tidak menyeberang ke halaman berikutnya.
- Terima pelamar tetap satu per satu karena penempatan dan tanggal bisa berbeda per orang.

## 2026-11-03: Halaman Referensi dihapus; rencana login pengurus lewat DBIS dicatat

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna meminta halaman Referensi (divisi, workshop, jurusan) dikosongkan. Login pengurus (HRD, Divisi, dan staf lain) nanti memakai database karyawan DBIS, tempat setiap orang sudah memiliki divisinya, jadi divisi dan workshop tidak perlu dikelola di E-PKL. Jurusan sudah bisa ditambah lewat form kebutuhan. Keputusan pengguna:
- Halaman dan menu Referensi dihapus seluruhnya.
- Login lewat DBIS cukup dicatat di dokumen sebagai rencana, belum dikerjakan.

**Perubahan:**

- `frontend/src/views/admin/ReferencesView.vue`: dihapus.
- `frontend/src/router/index.js`: rute `/referensi` dihapus; alamat lama jatuh ke halaman tidak ditemukan.
- `frontend/src/lib/navigation.js`: menu Referensi dan ikon `Catalog` dihapus.
- `frontend/src/api/references.js`: fungsi tambah/ubah divisi, workshop, dan jurusan dihapus; yang tersisa hanya daftar untuk dropdown dan filter.
- Dokumen:
  - `docs/instruksi-alur-pengeerjaan.md`: ruang lingkup 1.2, rencana login pengurus lewat DBIS di bagian akun, Fase 1, dan catatan endpoint referensi.
  - `docs/DESIGN.md`: Referensi dikeluarkan dari daftar bernomor baris, dan sumber deskripsi divisi di beranda publik.
  - `README.md`: sumber deskripsi divisi dan kegiatan workshop.

**Verifikasi:** frontend: eslint bersih, vitest lulus (22), build berhasil. Belum dicek di browser karena perubahannya hanya penghapusan rute dan menu.

**Catatan:**

- Backend tidak diubah. Endpoint `POST/PATCH /divisions`, `/workshops`, dan `/majors` tetap ada tetapi tidak dipakai frontend; bisa dipakai sinkronisasi DBIS nanti atau dihapus belakangan.
- Deskripsi divisi dan kegiatan workshop di beranda publik sekarang tidak bisa diubah dari aplikasi. Isinya dari seed sampai data DBIS tersambung.
- Divisi atau jurusan baru, termasuk menonaktifkan jurusan yang salah ketik, sementara hanya bisa lewat seed atau database.

## 2026-11-03: Beranda per peran hanya berisi yang perlu ditangani

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna meminta beranda setiap peran memuat semua yang diperlukan, tanpa kartu yang tidak berisi apa-apa. Sebelumnya antrean kosong tetap tampil sebagai kartu hijau. Rolling/perbantuan dan rekap absensi yang menunggu tindakan juga belum masuk beranda.

**Perubahan:**

- `QueueCard.vue`:
  - Antrean kosong tidak dirender.
  - Gagal dimuat memancarkan `failed`.
  - Pesan kosong per kartu (`emptyMessage`) dihapus.
- `HomeView.vue`:
  - Daftar tampil setelah semua antrean selesai dimuat atau gagal.
  - Satu kartu "Semua beres" bila semuanya kosong, dan kalimat pembuka tidak mengulanginya.
  - Antrean baru:
    - HRD/admin: "Rolling dan perbantuan menunggu HRD" dan "Rekap absensi belum divalidasi".
    - Divisi: "Rolling dan perbantuan menunggu persetujuan Anda".
  - `queueCount` menjadi 13 (HRD/admin) dan 7 (Divisi).
- Backend:
  - Query `menunggu=true` di `GET /placement-changes`: divisi tertuju pada langkah 1, HRD pada langkah 2.
  - `GET /attendance/pending-validations`: tiga periode cut-off terakhir yang berakhir, berisi peserta, dan belum divalidasi.
- Dokumen: `docs/DESIGN.md` (antrean per peran), `docs/api.md`, dan `docs/openapi.json`.

**Verifikasi:**

- Backend: seluruh tes lulus, termasuk tambahan di `attendance.test.js` (periode tervalidasi hilang dari antrean) dan `placement-changes.test.js` (antrean pindah dari divisi tujuan ke HRD).
- Frontend: eslint bersih, vitest lulus (22), build berhasil.
- Playwright:
  - HRD: 10 antrean berisi tampil dengan ringkasan "Ada 20 hal … di 10 antrean"; tiga antrean kosong tidak tampil.
  - Divisi Produksi: hanya "Draft belum diajukan".
  - QC: hanya "Peserta menunggu nilai akhir".
  - Logistik: hanya kartu "Semua beres".
  - Tanpa error.

## 2026-11-02: Fitur setiap peran disesuaikan dengan dokumen workflow (penilaian, absensi, rolling, pengaturan)

**Ruang lingkup:** backend | frontend | database | docs

**Alasan:** pengguna meminta fitur setiap peran dicocokkan dengan `Workflow_Digitalisasi_PKL.docx`, bukan dengan instruksi. Peran Sekolah/Universitas sudah lengkap. Kekurangannya:
- Divisi: rolling/perbantuan, nilai akhir, dan absensi peserta divisinya.
- HRD: monitoring absensi, validasi worktime/lost time, sertifikat, dan dashboard penilaian.
- Siswa: unduh sertifikat.
- Administrator: pengaturan dan template.

Keputusan pengguna:
- Keempat kelompok dikerjakan.
- Nilai akhir diisi Divisi di E-PKL.
- Laporan pelanggaran dan pesan siswa ke HRD tetap lewat DBIS.

**Perubahan:**

- Penilaian dan sertifikat (workflow bagian 11):
  - Migration `20261102160000_penilaian_sertifikat` (tabel `participant_evaluations`).
  - Modul `evaluations`: daftar, isi nilai (Divisi), kembalikan, verifikasi, dan terbitkan sertifikat PDF (`certificate.pdf.js`, A4 mendatar).
  - Pengingat H-14 dan setelah tanggal selesai (job `evaluation-reminder`).
  - Unduh sertifikat lewat tautan status (`GET /public/status/:token/certificate`), dan angka penilaian di dashboard.
  - Pengaturan baru `evaluation_aspects` dan `certificate_number_format`.
  - Template email `pengingat-penilaian`, `nilai-perlu-perbaikan`, dan `sertifikat-siap`.
  - Frontend: menu Penilaian dan sertifikat (daftar dan modal detail), antrean beranda HRD dan Divisi, kartu di Monitoring, dan kartu unduh di halaman status siswa.
- Absensi dan worktime (workflow bagian 8–10):
  - `utils/worktime.js`: Senin–Jumat 7 jam, Sabtu 5 jam, Minggu libur.
  - Data contoh DBIS memakai kode workflow (hadir, terlambat, pulang_awal, sakit, izin, kegiatan_sekolah, alfa) dan lost time dari worktime.
  - Modul `attendance`: rekap per periode cut-off, validasi HRD, dan detail absensi untuk staf.
  - Migration `20261102170000_validasi_worktime` (tabel `worktime_validations`).
  - Monitoring siswa memakai rekap yang sama dan nilai akhir dari E-PKL.
  - Frontend: menu Rekap absensi (tabel mendatar per tanggal), modal Absensi peserta, dan pembaruan kotak rekap serta kalender.
- Rolling dan perbantuan (workflow bagian 1):
  - Migration `20261102180000_rolling_perbantuan` (tabel `placement_changes`).
  - Modul `placement-changes`: usul, daftar peserta pilihan, setujui (divisi tertuju lalu HRD), dan tolak.
  - Rolling mengubah penempatan pada tanggal efektif (langsung atau lewat job `rolling-apply`) dengan audit; email `rolling-perbantuan`.
  - Frontend: menu Rolling dan perbantuan, dialog pengajuan, dan modal detail.
- Pengaturan dan template (workflow bagian C):
  - `GET /letters/templates` dan `PUT /letters/templates/:type` (versi baru, variabel diperiksa).
  - Halaman Pengaturan sistem (admin) dengan tab Parameter dan Template surat.
- Dokumen:
  - `docs/instruksi-alur-pengeerjaan.md`: bagian 1.3 dan model data 5.5.
  - `docs/api.md` dan `docs/openapi.json` (132 operasi).
  - `docs/DESIGN.md`.

**Verifikasi:**

- Backend: 176 tes lulus. Tes baru:
  - `evaluations.test.js`: daftar dan cakupan, alur nilai–kembali–perbaiki–verifikasi–unduh PDF lewat tautan, sertifikat ditahan sampai selesai, dan pengingat sekali.
  - `attendance.test.js`: periode 26–25, kode per tanggal, total = worktime − lost time, cakupan Divisi, validasi dan audit, serta tolak periode berjalan.
  - `placement-changes.test.js`: alur rolling dua langkah dan perubahan penempatan, job tanggal efektif, perbantuan ditolak divisi asal.
  - Template surat di `settings-audit.test.js`.
- Frontend: eslint bersih, vitest lulus (22), build berhasil.
- Playwright, tanpa geser samping dan tanpa error:
  - Rekap absensi HRD dan Divisi, modal absensi peserta, dan daftar penilaian HRD.
  - Form nilai Divisi QC, dialog rolling/perbantuan Divisi (3 dan 5 peserta pilihan), serta Pengaturan sistem dan Template surat.
  - Halaman baru di 390px.
  - Sempat ditemukan dan diperbaiki: halaman rekap ikut bergeser ke samping karena teks sr-only absolut di sel tabel; wadah tabel dijadikan `relative min-w-0`.
- Catatan pengerjaan: migration rolling sempat tercatat kosong di database dev karena skrip skema berhenti di tengah. Catatannya dihapus dari `_prisma_migrations` lalu migration yang benar diterapkan; database uji dibuat ulang dari migration saat tes.

## 2026-11-02: MOU diunggah instansi, diperiksa dan dikonfirmasi HRD

**Ruang lingkup:** backend | frontend | database | docs

**Alasan:** pengguna meminta MOU diunggah oleh instansi, lalu HRD memeriksa dan mengonfirmasi. Dokumen workflow bagian 12 menyebut HRD yang mengunggah, jadi perubahan ini dikonfirmasi dulu ke pengguna. Keputusan pengguna:
- Instansi mengunggah, dan HRD tetap bisa mengunggah sendiri.
- Instansi mengisi file, nomor, dan masa berlaku.
- HRD menolak dengan alasan, lalu instansi bisa mengunggah ulang.

**Perubahan:**

- Database: migration `20261102140000_mou_instansi`.
  - Status MOU `ditolak`.
  - Kolom `mou.from_institution` dan `mou.review_note`.
  - FK `mou.created_by` ke `users`.
- Backend:
  - `GET/POST /my/mou` untuk instansi: satu unggahan menunggu dalam satu waktu, file harus milik pengunggah, isian wajib, dan email `mou-diunggah` ke semua HRD.
  - `POST /mou/:id/reject` dengan alasan wajib, email `mou-ditolak`, dan audit `reject`.
  - Validasi MOU unggahan instansi mengirim email `mou-divalidasi`.
  - `GET /mou/pending` untuk antrean HRD.
  - Ringkasan MOU sekolah punya status `menunggu_validasi`.
  - File MOU bisa diunduh semua akun instansi pemiliknya.
  - Tiga template email baru.
- Frontend:
  - `InstitutionMouSection.vue` di Identitas instansi: status, form unggah atau unggah ulang, unggah perpanjangan saat MOU aktif, dan riwayat beserta alasan dan unduhan.
  - Detail sekolah (HRD): keterangan pengunggah, chip Menunggu Validasi, tombol Tolak dengan dialog alasan, dan alasan pada MOU yang ditolak.
  - Antrean beranda HRD "MOU dari instansi menunggu validasi" (`queueCount` HRD/admin menjadi 10).
  - Status `menunggu_validasi` di `lib/status.js`.
- Dokumen: `docs/instruksi-alur-pengeerjaan.md` (bagian 5.2, peran pemohon, tabel notifikasi), `docs/api.md`, `docs/openapi.json` (dibuat ulang), dan `docs/DESIGN.md`. `Workflow_Digitalisasi_PKL.docx` tidak diubah; perbedaannya dicatat di instruksi bagian 5.2.

**Verifikasi:**

- Backend: 165 tes lulus. Tes baru `mou-institution.test.js`:
  - Unggah, email ke HRD, unggahan dobel ditolak, dan status `menunggu_validasi` di daftar sekolah.
  - Isian wajib, dan file milik akun lain ditolak.
  - Tolak dengan alasan dan email ke pengunggah, unggah ulang oleh rekan seinstansi, validasi dan email, lalu unduhan file oleh rekan diizinkan dan oleh instansi lain ditolak.
- Frontend: eslint bersih, vitest lulus (22), build berhasil.
- Playwright dengan respons MOU disimulasikan (database dan antrean email tidak diubah):
  - Instansi SMK Bhakti Persada di 1440px mode terang dan 390px mode gelap: keadaan belum ada MOU, ditolak dengan alasan, galat isian kosong, unggah file dan kirim, lalu menunggu pemeriksaan. Tidak ada geser samping.
  - HRD: antrean di beranda, tombol Tolak dan dialog alasannya di atas modal detail sekolah, dan MOU ditolak menampilkan alasan.

## 2026-11-02: Nomor baris di semua daftar dan detail data sebagai modal

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna meminta setiap tabel di halaman admin diberi nomor, dan detail data yang dibuka dari daftar ditampilkan sebagai modal. Keputusan pengguna:
- Modal lebar dengan alamat detail lama tetap berlaku. Ini mengganti pola halaman detail di DESIGN.md.
- Nomor dipasang di semua daftar, tabel maupun daftar baris.

**Perubahan:**

- `frontend/src/components/DetailOutlet.vue` (baru):
  - `RouterView` anak di dalam `BaseDialog` ukuran baru `xl` (1152px, setinggi layar, latar isi `dasar`).
  - Menutup modal kembali ke halaman sebelum modal dibuka, atau ke daftar bila dibuka langsung, lalu memancarkan `closed` supaya daftar dimuat ulang.
- `frontend/src/router/index.js`:
  - Tujuh rute detail menjadi rute anak dari daftarnya, dengan alamat lama yang tetap absolut: kebutuhan, pelamar, peserta, pembekalan, sekolah, proposal MOU, dan pendaftaran (pemohon, di atas Pengajuan PKL). Ditambah aktivitas siswa di atas Monitoring siswa. Masing-masing dengan `meta.modalTitle`.
  - Rute baru `seleksi-pendaftaran` (`/seleksi/pendaftaran/:id`) untuk staf; `/pendaftaran/:id` dialihkan ke sana bila dibuka staf.
  - `scrollBehavior` tidak menggulir saat modal dibuka atau ditutup.
- `frontend/src/lib/use-url-list.js`:
  - Filter dibekukan pada query terakhir halaman daftar selama modal terbuka.
  - Daftar dimuat juga saat halaman dibuka langsung di alamat detail.
  - `offset` baru untuk nomor baris.
- Delapan halaman daftar memasang `DetailOutlet`.
- Nomor baris di 14 halaman: Kebutuhan, Seleksi pelamar, Master Data, Data PKL, Monitoring, Pengguna, Pesan keluar, Sekolah dan MOU, Proposal MOU, Pembekalan, Perpanjangan, Surat, Audit log, dan Referensi (divisi dan jurusan).
  - Tabel mendapat kolom "No"; daftar baris dan kartu HP mendapat nomor di kiri baris.
  - Nomor berlanjut antarhalaman.
- `frontend/src/layouts/AppLayout.vue`: di HP judul bilah atas `text-lg` boleh dua baris. Sebelumnya terpotong menjadi "Ke…" sejak ikon pesan gagal ditambahkan.
- `docs/DESIGN.md`: modal detail, nomor baris, dan bilah atas di HP.

**Verifikasi:**

- eslint bersih, vitest frontend lulus (22), build berhasil.
- Playwright sebagai superadmin:
  - Membuka detail dari daftar `/kebutuhan?status=dibuka` lalu Escape kembali ke daftar dengan filternya.
  - `/seleksi/1` dibuka langsung tampil sebagai modal di atas 20 baris daftar, dan tombol tutup kembali ke `/seleksi`.
  - Dari Beranda ke detail pelamar, lalu back browser, kembali ke Beranda.
  - `/peserta/1`, `/pembekalan/1`, `/sekolah/1`, dan `/proposal-mou/1` tampil sebagai modal; `/pendaftaran/1` dialihkan ke `/seleksi/pendaftaran/1`.
  - Ke-14 halaman bernomor di 1440px dan 390px, tanpa geser samping dan tanpa error.
- Playwright sebagai instansi: detail pengajuan dan aktivitas siswa tampil sebagai modal; ganti bulan di dalam modal tidak memuat ulang daftar di belakangnya.
- Akun HRD di 390px: judul "Kebutuhan PKL", "Seleksi pelamar", dan "Master Data PKL" tampil utuh dalam dua baris.

## 2026-11-02: Monitoring siswa untuk akun instansi (absensi, izin, lost time, penilaian dari DBIS)

**Ruang lingkup:** backend | frontend | docs

**Alasan:** absensi, izin, dan aktivitas lain peserta dicatat di DBIS. Pengguna meminta instansi bisa memantau setiap siswanya yang sedang PKL lewat E-PKL. Keputusan pengguna:
- Data DBIS dibaca saat halaman dibuka dan tidak disimpan.
- Selama API DBIS belum ada, mode mock memakai data contoh.
- Yang ditampilkan: absensi harian, izin dan sakit, lost time, dan penilaian.

Instruksi bagian 1.3 dan 8 disesuaikan: pencatatannya tetap di DBIS, E-PKL hanya menampilkan.

**Perubahan:**

- Adapter DBIS:
  - Kontrak baru `getActivity` dan `supportsActivity`.
  - `dbis.mock-activity.js` membuat data contoh berbenih kode peserta dan tanggal: hari kerja Senin–Jumat, jam kerja 08.00–16.00, lost time = menit terlambat atau 480 menit untuk tidak hadir, penilaian tiap 30 hari, nilai akhir setelah periode selesai, dan satu izin yang menunggu persetujuan.
  - Mode manual: belum tersambung. Mode api: belum tersedia.
- `dbis.service.fetchActivity` mencatat setiap pembacaan di `dbis_sync_logs` (arah `masuk`, hanya rentang dan jumlah baris).
- Modul baru `student-monitoring`:
  - `GET /my/students`: siswa instansi berstatus Aktif/Selesai, dengan `statusCounts`.
  - `GET /my/students/:id/activity?bulan=`: rekap, absensi, izin, dan penilaian.
  - Siswa instansi lain → 404. DBIS gagal → 503 `DBIS_UNAVAILABLE`.
- Frontend:
  - Menu pemohon **Monitoring siswa**.
  - `StudentsMonitoringView.vue`: tab, pencarian, kartu siswa dengan kemajuan periode.
  - `StudentActivityView.vue`: pemilih bulan, enam kotak rekap, kalender kehadiran, absensi harian, penilaian, serta izin dan sakit.
  - Status baru di `lib/status.js`: terlambat, izin, sakit, cuti.
- Dokumen: `docs/instruksi-alur-pengeerjaan.md` (bagian 1.3, peran pemohon, scoping, aturan DBIS), `docs/api.md`, `docs/openapi.json` (dibuat ulang), `docs/DESIGN.md`.

**Verifikasi:**

- Backend: 162 tes lulus. Tes baru `student-monitoring.test.js`:
  - Hanya siswa instansi sendiri yang Aktif/Selesai, dan HRD ditolak.
  - Rekap sama dengan baris absensi, tidak melewati hari ini, dan hasil sama saat dibuka ulang.
  - Log hanya berisi jumlah. Bulan di luar periode → 400.
  - Siswa instansi lain → 404, mode manual → `available: false`, mode api → 503.
- Frontend: eslint bersih, 22 tes lulus, build berhasil.
- Playwright dengan akun instansi SMK Negeri 2 Sukamaju (3 siswa aktif):
  - Diuji di desktop mode terang dan HP mode gelap: daftar, detail, dan pindah ke bulan sebelumnya.
  - Tidak ada geser samping dan tidak ada error di konsol.
- Kontras tanggal akhir pekan (`teks-samar` di atas `permukaan-2` 60%): 5,08:1 (terang) dan 6,37:1 (gelap). Sel status memakai pasangan warna status yang sudah lolos uji di warna.md.

## 2026-11-02: Workshop di akun PIC dan isian jurusan yang bisa ditambah

**Ruang lingkup:** backend | frontend | database | docs

**Alasan:** nantinya E-PKL akan tersambung ke DBIS, yang menyimpan data karyawan beserta divisi dan workshopnya. Pengguna ingin form kebutuhan PKL terisi otomatis dengan divisi dan workshop PIC. Isian jurusan juga diminta berupa dropdown yang bisa diketik dan bisa menambah jurusan baru. Keputusan pengguna:
- Workshop disimpan di akun dan mengisi form secara otomatis, tetapi masih bisa diganti.
- Jurusan baru langsung masuk daftar jurusan.

**Perubahan:**

- Database: migration `20261102120000_workshop_pengguna` menambah `users.workshop_id` (nullable, FK ke `workshops`, `ON DELETE SET NULL`).
- Backend pengguna:
  - `POST/PATCH /users` menerima `workshopId`, yang harus workshop aktif di divisi akun.
  - Mengganti divisi tanpa `workshopId` melepas workshop lama.
  - Profil (`/auth/me`, daftar akun Ganti akun) dan daftar pengguna membawa `workshop`.
  - Audit log pengguna mencatat `workshopId`.
- Backend kebutuhan:
  - `POST/PATCH /requests` menerima `majorNames`.
  - Nama yang sama (tanpa memandang huruf besar/kecil dan spasi) memakai jurusan yang ada, dan yang nonaktif diaktifkan lagi. Nama lain dibuat sebagai jurusan baru.
  - Semuanya tercatat di audit log entitas `majors`.
- Seeder:
  - `seed.js` mengisi workshop `divisi@epkl.test` (WS Perakitan).
  - `seed-demo.js` mengisi maintenance (WS Mekanik), qc (WS Inspeksi), dan logistik (WS Gudang).
  - Keduanya hanya mengisi akun yang workshopnya masih kosong.
  - Database dev diisi dengan pembaruan yang sama tanpa reset.
- `frontend/src/components/MultiCombobox.vue` (baru), dengan tes `MultiCombobox.test.js`:
  - Pilih-banyak berbentuk chip dan bisa diketik untuk menyaring.
  - Opsi "Tambah X sebagai jurusan baru"; keyboard sesuai pola combobox.
  - Pengumuman `aria-live`, dan daftar digeser ke dalam pandangan saat dibuka di dialog.
- `RequestFormDialog.vue`:
  - Jurusan memakai `MultiCombobox` (sebelumnya daftar centang).
  - Workshop terisi dari akun PIC pada pengajuan baru, dan divisi ditulis "sesuai akun Anda".
- `UsersView.vue`: isian Workshop (opsional) untuk peran Divisi, dan kolom penempatan "Divisi, Workshop".
- Audit log: label entitas `majors` (Jurusan).
- Dokumen:
  - `docs/api.md`, `docs/openapi.json` (dibuat ulang).
  - `docs/instruksi-alur-pengeerjaan.md`: kolom `users.workshop_id` dan rencana sinkronisasi data karyawan DBIS.
  - `docs/DESIGN.md`.

**Verifikasi:**

- Backend: 159 tes lulus. Tes baru: workshop akun Divisi (tolak workshop divisi lain, lepas saat pindah divisi, `/auth/me` membawa workshop) dan jurusan baru (gabung nama sama, aktifkan yang nonaktif, tolak nama 1 huruf, tercatat di audit).
- Frontend: eslint bersih, 22 tes lulus, build berhasil.
- Playwright dengan PIC Produksi (desktop mode terang, HP mode gelap):
  - Workshop terisi WS Perakitan.
  - Memilih jurusan, menambah "Desain Komunikasi Visual" sebagai baru, dan opsi Tambah muncul untuk nama yang belum ada.
  - Tidak ada geser samping.
- Daftar pengguna menampilkan "Produksi, WS Perakitan" dan workshop keempat PIC demo.
- Form tidak disimpan dari browser supaya data demo tidak bertambah.

## 2026-11-02: Menu Notifikasi menjadi Pesan keluar, plus penanda pesan gagal di header

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna mengira menu Notifikasi adalah notifikasi untuk dirinya, yang lazimnya ada di header. Isinya sebenarnya pemantauan email dan DBIS yang dikirim sistem. Pengguna memilih mengganti namanya dan menambah penanda di header. Kotak masuk notifikasi tidak dibuat karena instruksi bagian 1 membatasi notifikasi hanya lewat DBIS dan email.

**Perubahan:**

- Menu, judul halaman, dan teks di halaman berganti dari "Notifikasi" menjadi "Pesan keluar", dengan ikon amplop.
  - Rute pindah ke `/pesan-keluar` (nama rute `pesan-keluar`); `/notifikasi` dialihkan beserta query-nya.
  - Ikut diganti di antrean beranda ("Pesan keluar gagal"), kartu Monitoring, dan label tabel `notification_outbox` di Audit log.
- `frontend/src/components/OutboxAlert.vue` (baru):
  - Ikon amplop dengan jumlah pesan gagal di bilah atas, untuk admin dan HRD.
  - Hanya tampil bila ada yang gagal, dan menaut ke Pesan keluar tersaring Gagal.
- `frontend/src/stores/outbox.js` (baru):
  - Jumlah pesan gagal, dimuat ulang setiap berpindah halaman.
  - Setelah kirim ulang di halaman Pesan keluar, jumlahnya juga dimuat ulang.
- Dipasang di `frontend/src/layouts/AppLayout.vue`.
- `docs/DESIGN.md` bagian 5.

**Verifikasi:**

- eslint bersih, vitest frontend lulus (19), build berhasil.
- Playwright dengan akun HRD:
  - Penanda tampil dengan `aria-label` "3 pesan keluar gagal terkirim. Buka Pesan keluar." di 1440px dan 390px.
  - `/notifikasi?status=failed` dialihkan ke `/pesan-keluar?status=failed` dengan judul Pesan keluar.
  - Menu Notifikasi sudah tidak ada. Tidak ada geser samping.
- Akun divisi tidak melihat penanda.
- Kirim ulang tidak dicoba di uji ini supaya tidak mengirim email sungguhan.

## 2026-11-02: Kartu antrean beranda berwarna dan sama tinggi

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna menilai kartu antrean di Beranda HRD/admin kurang menarik. Kartu sebaris berbeda tinggi sehingga grid berlubang, dan semua kartu putih polos. Kalimat ringkasan di pita atas juga tertahan di "Memuat antrean…" karena beranda menunggu 10 antrean, padahal HRD/admin hanya punya 9.

**Perubahan:**

- `frontend/src/components/QueueCard.vue`:
  - Properti baru `tone` (warn, info, bahaya, netral) dan `icon`.
  - Kepala berlatar warna status, dengan ikon menu tujuan dan jumlah besar.
  - Kaki menempel di dasar kartu, berisi "N dari M ditampilkan" dan tautan.
  - Antrean kosong menjadi kartu hijau ringkas yang pindah ke akhir grid.
- `frontend/src/views/HomeView.vue`:
  - Setiap antrean diberi warna dan ikon.
  - Grid tidak lagi `items-start`, sehingga kartu sebaris sama tinggi.
  - `queueCount` HRD/admin dibetulkan dari 10 menjadi 9.
- `docs/DESIGN.md` bagian 5 (halaman beranda per peran).

**Verifikasi:**

- eslint bersih, vitest frontend lulus, build berhasil.
- Tangkapan layar Playwright di 1920px dan 390px:
  - Superadmin: ringkasan tampil "Ada 17 hal yang perlu Anda tangani di 9 antrean di bawah.".
  - Divisi, mode terang dan gelap: tiga antrean kosong tampil hijau di bawah.
  - Tidak ada geser samping.
- Kontras: `teks-lembut` di atas `sukses-latar` 6,58:1 (terang) dan 8,16:1 (gelap). `teks-samar` di atas `permukaan` 5,47:1. Ikon `warn` dan `sukses` di atas `permukaan` 6,1:1 dan 6,52:1.

## 2026-11-02: Kolom kiri halaman akun disederhanakan

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna meminta kolom kiri halaman masuk lebih sederhana. Jumlah lowongan sudah terlihat di beranda publik, jadi informasi tambahan di halaman masuk tidak diperlukan.

**Perubahan:**

- `frontend/src/layouts/AuthLayout.vue`:
  - Kolom kiri tinggal logo, Kembali, judul, dan satu kalimat penggunanya.
  - Angka lowongan dibuka, tiga fakta fitur, dan nama perusahaan di dasar kolom dihapus.
  - Halaman akun tidak lagi memanggil `GET /public/quotas`.
- `docs/DESIGN.md` bagian 5 (halaman akun).

**Verifikasi:** eslint bersih, build berhasil, tangkapan layar `/masuk` di 1440px dan 375px.

## 2026-11-02: Bagian divisi di beranda publik berukuran tetap

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna bertanya bagaimana bagian Divisi dan kegiatan PKL terlihat bila datanya banyak, dan meminta ukuran yang tetap supaya tampilan tidak berubah-ubah saat berpindah divisi. Uji dengan data simulasi (10 divisi, satu divisi berisi 6 workshop × 5 kegiatan, satu divisi tanpa workshop) menunjukkan panel meloncat dari 2.409 px ke 287 px di desktop (2.851 px di HP) dan daftar divisi setinggi 1.008 px.

**Perubahan:**

- `frontend/src/views/public/PublicHomeView.vue`:
  - Daftar divisi dan kartu panel setinggi 30rem.
  - Panel dibagi menjadi kepala tetap (nama, jumlah workshop, deskripsi `line-clamp-2`), isi workshop yang digulir, dan kaki tetap (lowongan dan tombol).
  - Daftar divisi menggulir vertikal di layar lebar dan mendatar di HP.
  - Tab terpilih digeser ke dalam pandangan tanpa menggulir halaman (`revealTab`), dan isi panel kembali ke atas saat berpindah divisi.
  - Penanda tepi gulir diperbarui saat menggulir, saat dimuat, dan saat ukuran layar berubah.
- `frontend/src/assets/main.css`: utilitas `.fade-tepi` (mask memudar sesuai `data-tepi`).
- `docs/DESIGN.md` bagian 5.

**Verifikasi:** eslint bersih. Playwright dengan data simulasi berat (respons API dicegat; database tidak diubah):
- Panel Produksi, Quality Control, dan Logistik sama-sama 480 px di 1440px maupun 375px.
- Bagian divisi 1,00 layar di desktop dan 1,05 layar di HP.
- Daftar divisi 480 px dengan tepi bawah memudar; panel Produksi bertepi bawah memudar.
- Memilih tab terakhir (K3 dan Lingkungan) menggeser daftar sehingga tab itu terlihat.
- Tidak ada geser samping.
- Dengan data asli (4 divisi) tampilan tetap rapi.

## 2026-11-02: Tombol tema di header publik menjadi ikon

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna meminta tombol tema berupa ikon, bukan tombol teks "Tema: Ikuti sistem".

**Perubahan:**

- `frontend/src/layouts/SiteLayout.vue`:
  - Tombol teks tema di header desktop dan di menu HP diganti satu tombol ikon 44px: matahari untuk Terang, bulan untuk Gelap, laptop untuk Ikuti sistem.
  - Sekali tekan berganti ke tema berikutnya. `aria-label` dan tooltip menyebut tema sekarang dan tema berikutnya.
  - Di HP ikonnya tampil di baris header di samping tombol Menu, bukan di dalam menu.
- `docs/DESIGN.md` bagian 5.

**Verifikasi:** eslint bersih. Playwright di 1440px dan 375px: tiga kali tekan berurutan mengganti `data-theme` dari system ke light ke dark dengan label yang sesuai, tombol teks "Tema:" tidak ada lagi, dan header tidak melebar.

## 2026-11-02: Meter kursi menandai kursi yang sudah terisi

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna mengira tiga lowongan di panel "Segera ditutup" sudah penuh tetapi masih tampil. Datanya ternyata belum penuh: Maintenance WS Mekanik 0 dari 2, Produksi WS Pengecatan 0 dari 3, dan Quality Control WS Inspeksi 2 dari 3 peserta diterima. Penyebabnya meter kursi yang mewarnai kursi tersedia, sehingga lowongan kosong terlihat penuh. Aturan itu tercantum di DESIGN.md, jadi dikonfirmasi dulu; pengguna memilih membaliknya.

**Perubahan:**

- `frontend/src/components/SeatMeter.vue`: kotak berwarna kini kursi terisi (`jumlah - sisa`), dan batang (di atas 12 kursi) selebar porsi kursi terisi.
- `frontend/src/components/SeatMeter.test.js` (baru): lowongan baru 0 kotak berwarna, 1 dari 3 tersisa 2 kotak berwarna, penuh 4 dari 4, dan batang 25% untuk 5 terisi dari 20.
- `frontend/src/views/public/PublicHomeView.vue`: keterangan panel "Segera ditutup" menjadi "Kotak berwarna berarti kursi sudah terisi."
- `docs/DESIGN.md` bagian 5: aturan meter kursi.

**Verifikasi:** eslint bersih, `npx vitest run` 19 lulus. Playwright memotret panel "Segera ditutup" dan slider lowongan di 1440px: lowongan tanpa peserta tampil kosong, dan Quality Control WS Inspeksi menampilkan 2 dari 3 kotak berwarna.

## 2026-11-02: Lowongan yang sudah terisi tidak tampil di portal publik

**Ruang lingkup:** backend | docs

**Alasan:** pengguna meminta lowongan yang sudah terisi hilang dari portal publik. Jalur utamanya sudah ada: penerimaan peserta terakhir mengubah status kuota menjadi `terpenuhi`, sedangkan portal hanya menampilkan `dibuka`. Celah yang tersisa adalah kuota yang kursinya habis tetapi statusnya masih `dibuka` (misalnya data diubah manual); kuota seperti itu tetap tampil dengan "0 dari N". Belum ada pula tes yang memastikan kuota terisi hilang dari portal.

**Perubahan:**

- `backend/src/modules/public/public.service.js`:
  - `listQuotas` menyaring kuota dengan sisa 0 setelah jumlah peserta dihitung, lalu memaginasi hasilnya (total ikut menyesuaikan).
  - `getQuota` mengembalikan 404 "Kuota ini sudah terpenuhi." bila kursinya habis.
- `backend/tests/selection.test.js`: setelah peserta terakhir diterima, kuota tidak ada di `GET /public/quotas` dan detailnya 404.
- `backend/tests/requests.test.js`: kuota penuh berstatus `dibuka` tetap tersembunyi, total 1, dan detailnya 404.
- `docs/api.md`.

**Verifikasi:** backend `npx vitest run`: 157 lulus, 0 gagal, dan eslint bersih. Portal dev tetap menampilkan 7 lowongan, dengan sisa kursi terkecil 1.

## 2026-11-02: Slider lowongan di beranda publik, berpindah otomatis tiap 4 detik

**Ruang lingkup:** frontend | docs

**Alasan:** dari test case 20 lowongan, bagian lowongan beranda publik setinggi 4,7 layar di desktop dan 11,2 layar di HP. Pengguna meminta slider yang bisa ditekan dan berpindah sendiri tiap 4 detik. Permintaan ini bertentangan dengan MOTION 1 di DESIGN.md, sehingga dikonfirmasi lebih dulu; pengguna memilih otomatis 4 detik dengan pengaman.

**Perubahan:**

- `frontend/src/components/QuotaCarousel.vue` (baru):
  - Slider kartu `QuotaCard` dengan scroll-snap: 1, 2, atau 3 kartu per tampilan sesuai lebar.
  - Kontrol: tombol sebelumnya/berikutnya, titik halaman (sampai 7 halaman), dan penanda rentang.
  - Berpindah sendiri tiap 4 detik dan kembali ke awal setelah halaman terakhir.
  - Tombol Jeda/Putar; berhenti saat kursor atau fokus keyboard ada di dalamnya; tidak berputar bila kurangi gerak aktif.
  - Peran ARIA `carousel`/`slide` dan `aria-live` mengikuti status putar.
- `frontend/src/views/public/PublicHomeView.vue`: grid lowongan diganti `QuotaCarousel`, dan pembungkus bagian diberi `w-full`. Tanpa itu, pembungkus di dalam flex column melebar mengikuti panjang jalur slider dan halaman bergeser ke samping di HP.
- `docs/DESIGN.md` bagian 5 (pola lowongan) dan bagian 8 (pengecualian gerak).

**Verifikasi:** eslint bersih. Playwright di dev:
- 7 lowongan di 1440px: "1–3 dari 7" berpindah ke "4–6 dari 7" setelah sekitar 4,6 detik.
- Tetap diam saat kursor di atas slider dan setelah Jeda; tombol berikutnya dan titik halaman berfungsi.
- Dengan kurangi gerak, slider tidak berpindah dan tombolnya menjadi Putar.
- Tinggi bagian 1,01 layar untuk 7 maupun 20 lowongan simulasi di desktop, dan 1,33 layar di HP.
- Geser jari di HP memperbarui penanda ("3 dari 20").
- Tidak ada geser samping di 375, 768, 1024, 1280, dan 1440px.

## 2026-11-02: Lima lowongan dibuka tambahan di seed demo

**Ruang lingkup:** backend

**Alasan:** pengguna menyiapkan test case tampilan bagian lowongan di portal publik ketika jumlah lowongan banyak, dan meminta 5 contoh lowongan yang sedang dibuka.

**Perubahan:**

- `backend/prisma/seed-demo.js`: daftar `OPEN_QUOTAS` (diekspor) berisi lima lowongan dibuka tanpa pelamar dengan batas pendaftaran beragam (5 sampai 30 hari), dibuat lewat alur buat, ajukan, setujui, dan buka:
  - Maintenance WS Mekanik
  - Produksi WS Pengecatan
  - Logistik WS Gudang
  - Maintenance WS Elektrik
  - Quality Control WS Inspeksi

**Verifikasi:**
- eslint bersih.
- Database dev tidak di-reset. Kelima lowongan dibuat langsung lewat service yang sama (REQ-2026-0011 sampai 0015), sehingga total ada 7 lowongan dibuka. 20 notifikasi yang terbentuk ditandai terkirim, dan tidak satu pun sempat dikirim worker (`attempts = 0`).
- Playwright memotret bagian lowongan beranda publik:
  - 7 lowongan: tinggi 2,1 layar di 1440×900.
  - 20 lowongan simulasi (respons API dicegat di browser, database tidak diubah): 4,7 layar di desktop dan 11,2 layar di HP.

## 2026-11-02: Jenis instansi cukup dua: SMK sederajat dan perguruan tinggi

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna meminta pilihan jenis instansi hanya dua, yaitu SMK sederajat dan perguruan tinggi.

**Perubahan:**

- `frontend/src/views/instansi/InstitutionView.vue`:
  - Lima pilihan jenis diganti dua radio, SMK sederajat dan Perguruan tinggi, yang juga menentukan sumber saran dan label nama.
  - Jenis rinci yang dikirim ke backend (`type`) tetap ada untuk HRD dan disimpulkan otomatis:
    - SMK sederajat menjadi `smk`, atau `sma` bila nama diawali SMA, MA, MAN, atau Madrasah Aliyah.
    - Perguruan tinggi mengikuti jenis dari saran yang dipilih, atau dari nama (Universitas, Politeknik, selain itu `lainnya`).
  - Ringkasan instansi menampilkan salah satu dari dua label itu.
- `docs/DESIGN.md` bagian 5.

**Verifikasi:** eslint bersih. Playwright di 1440px dan 375px dengan akun uji coba yang lalu dihapus:
- Hanya dua pilihan jenis yang tampil.
- SMK sederajat menampilkan "Nama sekolah" dan NPSN; Perguruan tinggi menampilkan "Nama kampus" tanpa NPSN.
- Saran Institut Teknologi Del bisa dipilih.

**Catatan:** backend tidak berubah; enum `school_type` tetap lima nilai karena dipakai form sekolah HRD dan laporan.

## 2026-11-02: Form identitas instansi dirapikan; ringkasan galat tidak merebut fokus

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna mengeluhkan dua hal di form identitas instansi. Setelah memilih Kampus, form masih meminta memilih jenis lagi lewat dropdown terpisah. Form juga menempel di kiri halaman. Saat diuji ulang ditemukan bug: setelah tombol Simpan ditekan dengan isian kosong, mengetik nama memutus ketikan dan saran tidak muncul, karena `ErrorSummary` merebut fokus setiap kali daftar galat berubah (galat dihapus saat isian diperbaiki).

**Perubahan:**

- `frontend/src/views/instansi/InstitutionView.vue` (ditulis ulang):
  - Kolom tunggal di tengah (`max-w-2xl`, `mx-auto`).
  - Kartu dengan bagian Instansi dan Alamat instansi, plus footer tombol.
  - Satu pertanyaan **Jenis instansi** (lima radio berbingkai) menggantikan pasangan tombol Sekolah/Kampus dan dropdown Jenis, sekaligus menentukan sumber saran dan label "Nama sekolah"/"Nama kampus"; NPSN hanya untuk SMK/SMA.
  - Alamat lengkap memakai textarea, dan provinsi berupa pilihan 38 provinsi.
  - Ringkasan galat menyebut nama isian dan mengikuti urutan form, dan galat isian hilang saat isian diubah.
- `frontend/src/components/ErrorSummary.vue`: fokus pindah hanya bila ada galat baru. `ErrorSummary.test.js` (baru) menguji perilaku ini. Perbaikan ikut berlaku untuk form lain yang memakai komponen ini.
- `docs/DESIGN.md` bagian 5 dan 6.

**Verifikasi:** eslint bersih, `npx vitest run` 17 lulus (termasuk tes baru), `npm run build` berhasil. Playwright di dev (1440px dan 375px) dengan akun uji coba yang lalu dihapus:
- Form tepat di tengah (selisih kiri-kanan 0 px).
- Simpan kosong menampilkan 5 galat berlabel.
- Memilih jenis menghapus galat jenis; label berubah menjadi "Nama kampus" dan NPSN tidak tampil untuk kampus.
- Mengetik "institut teknologi del" setelah galat tampil tidak terputus, dan saran Institut Teknologi Del bisa diklik dan mengisi nama.
- Tampilan HP rapi tanpa geser samping.

## 2026-11-02: Identitas instansi: saran nama saja, isian lain manual

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna tidak menemukan nama kampusnya di hasil pencarian dan meminta API dipakai hanya untuk saran nama saat mengetik (mulai 3 huruf). Memilih saran hanya mengisi nama; isian lain diisi manual.

**Perubahan:**

- `frontend/src/views/instansi/InstitutionView.vue`:
  - Langkah cari, pilih, lalu isi diganti satu form dengan semua isian langsung tampil.
  - Nama instansi menjadi combobox (`role="combobox"`, `aria-activedescendant`, daftar `role="listbox"`) yang menampilkan nama saja. Pilih dengan klik atau panah dan Enter, tutup dengan Escape.
  - Memilih saran hanya mengisi nama (id kampus ikut dikirim selama nama tidak diubah, untuk mencocokkan instansi). Nama di luar daftar tetap bisa disimpan.
- `backend/src/modules/institutions/lookup.js`:
  - Kampus dicari lewat `/kampus/search` (sampai 50 kandidat).
  - Hasil diurutkan menurut relevansi, karena sumber mengurutkan alfabetis sehingga nama yang dicari bisa tenggelam untuk ketikan pendek.
  - Sambungan yang gagal dicoba ulang sekali.
- `backend/tests/institutions.test.js`: tes urutan relevansi, endpoint kampus, dan percobaan ulang.
- `docs/DESIGN.md` bagian 5, `docs/api.md`: pola dan perilaku baru.

**Verifikasi:**
- Backend `npx vitest run`: 156 lulus, 0 gagal, dan eslint bersih di backend dan frontend.
- Playwright di dev (1440px dan 375px) dengan akun uji coba yang lalu dihapus:
  - Semua isian tampil sejak awal; "sat" memunculkan saran nama kampus.
  - Panah bawah dan Enter mengisi nama saja, dengan alamat dan kota tetap kosong.
  - Nama yang diketik manual tersimpan.
  - Daftar saran di HP bisa digulir tanpa halaman melebar.
- Uji langsung API Indonesia: "satya" mengembalikan 12 kampus termasuk Universitas Kristen Satya Wacana.

**Catatan:**
- Singkatan seperti "undip" tidak dikenali sumber data (0 hasil di kedua endpoint), jadi kampus perlu dicari dengan nama lengkapnya.
- Sambungan ke API Indonesia dari jaringan dev sesekali timeout; percobaan ulang mengurangi pesan "tidak tersedia".

## 2026-11-02: Seed demo diperbarui dan database dev di-reset

**Ruang lingkup:** backend | infra

**Alasan:** pengguna meminta seed di-reset supaya data demo mencerminkan perubahan terbaru (akun instansi, tanpa akun siswa) dan akun uji coba (termasuk akun Google) bersih kembali. Seed demo juga perlu dicegah mengirim email sungguhan ke alamat `.test` karena backend dev kini memakai SMTP Brevo.

**Perubahan:**

- `backend/prisma/seed-demo.js`:
  - Kota dan provinsi untuk tujuh sekolah demo.
  - Instansi baru tanpa MOU, SMK Bhakti Persada (Kota Salatiga), dibuat lewat `institutions.setMine` oleh akun `bkk@smkbhaktipersada.test`. Instansi ini punya dua pelamar di lowongan yang dibuka, satu sudah dijadwalkan interview, untuk mencontohkan penerimaan yang tertahan sampai MOU aktif.
  - Di akhir seed, semua outbox `pending` ditandai `sent` supaya worker tidak mengirimnya lewat SMTP.

**Verifikasi:**
- Database `pkl_db` di-reset atas persetujuan tertulis pengguna. Backup sebelumnya disimpan di scratchpad sesi (`pkl_db-sebelum-reset.dump`).
- `SEED_DEMO_DATA=true npx prisma migrate reset --force` berhasil dengan worker dimatikan sementara: 8 sekolah, 2 lowongan dibuka, 13 pengajuan, 24 pelamar, 15 peserta, dan outbox `sent=179`, `failed=3` (contoh gagal yang memang disengaja).
- Kata sandi 12 akun aktif diseragamkan menjadi `test123`, dan kedua belasnya berhasil login lewat API.
- eslint bersih.

**Catatan:**
- `SEED_ADMIN_PASSWORD` tetap minimal 12 karakter sesuai seed, jadi kata sandi admin `test123` dipasang langsung di database setelah seed.
- Akun Google uji coba lama terhapus oleh reset; login Google berikutnya membuat akun baru dan meminta identitas instansi.

## 2026-11-02: Form masuk mengikuti susunan contoh pengguna

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna meminta bagian lipat dan keterangan "siapa masuk dengan akun apa" dihapus, dan form dibuat mirip contoh login API Indonesia: email dan kata sandi di atas, lalu "atau" dan login pihak ketiga di bawah.

**Perubahan:**

- `frontend/src/views/public/LoginView.vue`:
  - Bagian "Sekolah dan kampus", tombol lipat "Admin, HRD, dan Divisi", dan penyimpanan localStorage `epkl-masuk-staf` dihapus.
  - Kartu kini berisi Email, Kata sandi, "Lupa kata sandi?" rata kanan, tombol Masuk selebar kartu, pemisah "atau", dan Masuk dengan Google selebar kartu.
  - Satu kalimat di bawah judul.
- `docs/DESIGN.md` bagian 5: pola halaman masuk diperbarui.

**Verifikasi:** eslint bersih. Playwright di 1440px dan 375px: tanpa tombol lipat, form langsung terlihat, halaman tidak melebar, dan login HRD menuju `/beranda`.

## 2026-11-02: Halaman akun dua kolom dengan ringkasan E-PKL

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna menunjukkan halaman login dashboard API Indonesia (dua kolom: ringkasan di kiri, form di kanan) sebagai contoh yang enak dilihat. Struktur dua kolomnya dipakai; warna gelap, aksen oranye, dan label huruf mono kapital tidak ditiru karena E-PKL punya identitas sendiri (DESIGN.md).

**Perubahan:**

- `frontend/src/layouts/AuthLayout.vue` (baru):
  - Dua kolom mulai 1024px. Kolom kiri berlatar `nav` berisi logo, Kembali, judul, satu kalimat pengguna, jumlah lowongan dibuka dari `GET /public/quotas`, tiga fakta fitur, dan nama perusahaan.
  - Kolom kanan memuat h1 dan formulir. Di HP kolom kiri menjadi kepala ringkas.
- `frontend/src/App.vue`, `frontend/src/router/index.js`: layout `auth` untuk `/masuk`, `/lupa-kata-sandi`, `/atur-ulang-kata-sandi`. Penjaga rute memperlakukannya seperti halaman publik.
- `docs/DESIGN.md` bagian 5: pola halaman akun.

**Verifikasi:** eslint bersih, `npm run build` berhasil. Playwright di 1440px, 1024px, dan 375px:
- Satu h1 "Masuk ke E-PKL" dan halaman tidak melebar.
- Angka lowongan (2) tampil di kolom kiri.
- Halaman lupa kata sandi memakai layout yang sama.

## 2026-11-02: Halaman masuk dirapikan: Google sebagai jalur utama, form staf dilipat

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna meminta halaman masuk diperbarui, teks yang tidak berfungsi dihilangkan, dan dicarikan rujukan halaman login yang baik. Rujukan yang dipakai (Authgear, WorkOS, UXPin, Scalekit) sepakat pada beberapa hal:
- Satu jalur masuk utama.
- Cara masuk lain dilipat di balik tautan "cara lain" supaya tidak ramai.
- Isian dipertahankan saat galat.
- Dukungan pengelola kata sandi.

**Perubahan:**

- `frontend/src/views/public/LoginView.vue`:
  - Paragraf pembuka panjang, teks bantuan di bawah tombol Google, pemisah "atau dengan email", dan dua paragraf tautan di bawah form (lowongan dan minta tautan kata sandi) dihapus.
  - Kartu kini berisi bagian "Sekolah dan kampus" dengan tombol Masuk dengan Google 48px, lalu tombol lipat "Admin, HRD, dan Divisi" yang membuka form email dan kata sandi.
  - Lipatan terbuka sendiri bila Google belum aktif, `alasan=sesi`, `sandi-baru`, `google-staf`, atau bila browser itu terakhir dipakai staf (localStorage `epkl-masuk-staf`).
  - Kerangka kosong ditampilkan sampai opsi login termuat supaya tata letak tidak meloncat.
- `docs/DESIGN.md` bagian 5: pola halaman masuk.

**Verifikasi:** eslint bersih. Playwright di 1440px dan 375px:
- Form staf tersembunyi di awal dan `aria-expanded` berubah saat dibuka; panah berputar 180 derajat.
- Kata sandi salah menampilkan galat dengan email tetap terisi.
- Login HRD menuju `/beranda`, dan kunjungan berikutnya langsung membuka form staf.
- `?alasan=sesi` menampilkan pesan dengan form terbuka.
- Halaman tidak melebar ke samping.

## 2026-11-02: Uji langsung API Indonesia, pencarian NPSN dan "SMK Negeri"

**Ruang lingkup:** backend

**Alasan:** pengguna mengisi `APIINDONESIA_API_KEY` dan meminta API dicek. Uji langsung menemukan dua celah:
- Pencarian dengan NPSN tidak memberi hasil, karena `/sekolah/search` hanya mencari nama.
- "smk negeri 1 salatiga" tidak menemukan apa pun, karena data sumber menulis "SMKN 1 SALATIGA".

**Perubahan:**

- `backend/src/modules/institutions/lookup.js`:
  - Kueri 8 angka dicari lewat `/sekolah?q=` (daftar yang menerima NPSN persis).
  - "SMK/SMA/SMP/SD/MAN/MTs Negeri" disingkat menjadi "SMKN" dan seterusnya sebelum dicari; bila kosong, ketikan asli dicoba lagi.
- `backend/tests/institutions.test.js`: tes jalur NPSN dan singkatan negeri.

**Verifikasi:** backend `npx vitest run`: 155 lulus, 0 gagal, dan eslint bersih. Uji langsung lewat backend dev dengan key asli (sekitar 20 kredit terpakai):
- Sumber aktif `apiindonesia` untuk sekolah dan kampus.
- "smkn 2 salatiga" mengembalikan SMKN 2 SALATIGA (NPSN 20328460); detail mengembalikan Kota Salatiga dan Jawa Tengah.
- NPSN 20328460 menemukan sekolah yang sama, dan "smk negeri 1 salatiga" menemukan SMKN 1 SALATIGA.
- Kampus "politeknik negeri semarang" dan "universitas diponegoro" ditemukan lengkap dengan alamat.

**Catatan:**
- Respons asli API Indonesia memuat `success: true` dan `address` sudah ada di hasil pencarian sekolah (berisi kecamatan, kota, provinsi), sesuai pemetaan yang ada.
- Data wilayah kampus dari sumber kadang kurang tepat (Universitas Diponegoro tercatat "Kabupaten Semarang"); pengguna tetap bisa mengoreksi isian sebelum menyimpan.

## 2026-11-02: Hanya instansi yang mendaftar; identitas instansi dari sumber data sekolah dan kampus

**Ruang lingkup:** backend | frontend | docs | infra

**Alasan:** setelah diskusi dengan klien, yang boleh mendaftar PKL hanya instansi (sekolah/kampus), bukan siswa langsung. Setelah masuk dengan Google, akun mengisi identitas instansi (nama, alamat, dan seterusnya), dan instansi tanpa MOU tetap boleh masuk. Data sekolah dan kampus dicari dari API. Keputusan pengguna:
- Siswa hanya memakai halaman publik.
- Beberapa akun per instansi berbagi data.
- Instansi tanpa MOU boleh mendaftar; MOU diselesaikan sebelum peserta diterima.
- Sumber data: API Indonesia dengan cadangan API komunitas dan isian manual.

PDDikti tidak dipakai karena endpoint-nya menolak akses otomatis (403).

**Perubahan:**

- Migration `20261102100000_instansi_pemohon`:
  - Kolom `schools.npsn` (unik), `kampus_id` (unik), `city`, `province`, `self_registered`.
  - Akun pemohon yang dulu dibuat otomatis untuk siswa dinonaktifkan dan sesinya dicabut.
  - Kolom `application_students.user_id` dihapus.
- `backend/src/modules/institutions/` (baru):
  - `lookup.js`: API Indonesia (`x-api-key`, sekolah lewat `/sekolah/search` dan detail, kampus lewat `/kampus`) atau api-sekolah-indonesia untuk sekolah. Hasil dirapikan ke satu bentuk, cache memori 24 jam, batas waktu 8 detik, dan galat `LOOKUP_UNAVAILABLE`.
  - `institutions.service.js`: `GET/PUT /my/institution` mencocokkan instansi lewat NPSN, id kampus, lalu nama; membuat instansi baru dan memberi tahu HRD (template `instansi-baru`); mengunci instansi setelah akun mengirim pengajuan.
  - `/my/institution/search`, `/my/institution/detail`.
- `backend/src/modules/applications/`:
  - `POST /applications` memakai instansi dari akun (`INSTITUTION_REQUIRED` bila belum), tanpa cek MOU, dan respons memuat `mouAktif`.
  - Daftar dan detail dibatasi ke instansi akun.
  - Siswa tidak dibuatkan akun lagi, dan bukti pendaftaran selalu versi instansi.
  - `applicants.accept` menolak `MOU_INACTIVE` bila instansi belum punya MOU aktif; detail pelamar memuat `mouAktif`.
- Dihapus: modul `student-portal` (`/my/profile`, `/my/applications`, `data-link`), `POST /public/applications`, `GET /public/schools`, `createByStudent`, akun siswa otomatis, `scripts/backfill-akun-siswa.js`, template `akun-siswa`, `tests/student-portal.test.js`.
- `backend/src/config/env.js`, `backend/.env.example`: `APIINDONESIA_API_KEY`, `INSTITUTION_FREE_LOOKUP`. Template `mou-akan-berakhir` menyesuaikan aturan MOU baru.
- Seed: akun instansi contoh ditautkan ke sekolahnya (tambah pkl@smkteknus.test); pengajuan "mandiri" demo dikirim lewat akun instansi.
- Tes:
  - `tests/institutions.test.js` baru (6 tes, `fetch` dipalsukan).
  - `applications.test.js` ditulis ulang untuk aturan instansi.
  - `selection.test.js`: penerimaan ditolak tanpa MOU.
  - `openapi.test.js`: endpoint publik dan `/my`.
  - `docs/openapi.json` dibuat ulang (109 operasi).
- Frontend:
  - `views/instansi/InstitutionView.vue` (baru, halaman Identitas instansi: cari sekolah/kampus, isian manual, status MOU, ganti instansi).
  - `views/instansi/InstitutionApplicationsView.vue` (baru, Pengajuan PKL milik instansi), `api/my.js`, `stores/auth.js` (`reloadProfile`).
  - Router mengarahkan akun tanpa instansi ke `/identitas-instansi` dan mengalihkan `/daftar/:id` ke detail lowongan.
  - `lib/navigation.js`: menu Pengajuan PKL, Lowongan PKL, Identitas instansi. `lib/status.js`: label peran "Instansi".
  - `SchoolApplicationDialog.vue`: instansi dari akun dan catatan belum ber-MOU.
  - Dihapus: `StudentApplyDialog.vue`, `StudentApplyView.vue`, `views/siswa/MyApplicationsView.vue`.
  - `QuotaCard`, `QuotaDetailView` (Masuk sebagai instansi), `QuotasView`, `PublicHomeView` (bagian Siapa yang mendaftar, alur, tanya jawab), `LoginView`, `ApplicationStatusView`, `ApplicantsView`: teks tanpa jalur mandiri.
  - `ApplicantDetailView`: peringatan instansi belum ber-MOU. `SchoolsView`/`SchoolDetailView`: kota, provinsi, NPSN, tanda didaftarkan instansi. `UsersView`: nama instansi akun.
- `docs/instruksi-alur-pengeerjaan.md` (1.1, bagian 4, 7.2, 7.3, tabel notifikasi, daftar endpoint), `docs/api.md`, `docs/DESIGN.md` bagian 5 dan 6.

**Verifikasi:**
- Backend `npx vitest run`: 155 lulus, 0 gagal, dan eslint bersih. Frontend: eslint bersih, 16 tes lulus, build berhasil.
- Migration diterapkan ke `pkl_db`: 23 akun siswa lama nonaktif, 4 akun instansi aktif dan tertaut.
- API komunitas dicoba langsung: "smkn 2 salatiga" mengembalikan SMKN 2 SALATIGA (NPSN 20328460, Kota Salatiga, Jawa Tengah). API Indonesia diuji lewat tes dengan bentuk respons dari OpenAPI resminya; belum diuji langsung karena belum ada API key.
- Playwright di dev dengan akun uji coba yang lalu dihapus:
  - Pengunjung `/daftar/37` dialihkan ke `/lowongan/37` dengan tombol Masuk sebagai instansi; kartu kuota tanpa Daftar mandiri.
  - Akun tanpa instansi diarahkan ke `/identitas-instansi?redirect=/cari-lowongan`. Pencarian sekolah menampilkan hasil dari API komunitas, dan jenis kampus tanpa key langsung ke isian manual.
  - Simpan manual tertaut ke SMK Contoh; menu Pengajuan PKL, Lowongan PKL, dan Identitas instansi tampil.
  - Dialog daftar menampilkan instansi tanpa pilihan sekolah, Pengajuan PKL menampilkan 4 pengajuan SMK Contoh yang dibagi, dan Identitas menampilkan MOU aktif.
  - Akun siswa lama tidak bisa masuk. Halaman tidak melebar di 375px.

**Catatan:**
- API key API Indonesia diisi pengguna sendiri di `backend/.env`. Biaya Rp2 per permintaan dengan bonus awal 3.000 kredit; cache memori mengurangi pemakaian.
- API komunitas tidak resmi dan bisa berhenti kapan saja; isian manual tetap tersedia.
- Akun siswa lama (termasuk akun uji sgnferry@gmail.com) sekarang nonaktif.
- Fase 3 di instruksi tetap mencatat rencana awal sebagai riwayat.

## 2026-11-02: Satu akun pemohon, jalur sekolah atau mandiri dipilih saat mendaftar

**Ruang lingkup:** backend | frontend | docs

**Alasan:** setelah diskusi dengan klien, pengguna meminta siapa pun, baik pihak sekolah maupun siswa, bisa langsung masuk dengan Google tanpa akun dibuatkan atau disetujui HRD. Pilihan "dari instansi sekolah atau mandiri" baru muncul saat mendaftar PKL. `Workflow_Digitalisasi_PKL.docx` tidak mewajibkan persetujuan akun sekolah; tahap 4 hanya "Sekolah/kampus/siswa mendaftar" dan bagian F hanya mewajibkan email terverifikasi. Keputusan pengguna:
- Jalur dipilih setiap kali mendaftar.
- Persetujuan HRD dihapus; keabsahan dinilai dari surat resmi.
- Peran `siswa` diganti nama menjadi `pemohon`.

**Perubahan:**

- `backend/prisma/schema.prisma`, migration `20261102080000_akun_pemohon`: enum `role` menjadi `admin, hrd, divisi, pemohon`. Nilai `siswa` diganti nama; akun `sekolah` dipindah menjadi `pemohon` dengan `approved_at` diisi bila kosong.
- `backend/src/modules/auth/`:
  - `registerSchool`, `verifyEmail`, dan pemberitahuan HRD akun sekolah dihapus, beserta route `register-sekolah` dan `verify-email` dan skemanya.
  - Login tidak lagi memeriksa verifikasi email sekolah.
  - `loginWithGoogle` hanya untuk pemohon.
- `backend/src/modules/users/`: persetujuan akun sekolah (`/school-accounts`) dihapus; admin hanya membuat akun `admin`, `hrd`, `divisi`; filter dan penjaga peran memakai `pemohon`.
- `backend/src/modules/applications/`:
  - `POST /applications` untuk pemohon dengan `schoolId` di body (sekolah ber-MOU dipilih per pengajuan).
  - Daftar dan detail dibatasi ke `submittedByUserId` milik pemohon.
  - Akun siswa yang dibuat dari pendaftaran berperan `pemohon`.
  - Pilihan kosong diberi pesan jelas ("Pilih kuota.", "Pilih sekolah atau kampus.", "Pilih jurusan.", "Unggah surat pengajuan resmi dari sekolah.") menggantikan "Nilai minimal 0.".
- `backend/src/modules/student-portal/student-portal.routes.js`: `authorize('pemohon')`.
- `backend/src/config/settings-definitions.js`: `verify_email_ttl_hours` dihapus. Template `akun-sekolah-*` dan `verifikasi-email` dihapus. `akun-siswa` menyebut Masuk dengan Google.
- `backend/prisma/seed.js`, `seed-demo.js`: akun sekolah contoh menjadi pemohon; pengajuan jalur sekolah demo memakai sekolah yang dipilih.
- Tes backend disesuaikan:
  - Tes registrasi dan persetujuan sekolah dihapus.
  - Tes jalur sekolah oleh pemohon, pembatasan per pengirim, pesan pilihan kosong, dan login Google pemohon ditambahkan atau diubah.
  - `docs/openapi.json` dibuat ulang (110 operasi).
- `frontend/src/components/StudentApplyDialog.vue`: dialog Daftar dimulai dengan "Untuk siapa pendaftaran ini?". Diri sendiri membuka form mandiri; siswa dari sekolah membuka `SchoolApplicationDialog`. Ada tombol Ganti jalur.
- `frontend/src/components/SchoolApplicationDialog.vue` (dipindah dari `views/pendaftaran/ApplicationFormDialog.vue`): pilihan sekolah ber-MOU dan catatan surat resmi; aman dipasang di halaman publik tanpa pengguna.
- `frontend/src/views/siswa/MyApplicationsView.vue`: bagian "Yang saya kirim untuk siswa" (pengajuan jalur sekolah beserta jumlah siswa per status).
- `frontend/src/router/index.js`, `lib/navigation.js`, `lib/status.js`, `components/RoleSwitcher.vue`:
  - Peran `pemohon` menggantikan `sekolah` dan `siswa`.
  - Menu Pendaftaran PKL dan Akun sekolah dihapus.
  - `/daftar-sekolah`, `/verifikasi-email`, `/akun-sekolah`, `/pendaftaran`, dan `/pendaftaran/baru` dialihkan.
  - Detail `/pendaftaran/:id` terbuka untuk pemohon pengirimnya.
- Dihapus: `views/public/SchoolRegisterView.vue`, `views/public/VerifyEmailView.vue`, `views/admin/SchoolAccountsView.vue`, `views/pendaftaran/ApplicationsView.vue`. `HomeView.vue`: antrean akun sekolah dan beranda sekolah dihapus. `UsersView.vue`: tanpa peran sekolah, dan peran pemohon terkunci.
- Portal publik:
  - `LoginView.vue`, `QuotaDetailView.vue`, `QuotaCard.vue`, `QuotasView.vue`, `PublicHomeView.vue`, `SiteLayout.vue`: tautan "Daftar akun sekolah" diganti Masuk dengan Google, dan detail lowongan untuk pengunjung menawarkan "Masuk untuk mendaftar" atau "Daftar mandiri tanpa akun".
  - Teks "akun siswa" di `ApplicationStatusView.vue` dan `StudentApplyView.vue` disesuaikan.
- `docs/instruksi-alur-pengeerjaan.md` (1.1, bagian 4, daftar endpoint, A12), `docs/api.md`, `docs/DESIGN.md` bagian 5 dan 6: model akun pemohon dan alur baru.

**Verifikasi:**
- Backend `npx vitest run`: 158 lulus, 0 gagal, dan eslint bersih. Frontend: eslint bersih, 16 tes lulus, build berhasil.
- Migration diterapkan ke `pkl_db`: 4 akun sekolah + 23 akun siswa menjadi 27 akun pemohon.
- Playwright di dev (1440px dan 375px):
  - Header publik tanpa Daftar akun sekolah, dan `/daftar-sekolah` dialihkan ke `/masuk`.
  - Detail lowongan pengunjung mengarah ke `/masuk?redirect=/lowongan/37?daftar=1`.
  - Bekas akun sekolah hubin@smkn2sukamaju.test masuk ke Pengajuan saya: menu Pengajuan saya dan Lowongan PKL, dua pengajuan terkirim, detail terbuka dengan menu aktif.
  - Daftar memunculkan pilihan jalur. Jalur sekolah: kuota terpilih, empat sekolah ber-MOU, nama pemohon terisi, kirim kosong menampilkan ringkasan galat. Jalur mandiri: form tampil dengan Ganti jalur.
  - HRD tanpa antrean dan menu Akun sekolah. Admin hanya bisa memilih peran Admin, HRD, Divisi.
  - Halaman tidak melebar di HP.
- Pengajuan tidak dikirim sungguhan supaya tidak ada email lewat Brevo.

**Catatan:**
- Enum `token_purpose` masih memuat `verify_email` untuk token lama; nilainya tidak dipakai lagi.
- Kolom `users.school_id` dibiarkan (selalu null untuk akun baru).
- Fase 3 di instruksi tetap mencatat rencana awal (registrasi akun sekolah) sebagai riwayat.

## 2026-11-02: Sidebar tetap tampil di halaman lowongan untuk siswa

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna melaporkan sidebar hilang saat siswa berpindah halaman. Menu Lowongan PKL dan tautan detail lowongan mengarah ke halaman publik (`/kuota`, `/lowongan/:id`) yang memakai layout tanpa sidebar.

**Perubahan:**

- `frontend/src/router/index.js`:
  - Route baru di layout aplikasi khusus siswa: `/cari-lowongan` (`lowongan-siswa`) dan `/cari-lowongan/:id` (`lowongan-siswa-detail`, menu induk `lowongan-siswa`).
  - `beforeEach` mengalihkan siswa dari `kuota` dan `lowongan-detail` ke route itu, dengan query dan hash tetap dibawa.
  - `/daftar/:id` milik siswa sekarang ke `lowongan-siswa-detail?daftar=1`.
- `frontend/src/lib/navigation.js`, `frontend/src/views/siswa/MyApplicationsView.vue`, `frontend/src/components/QuotaCard.vue`: tautan siswa langsung ke route aplikasi.
- `frontend/src/views/public/QuotaDetailView.vue`: di layout aplikasi tanpa pembungkus halaman publik dan tanpa tautan "Semua lowongan" (sudah ada tombol Kembali), judul memakai h2 karena h1 milik bilah atas. "Lihat lowongan lain" mengikuti layout. Salin tautan selalu menyalin tautan publik `/lowongan/:id`.
- `docs/DESIGN.md` bagian 5: aturan lowongan untuk siswa.

**Verifikasi:** eslint bersih, `npm run build` berhasil. Playwright di dev sebagai siswa hendra.gunawan@mhs.test (1440px):
- Menu Lowongan PKL ke `/cari-lowongan` dengan sidebar tampil dan menu aktif.
- Lihat detail ke `/cari-lowongan/37`: sidebar tetap tampil, menu tetap aktif, satu h1, dialog Daftar PKL ini terbuka.
- Kembali ke `/cari-lowongan`.
- `/kuota`, `/lowongan/37`, dan `/daftar/37` dialihkan ke route aplikasi; yang terakhir dengan dialog terbuka.
- Di 375px tombol Menu tampil dan halaman tidak melebar.
- Pengunjung `/kuota` tetap di halaman publik.

## 2026-11-02: Masuk dengan Google untuk siswa dan sekolah

**Ruang lingkup:** backend | frontend | docs | infra

**Alasan:** setelah diskusi dengan klien, disepakati login memakai Google OAuth. Keputusan pengguna:
- Berlaku hanya untuk siswa dan sekolah.
- Email dan kata sandi tetap ada.
- Email Google yang belum terdaftar otomatis dibuatkan akun siswa.

OAuth client didaftarkan sendiri oleh pengguna di Google Cloud Console karena butuh login dan persetujuan akun Google pemiliknya.

**Perubahan:**

- `backend/src/modules/auth/google.js` (baru): URL otorisasi (scope `openid email profile`, state, nonce, `prompt=select_account`), penukaran kode di server dengan client secret, dan pemeriksaan klaim ID token. Tanpa dependency baru (memakai `fetch` bawaan Node).
- `backend/src/modules/auth/auth.service.js`:
  - `loginWithGoogle`: menolak staf dan akun nonaktif, lalu membuat akun siswa untuk email baru.
  - Akun yang belum terverifikasi ditandai terverifikasi. Untuk sekolah, HRD diberi tahu lewat `notifyPendingSchool`, yang dipisah dari `verifyEmail`.
  - Akun yang belum disetujui tidak mendapat sesi.
- `backend/src/modules/auth/auth.controller.js`, `auth.routes.js`: `GET /auth/options`, `GET /auth/google`, `GET /auth/google/callback`. Callback memakai cookie `epkl_google` (SameSite lax) dan redirect yang hanya ke path internal; kegagalan diarahkan ke `/masuk?alasan=google-…`.
- `backend/src/config/env.js`, `backend/.env.example`: `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` (opsional; kosong berarti fitur mati).
- `backend/tests/google-auth.test.js` (baru, 7 tes, `fetch` ke Google dipalsukan). `tests/openapi.test.js`: tiga endpoint publik baru. `docs/openapi.json` dibuat ulang (115 operasi).
- `frontend/src/api/auth.js`, `frontend/src/views/public/LoginView.vue`: tombol "Masuk dengan Google" berlogo Google di atas form, hanya bila backend aktif. Pemisah "atau dengan email dan kata sandi", parameter `redirect` ikut diteruskan, dan pesan untuk setiap alasan kegagalan.
- `docs/instruksi-alur-pengeerjaan.md` bagian 4, `docs/api.md`: aturan dan endpoint baru.

**Verifikasi:** backend `npx vitest run`: 161 lulus, 0 gagal. Frontend: eslint bersih, 16 tes lulus, build berhasil. Playwright di 1280px dan 375px dengan jawaban `/auth/options` dipalsukan: tombol tampil dengan href `/api/v1/auth/google?redirect=%2Fpengajuan-saya`, dan pesan `google-staf` tampil. Tanpa konfigurasi, tombol tidak tampil dan `/api/v1/auth/google` kembali ke `/masuk?alasan=google-belum-aktif`. Login ke Google sungguhan belum diuji karena client ID belum diisi.

**Catatan:** `backend/.env` lokal diberi baris kosong `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET`; isi lalu restart backend. Selama OAuth consent berstatus Testing, hanya akun di daftar Test users yang bisa login. Untuk produksi, tambahkan origin dan redirect URI domain produksi di Google Cloud Console.

## 2026-11-02: Isi bagian beranda publik diperbesar di layar lebar

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna menilai beberapa bagian beranda publik terlihat kosong karena isinya sedikit, sementara tiap bagian setinggi layar. Pengguna meminta isinya tetap sama tetapi ukurannya diperbesar.

**Perubahan:**

- `frontend/src/views/public/PublicHomeView.vue`: mulai 1024px, judul bagian menjadi `text-4xl` dan kalimat pembuka `text-lg` (konstanta `sectionHead` dan `sectionIntro` baru). Ukuran yang diperbesar per bagian:
  - Divisi: tab, panel, dan kartu workshop.
  - Alur: lingkaran 48px dan teks tahap.
  - Ketentuan: kartu dan tabel. Sel tabel tidak dipotong di tengah, khusus layar lebar.
  - Dua jalur: kartu dan daftar.
  - Tanya jawab: lebar dan teks pertanyaan.
  Jarak judul ke isi juga ditambah. Ukuran di bawah 1024px tidak berubah.
- `docs/DESIGN.md` bagian 5: aturan ukuran beranda publik di layar lebar.

**Verifikasi:** eslint bersih. Playwright memotret tiap bagian di 1440×900 sebelum dan sesudah. Semua bagian tetap muat satu layar; Ketentuan sempat 907px lalu jarak antarkartunya dirapatkan. Tinggi bagian di 375px sama dengan sebelumnya. Halaman tidak melebar ke samping di 375, 768, 1024, dan 1440px.

## 2026-11-02: Daftar lowongan lewat dialog untuk siswa yang sudah masuk

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna merasa repot harus pindah halaman setiap kali mendaftar ke lowongan. Diputuskan bersama pengguna: dialog hanya untuk siswa yang sudah masuk. Pengunjung tanpa akun tetap memakai halaman `/daftar/:id` karena formulirnya panjang, sesuai DESIGN.md.

**Perubahan:**

- `frontend/src/components/StudentApplyDialog.vue` (baru): dialog daftar mandiri (ukuran `lg`, layar penuh di HP). Data dari `GET /my/profile` tampil sebagai ringkasan dengan tombol Ubah data; jurusan dan surat pengajuan diisi di dialog; email terkunci ke email akun. Isian yang sudah diubah atau surat yang sudah dipilih menahan penutupan dengan konfirmasi. Setelah terkirim dialog tertutup dan toast menyebut nomor registrasi.
- `frontend/src/components/QuotaCard.vue`: untuk siswa, tombol Daftar memancarkan `apply` alih-alih berpindah halaman.
- `frontend/src/views/public/QuotasView.vue`: membuka dialog dari kartu.
- `frontend/src/views/public/QuotaDetailView.vue`: Daftar PKL ini membuka dialog; `?daftar=1` membuka dialog langsung.
- `frontend/src/router/index.js`: `/daftar/:id` untuk siswa yang sudah masuk dialihkan ke `/lowongan/:id?daftar=1`.
- `frontend/src/views/public/StudentApplyView.vue`: kembali menjadi formulir pengunjung saja (logika isi otomatis siswa pindah ke dialog).
- `docs/DESIGN.md` bagian 5 dan 6: pengecualian dialog untuk siswa yang sudah masuk.

**Verifikasi:** frontend eslint bersih, `npx vitest run` 16 lulus, `npm run build` berhasil. Playwright di dev pada 1440px dan 375px: pengunjung `/daftar/37` tetap halaman. Sebagai siswa hendra.gunawan@mhs.test:
- Daftar di `/kuota` membuka dialog tanpa mengubah URL.
- Escape menutup dialog yang belum diisi. Setelah Ubah data, Escape memunculkan konfirmasi.
- Kirim tanpa surat menampilkan galat di dialog dan ringkasan tetap.
- `/daftar/37` dialihkan ke `/lowongan/37` dengan dialog terbuka.
- Daftar PKL ini di detail membuka dialog.

Pengajuan tidak dikirim sungguhan supaya tidak ada email lewat Brevo.

**Catatan:** uji beruntun bisa terkena `publicLimiter` (60 permintaan per menit per IP) dan dialog lalu menampilkan pesan gagal memuat dengan tombol Coba lagi. Pengguna biasa tidak akan mencapai batas ini.

## 2026-11-02: Lowongan sebagai grid kartu dan daftar ulang tanpa isi ulang data

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna meminta halaman Kuota PKL tampil sebagai kartu, dua atau tiga per baris, dengan tombol Lihat detail ke halaman detail lowongan. Selain itu, siswa yang sudah masuk tetap disodori formulir pendaftaran kosong saat mendaftar ke lowongan lain.

**Perubahan:**

- `backend/src/modules/student-portal/` (repository, service, routes): `GET /my/profile` mengembalikan data pendaftar dari pengajuan terbaru (nama, telepon, NISN/NIM, sekolah, jurusan) dengan email akun.
- `backend/tests/student-portal.test.js`: tes profil dari pengajuan terbaru, akun tanpa pengajuan, dan penolakan untuk peran lain.
- `docs/openapi.json`: dibuat ulang (112 operasi).
- `frontend/src/views/public/QuotasView.vue`: daftar kuota memakai `QuotaCard` dalam grid 1/2/3 kolom, 12 kuota per halaman, filter satu baris di layar lebar, deskripsi divisi dari data publik. Ajakan "Masuk dengan akun sekolah" hanya untuk pengunjung yang belum masuk.
- `frontend/src/layouts/PublicLayout.vue`, `frontend/src/router/index.js`: lebar `lg` (`max-w-6xl`) untuk `/kuota`.
- `frontend/src/components/QuotaCard.vue`: tombol daftar mengikuti peran (Daftar mandiri, Daftar, Daftarkan siswa).
- `frontend/src/views/public/QuotaDetailView.vue`: kartu Cara mendaftar mengikuti peran. Siswa yang sudah masuk cukup tombol "Daftar PKL ini", sekolah "Daftarkan siswa".
- `frontend/src/views/public/StudentApplyView.vue`, `frontend/src/api/my.js`: untuk siswa yang sudah masuk, formulir diisi dari `GET /my/profile` dan ditampilkan sebagai ringkasan dengan tombol Ubah data. Yang diisi tinggal jurusan (otomatis bila jurusan terakhir ada di kuota) dan surat pengajuan. Email terkunci ke email akun. Galat pada data yang diringkas membuka kembali field-nya. Sekolah yang tidak lagi ber-MOU aktif harus dipilih ulang.
- `docs/api.md`, `docs/DESIGN.md` bagian 5, `docs/instruksi-alur-pengeerjaan.md` bagian 4: endpoint dan pola baru.

**Verifikasi:** backend `npx vitest run`: 154 lulus, 0 gagal. Frontend: eslint bersih, `npx vitest run` 16 lulus, `npm run build` berhasil. Playwright di dev sebagai siswa hendra.gunawan@mhs.test pada 1440px, 900px, dan 375px: `/kuota` 3, 2, dan 1 kolom tanpa geser samping. Lihat detail dan daftar lalu Daftar PKL ini membuka formulir berisi ringkasan data, Ubah data menampilkan field terisi, dan email terkunci. Pengajuan tidak dikirim supaya tidak ada email sungguhan lewat Brevo.

**Catatan:** surat pengajuan tetap wajib diunggah setiap pendaftaran karena berlaku per pengajuan.

## 2026-11-02: Tombol Kembali di setiap halaman

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna meminta tombol kembali ke halaman sebelumnya di setiap halaman. Sebelumnya hanya halaman detail yang punya tautan "Kembali ke …", dan halaman publik tidak punya sama sekali.

**Perubahan:**

- `frontend/src/components/BackButton.vue` (baru): tombol teks berikon panah. Mundur lewat riwayat vue-router bila halaman sebelumnya masih di area yang sama (aplikasi atau publik); bila tidak ada riwayat yang cocok, halaman detail ke daftar induknya (`meta.menu`, hanya bila peran boleh membukanya), lainnya ke Beranda atau beranda publik. Varian `tone="nav"` untuk kepala biru dan `compact` (ikon saja di bawah 768px).
- `frontend/src/layouts/AppLayout.vue`: tombol Kembali di kiri judul bilah atas, kecuali di Beranda dan Pengajuan saya.
- `frontend/src/layouts/PublicLayout.vue`: tombol Kembali di antara logo dan judul halaman publik.
- Tujuh halaman detail (`OrientationDetailView`, `ProposalDetailView`, `SchoolDetailView`, `ParticipantDetailView`, `ApplicationDetailView`, `RequestDetailView`, `ApplicantDetailView`): tautan "Kembali ke …" di atas isi dihapus karena sudah digantikan tombol di bilah atas. Tombol di keadaan data tidak ditemukan tetap ada.
- `docs/DESIGN.md` bagian 5: aturan tombol Kembali di bilah atas dan kepala publik.

**Verifikasi:** frontend eslint bersih, `npx vitest run` 16 lulus, `npm run build` berhasil. Playwright pada dev di 1280px dan 375px: Lupa kata sandi lalu Kembali ke `/masuk`; dibuka langsung lalu Kembali ke `/`; Beranda HRD tanpa tombol; detail seleksi lalu Kembali ke `/seleksi`; `/peserta/1` dibuka langsung lalu Kembali ke `/peserta`; `/pendaftaran/1` oleh HRD lalu Kembali ke `/beranda` (bukan Tanpa akses); halaman tidak melebar ke samping.

**Catatan:** beranda publik dan detail lowongan (layout situs) tidak diberi tombol ini karena sudah punya navigasi header dan tautan "Semua lowongan". Di HP judul bilah atas lebih cepat terpotong karena berbagi tempat dengan tombol.

## 2026-11-02: Langsung masuk setelah membuat kata sandi

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna mencoba alur akun siswa: setelah membuat kata sandi lewat tautan email, halaman berpindah ke form masuk kosong dan email serta kata sandi harus diketik ulang. Pengguna minta langsung diarahkan masuk.

**Perubahan:**

- `backend/src/modules/auth/auth.service.js`: `resetPassword` menerima `meta` dan, bila akun aktif dan sudah disetujui, mencatat waktu login lalu membuka sesi baru dalam transaksi yang sama. Akun nonaktif atau akun sekolah yang menunggu persetujuan tetap tanpa sesi (hasil `null`).
- `backend/src/modules/auth/auth.controller.js`: `POST /auth/reset-password` mengirim sesi seperti login (access token, profil, cookie refresh) bila tersedia; bila tidak, respons lama.
- `backend/tests/auth.test.js`: reset yang berhasil memberi access token dan cookie refresh yang bisa dipakai; tes baru untuk akun sekolah yang menunggu persetujuan (tanpa sesi).
- `frontend/src/stores/auth.js`: aksi `resetPassword` yang memasang sesi bila backend mengirimkannya.
- `frontend/src/views/public/ResetPasswordView.vue`: setelah simpan, pengguna masuk dan diarahkan ke beranda aplikasi (siswa ke Pengajuan saya) dengan toast "Kata sandi tersimpan. Anda sudah masuk."; tanpa sesi tetap ke halaman masuk.
- `docs/api.md`, `docs/instruksi-alur-pengeerjaan.md` bagian 4: respons dan alur baru.

**Verifikasi:** backend `npx vitest run`: 153 lulus, 0 gagal. Frontend: eslint bersih, `npx vitest run` 16 lulus, `npm run build` berhasil. Playwright pada dev (pkl_db): token reset untuk akun siswa demo hendra.gunawan@mhs.test, simpan kata sandi, langsung di `/pengajuan-saya` dengan toast, dan tetap masuk setelah halaman dimuat ulang.

**Catatan:** berlaku juga untuk HRD, Divisi, Admin, dan sekolah yang memakai "Lupa kata sandi?". Kata sandi akun demo hendra.gunawan@mhs.test di pkl_db sekarang `sandi-uji-alur-1`.

## 2026-11-02: Akun siswa opsional dan halaman Pengajuan saya

**Ruang lingkup:** backend | frontend | docs

**Alasan:** pengguna bertanya cara memberi informasi login kepada pendaftar dari publik, lalu memilih gabungan dua opsi: tautan cek status lewat email tetap ada tanpa login, ditambah akun siswa opsional dengan tautan "Buat kata sandi". Kata sandi tidak pernah tampil di modal atau dikirim lewat email. Satu akun per email, dan pendaftaran ulang dengan email yang sama ditautkan ke akun itu.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261102035327_akun_siswa/`: peran `siswa` di enum `role`, kolom `application_students.user_id` (FK ke `users`, `ON DELETE SET NULL`, berindeks).
- `backend/src/modules/applications/applications.service.js`: `linkStudentAccount` membuat atau menautkan akun siswa per email untuk setiap siswa dalam pengajuan, setelah email bukti dan tautan status. Akun baru memakai hash kata sandi acak dan menerima tautan Buat kata sandi lewat `sendPasswordLink`. Email milik akun peran lain tidak ditautkan. `createByStudent` mengembalikan `akun` (`baru`/`ada`/`null`).
- `backend/src/modules/applications/applications.repository.js`: `linkStudentUser`.
- `backend/src/modules/notifications/templates/akun-siswa.txt`: email Buat kata sandi akun siswa.
- `backend/src/modules/student-portal/` (baru): `GET /my/applications` dan `POST /my/applications/:id/data-link` khusus peran siswa, dibatasi ke pengajuan milik akun. Tidak memuat NISN, catatan interviewer, data diri, atau dokumen; tautan Zoom hanya selama interview berstatus dijadwalkan. Dipasang di `backend/src/routes.js`.
- `backend/src/modules/users/users.schema.js`, `users.service.js`: filter daftar pengguna menerima `siswa`; peran siswa tidak bisa dibuat dari Kelola pengguna dan peran akun siswa tidak bisa diubah.
- `backend/src/modules/auth/auth.service.js`: daftar ganti akun superadmin hanya memuat siswa yang sudah membuat kata sandi (email terverifikasi).
- `backend/scripts/backfill-akun-siswa.js` (baru): menautkan pendaftar lama ke akun siswa, tanpa email kecuali `--kirim-undangan`.
- `backend/prisma/seed-demo.js`: akun siswa Bima Satria Wicaksono dan Keisha Amelia diberi kata sandi `SEED_DEV_PASSWORD`.
- `backend/tests/student-portal.test.js` (baru, 8 test); `applications.test.js`, `openapi.test.js`, `role-switch.test.js` disesuaikan.
- `frontend/src/views/siswa/MyApplicationsView.vue` (baru): halaman Pengajuan saya. Setiap pengajuan tampil sebagai kartu berisi jejak tahap seleksi, jadwal interview dengan tombol Zoom, bagian Peserta PKL dengan jejak tahap peserta, dan tombol kirim ulang tautan form data diri.
- `frontend/src/router/index.js`, `frontend/src/lib/navigation.js`, `frontend/src/lib/status.js`, `frontend/src/api/my.js`: route `/pengajuan-saya` (Beranda siswa dialihkan ke sini), menu siswa (Pengajuan saya, Lowongan PKL), label peran Siswa.
- `frontend/src/views/public/StudentApplyView.vue`: layar sukses menjelaskan akun baru atau akun yang sudah ada, dengan tombol Kirim ulang email lewat lupa kata sandi; info akun tidak ikut tercetak. Nama dan email terisi otomatis bila siswa sudah masuk.
- `frontend/src/views/public/LoginView.vue`, `ApplicationStatusView.vue`: teks masuk menyebut siswa, tautan minta kata sandi, dan ajakan masuk dari halaman status.
- `frontend/src/components/RoleSwitcher.vue`: grup Siswa.
- `docs/instruksi-alur-pengeerjaan.md`: bagian 4 (peran siswa dan aturan akun), 5.4 (`user_id`), 9 (email Buat kata sandi), 11 (endpoint akun siswa), A12. `docs/api.md`: bagian Akun siswa. `docs/openapi.json` dibangkitkan ulang.

**Verifikasi:** backend `npm run lint` bersih, `npm test` 152 lulus, 0 gagal; frontend `npm run lint` bersih, `vitest` 16 lulus, `npm run build` berhasil. Uji klik Playwright 17 cek lulus tanpa error halaman: siswa diarahkan ke Pengajuan saya, menu hanya dua item, halaman staf ditolak, bagian Peserta PKL dan kirim ulang tautan bekerja, tanpa gulir horizontal di 390px, layar sukses akun baru dan kirim ulang email, info akun tidak tercetak, grup Siswa di Ganti akun hanya berisi siswa aktif.

**Catatan:** migration `akun_siswa` dan `backfill-akun-siswa.js` sudah dijalankan di `pkl_db` (22 akun dibuat tanpa email). Di server lain, jalankan `prisma migrate deploy` lalu skrip backfill sekali. Siswa yang belum membuat kata sandi tetap bisa memakai tautan cek status di email.

## 2026-11-02: Foto asli perusahaan dipasang di beranda publik

**Ruang lingkup:** frontend

**Alasan:** pengguna menyimpan foto perusahaan di `/home/ferry/Pictures` dan meminta dipasang langsung sebagai latar section beranda publik. Pengguna menegaskan semua foto adalah aset perusahaan dan aman dipublikasikan.

**Perubahan:**

- `frontend/public/foto/` (baru, 6 berkas, total sekitar 460 KB): salinan foto dari Pictures, diperkecil ke lebar maksimum 1600px, JPEG kualitas 72 progresif, tanpa metadata. `mesin-cnc.jpg` (dari DTECH-MESIN-CNC-EDITED.jpg, 461 KB menjadi 122 KB), `siswa-akademi.jpg`, `demo-mesin.jpg`, `kunjungan-workshop.jpg`, `hangar-pesawat.jpg`, `kunjungan-lab.jpg`. Berkas asli di Pictures tidak diubah.
- `frontend/src/views/public/PublicHomeView.vue`: hero mesin CNC, lowongan foto siswa, divisi dan tanya jawab peragaan mesin, alur tim berhelm, ketentuan hangar pesawat, dua jalur kunjungan ruang komputer.
- `frontend/src/components/SectionPhoto.vue`: transparansi foto di section terang dinaikkan menjadi 22% (`dasar`) dan 20% (`permukaan`) supaya foto lebih terlihat.

**Verifikasi:** lint bersih, build berhasil (foto ikut tersalin ke `dist/foto`). Kontras 18 teks di atas latar section: dengan foto asli terendah 5,47:1, dengan gambar uji garis hitam-putih terburuk 5,38:1, di mode terang dan gelap. Tangkapan layar halaman penuh mode terang diperiksa.

**Catatan:** dua foto dari percakapan (siswa di mesin Supermill dan desain CAD) tidak ada di Pictures, jadi tidak dipakai.

## 2026-11-02: Foto perusahaan sebagai latar transparan section beranda publik

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna meminta foto perusahaan (mesin CNC, operator CNC, desain CAD, kunjungan workshop, hangar pesawat) dipakai sebagai latar transparan setiap section beranda publik supaya tidak terlihat kosong dan lebih menarik. Foto dikirim di percakapan dan tidak tersimpan sebagai berkas, jadi pengguna menyimpannya sendiri ke `frontend/public/foto/`.

**Perubahan:**

- `frontend/src/components/SectionPhoto.vue` (baru): lapisan foto `background-image` transparan (16% di latar `dasar`, 14% di `permukaan`; di hero `nav` 40% hitam-putih dibaurkan `mix-blend-luminosity`) dengan gradasi warna latar section dari sudut kiri atas tempat judul. Bila berkas belum ada, tidak tampil apa pun.
- `frontend/src/views/public/PublicHomeView.vue`: setiap section `relative isolate` dengan `SectionPhoto`: hero `operator-cnc.jpg`, lowongan `mesin-cnc.jpg`, divisi `desain-cad.jpg`, alur `kunjungan-workshop.jpg`, ketentuan `hangar-pesawat.jpg`, jalur `desain-cad.jpg`, tanya jawab `mesin-cnc.jpg`.
- `frontend/public/foto/.gitkeep`: folder tujuan foto.
- `docs/DESIGN.md` bagian 11: foto asli perusahaan boleh dipakai sebagai latar transparan beranda publik (menggantikan aturan tanpa foto).

**Verifikasi:** lint bersih, build berhasil. Uji keterbacaan dengan gambar garis hitam-putih sebagai foto terburuk (disisipkan lewat browser uji, tidak masuk repo): 18 teks yang langsung di atas latar section (judul, paragraf, label filter) kontras terendah 5,38:1 di mode terang dan gelap. Tangkapan layar memperlihatkan foto di sisi kanan dan bawah section, memudar ke arah judul.

**Catatan:** foto asli belum diperiksa karena berkasnya belum ada; setelah disimpan perlu dilihat ulang (komposisi dan ukuran berkas). Foto yang memuat orang sebaiknya dipastikan izinnya sebelum dipublikasikan.

## 2026-11-02: Nama PT DTech Inovasi Indonesia, lokasi PKL, dan bukti pendaftaran yang bisa dicetak

**Ruang lingkup:** frontend | backend | docs

**Alasan:** pengguna menetapkan nama perusahaan PT DTech Inovasi Indonesia (bukan DTech Engineering) dan meminta fitur yang berguna dari portal rekrutmen perusahaan (rekrutmen.naladinamika.com). Cek status tetap lewat login (sekolah dan halaman admin), bukan halaman publik.

**Perubahan:**

- `backend/src/config/settings-definitions.js`: `company_profile` bawaan PT DTech Inovasi Indonesia, alamat Jl Nusantara 18 Canden, Salatiga 50742 (dari portal rekrutmen perusahaan), kota Salatiga, field baru `mapsUrl` (opsional, https). Nilai di `pkl_db` yang masih placeholder atau DTech Engineering ikut diperbarui.
- `backend/src/modules/public/*`: endpoint `GET /public/company` (nama, alamat, kota, tautan peta; tanpa penanda tangan). Test di `tests/requests.test.js`, daftar endpoint publik di `tests/openapi.test.js`, `docs/openapi.json` (109 operasi).
- `frontend/src/stores/company.js` (baru), `api/public.js`, `App.vue`: identitas perusahaan dimuat sekali dari API dengan nilai awal.
- `frontend/src/layouts/SiteLayout.vue`, `PublicLayout.vue`, `components/SidebarNav.vue`, `views/public/PublicHomeView.vue`: nama perusahaan dari store; footer menampilkan alamat dengan tautan Google Maps. `components/CompanyLogo.vue` (logo DTech Engineering, belum pernah di-commit) dihapus.
- `frontend/src/components/QuotaCard.vue`: ringkasan pekerjaan divisi (dua baris) di kartu lowongan.
- `frontend/src/views/public/QuotaDetailView.vue`: blok Lokasi PKL dengan tombol Buka di Google Maps.
- `frontend/src/views/public/StudentApplyView.vue`: setelah daftar mandiri, kartu bukti pendaftaran (nomor registrasi, nama, sekolah, penempatan, periode, email, waktu daftar) dengan tombol Cetak atau simpan PDF; saat dicetak header dan tombol disembunyikan (`print:hidden`). Tautan ke lowongan diarahkan ke beranda publik.

**Verifikasi:** lint backend dan frontend bersih. `npx vitest run` untuk requests dan openapi lulus. Playwright 11/11: tanpa sisa DTech Engineering, nama di hero, header, footer, halaman Masuk, dan sidebar, alamat footer bertautan Google Maps, ringkasan divisi di kartu, blok Lokasi PKL di detail, bukti pendaftaran berisi data lengkap (respons pendaftaran disimulasikan di browser supaya tidak membuat data), tampilan cetak tanpa header dan tombol; tanpa error JavaScript.

**Catatan:** penanda tangan surat masih placeholder di `settings.company_profile`.

## 2026-11-02: Beranda publik per layar, header bersembunyi, gulir halus; contoh ENERGY 2 di Beranda HRD

**Ruang lingkup:** frontend

**Alasan:** permintaan pengguna untuk beranda publik: setiap section memakan satu layar (sebelumnya section terpotong dan section lain ikut terlihat), header bersembunyi saat digulir ke bawah dan muncul saat digulir ke atas, serta perpindahan section dari header yang bergulir rapi, bukan melompat seperti pindah halaman. Pengguna juga menyetujui rekomendasi untuk mencoba ENERGY 2 di satu halaman aplikasi internal.

**Perubahan:**

- `frontend/src/views/public/PublicHomeView.vue`: section setinggi layar (`min-h-dvh`, hero dikurangi tinggi header) dengan isi di tengah; kelas `snap-sections` dipasang di `<html>` selama halaman terbuka; tautan jangkar di hero dan jalur menjadi `RouterLink`; tombol lowongan per divisi bergulir halus.
- `frontend/src/assets/main.css`: `scroll-snap-type: y proximity` untuk `html.snap-sections` mulai 1024px.
- `frontend/src/router/index.js`: tautan section di halaman yang sama bergulir halus (`behavior: 'smooth'`) ke awal section, langsung bila pengguna memilih kurangi gerak; pindah halaman tetap langsung ke atas.
- `frontend/src/layouts/SiteLayout.vue`: header bersembunyi saat gulir turun dan muncul saat gulir naik (tetap tampil di dekat puncak, saat menu HP terbuka, atau saat fokus keyboard di header; arah roda mouse dipakai supaya penempelan section tidak menyembunyikannya lagi); menu header menandai section yang sedang dilihat (`IntersectionObserver`, `aria-current="location"`, garis bawah `aksen-nav`).
- `frontend/src/views/HomeView.vue`: contoh ENERGY 2 untuk HRD dan admin: pita berlatar nav berisi tanggal, sapaan, kalimat ringkasan antrean, dan empat angka dari `/dashboard/summary` (kursi tersisa, pelamar perlu diproses, peserta aktif, dokumen menunggu verifikasi) yang menaut ke daftar tersaring; 2×2 di HP, 4 kolom di layar lebar. Divisi dan Sekolah tidak berubah.

**Verifikasi:** `npm run lint` bersih, `npm test --workspace=frontend` 16 lulus, `npm run build` berhasil. Playwright 11/11: setiap section setinggi layar di 1440 dan 390px, tanpa overflow, header hilang saat gulir turun dan muncul saat gulir naik di kedua lebar, klik Ketentuan bergulir bertahap sampai tepat di awal section, menu menandai section aktif, klik ke section di atas mendarat tepat, mode kurangi gerak melompat langsung, halaman lain tanpa kelas penempelan; tanpa error JavaScript. Tangkapan layar beranda publik dan Beranda HRD (1440 dan 390px) diperiksa.

**Catatan:** ENERGY 2 di Beranda HRD adalah contoh untuk dinilai pengguna; DESIGN.md belum diubah dan halaman lain tetap ENERGY 1 sampai disetujui.

## 2026-11-02: Pola halaman daftar seragam, tab status dengan jumlah, simetri halaman publik

**Ruang lingkup:** frontend | backend | docs

**Alasan:** permintaan pengguna: memeriksa semua halaman karena sebagian terlihat biasa, tidak menarik, dan tidak simetris. Audit tangkapan layar menemukan bilah filter yang berbeda-beda (sebagian di kartu, sebagian tidak), tombol aksi utama yang berpindah posisi, status yang hanya bisa dipilih lewat dropdown tanpa gambaran jumlah, kartu formulir publik yang rata kiri di kolom yang lebih lebar, sidebar HRD 14 menu tanpa pengelompokan, dan filter yang memenuhi layar HP sebelum data terlihat.

**Perubahan:**

- `frontend/src/components/PageIntro.vue`, `StatusTabs.vue` (baru): kalimat pengantar dengan aksi utama di kanan; tab status dengan jumlah (`aria-pressed`, bisa digeser di HP, opsi tanpa tab Semua).
- Halaman daftar Kebutuhan, Seleksi, Master Data, Surat, Sekolah, Proposal MOU, Pengguna, Notifikasi, Audit log, Pembekalan, Perpanjangan, dan Pendaftaran (sekolah): `PageIntro`, lalu satu kartu berisi tab status, filter, tabel, dan paginasi. Dropdown status diganti tab di Kebutuhan, Seleksi, Master Data, Surat, Proposal, Pembekalan, dan Perpanjangan. Pengajuan tanpa nomor ditulis "Belum bernomor".
- `frontend/src/views/seleksi/ApplicantsView.vue`, `peserta/ParticipantsView.vue`, `audit/AuditLogView.vue`: di bawah 768px filter dilipat di balik tombol "Filter dan cari" dengan jumlah filter aktif.
- `frontend/src/lib/navigation.js`, `components/SidebarNav.vue`: menu dikelompokkan (Rekrutmen, Peserta, Mitra sekolah, Pengaturan) bila lebih dari enam.
- `frontend/src/layouts/PublicLayout.vue`, `router/index.js`: `meta.width` (`sm`, `md`) sehingga kepala dan isi halaman formulir publik sama lebar dan ditengahkan. `views/public/LoginView.vue`: tautan ke lowongan di beranda publik.
- `frontend/eslint.config.js`: aturan `vue/no-undef-components` (menangkap komponen yang dipakai tanpa diimpor).
- `backend/src/utils/status-counts.js` (baru) dan service daftar kebutuhan, pelamar, peserta, surat, serta proposal MOU: `meta.statusCounts` dengan filter dan scoping yang sama kecuali status. `backend/tests/requests.test.js`: test scoping Divisi dan pengabaian filter status pada jumlah.
- `docs/DESIGN.md` bagian 5: pola halaman daftar, pengelompokan sidebar, lebar halaman publik. `docs/api.md`: `meta.statusCounts`.

**Verifikasi:** `npm run lint` bersih (dengan aturan baru), `npm test --workspace=frontend` 16 lulus, `npm test --workspace=backend` 142 lulus, `npm run build` berhasil. Playwright di `pkl_db`: tab status di lima halaman memfilter dengan jumlah lencana sama dengan baris yang tampil dan URL diperbarui; tab Pembekalan dan Perpanjangan; sidebar berkelompok; tujuh halaman daftar tanpa overflow di 390px; lipatan filter di tiga halaman (terlipat di HP, terbuka saat ditekan, selalu tampil di desktop); tanpa error JavaScript. Tangkapan layar semua halaman yang berubah dan halaman publik diperiksa.

**Catatan:** pemeriksaan tangkapan layar pertama menemukan `PageIntro` tidak tampil di Notifikasi karena import tertinggal; diperbaiki dan dicegah lewat aturan lint baru. Warna, huruf, dan dial ENERGY aplikasi internal tidak diubah.

## 2026-11-02: Logo DTech Engineering

**Ruang lingkup:** frontend | docs

**Alasan:** pengguna meminta logo perusahaan DTech Engineering ("Value | Idea | Innovation") dibuat langsung dari gambar yang dikirim di percakapan.

**Perubahan:**

- `frontend/src/components/CompanyLogo.vue` (baru): logo digambar ulang secara geometris (huruf tinggi 100 unit, batang 20, kedua G biru `#009FE3`, rasio lebar 14,3 mendekati gambar sumber), tagline opsional. Gambar sumber kecil (tulisan sekitar 325×22 piksel) dan tidak tersimpan sebagai berkas, jadi bentuk huruf adalah perkiraan.
- `frontend/src/layouts/SiteLayout.vue`: logo dengan tagline di footer beranda publik.
- `frontend/src/layouts/PublicLayout.vue`: logo kecil di samping logo E-PKL di header halaman Masuk dan formulir publik.

**Verifikasi:** lint bersih, build berhasil. Tangkapan layar footer (1440px) dan header halaman Masuk (1440px dan 390px) diperiksa; logo terlihat, tanpa overflow di HP, tanpa error JavaScript.

**Catatan:** header situs dan sidebar tetap memakai teks "DTech Engineering" karena pada tinggi 12px logo menjadi lebih lebar dari logo E-PKL di atasnya. Bila berkas SVG asli tersedia, isi `CompanyLogo.vue` cukup diganti.

## 2026-11-02: Logo E-PKL dan nama perusahaan DTech Engineering

**Ruang lingkup:** frontend | backend | docs

**Alasan:** pengguna memberikan desain logo E-PKL (huruf putih, P biru dengan lengan bawah terpisah, tagline "Praktik | Kerja | Lapangan") dan nama perusahaan DTech Engineering untuk menggantikan placeholder.

**Perubahan:**

- `frontend/src/components/BrandLogo.vue` (baru): logo digambar ulang sebagai SVG dari gambar pemilik (geometri diukur dari piksel: tinggi huruf 192 unit, batang 38, mangkok P berjari-jari 57,5). Untuk latar nav: huruf putih, P `#009FE3`, tagline opsional.
- `frontend/public/favicon.svg` (baru), `frontend/index.html`: ikon tab dari huruf P logo di atas `#0E1C26`, menggantikan ikon kosong.
- `frontend/src/layouts/SiteLayout.vue` (header dan footer dengan tagline), `PublicLayout.vue`, `components/SidebarNav.vue` (sidebar dan laci HP): logo dan tulisan DTech Engineering. `views/public/PublicHomeView.vue`: judul hero "Praktik Kerja Lapangan di DTech Engineering".
- `backend/src/config/settings-definitions.js`: nama bawaan `company_profile` (kop surat PDF) menjadi DTech Engineering; nilai di `pkl_db` yang masih placeholder ikut diperbarui. Alamat, kota, dan penanda tangan tetap placeholder.
- `docs/DESIGN.md` bagian 11: keputusan logo dan nama perusahaan. `docs/mockup/beranda-publik.html`: placeholder nama diganti.

**Verifikasi:** render SVG dibandingkan dengan gambar asli pada ukuran sama: 1,1% piksel berbeda, semuanya tepi anti-aliasing selebar 1 piksel. Playwright 8/8 lulus: favicon tersedia dan terpasang, logo di header situs, sidebar, dan laci HP, hero memakai nama perusahaan, tanpa placeholder nama di beranda, tanpa overflow di 390px, tanpa error JavaScript. Tangkapan layar header, footer, halaman Masuk, sidebar, dan HP diperiksa. `npm test --workspace=backend` 141 lulus, `npm test --workspace=frontend` 16 lulus, lint bersih, build berhasil.

**Catatan:** logo perusahaan DTech Engineering ("Value | Idea | Innovation") belum dipasang karena berkas aslinya belum ada di repo; tulisan DTech Engineering masih berupa teks.

## 2026-11-02: Beranda publik, detail lowongan, dan isian divisi di Referensi (frontend)

**Ruang lingkup:** frontend | docs

**Alasan:** melanjutkan mockup beranda publik yang disetujui pengguna menjadi halaman aplikasi: `/` sebagai sistem informasi lowongan PKL tanpa login, detail lowongan yang bisa dibagikan, dan isian deskripsi divisi serta kegiatan workshop untuk HRD.

**Perubahan:**

- `frontend/src/views/public/PublicHomeView.vue`: beranda publik sesuai mockup dengan data asli: hero dengan kalimat ringkasan dan panel "Segera ditutup", lowongan dengan filter divisi/jurusan/pencarian, tab divisi dari `GET /public/divisions` (dibuka lebih dulu divisi yang punya lowongan, tombol panah/Home/End), alur Jejak Tahap, ketentuan, dua jalur pendaftaran, dan tanya jawab. Keadaan memuat, gagal dengan Coba lagi, dan kosong di setiap bagian data. Menggulir ulang ke bagian tujuan (#alur dan lainnya) setelah data dimuat.
- `frontend/src/views/public/QuotaDetailView.vue` (baru), route `/lowongan/:id`: ringkasan kursi, jurusan, periode, persyaratan, tentang penempatan (deskripsi divisi dan kegiatan workshop), kartu Cara mendaftar, tombol Salin tautan, dan keadaan lowongan tidak ditemukan.
- `frontend/src/layouts/SiteLayout.vue` (baru): header menempel (merek, tautan bagian, tema, Daftar akun sekolah, Masuk atau Buka E-PKL bila sudah masuk), menu HP dengan Escape, tautan lewati, dan footer.
- `frontend/src/components/QuotaCard.vue`, `SeatMeter.vue`, `frontend/src/lib/public-quota.js` (+ test): kartu lowongan, meter kursi, dan hitungan sisa hari.
- `frontend/src/router/index.js`, `frontend/src/App.vue`: route `/` (`beranda-publik`, layout `public-home` memakai `SiteLayout`) dan `/lowongan/:id`; beranda aplikasi di `/beranda`; pengguna yang sudah masuk diarahkan dari `/` ke `/beranda`; `scrollBehavior` untuk tautan bagian dengan offset header.
- `frontend/src/views/admin/ReferencesView.vue`: isian deskripsi divisi dan kegiatan workshop (satu per baris) di dialog, ringkasannya tampil di daftar.
- `frontend/src/layouts/PublicLayout.vue`: merek menjadi tautan ke beranda publik.
- `frontend/src/api/public.js`: `listPublicDivisions`. `frontend/src/assets/main.css`: token `nav-lembut`, `nav-panel`, `nav-sorot`.
- `docs/warna.md`: token baru dan hasil kontrasnya; `aksen-nav` boleh di atas `nav-panel`. `docs/DESIGN.md` bagian 5: struktur beranda publik dan detail lowongan. `README.md`: route publik.

**Verifikasi:** `npm run lint` bersih, `npm test --workspace=frontend` 16 lulus, `npm run build` berhasil. Klik-tembus Playwright di `pkl_db` 31/31 lulus: beranda tamu dengan data API dan tanpa label contoh, filter dan keadaan kosong, tab divisi dengan klik dan panah, tombol lowongan per divisi, tema, detail lowongan (kegiatan, judul tab, Salin tautan), tamu yang menekan Daftarkan siswa diarahkan ke Masuk, merek di halaman Masuk kembali ke beranda, tautan bagian dari detail mendarat tepat di bawah header, lowongan tidak ada, HP 390px tanpa overflow dengan target sentuh 44px dan menu yang ditutup Escape, akun sekolah diarahkan dari `/` ke `/beranda` dan membuka modal pendaftaran dengan kuota terpilih dari detail, HRD melihat dan mengubah kegiatan di Referensi. Tangkapan layar desktop, gelap, dan HP diperiksa.

**Catatan:** sesi Claude lain (`e-pkl-aa`) sempat mengubah `App.vue` dan `router/index.js` (route `/` publik, `/beranda`) dan membuat `PublicHomeView.vue` dengan data kuota dan divisi karangan. Perubahan routing dipertahankan dan dilanjutkan; isi `PublicHomeView.vue` diganti dengan implementasi yang memakai API. Salinan berkas asli sesi itu disimpan di scratchpad sesi ini, tidak di repo. Nama perusahaan masih `[NAMA PERUSAHAAN]` sampai dikonfirmasi client. `docs/mockup/beranda-publik.html` tetap sebagai rujukan desain.

## 2026-11-02: Data divisi untuk beranda publik (backend)

**Ruang lingkup:** backend | docs

**Alasan:** mockup beranda publik (`docs/mockup/beranda-publik.html`) disetujui pengguna. Bagian "Divisi dan kegiatan PKL" butuh data yang belum ada di sistem: deskripsi divisi, kegiatan per workshop, dan endpoint publik daftar divisi.

**Perubahan:**

- `backend/prisma/schema.prisma`, migration `20261102022237_profil_divisi_publik`: kolom `divisions.deskripsi` dan `workshops.kegiatan` (teks, nullable; kegiatan satu per baris).
- `backend/src/modules/references/*`: `POST/PATCH /divisions` menerima `deskripsi` (maks. 500), `POST/PATCH /workshops` menerima `kegiatan` (maks. 1000); string kosong menjadi null. Daftar divisi menyertakan `kegiatan` workshop. `findPublicDivisions` menghitung kuota dibuka per divisi.
- `backend/src/modules/public/*`: endpoint baru `GET /public/divisions` (rate limit publik): divisi dan workshop aktif, deskripsi, kegiatan sebagai array, dan `kuotaDibuka`, tanpa data internal.
- `backend/prisma/seed.js`, `seed-demo.js`: deskripsi dan kegiatan contoh untuk divisi sampel dan Logistik, hanya diisi bila kolomnya masih kosong.
- `backend/tests/requests.test.js`, `schools-references.test.js`, `openapi.test.js`: test endpoint publik divisi (hanya yang aktif, kegiatan per baris, hitungan kuota, tanpa data internal), simpan dan kosongkan deskripsi/kegiatan, batas panjang, dan daftar endpoint publik.
- `docs/api.md`, `docs/openapi.json` (108 operasi): endpoint dan field baru.

**Verifikasi:** `prisma migrate dev` menerapkan migration ke `pkl_db`. `npm test --workspace=backend`: 141 lulus (18 berkas). `npm run lint` backend bersih. Seed dijalankan ulang di `pkl_db`; `GET /public/divisions` mengembalikan 4 divisi dengan deskripsi dan 3 kegiatan per workshop.

**Catatan:** frontend beranda publik belum dikerjakan di sesi ini karena sesi Claude lain sedang mengubah `App.vue` dan `router/index.js` untuk fitur yang sama (route `/` publik, beranda aplikasi pindah ke `/beranda`, berkas `PublicHomeView.vue` yang diimpor belum ada). Isian deskripsi dan kegiatan di halaman Referensi juga belum dibuat.

## 2026-11-02: Beranda publik lowongan PKL terhubung ke route aplikasi

**Ruang lingkup:** frontend | docs

**Alasan:** mockup HTML `docs/mockup/beranda-publik.html` belum dipakai dalam route aplikasi; halaman publik ingin muncul di root bersama semua bagian interaktif yang menunjang pendaftaran PKL (kuota, filter, divisi, alur, ketentuan, dan tema).

**Perubahan:**

- `frontend/src/views/public/PublicHomeView.vue` (baru): menambahkan halaman beranda publik lengkap yang mengikuti mockup, termasuk hero, panel `Segera ditutup`, filter kuota, daftar lowongan, tab divisi, alur pendaftaran dengan motif Jejak Tahap, ketentuan PKL, dua jalur pendaftaran, FAQ, dan tombol tema `Sistem/Terang/Gelap`.
- `frontend/src/router/index.js`: root `/` dipasang ke halaman beranda publik, sedangkan dashboard internal pindah ke `/beranda`; penanganan autentikasi membiarkan halaman publik tanpa shell.
- `frontend/src/App.vue`: halaman publik tanpa shell dirender langsung tanpa `PublicLayout` agar tata letak sesuai mockup.

**Verifikasi:** `npm run build --workspace=frontend` berhasil, dan CLI secara lokal menampilkan route `/` tanpa error render. `npm run lint --workspace=frontend` juga dijalankan untuk memeriksa konsistensi komponen dan template.

**Catatan:** bagian data divisi masih memakai contoh isi sesuai mockup; endpoint publik daftar divisi belum dibangun, sehingga seluruh label workshop dan rincian divisi mengikuti data lokal yang diterapkan di halaman.

## 2026-11-02: Mockup HTML beranda publik lowongan PKL

**Ruang lingkup:** docs

**Alasan:** permintaan pengguna: rancangan halaman tanpa login yang menjadi sistem informasi lowongan PKL (lowongan terbuka, divisi, kegiatan, dan informasi lain), dibuat dulu sebagai mockup HTML sebelum dibangun di aplikasi.

**Perubahan:**

- `docs/mockup/beranda-publik.html` (baru): mockup satu berkas dengan token warna.md dan huruf IBM Plex dari `node_modules`. Isinya hero berlatar `nav` dengan ringkasan kuota dan panel "Segera ditutup", daftar lowongan dengan filter divisi, jurusan, dan pencarian (meter kursi, periode, sisa hari pendaftaran, persyaratan, tautan Daftarkan siswa dan Daftar mandiri), tab divisi dan kegiatan per workshop, alur pendaftaran memakai motif Jejak Tahap, ketentuan PKL (jam kerja dan shift, dokumen, rekening dari dokumen workflow), dua jalur pendaftaran, tanya jawab, dan pilihan tema Sistem/Terang/Gelap. Data kuota diambil dari `GET /api/v1/public/quotas` bila dibuka lewat server dev, dengan cadangan data contoh. Deskripsi divisi dan kegiatan ditandai "Contoh isi"; nama perusahaan, alamat, dan kontak HRD berupa placeholder dalam kurung siku.

**Verifikasi:** dibuka lewat `http://localhost:5190/@fs/home/ferry/DTECH/E-PKL/docs/mockup/beranda-publik.html`. Klik-tembus Playwright 16/16 lulus: data dari API lokal, ringkasan hero, filter divisi, keadaan kosong dan Hapus filter, tab divisi dengan klik dan tombol panah, tautan divisi ke lowongan, tema gelap, semua tautan jangkar valid, di HP 390px tanpa overflow, menu dibuka dan ditutup dengan Escape, tombol minimal 44px, serta cadangan data contoh saat API mati. Tangkapan layar desktop terang, gelap, dan HP diperiksa. Pasangan warna baru di hero diuji kontras (teks 7,19:1 dan 5,41:1, penanda tenggat 5,48:1, meter 4,22:1 untuk elemen grafis).

**Catatan:** mockup belum terhubung ke route aplikasi. Bagian divisi butuh data yang belum ada di sistem (deskripsi divisi dan kegiatan workshop, serta endpoint publik daftar divisi).

## 2026-11-02: Tata letak memakai lebar penuh, detail dua kolom, beranda grid

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: memeriksa semua halaman karena beranda dan halaman lain menyisakan ruang kosong, lalu merapikan tampilannya. Pemeriksaan 38 tangkapan layar (semua peran, 1440px dan 390px) menemukan 12 halaman dibatasi `max-w-4xl` dan rata kiri, beranda berupa tumpukan panjang kartu, chip status berulang di beranda sekolah, dan label status DBIS yang bercampur di detail pembekalan.

**Perubahan:**

- `frontend/src/views/HomeView.vue`: antrean tersusun dua kolom mulai 1280px; kalimat pembuka menjumlahkan isi antrean HRD/Divisi; beranda sekolah menampilkan jumlah siswa per status (bukan chip berulang), tanggal pengajuan, dan kartu baru "Kuota yang sedang dibuka" dengan tautan Daftarkan siswa.
- `frontend/src/components/QueueCard.vue`: antrean kosong cukup satu baris kalimat; event `loaded` membawa total untuk ringkasan.
- `frontend/src/views/peserta/ParticipantDetailView.vue`, `seleksi/ApplicantDetailView.vue`, `admin/SchoolDetailView.vue`, `admin/ProposalDetailView.vue`, `pendaftaran/ApplicationDetailView.vue`: dua kolom mulai 1280px (isi utama dan kolom pendukung 24rem). Tabel label–nilai, header kartu Surat, dan kartu Hapus sekolah memakai container query supaya tidak berdesakan di kolom sempit. Detail peserta memakai `display: contents` di bawah 1280px agar urutan kartu tetap Tahap, Dokumen, Penempatan, Data diri, Surat, Riwayat.
- `frontend/src/views/kebutuhan/RequestDetailView.vue`, `pembekalan/OrientationDetailView.vue`, `perpanjangan/ExtensionsView.vue`, `admin/SchoolAccountsView.vue`: batas lebar dihapus. `admin/ReferencesView.vue`: Divisi dan Jurusan berdampingan mulai 1280px. `pembekalan/OrientationsView.vue`: daftar sesi dan info DBIS berdampingan.
- `frontend/src/views/pembekalan/OrientationDetailView.vue`: status per peserta diberi label (Kehadiran, Akun DBIS, Status peserta).
- `frontend/src/components/SchoolForm.vue`: kolom ganda berdasarkan lebar formulir (`@container`), bukan lebar layar.
- `docs/DESIGN.md` bagian 4 dan 5: aturan lebar penuh, detail dua kolom, container query, dan beranda grid.

**Verifikasi:** `npm run lint` bersih, `npm test --workspace=frontend` 13 lulus, `npm run build` berhasil. Tangkapan layar ulang semua halaman di `pkl_db` (superadmin beralih ke HRD, Divisi, Sekolah): tanpa overflow horizontal dan tanpa error JavaScript. Detail peserta diperiksa di 1440, 1024, dan 390px (urutan kartu di 1024 dan 390 sama dengan sebelum perubahan), beranda di mode gelap. Kalimat pembuka beranda HRD terbaca "Ada 16 hal yang perlu Anda tangani di 10 antrean di bawah."

**Catatan:** warna, huruf, dan komponen tidak diubah; semuanya tetap mengikuti DESIGN.md dan warna.md. Sidebar yang tampak terpotong di tangkapan layar halaman penuh hanya efek pengambilan gambar; di browser sidebar `fixed`.

## 2026-11-02: Tombol Ganti akun di bilah atas untuk superadmin

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: strip Mode demo di bawah judul setiap halaman diganti satu tombol di dekat menu pengguna (pojok kanan atas), dengan dropdown yang hanya menampilkan nama akun tanpa email.

**Perubahan:**

- `frontend/src/components/RoleSwitcher.vue`: ditulis ulang menjadi tombol **Ganti akun** (ikon Carbon `user--multiple`; di HP hanya ikon, 44×44px) dengan panel dropdown seperti menu pengguna (tutup dengan klik di luar atau Escape, fokus kembali ke tombol). Isinya nama akun superadmin di atas, lalu akun per peran (Admin, HRD, Divisi, Sekolah) tanpa email; akun yang dipakai ditandai centang dan `aria-current`. Daftar dimuat saat panel pertama kali dibuka dan bisa digulir. Selama memakai akun lain, tombol berlatar `info-latar` sebagai pengganti penanda strip lama.
- `frontend/src/layouts/AppLayout.vue`: tombol diletakkan di bilah atas sebelum menu pengguna; strip di bawah header dihapus.
- `README.md`: cara pakai Ganti akun.

**Verifikasi:** `npm run lint` bersih, `npm test --workspace=frontend` 13 lulus, `npm run build` berhasil. Klik-tembus Playwright dengan `superadmin@epkl.test` di `pkl_db`: 15/15 lulus setelah perbaikan. Yang diuji: tombol di bilah atas tepat di kiri menu pengguna, strip lama hilang, dropdown 10 nama tanpa email dikelompokkan per peran, penanda akun aktif, Escape dan fokus, beralih ke akun Divisi (menu berubah, tombol berwarna info, bertahan setelah muat ulang), kembali ke superadmin. Di HP 390px: tombol 44×44, panel di dalam layar, tanpa overflow, mode gelap diperiksa dari tangkapan layar.

**Catatan:** klik-tembus pertama menemukan tombol di HP hanya 36px lebarnya; diperbaiki dengan `min-w-11`.

## 2026-11-02: Formulir tambah/ubah tampil sebagai modal

**Ruang lingkup:** frontend | docs

**Alasan:** permintaan pengguna: formulir CRUD tidak lagi membuka halaman baru, tetapi tampil sebagai modal. Disepakati: modal lebar di desktop dan layar penuh di HP, DESIGN.md diperbarui, halaman detail tetap halaman, formulir publik (daftar mandiri, data diri) tetap halaman.

**Perubahan:**

- `frontend/src/components/BaseDialog.vue`: `size="lg"` (768px, layar penuh di bawah 768px), judul dan footer tetap dengan isi yang digulir, slot `footer`, dan prop `dirty`: Escape atau tombol tutup pada formulir yang sudah diisi memunculkan baris konfirmasi "Lanjut mengisi / Tutup tanpa menyimpan". `requestClose()` diekspos untuk tombol Batal.
- `frontend/src/views/kebutuhan/RequestFormDialog.vue` (dari `RequestFormView.vue`): ajukan dan ubah kebutuhan di modal. Draft yang tersimpan tetapi gagal diajukan tetap memicu muat ulang daftar.
- `frontend/src/views/pendaftaran/ApplicationFormDialog.vue` (dari `ApplicationFormView.vue`): daftarkan siswa di modal, jumlah siswa di footer, kuota bisa dipilihkan dari portal.
- `frontend/src/views/admin/SchoolCreateDialog.vue` (dari `SchoolCreateView.vue`), `frontend/src/components/SchoolForm.vue`: tambah sekolah di modal; `SchoolForm` mendapat `formId`, `showActions`, dan status `dirty` tanpa mengubah tampilannya di detail sekolah.
- `frontend/src/views/kebutuhan/RequestsView.vue`, `RequestDetailView.vue`, `admin/SchoolsView.vue`, `pendaftaran/ApplicationsView.vue`, `public/QuotasView.vue`: tombol membuka modal; setelah simpan halaman tetap dan datanya dimuat ulang.
- `frontend/src/router/index.js`: route `/kebutuhan/baru`, `/kebutuhan/:id/ubah`, `/sekolah/baru`, `/pendaftaran/baru` menjadi pengalihan ke halaman daftar/detail dengan `?baru=1`/`?ubah=1` (tautan di email pengingat H-14 tetap berfungsi).
- `frontend/src/lib/use-query-dialog.js` (baru): membuka dialog dari query lalu membuang kuncinya dari URL. `frontend/src/lib/use-url-list.js`: daftar hanya dimuat ulang bila filternya berubah, bukan karena query lain.
- `docs/DESIGN.md` bagian 6: aturan dialog untuk formulir (ukuran, footer, penjaga isian, pengalihan alamat lama). Lebar formulir dikoreksi dari 720px menjadi 768px sesuai `max-w-3xl`.

**Verifikasi:** `npm run lint` bersih, `npm test --workspace=frontend` 13 lulus, `npm run build` berhasil. Klik-tembus Playwright di `pkl_db` dengan akun Divisi, HRD, dan Sekolah: 28/30 lulus; dua yang gagal adalah kesalahan skrip uji (target lebar 720px padahal `max-w-3xl` 768px, dan tombol dihitung sebelum halaman selesai dimuat). Yang diuji: modal terbuka tanpa pindah halaman, Escape dan fokus kembali, konfirmasi isian belum disimpan, simpan draft memuat ulang daftar, ringkasan error di dalam modal, ubah dari detail, alamat lama membuka modal dan muat ulang tidak membukanya lagi, layar penuh 390×844 dengan tombol aksi 44px terlihat, mode terang dan gelap, kuota terpilih dari portal, tanpa overflow dan tanpa error JavaScript. Draft uji (id 43–46) dan catatan audit-nya dihapus dari `pkl_db`.

**Catatan:** setelah menambah sekolah, pengguna tetap di daftar (sebelumnya langsung ke detail untuk unggah MOU); toast mengarahkan membuka sekolahnya. Di Chrome, menahan Escape hanya berlaku bila ada interaksi pengguna sejak penahanan sebelumnya, jadi Escape berulang tanpa interaksi bisa tetap menutup dialog.

## 2026-11-02: Data demo di seed untuk semua fitur

**Ruang lingkup:** backend | docs

**Alasan:** permintaan pengguna: database dev hanya berisi akun dan referensi, sehingga tampilan setiap halaman saat berisi data belum bisa dinilai.

**Perubahan:**

- `backend/prisma/seed-demo.js` (baru): data demo fiktif yang dibuat lewat service aplikasi (kebutuhan, pendaftaran, seleksi, form data diri, verifikasi, pembekalan, job harian, perpanjangan, surat, pengingat), sehingga nomor dokumen, PDF surat, audit log, outbox, dan `dbis_sync_logs` terbentuk seperti pemakaian biasa. Tanggal relatif terhadap hari seed; tanggal yang harus sudah lewat (periode kuota lama, interview, sesi pembekalan) digeser langsung di database setelah alurnya dijalankan. Isinya: 7 sekolah (MOU aktif, hampir habis, kedaluwarsa, arsip, draft), 4 proposal MOU, 11 kebutuhan di semua status, 22 pelamar, 15 peserta di semua status, 6 sesi pembekalan, 4 perpanjangan, 21 surat, 3 notifikasi gagal, akun Divisi Maintenance/QC/Logistik, dan akun sekolah yang disetujui serta yang menunggu. Dilewati bila sudah ada pengajuan kebutuhan.
- `backend/prisma/seed.js`: memanggil data demo bila `SEED_DEMO_DATA=true` (di luar production, setelah akun contoh dibuat).
- `backend/.env.example`: variabel `SEED_DEMO_DATA=false`.
- `README.md`: bagian Data demo (cara menjalankan, isi, akun tambahan).

**Verifikasi:** seed dijalankan di database baru (`migrate deploy` lalu `prisma db seed`): berhasil, hitungan per status sesuai rencana, dan seed kedua melewati data demo. Pemanggilan API dengan akun HRD, Divisi Maintenance, dan Sekolah: semua endpoint daftar utama (dashboard, kebutuhan, pelamar, peserta, pembekalan, surat, perpanjangan, sekolah, MOU, proposal, outbox gagal, audit log, PKL Berjalan, PKL Kunci termasuk XLSX, log DBIS) menjawab 200 dengan data, dan scoping Divisi hanya menampilkan 3 peserta divisinya. `npx eslint prisma/seed-demo.js prisma/seed.js` bersih. `npm test --workspace=backend`: 139 lulus (18 berkas). Database uji sementara dihapus. Data demo lalu diisikan ke `pkl_db`.

**Catatan:** surat buatan seed bertanggal hari seed dijalankan (PDF dibuat saat itu), termasuk surat balasan untuk peserta yang periodenya sudah lewat. Audit log juga tercatat pada hari seed. Antrean email berstatus pending akan diproses worker saat backend menyala (tanpa `SMTP_HOST` hanya dicetak di log). Tampilan frontend dengan data ini belum diperiksa lewat klik-tembus.

## 2026-10-31: Akun superadmin demo yang bisa beralih akun

**Ruang lingkup:** backend | frontend | docs

**Alasan:** permintaan pengguna: satu akun superadmin di seed yang bisa berganti menjadi HRD, Divisi, Sekolah, atau peran lain lewat dropdown, supaya demo dan uji manual tidak perlu keluar-masuk akun contoh.

**Perubahan:**

- `backend/prisma/schema.prisma`, migration `20261031072853_peralihan_akun_demo`: kolom `users.can_switch_role` dan `refresh_tokens.actor_id`.
- `backend/src/config/env.js`, `backend/.env.example`: flag `ROLE_SWITCH_ENABLED` (bawaan mati), ditolak di production.
- `backend/src/middleware/auth.js`: `canSwitchAccounts()`; access token dengan klaim `act` hanya sah bila superadmin masih berhak dan flag menyala.
- `backend/src/modules/auth/*`, `backend/src/modules/users/users.repository.js`: `GET /auth/switch-targets` dan `POST /auth/switch`. Sesi lama dicabut, refresh token menyimpan `actor_id` supaya peralihan bertahan setelah muat ulang, profil memuat `roleSwitch`, dan peralihan tercatat di audit log.
- `backend/prisma/seed.js`: akun `superadmin@epkl.test` (peran admin, `canSwitchRole`) di luar production, kata sandi dari `SEED_DEV_PASSWORD`.
- `backend/tests/role-switch.test.js`: 6 test (daftar tujuan, scoping Divisi, bertahan setelah refresh, kembali, audit, akun yang ditolak, akun biasa, flag mati).
- `frontend/src/components/RoleSwitcher.vue`, `frontend/src/layouts/AppLayout.vue`: strip Mode demo di bawah header dengan dropdown akun dikelompokkan per peran. Hanya tampil bila profil memuat `roleSwitch`.
- `frontend/src/stores/auth.js`, `frontend/src/api/auth.js`: aksi `switchAccount`.
- `frontend/src/views/audit/AuditLogView.vue`: label tindakan `switch_account` dan `switch_back`.
- `README.md`, `docs/api.md`, `docs/keamanan.md`, `docs/openapi.json`: cara pakai, endpoint, batasan keamanan, dan spesifikasi diperbarui (107 operasi).

**Verifikasi:** `npm test --workspace=backend`: 139 lulus (18 berkas). `npm test --workspace=frontend`: 13 lulus. `npm run lint` bersih, `npm run build` berhasil, seed dijalankan ulang di `pkl_db`. Klik-tembus Playwright 13/13 lulus: superadmin beralih ke HRD, Divisi, dan Sekolah dengan menu yang sesuai, tetap di akun Divisi setelah muat ulang, kembali ke superadmin, tanpa overflow di HP 390 px, dropdown 44 px, dan akun HRD biasa tidak melihat strip.

**Catatan:** `backend/.env` lokal ditambah `ROLE_SWITCH_ENABLED=true` (file ini tidak di-commit). Server produksi tidak boleh memakai flag ini.

## 2026-10-31: Fase 8 frontend: Monitoring, Audit log, persetujuan wali

**Ruang lingkup:** frontend

**Alasan:** menyelesaikan bagian frontend Fase 8: halaman dashboard monitoring dan audit log untuk admin/HRD, serta tampilan persetujuan wali dari review keamanan.

**Perubahan:**

- `frontend/src/views/monitoring/MonitoringView.vue`, `frontend/src/api/dashboard.js`: halaman Monitoring (`/monitoring`). Beranda tetap berupa antrean pekerjaan (DESIGN.md bagian 5); Monitoring berisi tabel kuota, jumlah per status, peserta yang akan selesai, kelengkapan dokumen, MOU hampir habis, dan notifikasi gagal. Setiap angka menaut ke daftar yang sudah terfilter. Di HP tabel berubah menjadi daftar.
- `frontend/src/views/audit/AuditLogView.vue`, `frontend/src/api/audit.js`: halaman Audit log (`/audit-log`) dengan filter jenis data, rentang tanggal, dan pencarian. Tindakan dan nama tabel dibahasakan, nilai lama/baru bisa dibuka per catatan, dan tautan menuju data terkait.
- `frontend/src/router/index.js`, `frontend/src/lib/navigation.js`: route dan menu Monitoring dan Audit log untuk admin/HRD (ikon Carbon `dashboard` dan `recently-viewed`).
- `frontend/src/views/public/DataFormView.vue`: centang persetujuan orang tua/wali muncul bila tanggal lahir menunjukkan umur di bawah 18 tahun, terhubung ke ringkasan error dan `aria-invalid`.
- `frontend/src/views/peserta/ParticipantDetailView.vue`: info peserta di bawah umur menampilkan waktu persetujuan wali, atau arahan memakai Kirim tautan data diri baru.
- `frontend/index.html`: `<meta name="referrer" content="same-origin">` supaya URL bertoken tidak terkirim ke situs lain.

**Verifikasi:** `npm test --workspace=frontend`: 13 lulus. `npm run lint` bersih, `npm run build` berhasil. Klik-tembus Playwright 28/28 lulus: form data diri menolak kiriman tanpa persetujuan wali lalu menerimanya; angka Monitoring cocok dengan data uji; tautan status menuju daftar terfilter; Audit log menampilkan nilai tercatat dan filter tanggal; Divisi tidak melihat menu dan diarahkan ke halaman tanpa akses; tanpa overflow horizontal di 390 dan 820 px; semua target sentuh minimal 44px; tanpa error JavaScript. Tangkapan layar terang, gelap, HP, dan tablet sudah diperiksa. Data uji dihapus dari `pkl_db` setelahnya.

**Catatan:** halaman Peserta belum punya filter "selesai dalam N hari" di URL, jadi baris "Selesai dalam 30 hari" menaut ke detail peserta dan daftar lengkapnya diarahkan ke Data PKL.

## 2026-10-31: Fase 8 backend: review keamanan, dashboard, OpenAPI, uji beban

**Ruang lingkup:** backend | docs

**Alasan:** menyelesaikan bagian backend Fase 8 (instruksi bagian 10): ringkasan dashboard, review keamanan terhadap bagian 12, uji beban ringan, dokumentasi API, dan checklist bagian 13.

**Perubahan:**

- `backend/src/modules/dashboard/*`: endpoint baru `GET /dashboard/summary` (admin, hrd). Isinya kuota dibuka/terisi/sisa per kebutuhan, jumlah per status kebutuhan/pelamar/peserta, peserta selesai dalam 30 hari, kelengkapan dokumen, MOU hampir habis, dan notifikasi gagal/tertunda.
- `backend/src/modules/audit/audit.schema.js`, `audit.service.js`: filter `from`/`to` (hari penuh zona aplikasi) untuk halaman audit log.
- `backend/src/config/zod.js`, `backend/package.json`, `package-lock.json`: zod 3.25 ke 4.6.7 (GHSA-mrhx-c7xc-m3w5, high). Error map Bahasa Indonesia ditulis ulang dengan `z.config({ customError })`.
- `backend/src/modules/participants/participants.schema.js`: opsi `errorMap` di `z.enum` diganti `error` (API zod 4); field `persetujuanWali` di form data diri.
- `backend/prisma/schema.prisma`, migration `20261031070321_persetujuan_wali`: kolom `participants.persetujuan_wali_at`.
- `backend/src/modules/participants/participants.service.js`: persetujuan orang tua/wali wajib untuk peserta di bawah 18 tahun (instruksi 12 butir 8), waktunya disimpan dan tercatat di audit log.
- `backend/src/middleware/request-log.js`: `redactPath()` menyamarkan token tautan di path log.
- `backend/src/modules/participants/participants.routes.js`: `GET /public/participant-form/:token` diberi `publicLimiter`.
- `backend/src/modules/files/files.service.js`: komentar aturan akses file diperbarui (tidak lagi menyebut Fase 0).
- `backend/src/routes.js`: daftar mount diekspor sebagai `mounts` untuk generator OpenAPI.
- `backend/src/middleware/validate.js`, `auth.js`, `upload.js`, `backend/src/modules/dbis/dbis.routes.js`: middleware menempelkan metadata `openapi` (skema, peran, field file) tanpa mengubah perilakunya.
- `backend/scripts/openapi.js`, script `docs:openapi`: membangkitkan `docs/openapi.json` (OpenAPI 3.1, 105 operasi) dari route dan skema zod. Lint ikut memeriksa folder `scripts`.
- `backend/tests/dashboard.test.js`, `tests/openapi.test.js`, `tests/participants.test.js`: test dashboard, filter tanggal audit, kesesuaian file OpenAPI, daftar endpoint publik yang dikunci, dan persetujuan wali.
- `docs/keamanan.md`: laporan review bagian 12, temuan yang diperbaiki, keputusan dependency, hasil uji beban, bukti migration dari database kosong, dan checklist bagian 13.
- `docs/api.md`, `docs/openapi.json`, `README.md`: endpoint Fase 8, rujukan OpenAPI, dan perintah `docs:openapi`.

**Verifikasi:** `npm test --workspace=backend`: 133 lulus, 0 gagal (17 berkas). `npm run lint` bersih. `prisma migrate deploy` ke database baru `pkl_db_bersih` menerapkan 10 migration, lalu `prisma db seed` berhasil. Uji beban 20 koneksi paralel x 10 detik pada 3.000 peserta dan 20.000 audit log: 0 gagal, p95 dari 50 ms (`/mou/expiring`) sampai 288 ms (`/dashboard/summary`). Rate limit publik memberi 429 pada permintaan ke-61. Database `pkl_db_bersih` dihapus setelah uji.

**Catatan:** dua temuan `npm audit` diterima dengan alasan tertulis di `docs/keamanan.md`: `deepmerge-ts` lewat CLI Prisma, perbaikannya baru di Prisma 7; dan `minimatch`/`uuid` lewat `exceljs`. Linter OpenAPI eksternal (Redocly) tidak dijalankan karena unduhan paket luar ditolak. Penggantinya, validasi struktur ada di `tests/openapi.test.js`. Job penghapusan data (`data_retention_days`) dan bentuk persetujuan wali yang sah menunggu keputusan HRD dan Legal.

## 2026-10-31: Fase 7 frontend: Data PKL, perpanjangan, surat lanjutan; perbaikan nomor surat

**Ruang lingkup:** frontend | backend | docs

**Alasan:** menyelesaikan Fase 7 (instruksi bagian 10): tabel PKL Berjalan dan PKL Kunci dengan filter dan ekspor, formulir perpanjangan, daftar surat; ditambah perbaikan bug penomoran surat yang ditemukan klik-tembus.

**Perubahan:**

- `frontend/src/views/laporan/ReportsView.vue`: Data PKL Berjalan (per tahun) dan PKL Kunci (per periode cut-off, judul "Februari 2026 (26 Jan – 25 Feb)"), filter, kolom instruksi 7.6, unduh Excel dan CSV; akun Divisi melihat divisinya saja tanpa filter divisi/sekolah.
- `frontend/src/views/perpanjangan/ExtensionsView.vue`: pengajuan yang menunggu peran pengguna (Divisi atau HRD), setujui dan tolak beralasan.
- `frontend/src/views/peserta/ParticipantDetailView.vue`: bagian "Surat dan tindakan lanjut" (ajukan perpanjangan, buat surat keterangan PKL, akhiri PKL dengan status Dikembalikan/Mengundurkan Diri, daftar surat peserta dengan setujui, kirim, unduh).
- `frontend/src/views/surat/LettersView.vue`: filter status, buat surat permohonan (sekolah dan kuota), setujui dan kirim per surat.
- `frontend/src/views/HomeView.vue`: antrean perpanjangan untuk HRD dan Divisi, peserta Divisi yang selesai dalam 14 hari.
- `frontend/src/api/reports.js`, `extensions.js`, fungsi surat dan akhiri PKL; menu "Data PKL" dan "Perpanjangan"; `formatCutoffPeriod`; `useUrlList` menyimpan `meta`; label Disetujui Divisi.
- `backend/src/modules/letters/letters.service.js`, `backend/src/config/settings-definitions.js`: format nomor surat bawaan memuat `{jenis}`; format tanpa `{jenis}` memakai satu urutan bersama.
- `backend/tests/`: test nomor surat antarjenis; ekspektasi nomor balasan disesuaikan.
- `docs/api.md`: format nomor surat.

**Verifikasi:** `npm test --workspace=backend`: 125 lulus. `npm test --workspace=frontend`: 13 lulus. `npm run lint`: bersih. `npm run build`: berhasil. Klik-tembus Playwright dengan HRD dan Divisi bergantian (1280px dan 390px): 23/23 lulus, mencakup PKL Berjalan, PKL Kunci, unduh CSV dan XLSX, perpanjangan dari HRD ke Divisi ke HRD dengan surat terkirim dan riwayat beralasan, surat keterangan draft-setujui-kirim, akhiri PKL dengan surat pengembalian, surat permohonan, antrean beranda, tanpa overflow, kontrol minimal 44px, tanpa error JavaScript. Data uji dihapus dari `pkl_db`.

**Catatan:**

- Bug penomoran surat (ditemukan klik-tembus): urutan per jenis dengan format tanpa jenis membuat surat berbeda jenis bernomor sama dan gagal disimpan. Di `pkl_db`, nilai `letter_number_format` yang masih bawaan lama diperbarui ke format baru.
- Nama file unduhan PKL Berjalan sempat memakai periode cut-off; sudah diperbaiki.
- Kriteria "Selesai bila" Fase 7 terpenuhi: unit test cut-off lulus, pengingat H-14 tidak mengirim ganda, perpanjangan mengubah tanggal selesai dan tercatat di audit log.

## 2026-10-31: Fase 7 backend: PKL Berjalan/Kunci, job harian, perpanjangan, surat lanjutan

**Ruang lingkup:** backend | docs

**Alasan:** Fase 7 instruksi bagian 10: Data PKL Berjalan dan Data PKL Kunci beserta ekspor, job harian status peserta, pengingat H-14 kebutuhan rutin, surat permohonan, pengembalian, keterangan PKL, dan perpanjangan dengan persetujuan Divisi dan HRD.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261031063717_perpanjangan/`: tabel `extension_requests` (tanggal lama dan baru, persetujuan divisi dan HRD, penolakan, surat), enum status perpanjangan.
- `backend/src/utils/cutoff.js`: `getCutoffRange` dan `getCutoffPeriodOf` (instruksi 7.5) dengan pemotongan hari di akhir bulan.
- `backend/src/modules/reports/`: `/reports/pkl-berjalan` dan `/reports/pkl-kunci` (irisan tanggal, filter, scoping divisi) dengan keluaran JSON, CSV, dan XLSX (`exceljs`).
- `backend/src/modules/participants/participant-jobs.js`: status harian Siap Mulai → Aktif → Selesai dan pengingat kebutuhan rutin per PIC lewat email dan DBIS dengan `reminder_logs`.
- `backend/src/modules/participants/extensions.*`: pengajuan, persetujuan bertahap, penolakan; persetujuan akhir mengubah tanggal selesai dengan audit dan mengirim surat perpanjangan.
- `backend/src/modules/participants/participants.service.js`: `endParticipation` (Dikembalikan/Mengundurkan Diri dengan alasan, surat pengembalian draft), filter `selesaiDalam`.
- `backend/src/modules/letters/`: `generateManual` (permohonan, keterangan PKL), `approve`, `send`, `sendInTx`, penerima per jenis surat, filter status dan peserta.
- `backend/src/config/letter-templates.js`: template permohonan, keterangan PKL, pengembalian, perpanjangan.
- `backend/src/modules/notifications/templates/`: `pengingat-kebutuhan`, `perpanjangan-menunggu`, `surat-umum`.
- `backend/src/jobs/index.js`: job 00.10 (status peserta) dan 07.05 (pengingat rutin).
- `backend/tests/cutoff.test.js`, `backend/tests/monitoring.test.js`: 16 test baru.
- `docs/api.md`: endpoint dan job Fase 7.

**Verifikasi:** `npm test --workspace=backend`: 124 lulus, 0 gagal, termasuk cut-off (kasus instruksi dan setiap tanggal dua tahun masuk tepat satu periode), PKL Berjalan lintas tahun, PKL Kunci dengan settings berbeda, ekspor CSV/XLSX, status harian, pengingat H-14 tepat sasaran tanpa ganda dan tanpa kebutuhan tambahan, perpanjangan mengubah tanggal selesai dan tercatat di audit log. `npm run lint --workspace=backend`: bersih.

**Catatan:**

- Status surat `diperiksa` belum dipakai; alur manual adalah Draft → Disetujui → Terkirim.
- Template surat baru masuk ke `letter_templates` lewat `npm run prisma:seed`; tanpa seed, modul surat memakai template bawaan.
- Kriteria "Selesai bila" Fase 7 terpenuhi di sisi backend.

## 2026-10-31: Fase 6 frontend: pembekalan, kehadiran, aktivasi DBIS

**Ruang lingkup:** frontend

**Alasan:** menyelesaikan Fase 6 (instruksi bagian 10): halaman sesi pembekalan, daftar kehadiran, tombol aktivasi DBIS, dan impor/ekspor CSV untuk mode manual.

**Perubahan:**

- `frontend/src/views/pembekalan/OrientationsView.vue`: daftar sesi mendatang/lewat dengan jumlah hadir, dialog buat sesi, panel DBIS yang menjelaskan mode aktif; di mode manual tombol unduh CSV peserta dan impor status aktivasi beserta hasilnya per baris.
- `frontend/src/views/pembekalan/OrientationDetailView.vue`: info sesi, undang peserta Data Lengkap (daftar centang), catat hadir/tidak hadir, tandai DBIS aktif; tombol per baris punya `aria-label` yang menyebut nama peserta.
- `frontend/src/views/peserta/ParticipantDetailView.vue`: status akun DBIS dan tombol ubah manual; riwayat menampilkan perubahan DBIS.
- `frontend/src/views/HomeView.vue`: antrean "Data lengkap, belum diundang pembekalan".
- `frontend/src/api/orientations.js`, `api/dbis.js`, `lib/today.js`; menu "Pembekalan"; label kehadiran Diundang.

**Verifikasi:** `npm test --workspace=backend`: 108 lulus. `npm test --workspace=frontend`: 12 lulus. `npm run lint`: bersih. `npm run build`: berhasil. Klik-tembus Playwright sebagai HRD dalam dua putaran: mode `mock` 10/10 (antrean beranda, sesi tanggal lewat ditolak, undangan, hadir langsung Siap Mulai, tidak hadir, detail peserta, tanpa overflow, kontrol minimal 44px) dan mode `manual` 7/7 (hadir menunggu aktivasi, ekspor CSV, impor dengan baris tidak cocok, Siap Mulai setelah impor, riwayat DBIS); tanpa error JavaScript. Data uji dihapus dari `pkl_db`.

**Catatan:**

- Klik-tembus menemukan dua hal yang sudah diperbaiki: tombol "Hadir/Tidak hadir" per baris tidak menyebut nama peserta untuk pembaca layar, dan tautan nama peserta di HP kurang dari 44px.
- Kriteria "Selesai bila" Fase 6 terpenuhi: peserta yang hadir dan DBIS aktif menjadi Siap Mulai, setiap panggilan DBIS tercatat di `dbis_sync_logs`.

## 2026-10-31: Fase 6 backend: pembekalan, adapter DBIS, Siap Mulai otomatis

**Ruang lingkup:** backend | docs

**Alasan:** Fase 6 instruksi bagian 10: sesi pembekalan dengan undangan, pencatatan kehadiran, status aktivasi DBIS (manual atau lewat adapter), adapter DBIS mode `mock` dan `manual` (ekspor/impor CSV), dan status Siap Mulai otomatis.

**Perubahan:**

- `backend/prisma/schema.prisma`, migrations `20261031062128_pembekalan_dbis` dan `20261031062538_dbis_peserta`: tabel `orientation_sessions`, `orientation_attendees`, `dbis_sync_logs`; kolom `participants.dbis_status` dan `dbis_activated_at`; enum kehadiran dan status DBIS.
- `backend/src/modules/dbis/`: adapter dengan kontrak instruksi bagian 8 (`mock`, `manual`, `api` belum tersedia), pencatatan setiap panggilan ke `dbis_sync_logs`, ekspor CSV peserta, impor CSV status aktivasi, log.
- `backend/src/modules/orientations/`: sesi, undangan (hanya Data Lengkap, tanpa undangan ganda), kehadiran yang mendaftarkan akun DBIS saat hadir.
- `backend/src/modules/participants/`: `promoteIfReady` (Data Lengkap + hadir + DBIS aktif → Siap Mulai, dengan audit dan email), `PATCH /participants/:id/dbis-activation`, filter `pembekalan=belum`.
- `backend/src/modules/notifications/notifications.channels.js`: channel `dbis` memakai adapter (sebelumnya selalu gagal).
- `backend/src/modules/requests/requests.service.js`: notifikasi status ke PIC lewat email dan DBIS bila mode mendukung.
- `backend/src/utils/csv.js`: tulis/baca CSV dengan penetral rumus spreadsheet.
- `backend/src/config/env.js`, `.env.example`: `DBIS_MODE` (bawaan `mock`, wajib di produksi), `DBIS_BASE_URL`, `DBIS_API_KEY`.
- `backend/src/modules/notifications/templates/`: `undangan-pembekalan`, `siap-mulai`.
- `backend/tests/orientations.test.js`: 9 test baru.
- `docs/api.md`, `README.md`: endpoint Fase 6 dan mode DBIS.

**Verifikasi:** `npm test --workspace=backend`: 108 lulus, 0 gagal, termasuk Siap Mulai otomatis di mode mock dan manual (lewat impor CSV), log DBIS untuk panggilan sukses dan gagal, ekspor/impor CSV. `npm run lint --workspace=backend`: bersih.

**Catatan:**

- Status DBIS disimpan di `participants`, bukan di `orientation_attendees` seperti instruksi 5.5, karena akun DBIS melekat pada peserta dan peserta bisa diundang ke lebih dari satu sesi.
- Kolom DBIS peserta ditambahkan lewat migration kedua karena penyisipan pertama di `schema.prisma` tidak cocok setelah `prisma format`; migration yang sudah diterapkan tidak diedit.
- Siap Mulai otomatis adalah asumsi instruksi (hadir pembekalan dan DBIS aktif).

## 2026-10-31: Fase 5 frontend: form data diri, Master Data, verifikasi dokumen

**Ruang lingkup:** frontend | backend

**Alasan:** menyelesaikan Fase 5 (instruksi bagian 10): form data diri publik yang cocok untuk HP, halaman HRD untuk verifikasi dokumen dan melihat Master Data, filter dan pencarian.

**Perubahan:**

- `frontend/src/views/public/DataFormView.vue`: form `/data-diri/:token` per bagian (identitas, kontak, rekening, dokumen), HP wali wajib otomatis untuk peserta di bawah 18 tahun, daftar bank tanpa e-wallet, rekening tersimpan disamarkan dan boleh dikosongkan, dokumen dengan status dan catatan penolakan, ringkasan error.
- `frontend/src/views/peserta/ParticipantsView.vue`: Master Data dengan filter status, divisi, sekolah, dokumen menunggu verifikasi, dan pencarian; kolom nama tetap saat tabel digulir.
- `frontend/src/views/peserta/ParticipantDetailView.vue`: Jejak Tahap peserta, penanda di bawah 18 tahun, verifikasi/tolak dokumen dengan catatan, unduh dokumen, tandai Data Lengkap (dengan daftar kekurangan dari server), kirim tautan baru, ubah penempatan/tanggal dengan alasan wajib, data diri dan rekening, riwayat perubahan dari audit log dalam kalimat.
- `frontend/src/views/HomeView.vue`: antrean "Dokumen peserta menunggu verifikasi".
- `frontend/src/views/seleksi/ApplicantDetailView.vue`: tautan ke Master Data dari kartu peserta.
- `frontend/src/api/participants.js`, fungsi form publik; menu "Master Data"; label tahap peserta, dokumen, dan pemilik rekening.
- `backend/src/modules/participants/participants.schema.js`: perbaikan `phoneWali` pada PATCH (lihat catatan).
- `backend/tests/participants.test.js`: test regresi untuk perubahan sebagian.

**Verifikasi:** `npm test --workspace=backend`: 99 lulus. `npm test --workspace=frontend`: 12 lulus. `npm run lint`: bersih. `npm run build`: berhasil. Klik-tembus Playwright dengan peserta di HP (390px) dan HRD di desktop: 25/25 lulus, mencakup daftar bank, ringkasan error, HP wali wajib di bawah 18 tahun, tautan sekali pakai, antrean beranda, rekening utuh untuk HRD, Data Lengkap ditolak sebelum verifikasi, unduh dokumen, tolak dokumen dan tautan baru, catatan penolakan di form, rekening tersimpan tidak perlu diketik ulang, Data Lengkap, perubahan tanggal beralasan di riwayat, tanpa overflow, kontrol minimal 44px, tanpa error JavaScript. Data uji dihapus dari `pkl_db`.

**Catatan:**

- Bug kehilangan data ditemukan dari tangkapan layar klik-tembus dan sudah diperbaiki: PATCH peserta yang hanya mengubah tanggal atau penempatan mengosongkan `phone_wali`, karena skema mengubah field yang tidak dikirim menjadi `null`.
- Kriteria "Selesai bila" Fase 5 terpenuhi: tautan sekali pakai, dokumen hanya untuk HRD/admin, perubahan tanggal/penempatan muncul di audit log.
- Halaman peserta untuk akun Divisi belum dibuat (endpoint sudah membatasi ke data kerja divisinya).
- Proses `npm run dev` lama di port 3010 masih menjalankan worker outbox terhadap database yang sama, sehingga email sensitif di dev langsung disamarkan setelah terkirim.

## 2026-10-31: Fase 5 backend: Master Data PKL, form data diri, verifikasi dokumen

**Ruang lingkup:** backend | docs

**Alasan:** Fase 5 instruksi bagian 10: form data diri lewat tautan token, validasi rekening 7.4, verifikasi dokumen oleh HRD, status Data Lengkap, perubahan tanggal/penempatan beralasan, dan `is_minor`.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261031060802_master_data/`: tabel `participant_documents` (unik per peserta dan jenis), enum jenis dan status dokumen.
- `backend/src/modules/participants/`: Master Data dengan scoping divisi (data kerja saja), detail HRD dengan rekening terdekripsi, perubahan beralasan dengan audit, verifikasi dokumen, Data Lengkap dengan syarat, tautan data diri sekali pakai, form publik (validasi rekening, e-wallet, usia, HP wali, dokumen wajib/opsional dari settings).
- `backend/src/utils/crypto.js`: enkripsi kolom AES-256-GCM untuk nomor rekening.
- `backend/src/config/banks.js`: daftar bank (tanpa e-wallet) dan nama e-wallet untuk pesan penolakan.
- `backend/src/config/env.js`, `.env.example`, `vitest.config.js`: variabel wajib `DATA_ENCRYPTION_KEY`.
- `backend/src/config/settings-definitions.js`: `data_form_ttl_days`.
- `backend/src/middleware/upload.js`: `namedFiles` untuk beberapa file dalam satu kiriman.
- `backend/src/modules/applications/applicants.service.js`: tautan data diri dikirim saat pelamar diterima.
- `backend/src/modules/notifications/templates/`: `tautan-data-diri`, `data-lengkap`; `hasil-diterima` disesuaikan.
- `backend/tests/participants.test.js`: 10 test baru; `selection.test.js` memeriksa email tautan data diri.
- `docs/api.md`, `README.md`: endpoint Fase 5 dan variabel `DATA_ENCRYPTION_KEY`.

**Verifikasi:** `npm test --workspace=backend`: 98 lulus, 0 gagal. `npm run lint --workspace=backend`: bersih. `prisma migrate dev` berhasil.

**Catatan:**

- Test menemukan bug sebelum commit: pencocokan e-wallet berbasis potongan teks menolak "Bank Danamon" karena memuat "dana". Sekarang dicocokkan sebagai kata atau nama utuh, dan kasusnya diuji.
- `.env` lokal ditambah `DATA_ENCRYPTION_KEY` acak. Kunci ini tidak boleh diganti setelah ada data rekening.
- Halaman peserta untuk akun Divisi belum dibuat; endpoint sudah membatasi divisi pada data kerja di divisinya.

## 2026-10-31: Fase 4 frontend: Master List, interview, terima/tolak, surat

**Ruang lingkup:** frontend

**Alasan:** menyelesaikan Fase 4 (instruksi bagian 10): Master List Pengajuan, detail pelamar, jadwal interview, tombol terima/tolak, pratinjau dan unduh surat.

**Perubahan:**

- `frontend/src/views/seleksi/ApplicantsView.vue`: Master List dengan filter status, kuota, sekolah, jurusan, bulan mulai PKL, dan pencarian; kolom status dan tanggal pengajuan di depan; tabel lebar digulir di dalam wadahnya dengan kolom nama tetap; kartu di HP.
- `frontend/src/views/seleksi/ApplicantDetailView.vue`: Jejak Tahap seleksi, jadwal dan jadwal ulang interview (tanggal dan jam WIB, tautan Zoom), catat hadir/tidak hadir, terima (penempatan dan tanggal bawaan dari kuota, info kuota terisi), tolak dengan alasan, kartu peserta dengan surat balasan, status pengiriman, dan unduh PDF.
- `frontend/src/views/surat/LettersView.vue`: daftar surat dengan filter jenis, pencarian, status pengiriman, dan unduh PDF.
- `frontend/src/views/HomeView.vue`: antrean "Pelamar baru belum diproses" dan "Tahap interview" untuk HRD/admin.
- `frontend/src/api/applicants.js`, `api/letters.js`; menu "Seleksi pelamar" dan "Surat"; label jenis surat dan sumber pengajuan.
- `frontend/src/components/UserMenu.vue`, `views/public/StudentApplyView.vue`, `views/public/ApplicationStatusView.vue`, `views/pendaftaran/ApplicationDetailView.vue`: teks gabungan "divisi, workshop" disusun dalam satu interpolasi supaya tidak muncul spasi sebelum koma.

**Verifikasi:** `npm test --workspace=backend`: 88 lulus. `npm test --workspace=frontend`: 12 lulus. `npm run lint`: bersih. `npm run build`: berhasil. Klik-tembus Playwright sebagai HRD (1280px dan 390px): 20/20 lulus, mencakup antrean beranda, filter Master List, validasi jadwal, status Interview, kehadiran, terima dengan kuota terisi, workshop bawaan tersimpan, unduh surat PDF, penerimaan kedua ditolak karena kuota penuh, penolakan dengan alasan di Jejak Tahap, daftar surat, kuota terpenuhi hilang dari portal, tanpa overflow, kontrol minimal 44px, tanpa error JavaScript. Data uji dihapus dari `pkl_db`.

**Catatan:**

- Klik-tembus menemukan tiga bug yang sudah diperbaiki: error JavaScript di detail pelamar saat data belum termuat, workshop bawaan kuota terhapus dari dialog terima sebelum daftar divisi termuat (peserta tersimpan tanpa workshop), dan spasi sebelum koma di teks penempatan (tujuh tempat).
- Kriteria "Selesai bila" Fase 4 terpenuhi: uji konkurensi meloloskan satu dari dua penerimaan, kuota otomatis `terpenuhi`, surat balasan terbentuk dengan nomor unik.

## 2026-10-31: Fase 4 backend: seleksi, interview, penerimaan, surat balasan

**Ruang lingkup:** backend | docs

**Alasan:** Fase 4 instruksi bagian 10: Master List Pengajuan, jadwal interview, terima dan tolak dengan aturan kuota 7.1, record peserta, dan surat balasan otomatis.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261031055528_seleksi_surat/`: tabel `interviews`, `participants`, `letter_templates`, `letters`, `letter_deliveries`, enum status interview, status peserta, pemilik rekening, jenis dan status surat.
- `backend/src/modules/applications/applicants.*`: Master List dengan filter periode/institusi/jurusan/kuota/divisi/status, jadwal dan jadwal ulang interview dengan undangan email, catat kehadiran, terima (kunci baris kuota, cek terisi, buat peserta, tandai terpenuhi, surat balasan, email berlampiran), tolak dengan alasan. State machine 6.2.
- `backend/src/modules/participants/participants.repository.js`: pembuatan peserta dan hitung kuota terisi. Portal publik kini menghitung sisa kuota dari peserta.
- `backend/src/modules/letters/`: nomor surat dari `settings.letter_number_format`, PDF surat dengan `pdfkit` dan huruf IBM Plex, penyimpanan file, riwayat pengiriman, `GET /letters`.
- `backend/src/config/letter-templates.js`, `backend/prisma/seed.js`: template surat balasan bawaan dan seed ke `letter_templates`.
- `backend/src/config/settings-definitions.js`: `letter_number_format`, `company_profile` (isi placeholder).
- `backend/src/modules/notifications/`: lampiran file pada email outbox; template `undangan-interview`, `hasil-diterima`, `surat-balasan`, `hasil-ditolak`.
- `backend/src/modules/files/files.service.js`: `storeGenerated` untuk file buatan sistem.
- `backend/src/utils/document-number.js`: `nextSequence` dipisah supaya surat bisa memakai angka urut saja.
- `backend/package.json`: `pdfkit`, `@fontsource/ibm-plex-sans`.
- `backend/tests/selection.test.js`: 7 test baru.
- `docs/api.md`: endpoint Fase 4.

**Verifikasi:** `npm test --workspace=backend`: 88 lulus, 0 gagal, termasuk dua penerimaan bersamaan pada sisa kuota 1 (hasil `[200, 409]`, satu peserta, satu surat), kuota otomatis `terpenuhi`, nomor surat unik dan berurutan, dan lampiran PDF dikirim worker. Contoh surat dirender ke gambar dan diperiksa tata letaknya. `npm run lint --workspace=backend`: bersih.

**Catatan:**

- Token form data diri belum dibuat saat penerimaan karena halaman formnya baru ada di Fase 5; email penerimaan menyebut tautan dikirim terpisah.
- Penomoran surat memakai tabel `document_sequences` yang sama dengan nomor dokumen lain, bukan tabel `letter_sequences` terpisah seperti di instruksi 5.6.
- Template surat disimpan di kolom `body` (teks berparagraf) dan `perihal`, bukan `body_html`.
- Peserta punya kolom tambahan `major_id` untuk filter jurusan di PKL Berjalan.
- Kop surat dan penanda tangan masih placeholder (`[NAMA PERUSAHAAN]` dan seterusnya) di `settings.company_profile`.

## 2026-10-31: Fase 3 frontend: registrasi sekolah, pendaftaran PKL, cek status

**Ruang lingkup:** frontend | backend | docs

**Alasan:** menyelesaikan Fase 3 (instruksi bagian 10): portal pendaftaran sekolah (pilih kuota, banyak siswa, unggah surat), jalur siswa mandiri, halaman cek status, dan daftar pengajuan milik sekolah, ditambah persetujuan akun sekolah oleh HRD sesuai keputusan sesi.

**Perubahan:**

- `frontend/src/views/public/`: `SchoolRegisterView` (registrasi akun sekolah dari daftar sekolah ber-MOU), `VerifyEmailView`, `StudentApplyView` (pendaftaran mandiri satu kolom untuk HP, surat dikirim bersama isian), `ApplicationStatusView` (Jejak Tahap seleksi dan langkah berikutnya, tanpa data pribadi). `QuotasView`: tombol "Daftar sebagai siswa" atau "Daftarkan siswa" untuk akun sekolah. `LoginView`: tautan registrasi akun sekolah.
- `frontend/src/views/pendaftaran/`: `ApplicationsView` (pengajuan milik sekolah dengan ringkasan status siswa), `ApplicationFormView` (pilih kuota, siswa dinamis dengan error per siswa di ringkasan, pemohon, surat), `ApplicationDetailView` (nomor registrasi, siswa, unduh surat).
- `frontend/src/views/admin/SchoolAccountsView.vue`: persetujuan dan penolakan akun sekolah lewat dialog.
- `frontend/src/views/HomeView.vue`: antrean "Akun sekolah menunggu persetujuan" untuk HRD/admin dan "Pengajuan PKL terbaru" untuk sekolah.
- `frontend/src/components/LocalFileField.vue`: field file untuk formulir publik (dikirim bersama isian).
- `frontend/src/api/`: `applications.js`, fungsi publik (sekolah, kuota, pendaftaran, status, aturan unggah), registrasi dan verifikasi, persetujuan akun sekolah. Menu "Pendaftaran PKL" (sekolah) dan "Akun sekolah" (admin, HRD). `lib/status.js`: tahap seleksi.
- `backend/src/modules/public/public.routes.js`: `GET /public/upload-rules` untuk formulir tanpa login.
- `docs/api.md`: endpoint aturan unggah publik.

**Verifikasi:** `npm test --workspace=backend`: 81 lulus. `npm test --workspace=frontend`: 12 lulus. `npm run lint`: bersih. `npm run build`: berhasil. Klik-tembus Playwright (390px dan 1280px): 22/22 lulus, mencakup pendaftaran mandiri dari portal, ringkasan error, surat wajib, nomor REG, halaman status tanpa NISN/email, tautan status palsu, registrasi akun sekolah, verifikasi email, penolakan masuk sebelum disetujui, persetujuan HRD dari beranda, pendaftaran dua siswa dengan NISN ganda ditandai per siswa, unduh surat, tanpa overflow, kontrol minimal 44px, tanpa error JavaScript. Data uji dihapus dari `pkl_db`.

**Catatan:**

- Kriteria "Selesai bila" Fase 3 terpenuhi (test backend dan klik-tembus).
- Akun sekolah juga melihat pengajuan siswa mandiri yang memilih sekolahnya sebagai asal sekolah.
- Daftar pengajuan untuk HRD (Master List Pengajuan) dibangun di Fase 4.

## 2026-10-31: Fase 3 backend: akun sekolah, pendaftaran PKL, cek status

**Ruang lingkup:** backend | docs

**Alasan:** Fase 3 instruksi bagian 10: registrasi dan verifikasi akun sekolah, pendaftaran oleh sekolah (banyak siswa) dan siswa mandiri dengan validasi 7.2 dan 7.3, nomor registrasi, bukti penerimaan, dan cek status. Keputusan sesi: akun sekolah hasil registrasi mandiri harus disetujui HRD, dan portal boleh menampilkan nama sekolah ber-MOU aktif.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261031045357_pendaftaran/`: tabel `applications`, `application_students`, enum sumber dan status pelamar; kolom `users.approved_at`, `approved_by`, `phone`. Migration mengisi `approved_at` untuk akun yang sudah ada.
- `backend/src/modules/auth/`: `POST /auth/register-sekolah`, `POST /auth/verify-email`; masuk ditolak dengan `ACCOUNT_PENDING` selama akun belum disetujui.
- `backend/src/modules/users/`: router `/school-accounts` (daftar menunggu, setujui, tolak dengan alasan) untuk admin dan HRD; akun buatan admin langsung disetujui.
- `backend/src/modules/applications/`: pendaftaran sekolah dan siswa mandiri, validasi kuota/MOU/jurusan/duplikat, nomor `REG`, tautan status per siswa (token di-hash), email bukti, scoping sekolah, cek status tanpa data pribadi.
- `backend/src/modules/public/`: `GET /public/schools`, `POST /public/applications` (multipart, rate limit), `GET /public/status/:token`.
- `backend/src/modules/notifications/templates/`: `verifikasi-email`, `akun-sekolah-menunggu`, `akun-sekolah-disetujui`, `akun-sekolah-ditolak`, `bukti-pendaftaran`, `tautan-status`.
- `backend/src/config/settings-definitions.js`: `verify_email_ttl_hours`, `status_link_ttl_days`.
- `backend/prisma/seed.js`, `backend/tests/helpers.js`: akun contoh dan akun uji dianggap sudah disetujui.
- `backend/tests/applications.test.js`: 11 test baru.
- `docs/api.md`: endpoint Fase 3 dan kode error baru.

**Verifikasi:** `npm test --workspace=backend`: 81 lulus, 0 gagal. `npm run lint --workspace=backend`: bersih. `prisma migrate dev` berhasil.

**Catatan:**

- Kriteria "Selesai bila" Fase 3 di sisi backend teruji: pendaftaran ditolak untuk MOU tidak aktif, kuota tidak dibuka, batas lewat, kuota terpenuhi, dan jurusan tidak sesuai; pengajuan valid menghasilkan nomor registrasi dan email bukti.
- Untuk jalur mandiri, file surat disimpan setelah semua validasi lolos. Jika transaksi gagal setelah file tersimpan, file itu tertinggal tanpa rujukan.

## 2026-10-31: Fase 2 frontend: kebutuhan PKL, review HRD, portal kuota

**Ruang lingkup:** frontend | backend | docs

**Alasan:** menyelesaikan Fase 2 (instruksi bagian 10): formulir kebutuhan untuk Divisi, daftar dan detail pengajuan, layar review dan publikasi untuk HRD, dan portal publik daftar kuota.

**Perubahan:**

- `frontend/src/views/kebutuhan/`: `RequestsView` (daftar dengan filter status dan pencarian, kartu di HP, tabel di layar lebar), `RequestFormView` (buat dan ubah draft, ringkasan error dengan tautan ke field, catatan revisi HRD, "Simpan draft" dan "Ajukan ke HRD"), `RequestDetailView` (Jejak Tahap termasuk Perlu Revisi dan cabang Ditolak, isi pengajuan, aksi Divisi dan HRD: setujui dengan jumlah yang disahkan, minta revisi, tolak, buka kuota).
- `frontend/src/views/public/QuotasView.vue`: portal `/kuota` tanpa login, filter jurusan dan divisi, pencarian, kartu kuota dengan sisa, periode, batas pendaftaran, dan persyaratan. Tautan dari halaman masuk.
- `frontend/src/views/HomeView.vue`: ditulis ulang dengan `QueueCard`. HRD/admin: menunggu review, disetujui belum dibuka, MOU berakhir, notifikasi gagal. Divisi: perlu revisi dan draft.
- `frontend/src/components/`: `QueueCard` (antrean beranda dengan empat keadaan), `ErrorSummary` (ringkasan error formulir panjang, DESIGN.md bagian 6).
- `frontend/src/api/`: `requests.js`, `public.js`, `listWorkshops`. `lib/status.js`: tahap pengajuan dan label jenis. `lib/format.js`: `formatPeriod`. Menu "Kebutuhan PKL" untuk admin, HRD, dan Divisi.
- `backend/src/modules/public/public.service.js`: field `jenis` dihapus dari respons publik agar sesuai daftar field aman instruksi bagian 4.
- `docs/api.md`: daftar field publik diperbarui.

**Verifikasi:** `npm test --workspace=backend`: 70 lulus. `npm test --workspace=frontend`: 12 lulus. `npm run lint`: bersih. `npm run build`: berhasil. Klik-tembus Playwright dengan akun Divisi dan HRD bergantian (1280px dan 390px): 27/27 lulus, mencakup ringkasan error dan fokus ke field, nomor REQ, minta revisi tanpa catatan ditolak, revisi dengan nomor tetap, persetujuan dengan jumlah yang disahkan, batas pendaftaran tidak valid, buka kuota, penolakan dengan alasan di Jejak Tahap, portal tanpa nomor internal/alasan/PIC, filter jurusan, tanpa overflow, kontrol minimal 44px, tanpa error JavaScript. Data uji dihapus dari `pkl_db`.

**Catatan:**

- Kriteria "Selesai bila" Fase 2 terpenuhi: alur Draft sampai Dibuka berjalan, transisi tidak sah ditolak (test backend), portal publik tidak membocorkan data internal (test backend dan klik-tembus).
- Pengujian browser memakai server terpisah di port 3011/5191 karena proses `npm run dev` lama masih memegang port 3010/5190.

## 2026-10-31: Fase 2 backend: kebutuhan Divisi, review HRD, publikasi kuota

**Ruang lingkup:** backend | docs

**Alasan:** Fase 2 instruksi bagian 10: pengajuan kebutuhan PKL oleh Divisi dengan state machine 6.1, review HRD, publikasi kuota, dan portal publik yang tidak membocorkan data internal.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261031043811_kebutuhan_kuota/`: tabel `placement_requests`, `placement_request_majors`, `document_sequences`, enum jenis dan status pengajuan.
- `backend/src/utils/document-number.js`: nomor dokumen per jenis per tahun lewat `INSERT ... ON CONFLICT`, aman untuk transaksi bersamaan.
- `backend/src/modules/requests/`: daftar dan detail dengan scoping divisi, buat dan ubah draft, ajukan (nomor dibuat saat pengajuan pertama), review (setuju dengan jumlah yang disahkan, revisi, tolak), buka kuota, `markFulfilled` untuk Fase 4. Transisi bersyarat pada status lama, tercatat di audit log, email status ke PIC.
- `backend/src/modules/public/`: `GET /public/quotas`, `/quotas/filters`, `/quotas/:id` dengan rate limit dan hanya field aman.
- `backend/src/modules/notifications/templates/status-kebutuhan.txt`: email status pengajuan ke PIC.
- `backend/tests/requests.test.js`: tabel transisi, alur lengkap, transisi tidak sah, validasi, scoping, nomor dokumen bersamaan, portal publik.
- `docs/api.md`: endpoint Fase 2.

**Verifikasi:** `npm test --workspace=backend`: 70 lulus, 0 gagal. `npm run lint --workspace=backend`: bersih. `prisma migrate dev` berhasil.

**Catatan:**

- Notifikasi status ke PIC baru lewat email. Instruksi meminta email dan DBIS; channel DBIS ditambahkan setelah adapter dibuat di Fase 6.
- Sisa kuota di portal sementara sama dengan jumlah, karena peserta diterima baru ada di Fase 4 (`countFilled` di `public.service.js`).
- Nomor pengajuan dibuat saat pertama kali diajukan, bukan saat draft dibuat.

## 2026-10-31: Fase 1 frontend: pengguna, referensi, sekolah dan MOU, proposal MOU

**Ruang lingkup:** frontend | backend

**Alasan:** menyelesaikan Fase 1 (instruksi bagian 10): halaman kelola referensi, daftar sekolah beserta status MOU, formulir MOU, dan daftar proposal, sehingga HRD bisa menambah sekolah, mengunggah MOU, memvalidasi, dan melihat MOU yang akan habis.

**Perubahan:**

- `frontend/src/views/admin/`: `SchoolsView` (filter status MOU, pencarian), `SchoolCreateView`, `SchoolDetailView` (unggah, lengkapi, validasi, unduh, arsip MOU; proposal sekolah; ubah dan hapus sekolah), `ProposalsView` (filter, buat proposal, bisa dibuka dari halaman sekolah), `ProposalDetailView` (Jejak Tahap, aksi sesuai status, MOU bertanda tangan, riwayat dan catatan), `ReferencesView` (divisi beserta workshop, jurusan, tampilkan nonaktif), `UsersView` (tambah, ubah, nonaktifkan, kirim ulang tautan; khusus admin).
- `frontend/src/views/HomeView.vue`: antrean "MOU berakhir dalam 90 hari" untuk HRD dan admin.
- `frontend/src/components/`: `FileField` (unggah langsung, jenis dan batas ukuran dari settings), `SelectInput`, `TextArea`, `SchoolForm`, `ListPager`. `SidebarNav` menandai menu induk di halaman detail lewat `meta.menu`.
- `frontend/src/lib/`: `use-url-list.js` (daftar dengan filter di URL), `upload-rules.js`, label status ringkasan MOU dan jenis sekolah, urutan tahap proposal; menu Sekolah dan MOU, Proposal MOU, Referensi, Pengguna.
- `frontend/src/api/`: `files.js` (unggah, unduh lewat blob karena butuh header token), `users.js`, `references.js`, `schools.js`; `client.js` mendukung respons mentah untuk unduhan.
- `frontend/vite.config.js`: `API_PROXY_TARGET` untuk mengganti alamat backend (bawaan tetap port 3010).
- `backend/src/modules/schools/mou-proposals.service.js`: riwayat "diubah" hanya mencatat isian yang benar-benar berubah, dengan nama yang dipahami pengguna (sebelumnya menampilkan nama field `fileId`).

**Verifikasi:** `npm test --workspace=backend`: 61 lulus. `npm test --workspace=frontend`: 12 lulus. `npm run lint`: bersih. `npm run build`: berhasil. Klik-tembus Playwright (1280px dan 390px) sebagai HRD dan admin: 36/36 lulus, mencakup tambah sekolah, unggah MOU, validasi tak lengkap, tanggal tidak valid, validasi menjadi Aktif, unduh file, arsip, proposal dari Draft sampai Ditandatangani, catatan, referensi (duplikat, workshop, nonaktif), buat akun divisi, tanpa overflow horizontal, kontrol minimal 44px, dan tanpa error JavaScript. Data uji dihapus dari `pkl_db` setelahnya.

**Catatan:**

- Dua temuan dari klik-tembus sudah diperbaiki: error "file proposal belum diunggah" tidak tampil di dialog transisi, dan tautan nama sekolah di detail proposal kurang dari 44px di HP.
- Kriteria "Selesai bila" Fase 1 terpenuhi: HRD bisa menambah sekolah, mengunggah dan memvalidasi MOU, dan melihat sekolah dengan MOU yang akan habis (beranda dan filter daftar sekolah); `hasActiveMou` teruji.

## 2026-10-31: Fase 1 backend: pengguna, referensi, sekolah, MOU, proposal MOU

**Ruang lingkup:** backend | docs

**Alasan:** Fase 1 instruksi bagian 10: master referensi dan manajemen MOU, karena pendaftaran (Fase 3) wajib menolak sekolah tanpa MOU aktif.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261031041625_referensi_mou/`: tabel `mou`, `mou_proposals`, `mou_proposal_logs`, `reminder_logs` (UNIQUE `type, entity_id, scheduled_for`), enum status MOU dan status proposal.
- `backend/src/modules/users/`: CRUD pengguna khusus admin. Akun baru menerima tautan pembuatan kata sandi lewat outbox (template `akun-baru`), penugasan divisi/sekolah divalidasi per peran, nonaktif mencabut sesi, perubahan tercatat di audit log.
- `backend/src/modules/references/references.*`: divisi (beserta workshop), workshop, jurusan. Baca untuk semua peran yang masuk, kelola oleh admin dan HRD, nama unik tanpa memperhatikan huruf besar kecil, tanpa hapus.
- `backend/src/modules/schools/`: sekolah (soft delete, ringkasan dan filter status MOU dihitung dari tanggal), MOU (unggah sebagai draft, lengkapi, validasi, arsip, daftar akan berakhir, `hasActiveMou`), proposal MOU (state machine, catatan wajib saat dikembalikan dan saat mencatat respons, MOU final otomatis menjadi MOU draft), pengingat MOU.
- `backend/src/modules/notifications/reminders.repository.js`: klaim pengingat yang aman dari pengiriman ganda.
- `backend/src/modules/notifications/templates/`: `akun-baru.txt`, `mou-akan-berakhir.txt`.
- `backend/src/modules/auth/auth.service.js`: `sendPasswordLink` dipakai bersama lupa kata sandi dan akun baru; atur ulang kata sandi sekaligus menandai email terverifikasi.
- `backend/src/modules/references/settings.*`: kunci `account_invite_ttl_hours`, endpoint `GET /settings/upload-rules` untuk semua pengguna yang masuk.
- `backend/src/jobs/index.js`: job 00.05 (MOU kedaluwarsa) dan 07.00 (pengingat MOU).
- `backend/src/utils/dates.js`: tanggal kalender `YYYY-MM-DD` dan "hari ini" zona Asia/Jakarta.
- `backend/src/routes.js`: route `/users`, `/divisions`, `/workshops`, `/majors`, `/schools`, `/mou`, `/mou-proposals`. Kategori file `proposal_mou`.
- `backend/tests/`: `mou.test.js`, `proposals.test.js`, `schools-references.test.js`, `users.test.js`, helper data uji.
- `docs/api.md`: endpoint Fase 1, job harian, kode error baru.

**Verifikasi:** `npm test --workspace=backend`: 60 lulus, 0 gagal (24 baru, termasuk `hasActiveMou` untuk aktif, belum mulai, kedaluwarsa, draft, arsip, dan batas hari pertama/terakhir; pengingat MOU tidak ganda per ambang). `npm run lint --workspace=backend`: bersih. `prisma migrate dev` berhasil di `pkl_db`.

**Catatan:**

- Proposal MOU punya kolom tambahan `judul` (isi pengajuan) dan `mou_id` (MOU hasil tanda tangan) di luar daftar kolom instruksi 5.2.
- MOU yang sudah divalidasi tidak bisa diubah; koreksi dilakukan dengan mengarsipkan lalu mengunggah MOU baru.
- Status ringkasan MOU di daftar sekolah: `aktif`, `akan_berakhir` (dalam ambang pengingat terjauh), `belum_berlaku`, `draft`, `kedaluwarsa`, `tidak_ada`.

## 2026-10-31: Fase 0 frontend: token, tema, layout, login, komponen dasar

**Ruang lingkup:** frontend | docs

**Alasan:** menyelesaikan bagian frontend Fase 0 (instruksi bagian 10): fondasi tampilan sesuai DESIGN.md dan warna.md, sesi login per peran, dan halaman monitoring notifikasi untuk membuktikan alur outbox dari UI.

**Perubahan:**

- `frontend/src/assets/main.css`: token warna warna.md di `@theme`, mode gelap untuk pilihan Gelap dan Ikuti sistem, huruf IBM Plex, penanda fokus 2px, `prefers-reduced-motion`.
- `frontend/src/main.js`, `index.html`: memuat IBM Plex Sans 400/500/600 dan Mono 400/500 dari npm, memasang tema sebelum render, ikon tab kosong (logo belum ada).
- `frontend/src/api/`: `client.js` menggantikan `services/api.js` (prefix `/api/v1`, token di memori, refresh otomatis sekali saat 401), `auth.js`, `notifications.js`.
- `frontend/src/stores/`: `auth` (pulihkan sesi dari cookie, login, logout, satu refresh untuk banyak 401), `theme` (Terang/Gelap/Ikuti sistem disimpan di perangkat), `toast` (hanya konfirmasi berhasil).
- `frontend/src/router/index.js`: rute `/masuk`, `/lupa-kata-sandi`, `/atur-ulang-kata-sandi`, `/`, `/notifikasi`, `/tanpa-akses`, halaman tidak ditemukan; guard login dan peran.
- `frontend/src/layouts/`: `AppLayout` (sidebar 256px tetap mulai 1024px, laci `<dialog>` dengan tombol Menu di bawahnya, bilah atas 56px), `PublicLayout` (kepala biru navigasi, `[NAMA PERUSAHAAN]`).
- `frontend/src/components/`: `BaseButton` (utama, sekunder, bahaya, teks; 44px), `BaseField`, `TextInput`, `StatusChip`, `InlineAlert`, `StateMessage`, `BaseDialog`, `StageTrail` (Jejak Tahap), `DocNumber`, `ToastRegion`, `UserMenu`, `SidebarNav`, `AppIcon` (pembungkus ikon Carbon).
- `frontend/src/lib/`: `status.js` (satu-satunya pemetaan nilai status ke label dan warna), `format.js` (tanggal, jam WIB, angka, rekening), `navigation.js` (menu per peran).
- `frontend/src/views/`: halaman masuk, lupa dan atur ulang kata sandi, beranda per peran (HRD/admin: antrean notifikasi gagal), Notifikasi (filter, cari, halaman, kirim ulang, email uji coba untuk admin), tanpa akses, tidak ditemukan.
- `frontend/vite.config.js`, `.env.example`, `package.json`: proxy dan `VITE_API_BASE_URL` ke `/api/v1`, konfigurasi `vitest` (jsdom), script `test`.
- `docs/DESIGN.md`: pustaka ikon diputuskan Carbon beserta alasannya.
- `README.md`: ditulis ulang dalam Bahasa Indonesia sesuai setup baru (JWT, seed, test, prefix `/api/v1`).

**Verifikasi:** `npm test --workspace=frontend`: 12 lulus, 0 gagal. `npm test --workspace=backend`: 36 lulus. `npm run lint`: bersih. `npm run build`: berhasil. Klik-tembus Playwright pada `npm run dev` (Chromium, 1280px, 820px, 390px): 39/39 lulus, mencakup redirect login, error per field, login per peran, guard peran, filter dan pencarian, dialog (Escape dan fokus kembali), kirim ulang, email uji coba sampai terkirim oleh worker, tema gelap, laci HP, keluar, lupa/atur ulang kata sandi, tanpa overflow horizontal, semua kontrol minimal 44px di bawah 1024px, dan tanpa error JavaScript.

**Catatan:**

- Rate limit login (10 per 15 menit per IP) ikut terpicu saat uji klik berulang; penghitungnya di memori dan kosong lagi saat backend direstart.
- Akun sekolah belum bisa dibuat lewat aplikasi; registrasi dan verifikasi email sekolah dikerjakan di Fase 3.
- `StageTrail` dan `DocNumber` belum dipakai di halaman mana pun; keduanya dipakai mulai Fase 2.

## 2026-10-31: Fase 0 backend: auth, files, settings, audit, outbox

**Ruang lingkup:** backend | docs

**Alasan:** memulai Fase 0 sesuai instruksi bagian 10: merapikan kerangka ke struktur per modul dan membangun fondasi yang dipakai semua fase berikutnya.

**Perubahan:**

- `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261031034932_fondasi/`: tabel `users`, `refresh_tokens`, `divisions`, `workshops`, `majors`, `schools`, `settings`, `files`, `secure_tokens`, `audit_logs`, `notification_outbox` beserta enum peran, jenis sekolah, tujuan token, channel, dan status notifikasi.
- `backend/prisma/seed.js`: nilai awal `settings`, akun admin (`SEED_ADMIN_PASSWORD`), dan di luar produksi data contoh divisi/workshop/jurusan/sekolah serta akun hrd, divisi, sekolah (`SEED_DEV_PASSWORD`).
- `backend/src/modules/`: struktur per modul menggantikan folder per lapisan. Modul `auth` (login, refresh berotasi, logout, me, lupa/atur ulang kata sandi), `users` (repository), `files` (unggah dan unduh), `references/settings`, `audit`, `notifications` (template file, outbox, worker, monitoring), `health`.
- `backend/src/middleware/`: `auth.js` (`authenticate`, `authorize`), `validate.js`, `upload.js`, `rate-limit.js`, `request-log.js`. `error-handler.js` menangani error multer dan memakai logger.
- `backend/src/config/`: `env.js` mewajibkan `JWT_SECRET` dan `APP_BASE_URL` (plus `SMTP_HOST`/`SMTP_FROM` di produksi), `logger.js`, `mail.js`, `zod.js` (pesan validasi bahasa Indonesia), `settings-definitions.js` (daftar tunggal kunci settings beserta validasinya).
- `backend/src/routes.js`, `app.js`: prefix diubah dari `/api` ke `/api/v1`. `server.js` menjalankan cron worker outbox (`src/jobs/`).
- `backend/src/utils/`: `successList` untuk respons daftar dengan `meta`, `pagination.js`, `tokens.js`.
- `backend/tests/`, `backend/vitest.config.js`: test integrasi dengan database terpisah `<nama>_test`.
- `backend/package.json`, `package-lock.json`: dependency `argon2`, `jsonwebtoken`, `multer`, `nodemailer`, `node-cron`, `express-rate-limit`, `file-type`, dev `vitest`, `supertest`; script `test`, `prisma:seed`, `prisma:reset`. Dependency frontend (`@fontsource/ibm-plex-*`, `@carbon/icons`, dev `vitest`, `jsdom`, `@vue/test-utils`) ikut terpasang di lockfile yang sama.
- `backend/.env.example`: variabel baru (JWT, SMTP, storage, jobs, log, seed).
- `.gitignore`: `backend/storage/`.
- `docs/api.md`: baru, daftar endpoint Fase 0 dan kode error.
- `CLAUDE.md`: aturan ke-4, tanpa atribusi Claude di commit dan PR.

**Verifikasi:** `npm test --workspace=backend`: 36 lulus, 0 gagal (4 file: auth, files, notifications, settings-audit). `npm run lint --workspace=backend`: bersih. `prisma migrate dev` dan `prisma db seed` berhasil di `pkl_db`; `GET /api/v1/health` dan login admin dicoba manual lewat curl.

**Catatan:**

- Refresh token berupa token acak yang di-hash, bukan JWT, supaya bisa dicabut. Karena itu `JWT_REFRESH_SECRET` dari instruksi bagian 3 tidak dipakai.
- Prisma menolak `migrate reset` yang dijalankan agen AI. Test memakai `prisma migrate deploy` ke database `_test` lalu mengosongkan tabel per test; pengosongan menolak berjalan di database yang namanya tidak berakhiran `_test`.
- Channel `dbis` di outbox selalu gagal dengan pesan "Channel DBIS belum tersedia" sampai adapter dibangun di Fase 6.
- Konfigurasi seed masih di `package.json#prisma`; Prisma memberi peringatan bahwa ini dihapus di Prisma 7.
- `.env` lokal ditambah `APP_BASE_URL`, `JWT_SECRET`, `STORAGE_PATH`, dan kata sandi seed acak. File ini tidak di-commit.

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
