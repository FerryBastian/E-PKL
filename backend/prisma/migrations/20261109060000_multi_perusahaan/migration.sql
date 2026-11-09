-- E-PKL untuk dua perusahaan (docs/multi-perusahaan.md, keputusan pengguna 2026-11-09).
-- Data yang sudah ada menjadi milik DTECH. Identitas DTECH diambil dari pengaturan company_profile bila ada;
-- identitas BMI masih isian sementara bertanda [ ] sampai pengguna mengirim data aslinya.

-- CreateTable
CREATE TABLE "companies" (
    "id" SERIAL NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "nama_singkat" TEXT NOT NULL,
    "alamat" TEXT NOT NULL,
    "kota" TEXT NOT NULL,
    "maps_url" TEXT,
    "logo_file_id" INTEGER,
    "tema" TEXT NOT NULL DEFAULT 'biru',
    "penanda_tangan" TEXT NOT NULL,
    "jabatan_penanda_tangan" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- Isi perusahaan
INSERT INTO "companies" ("kode", "nama", "nama_singkat", "alamat", "kota", "maps_url", "tema", "penanda_tangan", "jabatan_penanda_tangan", "updated_at")
SELECT 'dtech',
  COALESCE(s.value->>'name', 'PT DTech Inovasi Indonesia'), 'DTECH',
  COALESCE(s.value->>'address', 'Jl Nusantara 18 Canden, Salatiga, Indonesia 50742'),
  COALESCE(s.value->>'city', 'Salatiga'), s.value->>'mapsUrl', 'biru',
  COALESCE(s.value->>'signerName', '[NAMA PENANDA TANGAN]'), COALESCE(s.value->>'signerTitle', 'HR Department'), CURRENT_TIMESTAMP
FROM (SELECT 1) AS one LEFT JOIN "settings" s ON s."key" = 'company_profile';
INSERT INTO "companies" ("kode", "nama", "nama_singkat", "alamat", "kota", "tema", "penanda_tangan", "jabatan_penanda_tangan", "updated_at")
VALUES ('bmi', '[NAMA PT BMI]', 'BMI', '[ALAMAT BMI]', '[KOTA BMI]', 'merah', '[NAMA PENANDA TANGAN BMI]', '[JABATAN PENANDA TANGAN BMI]', CURRENT_TIMESTAMP);

-- DropIndex
DROP INDEX "divisions_name_key";

-- DropIndex
DROP INDEX "letters_nomor_key";

-- DropIndex
DROP INDEX "message_threads_school_id_key";

-- DropIndex
DROP INDEX "worktime_validations_periode_key";

-- applications: kolom perusahaan, isi DTECH untuk data lama
ALTER TABLE "applications" ADD COLUMN "company_id" INTEGER;

UPDATE "applications" SET "company_id" = (SELECT "id" FROM "companies" WHERE "kode" = 'dtech');

ALTER TABLE "applications" ALTER COLUMN "company_id" SET NOT NULL;

-- divisions: kolom perusahaan, isi DTECH untuk data lama
ALTER TABLE "divisions" ADD COLUMN "company_id" INTEGER;

UPDATE "divisions" SET "company_id" = (SELECT "id" FROM "companies" WHERE "kode" = 'dtech');

ALTER TABLE "divisions" ALTER COLUMN "company_id" SET NOT NULL;

-- letters: kolom perusahaan, isi DTECH untuk data lama
ALTER TABLE "letters" ADD COLUMN "company_id" INTEGER;

UPDATE "letters" SET "company_id" = (SELECT "id" FROM "companies" WHERE "kode" = 'dtech');

ALTER TABLE "letters" ALTER COLUMN "company_id" SET NOT NULL;

-- message_threads: kolom perusahaan, isi DTECH untuk data lama
ALTER TABLE "message_threads" ADD COLUMN "company_id" INTEGER;

UPDATE "message_threads" SET "company_id" = (SELECT "id" FROM "companies" WHERE "kode" = 'dtech');

ALTER TABLE "message_threads" ALTER COLUMN "company_id" SET NOT NULL;

-- mou: kolom perusahaan, isi DTECH untuk data lama
ALTER TABLE "mou" ADD COLUMN "company_id" INTEGER;

UPDATE "mou" SET "company_id" = (SELECT "id" FROM "companies" WHERE "kode" = 'dtech');

ALTER TABLE "mou" ALTER COLUMN "company_id" SET NOT NULL;

-- mou_proposals: kolom perusahaan, isi DTECH untuk data lama
ALTER TABLE "mou_proposals" ADD COLUMN "company_id" INTEGER;

UPDATE "mou_proposals" SET "company_id" = (SELECT "id" FROM "companies" WHERE "kode" = 'dtech');

ALTER TABLE "mou_proposals" ALTER COLUMN "company_id" SET NOT NULL;

-- orientation_sessions: kolom perusahaan, isi DTECH untuk data lama
ALTER TABLE "orientation_sessions" ADD COLUMN "company_id" INTEGER;

UPDATE "orientation_sessions" SET "company_id" = (SELECT "id" FROM "companies" WHERE "kode" = 'dtech');

ALTER TABLE "orientation_sessions" ALTER COLUMN "company_id" SET NOT NULL;

-- participants: kolom perusahaan, isi DTECH untuk data lama
ALTER TABLE "participants" ADD COLUMN "company_id" INTEGER;

UPDATE "participants" SET "company_id" = (SELECT "id" FROM "companies" WHERE "kode" = 'dtech');

ALTER TABLE "participants" ALTER COLUMN "company_id" SET NOT NULL;

-- placement_requests: kolom perusahaan, isi DTECH untuk data lama
ALTER TABLE "placement_requests" ADD COLUMN "company_id" INTEGER;

UPDATE "placement_requests" SET "company_id" = (SELECT "id" FROM "companies" WHERE "kode" = 'dtech');

ALTER TABLE "placement_requests" ALTER COLUMN "company_id" SET NOT NULL;

-- users: kolom perusahaan, isi DTECH untuk data lama
ALTER TABLE "users" ADD COLUMN "company_id" INTEGER;

UPDATE "users" SET "company_id" = (SELECT "id" FROM "companies" WHERE "kode" = 'dtech') WHERE "role" IN ('hrd', 'divisi');

-- worktime_validations: kolom perusahaan, isi DTECH untuk data lama
ALTER TABLE "worktime_validations" ADD COLUMN "company_id" INTEGER;

UPDATE "worktime_validations" SET "company_id" = (SELECT "id" FROM "companies" WHERE "kode" = 'dtech');

ALTER TABLE "worktime_validations" ALTER COLUMN "company_id" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "companies_kode_key" ON "companies"("kode");

-- CreateIndex
CREATE INDEX "applications_company_id_idx" ON "applications"("company_id");

-- CreateIndex
CREATE INDEX "divisions_company_id_idx" ON "divisions"("company_id");

-- CreateIndex
CREATE UNIQUE INDEX "divisions_company_id_name_key" ON "divisions"("company_id", "name");

-- CreateIndex
CREATE INDEX "letters_company_id_idx" ON "letters"("company_id");

-- CreateIndex
CREATE UNIQUE INDEX "letters_company_id_nomor_key" ON "letters"("company_id", "nomor");

-- CreateIndex
CREATE INDEX "message_threads_company_id_idx" ON "message_threads"("company_id");

-- CreateIndex
CREATE UNIQUE INDEX "message_threads_school_id_company_id_key" ON "message_threads"("school_id", "company_id");

-- CreateIndex
CREATE INDEX "mou_company_id_idx" ON "mou"("company_id");

-- CreateIndex
CREATE INDEX "mou_proposals_company_id_idx" ON "mou_proposals"("company_id");

-- CreateIndex
CREATE INDEX "orientation_sessions_company_id_idx" ON "orientation_sessions"("company_id");

-- CreateIndex
CREATE INDEX "participants_company_id_idx" ON "participants"("company_id");

-- CreateIndex
CREATE INDEX "placement_requests_company_id_idx" ON "placement_requests"("company_id");

-- CreateIndex
CREATE INDEX "users_company_id_idx" ON "users"("company_id");

-- CreateIndex
CREATE INDEX "worktime_validations_company_id_idx" ON "worktime_validations"("company_id");

-- CreateIndex
CREATE UNIQUE INDEX "worktime_validations_company_id_periode_key" ON "worktime_validations"("company_id", "periode");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "divisions" ADD CONSTRAINT "divisions_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mou" ADD CONSTRAINT "mou_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mou_proposals" ADD CONSTRAINT "mou_proposals_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_requests" ADD CONSTRAINT "placement_requests_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participants" ADD CONSTRAINT "participants_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "letters" ADD CONSTRAINT "letters_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orientation_sessions" ADD CONSTRAINT "orientation_sessions_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worktime_validations" ADD CONSTRAINT "worktime_validations_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_threads" ADD CONSTRAINT "message_threads_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
