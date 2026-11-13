-- Log sinkronisasi DBIS dipisah per perusahaan (audit keamanan 2026-11-13), sama seperti audit log dan outbox.
-- Log lama tidak diketahui perusahaannya, jadi dibiarkan kosong dan hanya terlihat oleh admin.
ALTER TABLE "dbis_sync_logs" ADD COLUMN "company_id" INTEGER;
CREATE INDEX "dbis_sync_logs_company_id_idx" ON "dbis_sync_logs"("company_id");
ALTER TABLE "dbis_sync_logs" ADD CONSTRAINT "dbis_sync_logs_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
