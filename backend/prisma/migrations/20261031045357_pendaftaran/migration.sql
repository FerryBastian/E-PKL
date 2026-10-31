-- CreateEnum
CREATE TYPE "application_source" AS ENUM ('sekolah', 'siswa');

-- CreateEnum
CREATE TYPE "applicant_status" AS ENUM ('pengajuan_masuk', 'interview', 'diterima', 'ditolak');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "approved_at" TIMESTAMPTZ(6),
ADD COLUMN     "approved_by" INTEGER,
ADD COLUMN     "phone" TEXT;

-- CreateTable
CREATE TABLE "applications" (
    "id" SERIAL NOT NULL,
    "no_registrasi" TEXT NOT NULL,
    "request_id" INTEGER NOT NULL,
    "school_id" INTEGER NOT NULL,
    "source" "application_source" NOT NULL,
    "submitted_by_user_id" INTEGER,
    "contact_name" TEXT NOT NULL,
    "contact_email" TEXT NOT NULL,
    "contact_phone" TEXT NOT NULL,
    "surat_pengajuan_file_id" INTEGER NOT NULL,
    "submitted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_students" (
    "id" SERIAL NOT NULL,
    "application_id" INTEGER NOT NULL,
    "no_registrasi_peserta" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "major_id" INTEGER NOT NULL,
    "nisn_nim" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "status" "applicant_status" NOT NULL DEFAULT 'pengajuan_masuk',
    "reject_reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "application_students_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "applications_no_registrasi_key" ON "applications"("no_registrasi");

-- CreateIndex
CREATE INDEX "applications_request_id_idx" ON "applications"("request_id");

-- CreateIndex
CREATE INDEX "applications_school_id_idx" ON "applications"("school_id");

-- CreateIndex
CREATE UNIQUE INDEX "application_students_no_registrasi_peserta_key" ON "application_students"("no_registrasi_peserta");

-- CreateIndex
CREATE INDEX "application_students_status_idx" ON "application_students"("status");

-- CreateIndex
CREATE INDEX "application_students_nisn_nim_idx" ON "application_students"("nisn_nim");

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "placement_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_submitted_by_user_id_fkey" FOREIGN KEY ("submitted_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_surat_pengajuan_file_id_fkey" FOREIGN KEY ("surat_pengajuan_file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_students" ADD CONSTRAINT "application_students_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_students" ADD CONSTRAINT "application_students_major_id_fkey" FOREIGN KEY ("major_id") REFERENCES "majors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Akun yang sudah ada dibuat oleh seed atau admin, jadi dianggap sudah disetujui.
UPDATE "users" SET "approved_at" = "created_at" WHERE "approved_at" IS NULL;
