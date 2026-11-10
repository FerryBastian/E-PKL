-- Aspek (kompetensi) penilaian akhir per divisi dan per workshop (review klien butir 11). Null berarti memakai daftar di
-- atasnya: workshop memakai divisinya, divisi memakai pengaturan evaluation_aspects.
ALTER TABLE "divisions" ADD COLUMN "aspek_penilaian" JSONB;
ALTER TABLE "workshops" ADD COLUMN "aspek_penilaian" JSONB;
