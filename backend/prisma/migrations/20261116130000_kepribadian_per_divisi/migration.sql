-- Unsur kepribadian penilaian akhir per divisi dan per workshop (daftar kompetensi klien 2026-11-16).
-- NULL = ikut daftar di atasnya (workshop ikut divisi, divisi ikut pengaturan evaluation_personality).
ALTER TABLE "divisions" ADD COLUMN "aspek_kepribadian" JSONB;
ALTER TABLE "workshops" ADD COLUMN "aspek_kepribadian" JSONB;
