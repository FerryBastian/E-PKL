-- Nama divisi dan workshop tidak ditulis huruf besar semua (permintaan pengguna 2026-11-20): setiap kata berhuruf awal
-- kapital, kecuali singkatan (kata sampai tiga huruf, mis. IT, HRD, QC, CNC, NP, R&D) yang tetap kapital. Hanya nama
-- yang seluruhnya huruf besar yang diubah, jadi nama yang sudah berhuruf campuran (mis. CCMedia) tidak tersentuh.

CREATE FUNCTION pg_temp.huruf_wajar(p TEXT) RETURNS TEXT AS $$
  SELECT string_agg(
    CASE WHEN length(regexp_replace(w, '[^[:alpha:]]', '', 'g')) <= 3 THEN w ELSE initcap(w) END,
    ' ' ORDER BY n)
  FROM unnest(string_to_array(btrim(regexp_replace(p, '\s+', ' ', 'g')), ' ')) WITH ORDINALITY AS t(w, n);
$$ LANGUAGE sql IMMUTABLE;

-- Divisi: nama di daftar klien yang ditulis huruf besar semua, plus satu kata di file yang ditulis kecil.
WITH ubah AS (
  UPDATE divisions d SET name = v.baru, updated_at = now()
  FROM (VALUES
    ('arsitek', 'Arsitek'), ('design', 'Design'), ('instalasi property', 'Instalasi Property'), ('it support', 'IT Support'),
    ('rubber', 'Rubber'), ('marketing mekanikcontent', 'Marketing Mekanikcontent')
  ) AS v(lama, baru)
  WHERE lower(d.name) = v.lama AND d.name <> v.baru
  RETURNING d.id, d.company_id, v.lama, v.baru
)
INSERT INTO audit_logs (entity, entity_id, action, old_value, new_value, reason, company_id)
SELECT 'divisions', id, 'ganti_nama', jsonb_build_object('name', lama), jsonb_build_object('name', baru), 'Nama divisi tidak ditulis huruf besar semua (2026-11-20).', company_id
FROM ubah;

-- Divisi lain dan workshop yang seluruhnya huruf besar (mis. WORKSHOP BENER menjadi Workshop Bener).
UPDATE divisions SET name = pg_temp.huruf_wajar(name), updated_at = now()
WHERE name = upper(name) AND name <> pg_temp.huruf_wajar(name);
UPDATE workshops SET name = pg_temp.huruf_wajar(name), updated_at = now()
WHERE name = upper(name) AND name <> pg_temp.huruf_wajar(name);
