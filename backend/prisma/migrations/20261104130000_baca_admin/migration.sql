-- Catatan baca chat untuk admin, terpisah dari HRD (keputusan pengguna 2026-11-04). Pesan yang sudah ada dianggap terbaca,
-- supaya admin hanya diberi tahu pesan baru.
-- AlterTable
ALTER TABLE "message_threads" ADD COLUMN     "admin_read_at" TIMESTAMPTZ(6);

UPDATE "message_threads" SET "admin_read_at" = "last_message_at";
