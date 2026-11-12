-- Keterangan PKL Berjalan untuk rolling yang sudah diterapkan dan perbantuan yang sudah disetujui HRD sebelum fitur
-- pencatatan otomatis (2026-11-12). Formatnya sama dengan appendNote di placement-changes.service.js: catatan HRD yang
-- sudah ada tetap di depan, catatan rolling/perbantuan di baris berikutnya berurutan menurut tanggal mulai; bila
-- gabungannya melewati 500 karakter, hanya catatan rolling/perbantuan yang disimpan. Catatan yang sudah tertulis (mis.
-- oleh susulan job saat server menyala lebih dulu) dilewati supaya tidak ganda.
WITH semua AS (
  SELECT pc.participant_id, pc.tanggal_mulai, pc.id,
    CASE WHEN pc.jenis = 'rolling'
      THEN 'Rolling dari ' || concat_ws(', ', fd.name, fw.name) || ' mulai ' || (extract(day FROM pc.tanggal_mulai)::int || ' ' || (ARRAY['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'])[extract(month FROM pc.tanggal_mulai)::int] || ' ' || extract(year FROM pc.tanggal_mulai)::int)
      ELSE 'Perbantuan ke ' || concat_ws(', ', td.name, tw.name) || ' ' || (extract(day FROM pc.tanggal_mulai)::int || ' ' || (ARRAY['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'])[extract(month FROM pc.tanggal_mulai)::int] || ' ' || extract(year FROM pc.tanggal_mulai)::int) || ' sampai ' || (extract(day FROM pc.tanggal_selesai)::int || ' ' || (ARRAY['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'])[extract(month FROM pc.tanggal_selesai)::int] || ' ' || extract(year FROM pc.tanggal_selesai)::int)
    END AS baris
  FROM "placement_changes" pc
  JOIN "divisions" fd ON fd.id = pc.from_division_id
  LEFT JOIN "workshops" fw ON fw.id = pc.from_workshop_id
  JOIN "divisions" td ON td.id = pc.to_division_id
  LEFT JOIN "workshops" tw ON tw.id = pc.to_workshop_id
  WHERE (pc.jenis = 'rolling' AND pc.applied_at IS NOT NULL)
     OR (pc.jenis = 'perbantuan' AND pc.status = 'disetujui' AND pc.tanggal_selesai IS NOT NULL)
),
catatan AS (
  SELECT s.* FROM semua s JOIN "participants" p ON p.id = s.participant_id
  WHERE position(s.baris IN coalesce(p.keterangan, '')) = 0
),
gabung AS (
  SELECT participant_id, string_agg(baris, E'\n' ORDER BY tanggal_mulai, id) AS baris FROM catatan GROUP BY participant_id
),
hasil AS (
  SELECT p.id,
    CASE WHEN coalesce(btrim(p.keterangan), '') = '' THEN g.baris ELSE btrim(p.keterangan) || E'\n' || g.baris END AS teks,
    g.baris
  FROM "participants" p JOIN gabung g ON g.participant_id = p.id
)
UPDATE "participants" p
SET keterangan = CASE WHEN length(h.teks) <= 500 THEN h.teks ELSE h.baris END
FROM hasil h
WHERE h.id = p.id;
