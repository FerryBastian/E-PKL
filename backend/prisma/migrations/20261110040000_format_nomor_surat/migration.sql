-- Nomor surat dan sertifikat per perusahaan per jenis (nomor yang biasa dipakai klien, 2026-11-10), menggantikan
-- pengaturan global letter_number_format dan certificate_number_format. Urutan direset setiap tahun; jenis yang formatnya
-- sama memakai satu urutan bersama (mis. balasan, permohonan, dan perpanjangan DTECH berbagi kode 11).
ALTER TABLE "companies" ADD COLUMN "format_nomor" JSONB;

UPDATE "companies" SET "format_nomor" = '{
  "balasan": "11.{nomor}/DTECH-HRD/{bulan_romawi}/{tahun}",
  "permohonan": "11.{nomor}/DTECH-HRD/{bulan_romawi}/{tahun}",
  "perpanjangan": "11.{nomor}/DTECH-HRD/{bulan_romawi}/{tahun}",
  "keterangan_pkl": "69.{nomor}/DTECH/SKM/{bulan_romawi}/{tahun}",
  "pengembalian": "15.{nomor}/DTECH-HR/{bulan_romawi}/{tahun}",
  "pengembalian_pelanggaran": "15.{nomor}/DTECH-HR/{bulan_romawi}/{tahun}",
  "pemberhentian": "15.{nomor}/DTECH-HR/{bulan_romawi}/{tahun}",
  "sertifikat": "13.{nomor}/DTECH/{bulan_romawi}/{tahun}"
}'::jsonb WHERE "kode" = 'dtech' AND "format_nomor" IS NULL;

-- BMI belum memberi format surat keterangan, PKL dikeluarkan, dan sertifikat: sementara mengikuti pola DTECH dengan
-- BMI/HR, dan bisa diubah superadmin di Pengaturan, Identitas.
UPDATE "companies" SET "format_nomor" = '{
  "balasan": "09.{nomor}/BMI/HR/{bulan_romawi}/{tahun}",
  "permohonan": "15.{nomor}/BMI/HR/{bulan_romawi}/{tahun}",
  "perpanjangan": "15.{nomor}/BMI/HR/{bulan_romawi}/{tahun}",
  "keterangan_pkl": "69.{nomor}/BMI/SKM/{bulan_romawi}/{tahun}",
  "pengembalian": "15.{nomor}/BMI/HR/{bulan_romawi}/{tahun}",
  "pengembalian_pelanggaran": "15.{nomor}/BMI/HR/{bulan_romawi}/{tahun}",
  "pemberhentian": "15.{nomor}/BMI/HR/{bulan_romawi}/{tahun}",
  "sertifikat": "13.{nomor}/BMI/{bulan_romawi}/{tahun}"
}'::jsonb WHERE "kode" = 'bmi' AND "format_nomor" IS NULL;

DELETE FROM "settings" WHERE "key" IN ('letter_number_format', 'certificate_number_format');
