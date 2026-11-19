-- Notifikasi di dalam aplikasi (lonceng di bilah atas, permintaan pengguna 2026-11-19): pemberitahuan antarpihak yang
-- tidak lagi dikirim lewat email atau WhatsApp. Satu baris per penerima beserta tanda bacanya.
-- CreateTable
CREATE TABLE "inbox_notifications" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "jenis" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "isi" TEXT NOT NULL,
    "tautan" TEXT NOT NULL,
    "related_type" TEXT,
    "related_id" INTEGER,
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "company_id" INTEGER,

    CONSTRAINT "inbox_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "inbox_notifications_user_id_created_at_idx" ON "inbox_notifications"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "inbox_notifications_user_id_read_at_idx" ON "inbox_notifications"("user_id", "read_at");

-- CreateIndex
CREATE INDEX "inbox_notifications_related_type_related_id_jenis_idx" ON "inbox_notifications"("related_type", "related_id", "jenis");

-- AddForeignKey
ALTER TABLE "inbox_notifications" ADD CONSTRAINT "inbox_notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_notifications" ADD CONSTRAINT "inbox_notifications_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

