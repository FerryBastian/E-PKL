-- CreateEnum
CREATE TYPE "interview_status" AS ENUM ('dijadwalkan', 'hadir', 'tidak_hadir', 'dijadwal_ulang');

-- CreateEnum
CREATE TYPE "participant_status" AS ENUM ('menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif', 'selesai', 'mengundurkan_diri', 'dikembalikan');

-- CreateEnum
CREATE TYPE "account_owner" AS ENUM ('sendiri', 'orang_tua');

-- CreateEnum
CREATE TYPE "letter_type" AS ENUM ('permohonan', 'balasan', 'pengembalian', 'keterangan_pkl', 'perpanjangan');

-- CreateEnum
CREATE TYPE "letter_status" AS ENUM ('draft', 'diperiksa', 'disetujui', 'terkirim');

-- CreateTable
CREATE TABLE "interviews" (
    "id" SERIAL NOT NULL,
    "application_student_id" INTEGER NOT NULL,
    "scheduled_at" TIMESTAMPTZ(6) NOT NULL,
    "zoom_url" TEXT NOT NULL,
    "interviewer_id" INTEGER,
    "status" "interview_status" NOT NULL DEFAULT 'dijadwalkan',
    "catatan" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by" INTEGER,

    CONSTRAINT "interviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "participants" (
    "id" SERIAL NOT NULL,
    "kode_peserta" TEXT NOT NULL,
    "application_student_id" INTEGER NOT NULL,
    "request_id" INTEGER NOT NULL,
    "nama" TEXT NOT NULL,
    "school_id" INTEGER NOT NULL,
    "major_id" INTEGER NOT NULL,
    "nisn_nim" TEXT NOT NULL,
    "tempat_lahir" TEXT,
    "tanggal_lahir" DATE,
    "alamat" TEXT,
    "phone" TEXT,
    "phone_wali" TEXT,
    "email" TEXT NOT NULL,
    "tanggal_masuk" DATE NOT NULL,
    "tanggal_selesai" DATE NOT NULL,
    "division_id" INTEGER NOT NULL,
    "workshop_id" INTEGER,
    "bank_name" TEXT,
    "no_rekening" TEXT,
    "nama_pemilik_rekening" TEXT,
    "hubungan_pemilik" "account_owner",
    "status" "participant_status" NOT NULL DEFAULT 'menunggu_data',
    "is_minor" BOOLEAN NOT NULL DEFAULT false,
    "email_verified_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by" INTEGER,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "letter_templates" (
    "id" SERIAL NOT NULL,
    "type" "letter_type" NOT NULL,
    "name" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "perihal" TEXT NOT NULL,
    "variables" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by" INTEGER,

    CONSTRAINT "letter_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "letters" (
    "id" SERIAL NOT NULL,
    "type" "letter_type" NOT NULL,
    "nomor" TEXT NOT NULL,
    "tanggal" DATE NOT NULL,
    "template_id" INTEGER,
    "school_id" INTEGER,
    "participant_id" INTEGER,
    "application_id" INTEGER,
    "file_id" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" "letter_status" NOT NULL DEFAULT 'draft',
    "created_by" INTEGER,
    "checked_by" INTEGER,
    "approved_by" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "letters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "letter_deliveries" (
    "id" SERIAL NOT NULL,
    "letter_id" INTEGER NOT NULL,
    "channel" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "outbox_id" INTEGER,
    "sent_at" TIMESTAMPTZ(6),
    "status" TEXT NOT NULL DEFAULT 'antre',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "letter_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "interviews_application_student_id_idx" ON "interviews"("application_student_id");

-- CreateIndex
CREATE INDEX "interviews_scheduled_at_idx" ON "interviews"("scheduled_at");

-- CreateIndex
CREATE UNIQUE INDEX "participants_kode_peserta_key" ON "participants"("kode_peserta");

-- CreateIndex
CREATE UNIQUE INDEX "participants_application_student_id_key" ON "participants"("application_student_id");

-- CreateIndex
CREATE INDEX "participants_tanggal_masuk_tanggal_selesai_idx" ON "participants"("tanggal_masuk", "tanggal_selesai");

-- CreateIndex
CREATE INDEX "participants_division_id_idx" ON "participants"("division_id");

-- CreateIndex
CREATE INDEX "participants_request_id_idx" ON "participants"("request_id");

-- CreateIndex
CREATE INDEX "letter_templates_type_is_active_idx" ON "letter_templates"("type", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "letters_nomor_key" ON "letters"("nomor");

-- CreateIndex
CREATE INDEX "letters_type_status_idx" ON "letters"("type", "status");

-- CreateIndex
CREATE INDEX "letter_deliveries_letter_id_idx" ON "letter_deliveries"("letter_id");

-- AddForeignKey
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_application_student_id_fkey" FOREIGN KEY ("application_student_id") REFERENCES "application_students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_interviewer_id_fkey" FOREIGN KEY ("interviewer_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participants" ADD CONSTRAINT "participants_application_student_id_fkey" FOREIGN KEY ("application_student_id") REFERENCES "application_students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participants" ADD CONSTRAINT "participants_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "placement_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participants" ADD CONSTRAINT "participants_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participants" ADD CONSTRAINT "participants_major_id_fkey" FOREIGN KEY ("major_id") REFERENCES "majors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participants" ADD CONSTRAINT "participants_division_id_fkey" FOREIGN KEY ("division_id") REFERENCES "divisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participants" ADD CONSTRAINT "participants_workshop_id_fkey" FOREIGN KEY ("workshop_id") REFERENCES "workshops"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "letters" ADD CONSTRAINT "letters_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "letter_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "letters" ADD CONSTRAINT "letters_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "letters" ADD CONSTRAINT "letters_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "participants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "letters" ADD CONSTRAINT "letters_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "letters" ADD CONSTRAINT "letters_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "letter_deliveries" ADD CONSTRAINT "letter_deliveries_letter_id_fkey" FOREIGN KEY ("letter_id") REFERENCES "letters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
