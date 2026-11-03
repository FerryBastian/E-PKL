-- Usulan rolling dan perbantuan peserta dengan persetujuan Divisi tertuju lalu HRD (workflow bagian 1).
-- CreateEnum
CREATE TYPE "placement_change_type" AS ENUM ('rolling', 'perbantuan');

-- CreateEnum
CREATE TYPE "placement_change_status" AS ENUM ('diajukan', 'disetujui_divisi', 'disetujui', 'ditolak');

-- CreateTable
CREATE TABLE "placement_changes" (
    "id" SERIAL NOT NULL,
    "participant_id" INTEGER NOT NULL,
    "jenis" "placement_change_type" NOT NULL,
    "from_division_id" INTEGER NOT NULL,
    "from_workshop_id" INTEGER,
    "to_division_id" INTEGER NOT NULL,
    "to_workshop_id" INTEGER,
    "alasan" TEXT NOT NULL,
    "tanggal_mulai" DATE NOT NULL,
    "tanggal_selesai" DATE,
    "status" "placement_change_status" NOT NULL DEFAULT 'diajukan',
    "requested_by" INTEGER NOT NULL,
    "division_approved_by" INTEGER,
    "division_approved_at" TIMESTAMPTZ(6),
    "hrd_approved_by" INTEGER,
    "hrd_approved_at" TIMESTAMPTZ(6),
    "reject_reason" TEXT,
    "applied_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "placement_changes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "placement_changes_status_idx" ON "placement_changes"("status");

-- CreateIndex
CREATE INDEX "placement_changes_participant_id_idx" ON "placement_changes"("participant_id");

-- AddForeignKey
ALTER TABLE "placement_changes" ADD CONSTRAINT "placement_changes_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_changes" ADD CONSTRAINT "placement_changes_from_division_id_fkey" FOREIGN KEY ("from_division_id") REFERENCES "divisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_changes" ADD CONSTRAINT "placement_changes_from_workshop_id_fkey" FOREIGN KEY ("from_workshop_id") REFERENCES "workshops"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_changes" ADD CONSTRAINT "placement_changes_to_division_id_fkey" FOREIGN KEY ("to_division_id") REFERENCES "divisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_changes" ADD CONSTRAINT "placement_changes_to_workshop_id_fkey" FOREIGN KEY ("to_workshop_id") REFERENCES "workshops"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_changes" ADD CONSTRAINT "placement_changes_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_changes" ADD CONSTRAINT "placement_changes_division_approved_by_fkey" FOREIGN KEY ("division_approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_changes" ADD CONSTRAINT "placement_changes_hrd_approved_by_fkey" FOREIGN KEY ("hrd_approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

