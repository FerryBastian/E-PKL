-- Outbox notifikasi dan audit log diberi perusahaan (docs/multi-perusahaan.md), supaya HRD satu perusahaan tidak melihat
-- email dan riwayat perubahan perusahaan lain. Baris lama milik DTECH; baris baru tanpa perusahaan aktif dibiarkan kosong.
-- AlterTable
ALTER TABLE "audit_logs" ADD COLUMN     "company_id" INTEGER;

-- AlterTable
ALTER TABLE "notification_outbox" ADD COLUMN     "company_id" INTEGER;

-- CreateIndex
CREATE INDEX "audit_logs_company_id_idx" ON "audit_logs"("company_id");

-- CreateIndex
CREATE INDEX "notification_outbox_company_id_idx" ON "notification_outbox"("company_id");

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_outbox" ADD CONSTRAINT "notification_outbox_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;


UPDATE "audit_logs" SET "company_id" = (SELECT "id" FROM "companies" WHERE "kode" = 'dtech');
UPDATE "notification_outbox" SET "company_id" = (SELECT "id" FROM "companies" WHERE "kode" = 'dtech');
