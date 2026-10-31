# Dokumentasi API

Semua endpoint di bawah `/api/v1`. Format respons dan error mengikuti instruksi bagian 3. Dokumen ini diperbarui di setiap fase; versi OpenAPI disusun di Fase 8.

## Autentikasi

- Access token (JWT, 15 menit) dikirim di header `Authorization: Bearer <token>`.
- Refresh token acak disimpan di cookie httpOnly `epkl_refresh` (path `/api/v1/auth`, SameSite Strict, 7 hari). Di database hanya hash-nya yang disimpan.
- Setiap `POST /auth/refresh` merotasi refresh token. Token lama yang dipakai lagi lebih dari 30 detik setelah dirotasi dianggap dicuri, dan semua sesi pengguna itu dicabut.

## Endpoint Fase 0

| Metode dan path | Akses | Keterangan |
|---|---|---|
| `GET /health` | publik | Cek API dan koneksi database |
| `POST /auth/login` | publik, rate limit 10/15 menit | Body `{ email, password }`. Mengembalikan `{ accessToken, user }` dan memasang cookie refresh. Akun `sekolah` wajib sudah verifikasi email |
| `POST /auth/refresh` | cookie refresh | Mengembalikan `{ accessToken, user }` dan cookie baru |
| `POST /auth/logout` | cookie refresh | Mencabut refresh token, 204 |
| `GET /auth/me` | login | Profil: `id, name, email, role, division, school` |
| `POST /auth/forgot-password` | publik, rate limit 5/15 menit | Body `{ email }`. Jawaban selalu sama, terdaftar atau tidak. Tautan dikirim lewat outbox, berlaku sesuai `settings.reset_password_ttl_minutes` |
| `POST /auth/reset-password` | publik, rate limit 5/15 menit | Body `{ token, password }` (minimal 8 karakter). Token sekali pakai, semua sesi pengguna dicabut |
| `POST /files` | login | Multipart: `file`, `category` (`surat_pengajuan`, `mou`, `dokumen_peserta`, `surat`, `lainnya`). Tipe diperiksa dari isi file terhadap `settings.upload_allowed_mimes`, ukuran terhadap `settings.upload_max_size_mb` |
| `GET /files/:id` | login | Unduh. Fase 0: admin dan HRD semua file, pengguna lain hanya file unggahannya sendiri |
| `GET /settings` | admin, hrd | Semua parameter beserta nilai bawaan |
| `PATCH /settings/:key` | admin | Body `{ value }`, divalidasi per kunci (`backend/src/config/settings-definitions.js`), tercatat di audit log |
| `GET /notifications/outbox` | admin, hrd | Daftar outbox. Query `page, limit, search, sort, status, channel`. Isi email tidak ikut dikirim |
| `POST /notifications/:id/retry` | admin, hrd | Kirim ulang notifikasi berstatus `failed` |
| `POST /notifications/test-email` | admin | Body `{ recipient }`. Memasukkan email uji coba ke outbox |
| `GET /audit-logs` | admin, hrd | Query `page, limit, search, sort, entity, entityId, userId` |

## Kode error

| Kode | Status | Arti |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Isian tidak valid, rincian per field di `error.details` |
| `UNAUTHORIZED` | 401 | Token tidak ada, tidak valid, atau sesi berakhir |
| `INVALID_CREDENTIALS` | 401 | Email atau kata sandi salah |
| `EMAIL_NOT_VERIFIED` | 403 | Akun sekolah belum verifikasi email |
| `FORBIDDEN` | 403 | Peran tidak berhak |
| `NOT_FOUND` | 404 | Data atau alamat tidak ada |
| `INVALID_STATE` | 409 | Aksi tidak sesuai status data saat ini |
| `TOKEN_INVALID` | 400 | Tautan token kedaluwarsa atau sudah dipakai |
| `FILE_REQUIRED`, `BAD_UPLOAD` | 400 | File tidak dikirim atau field salah |
| `FILE_TOO_LARGE` | 413 | Melebihi batas ukuran |
| `UNSUPPORTED_FILE_TYPE` | 415 | Jenis file tidak diterima |
| `TOO_MANY_REQUESTS` | 429 | Terkena rate limit |

## Worker outbox

Cron tiap menit (`backend/src/jobs/index.js`) mengambil baris `pending` yang sudah jatuh tempo dengan `FOR UPDATE SKIP LOCKED`, mengirim, lalu menandai `sent`. Gagal dicoba ulang setelah 1 lalu 5 menit, dan menjadi `failed` setelah 3 percobaan. Tanpa `SMTP_HOST` (hanya di luar produksi) email tidak dikirim ke mana pun, isinya dicetak di log.
