-- Pesan chat yang dihapus pengirimnya menyisakan baris kosong untuk tanda "Pesan dihapus".
ALTER TABLE "messages" ADD COLUMN "deleted_at" TIMESTAMPTZ(6);
