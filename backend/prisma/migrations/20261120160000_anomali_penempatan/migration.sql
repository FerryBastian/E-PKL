-- Rolling koreksi dan anomali penempatan (permintaan klien 2026-11-20): peserta yang ternyata sudah pindah tetapi belum
-- dicatat. Rolling koreksi dicatat HRD dengan tanggal mulai yang boleh mundur; anomali dideteksi dari lokasi absen DBIS.

-- CreateEnum
CREATE TYPE "PlacementAnomalyStatus" AS ENUM ('terbuka', 'ditindaklanjuti', 'diabaikan', 'selesai');

-- AlterTable
ALTER TABLE "placement_changes" ADD COLUMN     "koreksi" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "placement_anomalies" (
    "id" SERIAL NOT NULL,
    "participant_id" INTEGER NOT NULL,
    "penempatan" TEXT NOT NULL,
    "lokasi_nama" TEXT NOT NULL,
    "lokasi_dbis_id" TEXT,
    "sejak" DATE NOT NULL,
    "terakhir" DATE NOT NULL,
    "hari" INTEGER NOT NULL,
    "status" "PlacementAnomalyStatus" NOT NULL DEFAULT 'terbuka',
    "alasan" TEXT,
    "placement_change_id" INTEGER,
    "resolved_by" INTEGER,
    "resolved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "placement_anomalies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "placement_anomalies_status_idx" ON "placement_anomalies"("status");

-- CreateIndex
CREATE INDEX "placement_anomalies_participant_id_idx" ON "placement_anomalies"("participant_id");

-- AddForeignKey
ALTER TABLE "placement_anomalies" ADD CONSTRAINT "placement_anomalies_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_anomalies" ADD CONSTRAINT "placement_anomalies_placement_change_id_fkey" FOREIGN KEY ("placement_change_id") REFERENCES "placement_changes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_anomalies" ADD CONSTRAINT "placement_anomalies_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Satu temuan terbuka per peserta. Prisma belum mendukung indeks parsial di schema, jadi indeks ini hanya ada di migration.
CREATE UNIQUE INDEX "placement_anomalies_satu_terbuka" ON "placement_anomalies" ("participant_id") WHERE "status" = 'terbuka';
