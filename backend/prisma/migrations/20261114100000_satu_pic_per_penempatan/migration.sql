-- Satu penempatan (divisi dan workshop) hanya punya satu PIC Divisi aktif (keputusan pengguna 2026-11-14). PIC tingkat
-- divisi (tanpa workshop) juga satu per divisi: COALESCE menjadikan "tanpa workshop" satu nilai, karena NULL di indeks
-- unik Postgres dianggap berbeda. Akun nonaktif tidak dihitung. Prisma belum mendukung indeks parsial di schema, jadi
-- indeks ini hanya ada di migration. Bila migration gagal, ada divisi dan workshop yang masih punya lebih dari satu PIC
-- aktif; nonaktifkan atau pindahkan salah satunya di menu Pengguna, lalu jalankan lagi.
CREATE UNIQUE INDEX "users_satu_pic_per_penempatan"
  ON "users" ("division_id", COALESCE("workshop_id", 0))
  WHERE "role" = 'divisi' AND "is_active";
