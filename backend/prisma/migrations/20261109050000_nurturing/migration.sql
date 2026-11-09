-- CreateEnum
CREATE TYPE "nurturing_status" AS ENUM ('dilaporkan', 'dijadwalkan', 'selesai', 'dibatalkan');

-- CreateEnum
CREATE TYPE "nurturing_category" AS ENUM ('absensi', 'kedisiplinan', 'sikap_etika', 'k3', 'lainnya');

-- CreateEnum
CREATE TYPE "nurturing_result" AS ENUM ('pembinaan', 'sp1', 'sp2', 'sp3', 'dikembalikan');

-- CreateTable
CREATE TABLE "nurturings" (
    "id" SERIAL NOT NULL,
    "participant_id" INTEGER NOT NULL,
    "kategori" "nurturing_category" NOT NULL,
    "tanggal_kejadian" DATE NOT NULL,
    "kronologi" TEXT NOT NULL,
    "status" "nurturing_status" NOT NULL DEFAULT 'dilaporkan',
    "reported_by" INTEGER NOT NULL,
    "tanggal" DATE,
    "waktu" TEXT,
    "lokasi" TEXT,
    "kontak_hrd" TEXT,
    "scheduled_by" INTEGER,
    "scheduled_at" TIMESTAMPTZ(6),
    "hasil" "nurturing_result",
    "catatan" TEXT,
    "completed_by" INTEGER,
    "completed_at" TIMESTAMPTZ(6),
    "cancel_reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "nurturings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "nurturings_status_idx" ON "nurturings"("status");

-- CreateIndex
CREATE INDEX "nurturings_participant_id_idx" ON "nurturings"("participant_id");

-- AddForeignKey
ALTER TABLE "nurturings" ADD CONSTRAINT "nurturings_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nurturings" ADD CONSTRAINT "nurturings_reported_by_fkey" FOREIGN KEY ("reported_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nurturings" ADD CONSTRAINT "nurturings_scheduled_by_fkey" FOREIGN KEY ("scheduled_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nurturings" ADD CONSTRAINT "nurturings_completed_by_fkey" FOREIGN KEY ("completed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
