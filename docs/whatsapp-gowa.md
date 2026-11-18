# Pengiriman WhatsApp dengan GOWA

Panduan menyalakan pengiriman WhatsApp E-PKL. WhatsApp mendampingi email: semua notifikasi email ikut terkirim ke WhatsApp bila nomor penerima diketahui. Aturannya ada di [instruksi-alur-pengeerjaan.md](instruksi-alur-pengeerjaan.md) bagian 9.

GOWA adalah layanan terpisah di folder `gowa/` (repo `aldinokemal/go-whatsapp-web-multidevice`, lisensi MIT). Folder ini tidak ikut repo E-PKL, jadi di server baru perlu di-clone lagi. Nomor pengirim ditentukan oleh HP yang ditautkan ke GOWA, jadi tidak tersimpan di repo ini.

## Risiko yang perlu diketahui

- GOWA bukan API resmi WhatsApp. Ia tersambung sebagai perangkat tertaut, dan WhatsApp bisa memblokir nomor yang mengirim pesan otomatis. Bila nomor diblokir, email tetap terkirim.
- Gunakan nomor khusus sistem. Jangan dipakai bersamaan untuk chat pribadi dalam jumlah banyak.
- GOWA menyimpan semua chat nomor yang ditautkan di `gowa/storages/chatstorage.db`, termasuk riwayat chat lama yang ikut tersinkron saat QR dipindai. Penyimpanan ini tidak bisa dimatikan: `WHATSAPP_CHAT_STORAGE` di contoh `.env` tidak dibaca oleh GOWA. Karena itu nomor yang dipakai untuk chat pribadi membuat isi chat pribadinya ikut tersimpan di server.
- Penerima termasuk siswa di bawah 18 tahun, dan pesan bisa berisi tautan pribadi. Pesan yang sudah terkirim tersimpan di HP penerima.

## Saklar sementara

Sejak 2026-11-18 pengiriman email dan WhatsApp bisa dimatikan tanpa mencabut GOWA atau SMTP: isi `MESSAGING_PAUSED=true` di `backend/.env` lalu mulai ulang backend. Pesan tetap tercatat di Pesan keluar berstatus Ditahan dan tidak pernah dikirim otomatis, juga setelah saklar diganti `false`. Rinciannya di `docs/instruksi-alur-pengeerjaan.md` bagian 9.

## Menyalakan

Butuh Docker, atau Go 1.26 untuk menjalankan dari sumber. Di Ubuntu 24.04, Docker dipasang dengan `sudo apt-get install docker.io docker-compose-v2 docker-buildx`, lalu `sudo systemctl enable --now docker`.

1. Salin konfigurasi: `cp gowa/src/.env.example gowa/src/.env`, lalu `chmod 600 gowa/src/.env`.
2. Di `gowa/src/.env`, ganti `APP_BASIC_AUTH` dengan satu pasang `user:kata-sandi` yang kuat (misalnya kata sandi dari `openssl rand -hex 24`).
3. Masih di `gowa/src/.env`, ubah isian bawaan berikut. Bila disalin apa adanya, nilai contohnya membocorkan atau membalas pesan yang masuk ke nomor sistem:

   ```env
   # Bawaannya dua alamat webhook.site milik pihak luar: setiap pesan masuk ikut diteruskan ke sana.
   WHATSAPP_WEBHOOK=
   # Bawaannya membalas semua pesan masuk dengan "Auto reply message".
   WHATSAPP_AUTO_REPLY=
   # Foto dan dokumen yang dikirim orang ke nomor sistem tidak perlu disimpan di server.
   WHATSAPP_AUTO_DOWNLOAD_MEDIA=false
   # Server MCP tidak dipakai E-PKL.
   MCP_ENABLED=false
   ```

4. Di `gowa/docker-compose.yml`, ubah port menjadi `127.0.0.1:3000:3000`, supaya GOWA hanya bisa dihubungi dari server ini, dan `restart` menjadi `unless-stopped`, supaya GOWA menyala lagi setelah server dimulai ulang.
5. Jalankan `docker compose up -d --build` dari folder `gowa/`.
6. Buka `http://localhost:3000`, masuk dengan user dan kata sandi tadi, lalu tautkan nomor pengirim dari HP: WhatsApp, Perangkat tertaut, Tautkan perangkat, lalu pindai QR.
7. Di `backend/.env`, isi:

   ```env
   GOWA_BASE_URL=http://localhost:3000
   GOWA_BASIC_AUTH=user:kata-sandi
   ```

   `GOWA_DEVICE_ID` hanya perlu diisi bila GOWA memegang lebih dari satu nomor.
8. Mulai ulang backend. Saat pengembangan, `npm run dev` tidak memantau `.env`, jadi hentikan lalu jalankan lagi.
9. Masuk sebagai admin, buka Pesan keluar, tekan **Kirim WhatsApp uji coba**, lalu kirim ke nomor Anda sendiri. Status dan alasan gagal tampil di daftar itu.

## Sesudah menyala

- Isi Nomor HP akun HRD, Admin, dan Divisi di menu Pengguna. Tanpa nomor, akun itu hanya menerima email.
- Bila GOWA mati atau sesi WhatsApp terputus, pesan dicoba tiga kali lalu berstatus Gagal di Pesan keluar, dan bisa dikirim ulang. Tautkan lagi nomornya dari dashboard GOWA bila sesi terputus.
- Mematikan WhatsApp: kosongkan `GOWA_BASE_URL` lalu mulai ulang backend. Pesan WhatsApp baru berhenti diantrekan, dan email tetap berjalan.
