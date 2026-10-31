-- AlterTable
ALTER TABLE "participants" ADD COLUMN     "dbis_activated_at" TIMESTAMPTZ(6),
ADD COLUMN     "dbis_status" "dbis_status" NOT NULL DEFAULT 'belum';
