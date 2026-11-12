-- Tanda tangan dan logo di blok "Hormat Kami" surat (template klien "SURAT PKL", 2026-11-12). Penanda tangan surat (HRD)
-- berbeda dengan penanda tangan sertifikat, jadi gambarnya terpisah dari cap_file_id dan tanda_tangan_file_id.
ALTER TABLE "companies" ADD COLUMN "tanda_tangan_surat_file_id" INTEGER;
ALTER TABLE "companies" ADD COLUMN "cap_surat_file_id" INTEGER;
