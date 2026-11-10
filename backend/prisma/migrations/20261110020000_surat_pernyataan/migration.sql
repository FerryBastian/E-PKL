-- Surat pernyataan PKL (review klien butir 7, template "SURAT PERNYATAAN PKL"): siswa mengunduh surat yang terisi
-- datanya, menandatanganinya di atas materai bersama orang tua/wali dan guru pembimbing, lalu mengunggah scan-nya.
-- Dokumen ini wajib terverifikasi sebelum Data Lengkap (keputusan pengguna 2026-11-10).
ALTER TYPE "document_type" ADD VALUE IF NOT EXISTS 'surat_pernyataan';

-- Isian surat pernyataan yang belum ada di data peserta. Pilihan uang saku hanya keterangan bagi HRD; uang saku tetap
-- dihitung dari worktime (keputusan pengguna 2026-11-10).
ALTER TABLE "participants"
  ADD COLUMN "nama_orang_tua" TEXT,
  ADD COLUMN "pekerjaan_orang_tua" TEXT,
  ADD COLUMN "butuh_uang_saku" BOOLEAN,
  ADD COLUMN "alasan_uang_saku" TEXT;

-- Kode formulir di pojok surat pernyataan, per perusahaan seperti kode formulir sertifikat.
ALTER TABLE "companies" ADD COLUMN "kode_formulir_pernyataan" TEXT;
UPDATE "companies" SET "kode_formulir_pernyataan" = 'HRD-FRM-SKM-45-2026' WHERE "kode" = 'dtech' AND "kode_formulir_pernyataan" IS NULL;

-- Surat pernyataan menjadi dokumen wajib. Hanya menambah ke daftar wajib yang tersimpan; bila admin sudah memasukkannya
-- ke daftar mana pun, dibiarkan.
UPDATE "settings"
SET "value" = jsonb_set("value", '{wajib}', COALESCE("value"->'wajib', '[]'::jsonb) || '["surat_pernyataan"]'::jsonb), "updated_at" = now()
WHERE "key" = 'participant_documents'
  AND NOT (COALESCE("value"->'wajib', '[]'::jsonb) ? 'surat_pernyataan')
  AND NOT (COALESCE("value"->'opsional', '[]'::jsonb) ? 'surat_pernyataan');
