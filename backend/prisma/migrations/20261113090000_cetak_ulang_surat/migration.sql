-- Kuota sumber surat permohonan (2026-11-13), dipakai saat draft surat dicetak ulang dari data terbaru.
-- Surat permohonan yang dibuat sebelumnya tidak menyimpan kuotanya, jadi kolom ini kosong untuk surat lama.
ALTER TABLE "letters" ADD COLUMN "request_id" INTEGER;
ALTER TABLE "letters" ADD CONSTRAINT "letters_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "placement_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;
