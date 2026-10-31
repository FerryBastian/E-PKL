-- CreateEnum
CREATE TYPE "mou_status" AS ENUM ('draft', 'aktif', 'kedaluwarsa', 'arsip');

-- CreateEnum
CREATE TYPE "mou_proposal_status" AS ENUM ('draft', 'review_internal', 'dikirim', 'direspons', 'pembahasan', 'final', 'ditandatangani');

-- CreateTable
CREATE TABLE "mou" (
    "id" SERIAL NOT NULL,
    "school_id" INTEGER NOT NULL,
    "nomor" TEXT,
    "tanggal_mulai" DATE,
    "tanggal_berakhir" DATE,
    "file_id" INTEGER,
    "status" "mou_status" NOT NULL DEFAULT 'draft',
    "validated_by" INTEGER,
    "validated_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by" INTEGER,

    CONSTRAINT "mou_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mou_proposals" (
    "id" SERIAL NOT NULL,
    "school_id" INTEGER NOT NULL,
    "judul" TEXT NOT NULL,
    "status" "mou_proposal_status" NOT NULL DEFAULT 'draft',
    "file_id" INTEGER,
    "catatan" TEXT,
    "mou_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by" INTEGER,

    CONSTRAINT "mou_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mou_proposal_logs" (
    "id" SERIAL NOT NULL,
    "proposal_id" INTEGER NOT NULL,
    "event" TEXT NOT NULL,
    "from_status" TEXT,
    "to_status" TEXT,
    "catatan" TEXT,
    "actor_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mou_proposal_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reminder_logs" (
    "id" SERIAL NOT NULL,
    "type" TEXT NOT NULL,
    "entity_id" INTEGER NOT NULL,
    "scheduled_for" DATE NOT NULL,
    "sent_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reminder_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "mou_school_id_status_idx" ON "mou"("school_id", "status");

-- CreateIndex
CREATE INDEX "mou_status_tanggal_berakhir_idx" ON "mou"("status", "tanggal_berakhir");

-- CreateIndex
CREATE INDEX "mou_proposals_status_idx" ON "mou_proposals"("status");

-- CreateIndex
CREATE INDEX "mou_proposal_logs_proposal_id_idx" ON "mou_proposal_logs"("proposal_id");

-- CreateIndex
CREATE UNIQUE INDEX "reminder_logs_type_entity_id_scheduled_for_key" ON "reminder_logs"("type", "entity_id", "scheduled_for");

-- AddForeignKey
ALTER TABLE "mou" ADD CONSTRAINT "mou_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mou" ADD CONSTRAINT "mou_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mou" ADD CONSTRAINT "mou_validated_by_fkey" FOREIGN KEY ("validated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mou_proposals" ADD CONSTRAINT "mou_proposals_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mou_proposals" ADD CONSTRAINT "mou_proposals_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mou_proposals" ADD CONSTRAINT "mou_proposals_mou_id_fkey" FOREIGN KEY ("mou_id") REFERENCES "mou"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mou_proposal_logs" ADD CONSTRAINT "mou_proposal_logs_proposal_id_fkey" FOREIGN KEY ("proposal_id") REFERENCES "mou_proposals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mou_proposal_logs" ADD CONSTRAINT "mou_proposal_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
