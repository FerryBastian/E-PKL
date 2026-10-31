-- CreateEnum
CREATE TYPE "extension_status" AS ENUM ('diajukan', 'disetujui_divisi', 'disetujui', 'ditolak');

-- CreateTable
CREATE TABLE "extension_requests" (
    "id" SERIAL NOT NULL,
    "participant_id" INTEGER NOT NULL,
    "alasan" TEXT NOT NULL,
    "tanggal_selesai_lama" DATE NOT NULL,
    "tanggal_selesai_baru" DATE NOT NULL,
    "status" "extension_status" NOT NULL DEFAULT 'diajukan',
    "divisi_approved_by" INTEGER,
    "divisi_approved_at" TIMESTAMPTZ(6),
    "hrd_approved_by" INTEGER,
    "hrd_approved_at" TIMESTAMPTZ(6),
    "rejected_by" INTEGER,
    "reject_reason" TEXT,
    "letter_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by" INTEGER,

    CONSTRAINT "extension_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "extension_requests_status_idx" ON "extension_requests"("status");

-- CreateIndex
CREATE INDEX "extension_requests_participant_id_idx" ON "extension_requests"("participant_id");

-- AddForeignKey
ALTER TABLE "extension_requests" ADD CONSTRAINT "extension_requests_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
