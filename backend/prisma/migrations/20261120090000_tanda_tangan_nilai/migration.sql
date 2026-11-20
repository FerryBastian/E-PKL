-- Tanda tangan penanggung jawab Divisi saat mengirim nilai akhir (permintaan klien 2026-11-20). Dicetak di daftar nilai
-- sertifikat di atas nama penanggung jawab. Kosong untuk nilai yang dikirim sebelum fitur ini.
-- AlterTable
ALTER TABLE "participant_evaluations" ADD COLUMN "signature_file_id" INTEGER;

-- AddForeignKey
ALTER TABLE "participant_evaluations" ADD CONSTRAINT "participant_evaluations_signature_file_id_fkey" FOREIGN KEY ("signature_file_id") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;
