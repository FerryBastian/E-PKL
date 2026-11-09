-- Permintaan klien (review 2026-11-09): PIC Divisi diingatkan 1 bulan sebelum PKL selesai, untuk kebutuhan pengganti
-- dan pengisian nilai. Hanya mengganti nilai bawaan lama (14); nilai yang sudah diubah admin dibiarkan.
UPDATE "settings" SET "value" = '30'::jsonb, "updated_at" = now()
WHERE "key" = 'reminder_days_before_end' AND "value" = '14'::jsonb;
