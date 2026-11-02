-- Hanya instansi (sekolah/kampus) yang mendaftarkan PKL (instruksi bagian 4). Akun pemohon ditautkan ke instansinya
-- lewat form identitas; data instansi bisa berasal dari sumber data sekolah (NPSN) atau kampus.
ALTER TABLE "schools"
  ADD COLUMN "npsn" TEXT,
  ADD COLUMN "kampus_id" TEXT,
  ADD COLUMN "city" TEXT,
  ADD COLUMN "province" TEXT,
  ADD COLUMN "self_registered" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "schools_npsn_key" ON "schools"("npsn");
CREATE UNIQUE INDEX "schools_kampus_id_key" ON "schools"("kampus_id");

-- Siswa tidak lagi punya akun; mereka hanya memakai halaman publik lewat tautan di email. Akun yang dulu dibuat otomatis
-- untuk siswa (tertaut ke entri siswa, tanpa instansi, dan tidak pernah mengirim pengajuan) dinonaktifkan dan sesinya dicabut.
CREATE TEMP TABLE akun_siswa AS
  SELECT u.id FROM "users" u
  WHERE u.role = 'pemohon' AND u.school_id IS NULL
    AND EXISTS (SELECT 1 FROM "application_students" s WHERE s.user_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM "applications" a WHERE a.submitted_by_user_id = u.id);
UPDATE "users" SET "is_active" = false WHERE id IN (SELECT id FROM akun_siswa);
UPDATE "refresh_tokens" SET "revoked_at" = NOW() WHERE "revoked_at" IS NULL AND "user_id" IN (SELECT id FROM akun_siswa);
DROP TABLE akun_siswa;

-- Tautan entri siswa ke akun tidak dipakai lagi.
DROP INDEX IF EXISTS "application_students_user_id_idx";
ALTER TABLE "application_students" DROP CONSTRAINT IF EXISTS "application_students_user_id_fkey";
ALTER TABLE "application_students" DROP COLUMN "user_id";
