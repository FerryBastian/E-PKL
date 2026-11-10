-- Jawaban klien 2026-11-10: nomor sertifikat memakai urutan 4 digit (13.0001/...), dan sertifikat BMI mengikuti pola
-- DTECH. Hanya mengganti format bawaan dari migration sebelumnya; format yang sudah diubah superadmin dibiarkan.
UPDATE "companies" SET "format_nomor" = jsonb_set("format_nomor", '{sertifikat}', '"13.{nomor4}/DTECH/{bulan_romawi}/{tahun}"')
WHERE "kode" = 'dtech' AND "format_nomor"->>'sertifikat' = '13.{nomor}/DTECH/{bulan_romawi}/{tahun}';
UPDATE "companies" SET "format_nomor" = jsonb_set("format_nomor", '{sertifikat}', '"13.{nomor4}/BMI/{bulan_romawi}/{tahun}"')
WHERE "kode" = 'bmi' AND "format_nomor"->>'sertifikat' = '13.{nomor}/BMI/{bulan_romawi}/{tahun}';
