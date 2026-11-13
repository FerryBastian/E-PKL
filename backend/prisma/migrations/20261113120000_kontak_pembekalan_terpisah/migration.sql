-- Kontak HRD sesi pembekalan dipisah menjadi nama dan nomor (permintaan pengguna 2026-11-13). Isian lama berupa satu teks
-- bebas (mis. "Maya Lestari (HRD), 0812-3456-7801"): deretan angka pertama yang mirip nomor telepon menjadi nomor, sisanya
-- menjadi nama. Bila tidak ada nama tersisa, namanya "HRD"; bila tidak ada nomor, nomornya kosong dan dilengkapi saat
-- sesi diubah.
ALTER TABLE "orientation_sessions" ADD COLUMN "kontak_nama" TEXT;
ALTER TABLE "orientation_sessions" ADD COLUMN "kontak_nomor" TEXT;
UPDATE "orientation_sessions"
SET "kontak_nomor" = COALESCE(substring("kontak_hrd" from '\+?[0-9][0-9 ().-]{6,}[0-9]'), '');
UPDATE "orientation_sessions"
SET "kontak_nama" = COALESCE(NULLIF(btrim(replace("kontak_hrd", "kontak_nomor", ''), ' ,;:/-'), ''), 'HRD')
WHERE "kontak_nomor" <> '';
UPDATE "orientation_sessions" SET "kontak_nama" = btrim("kontak_hrd") WHERE "kontak_nomor" = '';
ALTER TABLE "orientation_sessions" ALTER COLUMN "kontak_nama" SET NOT NULL;
ALTER TABLE "orientation_sessions" ALTER COLUMN "kontak_nomor" SET NOT NULL;
ALTER TABLE "orientation_sessions" DROP COLUMN "kontak_hrd";
