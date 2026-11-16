-- Pengaturan per perusahaan (keputusan pengguna 2026-11-16: aturan DTECH dan BMI dibedakan, tidak ada aturan perusahaan
-- yang dipakai bersama). Empat belas kunci di bawah mendapat satu baris per perusahaan; ukuran dan jenis unggahan serta
-- masa berlaku tautan kata sandi dan undangan akun tetap global (company_id kosong), karena akun superadmin dan instansi
-- tidak terikat ke satu perusahaan.

ALTER TABLE "settings" ADD COLUMN "company_id" INTEGER;
ALTER TABLE "settings" ADD CONSTRAINT "settings_company_id_fkey"
  FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Satu baris per (key, perusahaan). COALESCE menjadikan "global" satu nilai, karena NULL di indeks unik Postgres dianggap
-- berbeda. Prisma belum mendukung indeks berekspresi, jadi indeks unik ini hanya ada di migration.
DROP INDEX "settings_key_key";
CREATE INDEX "settings_key_idx" ON "settings"("key");
CREATE UNIQUE INDEX "settings_key_perusahaan" ON "settings" ("key", COALESCE("company_id", 0));

-- Nilai yang sudah tersimpan adalah aturan DTECH (data lama milik DTECH, docs/multi-perusahaan.md) dan disalin ke setiap
-- perusahaan sebagai nilai awal. Kontak HRD hanya disalin ke DTECH, supaya kontak DTECH tidak tampil sebagai kontak BMI.
INSERT INTO "settings" ("key", "company_id", "value", "description", "created_at", "updated_at", "updated_by")
SELECT s."key", c."id", s."value", s."description", s."created_at", s."updated_at", s."updated_by"
FROM "settings" s
CROSS JOIN "companies" c
WHERE s."company_id" IS NULL
  AND s."key" IN (
    'cutoff_start_day', 'cutoff_end_day', 'reminder_days_before_end', 'mou_reminder_days', 'participant_documents',
    'monthly_cap', 'data_retention_days', 'status_link_ttl_days', 'evaluation_aspects', 'evaluation_personality',
    'evaluation_predicates', 'uang_saku_maksimal', 'data_form_ttl_days', 'hrd_contact'
  )
  AND (s."key" <> 'hrd_contact' OR c."kode" = 'dtech');

DELETE FROM "settings"
WHERE "company_id" IS NULL
  AND "key" IN (
    'cutoff_start_day', 'cutoff_end_day', 'reminder_days_before_end', 'mou_reminder_days', 'participant_documents',
    'monthly_cap', 'data_retention_days', 'status_link_ttl_days', 'evaluation_aspects', 'evaluation_personality',
    'evaluation_predicates', 'uang_saku_maksimal', 'data_form_ttl_days', 'hrd_contact'
  );
