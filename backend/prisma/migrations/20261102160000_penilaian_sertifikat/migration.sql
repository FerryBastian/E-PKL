-- Penilaian akhir oleh Divisi dan sertifikat yang diverifikasi HRD (workflow bagian 11).
-- CreateEnum
CREATE TYPE "evaluation_status" AS ENUM ('menunggu_verifikasi', 'perlu_perbaikan', 'siap_diunduh');

-- CreateTable
CREATE TABLE "participant_evaluations" (
    "id" SERIAL NOT NULL,
    "participant_id" INTEGER NOT NULL,
    "aspek" JSONB NOT NULL,
    "nilai_akhir" INTEGER NOT NULL,
    "catatan" TEXT,
    "status" "evaluation_status" NOT NULL DEFAULT 'menunggu_verifikasi',
    "evaluated_by" INTEGER NOT NULL,
    "evaluated_at" TIMESTAMPTZ(6) NOT NULL,
    "review_note" TEXT,
    "verified_by" INTEGER,
    "verified_at" TIMESTAMPTZ(6),
    "certificate_number" TEXT,
    "certificate_file_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "participant_evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "participant_evaluations_participant_id_key" ON "participant_evaluations"("participant_id");

-- CreateIndex
CREATE UNIQUE INDEX "participant_evaluations_certificate_number_key" ON "participant_evaluations"("certificate_number");

-- CreateIndex
CREATE INDEX "participant_evaluations_status_idx" ON "participant_evaluations"("status");

-- AddForeignKey
ALTER TABLE "participant_evaluations" ADD CONSTRAINT "participant_evaluations_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participant_evaluations" ADD CONSTRAINT "participant_evaluations_evaluated_by_fkey" FOREIGN KEY ("evaluated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participant_evaluations" ADD CONSTRAINT "participant_evaluations_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participant_evaluations" ADD CONSTRAINT "participant_evaluations_certificate_file_id_fkey" FOREIGN KEY ("certificate_file_id") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

