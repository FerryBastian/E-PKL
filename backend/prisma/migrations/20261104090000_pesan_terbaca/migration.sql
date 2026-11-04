-- Status terbaca chat instansi dengan HRD, dicatat per pihak (keputusan pengguna 2026-11-04).
-- AlterTable
ALTER TABLE "message_threads" ADD COLUMN     "hrd_read_at" TIMESTAMPTZ(6),
ADD COLUMN     "instansi_read_at" TIMESTAMPTZ(6);
