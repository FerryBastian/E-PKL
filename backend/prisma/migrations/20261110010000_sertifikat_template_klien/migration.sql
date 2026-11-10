-- Sertifikat PKL mengikuti template klien (review butir 11, 18, 19): depan bertanda tangan penanda tangan sertifikat
-- dengan cap, belakang berisi daftar nilai kompetensi dan unsur kepribadian.

-- Penanda tangan, kode formulir, dan gambar cap serta tanda tangan sertifikat per perusahaan. Nama penanda tangan diisi
-- superadmin di Pengaturan, Identitas; tidak ditulis di repo.
ALTER TABLE "companies" ADD COLUMN "penanda_tangan_sertifikat" TEXT;
ALTER TABLE "companies" ADD COLUMN "jabatan_penanda_tangan_sertifikat" TEXT;
ALTER TABLE "companies" ADD COLUMN "kode_formulir_sertifikat" TEXT;
ALTER TABLE "companies" ADD COLUMN "cap_file_id" INTEGER;
ALTER TABLE "companies" ADD COLUMN "tanda_tangan_file_id" INTEGER;

-- Kompetensi keahlian (mis. CNC Operator) per divisi dan workshop.
ALTER TABLE "divisions" ADD COLUMN "kompetensi_keahlian" TEXT;
ALTER TABLE "workshops" ADD COLUMN "kompetensi_keahlian" TEXT;

-- Aspek umum kini kelompok kompetensi; disiplin dan kerja sama pindah ke unsur kepribadian (pengaturan baru
-- evaluation_personality). Hanya mengganti nilai bawaan lama yang belum diubah admin.
UPDATE "settings" SET "value" = '["Keterampilan teknis", "Ketelitian dan mutu kerja", "Inisiatif", "Keselamatan kerja (K3)"]'::jsonb
WHERE "key" = 'evaluation_aspects' AND "value" = '["Kedisiplinan", "Keterampilan teknis", "Kerja sama", "Inisiatif", "Keselamatan kerja (K3)"]'::jsonb;

-- Nomor sertifikat mengikuti contoh klien (13.0128/DTECH/VII/2026); hanya mengganti format bawaan lama.
UPDATE "settings" SET "value" = '"13.{nomor4}/{perusahaan}/{bulan_romawi}/{tahun}"'::jsonb
WHERE "key" = 'certificate_number_format' AND "value" = '"{nomor}/SERT/PKL-HRD/{bulan_romawi}/{tahun}"'::jsonb;
