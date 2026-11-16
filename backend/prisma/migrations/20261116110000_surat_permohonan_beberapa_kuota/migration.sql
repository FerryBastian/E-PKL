-- Surat permohonan untuk beberapa kuota sekaligus (permintaan pengguna 2026-11-16). request_id tetap menunjuk kuota
-- pertama; request_ids menyimpan semua kuota surat itu, urut seperti di tabel surat, untuk cetak ulang. Surat permohonan
-- lama diisi dari request_id-nya.
ALTER TABLE "letters" ADD COLUMN "request_ids" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[];
UPDATE "letters" SET "request_ids" = ARRAY["request_id"] WHERE "request_id" IS NOT NULL;
