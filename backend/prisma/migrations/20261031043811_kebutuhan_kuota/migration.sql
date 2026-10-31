-- CreateEnum
CREATE TYPE "request_type" AS ENUM ('rutin', 'tambahan');

-- CreateEnum
CREATE TYPE "request_status" AS ENUM ('draft', 'diajukan', 'perlu_revisi', 'disetujui', 'ditolak', 'dibuka', 'terpenuhi');

-- CreateTable
CREATE TABLE "placement_requests" (
    "id" SERIAL NOT NULL,
    "nomor" TEXT,
    "division_id" INTEGER NOT NULL,
    "workshop_id" INTEGER,
    "pic_user_id" INTEGER NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "jenis" "request_type" NOT NULL,
    "periode_mulai" DATE,
    "periode_selesai" DATE,
    "alasan" TEXT,
    "persyaratan" TEXT,
    "batas_pendaftaran" DATE,
    "status" "request_status" NOT NULL DEFAULT 'draft',
    "reviewed_by" INTEGER,
    "reviewed_at" TIMESTAMPTZ(6),
    "review_note" TEXT,
    "submitted_at" TIMESTAMPTZ(6),
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by" INTEGER,

    CONSTRAINT "placement_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "placement_request_majors" (
    "request_id" INTEGER NOT NULL,
    "major_id" INTEGER NOT NULL,

    CONSTRAINT "placement_request_majors_pkey" PRIMARY KEY ("request_id","major_id")
);

-- CreateTable
CREATE TABLE "document_sequences" (
    "type" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "last_number" INTEGER NOT NULL,

    CONSTRAINT "document_sequences_pkey" PRIMARY KEY ("type","year")
);

-- CreateIndex
CREATE UNIQUE INDEX "placement_requests_nomor_key" ON "placement_requests"("nomor");

-- CreateIndex
CREATE INDEX "placement_requests_status_idx" ON "placement_requests"("status");

-- CreateIndex
CREATE INDEX "placement_requests_division_id_idx" ON "placement_requests"("division_id");

-- AddForeignKey
ALTER TABLE "placement_requests" ADD CONSTRAINT "placement_requests_division_id_fkey" FOREIGN KEY ("division_id") REFERENCES "divisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_requests" ADD CONSTRAINT "placement_requests_workshop_id_fkey" FOREIGN KEY ("workshop_id") REFERENCES "workshops"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_requests" ADD CONSTRAINT "placement_requests_pic_user_id_fkey" FOREIGN KEY ("pic_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_requests" ADD CONSTRAINT "placement_requests_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_request_majors" ADD CONSTRAINT "placement_request_majors_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "placement_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_request_majors" ADD CONSTRAINT "placement_request_majors_major_id_fkey" FOREIGN KEY ("major_id") REFERENCES "majors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
