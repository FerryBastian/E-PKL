-- HRD menutup pendaftaran kuota sebelum penuh (alur umum tahap 3, 2026-11-11): siapa, kapan, dan alasannya.
ALTER TABLE "placement_requests" ADD COLUMN "closed_by" INTEGER;
ALTER TABLE "placement_requests" ADD COLUMN "closed_at" TIMESTAMPTZ(6);
ALTER TABLE "placement_requests" ADD COLUMN "close_reason" TEXT;
ALTER TABLE "placement_requests" ADD CONSTRAINT "placement_requests_closed_by_fkey" FOREIGN KEY ("closed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
