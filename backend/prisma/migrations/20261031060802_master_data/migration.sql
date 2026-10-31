-- CreateEnum
CREATE TYPE "document_type" AS ENUM ('kartu_pelajar', 'kk', 'ktp', 'bpjs_tk');

-- CreateEnum
CREATE TYPE "document_status" AS ENUM ('diunggah', 'terverifikasi', 'ditolak');

-- CreateTable
CREATE TABLE "participant_documents" (
    "id" SERIAL NOT NULL,
    "participant_id" INTEGER NOT NULL,
    "type" "document_type" NOT NULL,
    "file_id" INTEGER NOT NULL,
    "status" "document_status" NOT NULL DEFAULT 'diunggah',
    "verified_by" INTEGER,
    "verified_at" TIMESTAMPTZ(6),
    "note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "participant_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "participant_documents_status_idx" ON "participant_documents"("status");

-- CreateIndex
CREATE UNIQUE INDEX "participant_documents_participant_id_type_key" ON "participant_documents"("participant_id", "type");

-- AddForeignKey
ALTER TABLE "participant_documents" ADD CONSTRAINT "participant_documents_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participant_documents" ADD CONSTRAINT "participant_documents_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
