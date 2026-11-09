-- Template surat klien (review 2026-11-09): pengembalian karena pelanggaran dan pemberhentian (PKL dikeluarkan)
-- menjadi jenis surat sendiri, di samping pengembalian karena ditarik instansi.
ALTER TYPE "letter_type" ADD VALUE IF NOT EXISTS 'pengembalian_pelanggaran' AFTER 'pengembalian';
ALTER TYPE "letter_type" ADD VALUE IF NOT EXISTS 'pemberhentian' AFTER 'pengembalian_pelanggaran';
