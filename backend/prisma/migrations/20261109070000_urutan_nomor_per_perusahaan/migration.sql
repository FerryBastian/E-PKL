-- Urutan nomor surat dan sertifikat dipisah per perusahaan (docs/multi-perusahaan.md). Urutan yang sudah berjalan milik
-- DTECH, jadi kuncinya diberi awalan id DTECH supaya nomor berikutnya melanjutkan, bukan mulai dari 001 lagi.
UPDATE "document_sequences"
SET "type" = 'c' || (SELECT "id" FROM "companies" WHERE "kode" = 'dtech') || ':' || "type"
WHERE "type" LIKE 'SURAT%' OR "type" = 'SERTIFIKAT';
