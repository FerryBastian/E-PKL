-- Login karyawan lewat DBIS dan pemetaan jabatan ke role (2026-11-13). Akun staf yang sudah ada dibuat di menu Pengguna,
-- jadi rolenya diatur manual (role_manual bawaan true); hanya akun yang dibuat dari login DBIS yang mengikuti jabatan.
ALTER TABLE "users" ADD COLUMN "dbis_id" TEXT;
ALTER TABLE "users" ADD COLUMN "jabatan" TEXT;
ALTER TABLE "users" ADD COLUMN "role_manual" BOOLEAN NOT NULL DEFAULT true;
CREATE UNIQUE INDEX "users_dbis_id_key" ON "users"("dbis_id");

ALTER TABLE "divisions" ADD COLUMN "dbis_id" TEXT;
CREATE UNIQUE INDEX "divisions_company_id_dbis_id_key" ON "divisions"("company_id", "dbis_id");
ALTER TABLE "workshops" ADD COLUMN "dbis_id" TEXT;
CREATE UNIQUE INDEX "workshops_division_id_dbis_id_key" ON "workshops"("division_id", "dbis_id");

CREATE TABLE "job_mappings" (
    "id" SERIAL NOT NULL,
    "jabatan" TEXT NOT NULL,
    "role" TEXT,
    "last_seen_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" INTEGER,
    CONSTRAINT "job_mappings_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "job_mappings_jabatan_key" ON "job_mappings"("jabatan");
