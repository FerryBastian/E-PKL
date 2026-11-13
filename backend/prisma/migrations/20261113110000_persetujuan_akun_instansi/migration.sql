-- Persetujuan akun instansi (audit keamanan 2026-11-13). Akun yang menautkan diri ke instansi yang sudah punya akun atau
-- data menunggu persetujuan. Akun instansi yang sudah tertaut sebelum perubahan ini dianggap sudah disetujui.
ALTER TABLE "users" ADD COLUMN "school_verified_at" TIMESTAMPTZ(6);
ALTER TABLE "users" ADD COLUMN "school_verified_by" INTEGER;
UPDATE "users" SET "school_verified_at" = COALESCE("approved_at", "created_at") WHERE "role" = 'pemohon' AND "school_id" IS NOT NULL;
