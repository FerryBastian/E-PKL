-- Lampiran chat instansi dengan HRD: satu file per pesan (keputusan pengguna 2026-11-04).
-- AlterTable
ALTER TABLE "messages" ADD COLUMN     "file_id" INTEGER;

-- CreateIndex
CREATE INDEX "messages_file_id_idx" ON "messages"("file_id");

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;
