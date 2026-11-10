-- Koreksi HRD sebelum sertifikat terbit (permintaan pengguna 2026-11-10): kompetensi keahlian disimpan bersama nilai
-- (diisi saat Divisi menilai, boleh dibetulkan HRD), beserta siapa dan kapan HRD terakhir mengoreksi.
ALTER TABLE "participant_evaluations"
  ADD COLUMN "kompetensi_keahlian" TEXT,
  ADD COLUMN "corrected_by" INTEGER,
  ADD COLUMN "corrected_at" TIMESTAMPTZ(6);

ALTER TABLE "participant_evaluations"
  ADD CONSTRAINT "participant_evaluations_corrected_by_fkey" FOREIGN KEY ("corrected_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
