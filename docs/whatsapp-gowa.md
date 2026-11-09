# Pengiriman WhatsApp dengan GOWA

Panduan menyalakan pengiriman WhatsApp E-PKL. WhatsApp mendampingi email: semua notifikasi email ikut terkirim ke WhatsApp bila nomor penerima diketahui. Aturannya ada di [instruksi-alur-pengeerjaan.md](instruksi-alur-pengeerjaan.md) bagian 9.

GOWA adalah layanan terpisah di folder `gowa/` (repo `aldinokemal/go-whatsapp-web-multidevice`, lisensi MIT). Folder ini tidak ikut repo E-PKL, jadi di server baru perlu di-clone lagi. Nomor pengirim ditentukan oleh HP yang ditautkan ke GOWA, jadi tidak tersimpan di repo ini.

## Risiko yang perlu diketahui

- GOWA bukan API resmi WhatsApp. Ia tersambung sebagai perangkat tertaut, dan WhatsApp bisa memblokir nomor yang mengirim pesan otomatis. Bila nomor diblokir, email tetap terkirim.
- Gunakan nomor khusus sistem. Jangan dipakai bersamaan untuk chat pribadi dalam jumlah banyak.
- Penerima termasuk siswa di bawah 18 tahun, dan pesan bisa berisi tautan pribadi. Pesan yang sudah terkirim tersimpan di HP penerima.

## Menyalakan

Butuh Docker, atau Go 1.26 untuk menjalankan dari sumber.

1. Salin konfigurasi: `cp gowa/src/.env.example gowa/src/.env`.
2. Di `gowa/src/.env`, ganti `APP_BASIC_AUTH` dengan satu pasang `user:kata-sandi` yang kuat.
3. Di `gowa/docker-compose.yml`, ubah port menjadi `127.0.0.1:3000:3000`, supaya GOWA hanya bisa dihubungi dari server ini.
4. Jalankan `docker compose up -d --build` dari folder `gowa/`.
5. Buka `http://localhost:3000`, masuk dengan user dan kata sandi tadi, lalu tautkan nomor pengirim dari HP: WhatsApp, Perangkat tertaut, Tautkan perangkat, lalu pindai QR.
6. Di `backend/.env`, isi:

   ```env
   GOWA_BASE_URL=http://localhost:3000
   GOWA_BASIC_AUTH=user:kata-sandi
   ```

   `GOWA_DEVICE_ID` hanya perlu diisi bila GOWA memegang lebih dari satu nomor.
7. Mulai ulang backend.
8. Masuk sebagai admin, buka Pesan keluar, tekan **Kirim WhatsApp uji coba**, lalu kirim ke nomor Anda sendiri. Status dan alasan gagal tampil di daftar itu.

## Sesudah menyala

- Isi Nomor HP akun HRD, Admin, dan Divisi di menu Pengguna. Tanpa nomor, akun itu hanya menerima email.
- Bila GOWA mati atau sesi WhatsApp terputus, pesan dicoba tiga kali lalu berstatus Gagal di Pesan keluar, dan bisa dikirim ulang. Tautkan lagi nomornya dari dashboard GOWA bila sesi terputus.
- Mematikan WhatsApp: kosongkan `GOWA_BASE_URL` lalu mulai ulang backend. Pesan WhatsApp baru berhenti diantrekan, dan email tetap berjalan.
