-- MOU yang diunggah akun instansi lalu diperiksa HRD: status ditolak dengan alasan, dan penanda asal unggahan.
ALTER TYPE "mou_status" ADD VALUE 'ditolak';
ALTER TABLE "mou" ADD COLUMN "from_institution" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "mou" ADD COLUMN "review_note" TEXT;
ALTER TABLE "mou" ADD CONSTRAINT "mou_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
