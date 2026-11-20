-- Daftar divisi mengikuti file kompetensi klien (docs/Kompetensi_Sertifikat_PKL_per_Divisi.xlsx), permintaan pengguna
-- 2026-11-20. Nama dalam kurung di data lama adalah nama pengawas (mis. "ASSEMBLY (Imam)") dan dibuang. Divisi yang
-- sebenarnya sama digabung: peserta, kebutuhan, akun, rolling/perbantuan, dan workshop ikut pindah, lalu divisi asal
-- dihapus. Divisi dicocokkan per kode perusahaan dan nama tanpa memandang huruf besar kecil, jadi migration ini aman di
-- database mana pun dan tidak berbuat apa-apa untuk nama yang tidak ditemukan. Setelahnya nama divisi unik per perusahaan.

-- Menggabungkan divisi bernama `p_sumber` (dan duplikat nama `p_target`) di perusahaan `p_kode` menjadi satu divisi
-- bernama `p_target`. Divisi tujuan: yang sudah bernama `p_target`, atau sumber pertama yang ada (urutan array).
CREATE FUNCTION pg_temp.gabung_divisi(p_kode TEXT, p_target TEXT, p_sumber TEXT[]) RETURNS VOID AS $$
DECLARE
  cid INT;
  tgt INT;
  tgt_lama TEXT;
  names TEXT[] := ARRAY(SELECT lower(x) FROM unnest(p_sumber || p_target) AS x);
  src RECORD;
  ws RECORD;
  tws INT;
  alasan CONSTANT TEXT := 'Daftar divisi mengikuti file kompetensi klien (2026-11-20).';
BEGIN
  SELECT id INTO cid FROM companies WHERE kode = p_kode;
  IF cid IS NULL THEN RETURN; END IF;

  SELECT id, name INTO tgt, tgt_lama FROM divisions WHERE company_id = cid AND lower(name) = lower(p_target) ORDER BY id LIMIT 1;
  IF tgt IS NULL THEN
    SELECT d.id, d.name INTO tgt, tgt_lama FROM divisions d
    WHERE d.company_id = cid AND lower(d.name) = ANY(names)
    ORDER BY array_position(names, lower(d.name)), d.id LIMIT 1;
  END IF;
  IF tgt IS NULL THEN RETURN; END IF;

  IF tgt_lama IS DISTINCT FROM p_target THEN
    UPDATE divisions SET name = p_target, updated_at = now() WHERE id = tgt;
    INSERT INTO audit_logs (entity, entity_id, action, old_value, new_value, reason, company_id)
    VALUES ('divisions', tgt, 'ganti_nama', jsonb_build_object('name', tgt_lama), jsonb_build_object('name', p_target), alasan, cid);
  END IF;

  FOR src IN
    SELECT * FROM divisions WHERE company_id = cid AND id <> tgt AND lower(name) = ANY(names) ORDER BY id
  LOOP
    -- Workshop sumber: dipindah ke divisi tujuan, atau digabung ke workshop tujuan yang namanya sama.
    FOR ws IN SELECT * FROM workshops WHERE division_id = src.id ORDER BY id LOOP
      SELECT id INTO tws FROM workshops WHERE division_id = tgt AND lower(name) = lower(ws.name) LIMIT 1;
      IF tws IS NULL THEN
        UPDATE workshops SET division_id = tgt, updated_at = now() WHERE id = ws.id;
      ELSE
        UPDATE workshops t SET
          aspek_penilaian = COALESCE(t.aspek_penilaian, ws.aspek_penilaian),
          aspek_kepribadian = COALESCE(t.aspek_kepribadian, ws.aspek_kepribadian),
          kompetensi_keahlian = COALESCE(t.kompetensi_keahlian, ws.kompetensi_keahlian),
          kegiatan = COALESCE(t.kegiatan, ws.kegiatan),
          dbis_id = COALESCE(t.dbis_id, ws.dbis_id),
          updated_at = now()
        WHERE t.id = tws;
        UPDATE users SET workshop_id = tws WHERE workshop_id = ws.id;
        UPDATE participants SET workshop_id = tws WHERE workshop_id = ws.id;
        UPDATE placement_requests SET workshop_id = tws WHERE workshop_id = ws.id;
        UPDATE placement_changes SET from_workshop_id = tws WHERE from_workshop_id = ws.id;
        UPDATE placement_changes SET to_workshop_id = tws WHERE to_workshop_id = ws.id;
        DELETE FROM workshops WHERE id = ws.id;
      END IF;
    END LOOP;

    -- Satu penempatan hanya boleh punya satu PIC aktif (indeks users_satu_pic_per_penempatan). PIC sumber yang
    -- penempatannya sudah dipegang PIC divisi tujuan dinonaktifkan dan dicatat, supaya migration tidak gagal.
    WITH bentrok AS (
      UPDATE users u SET is_active = false
      WHERE u.division_id = src.id AND u.role = 'divisi' AND u.is_active
        AND EXISTS (
          SELECT 1 FROM users t
          WHERE t.division_id = tgt AND t.role = 'divisi' AND t.is_active AND COALESCE(t.workshop_id, 0) = COALESCE(u.workshop_id, 0)
        )
      RETURNING u.id
    )
    INSERT INTO audit_logs (entity, entity_id, action, old_value, new_value, reason, company_id)
    SELECT 'users', id, 'nonaktif', jsonb_build_object('isActive', true), jsonb_build_object('isActive', false),
      'Divisi ' || src.name || ' digabung ke ' || p_target || ' yang sudah punya PIC di penempatan yang sama.', cid
    FROM bentrok;

    UPDATE users SET division_id = tgt WHERE division_id = src.id;
    UPDATE participants SET division_id = tgt WHERE division_id = src.id;
    UPDATE placement_requests SET division_id = tgt WHERE division_id = src.id;
    UPDATE placement_changes SET from_division_id = tgt WHERE from_division_id = src.id;
    UPDATE placement_changes SET to_division_id = tgt WHERE to_division_id = src.id;
    UPDATE divisions d SET
      aspek_penilaian = COALESCE(d.aspek_penilaian, src.aspek_penilaian),
      aspek_kepribadian = COALESCE(d.aspek_kepribadian, src.aspek_kepribadian),
      kompetensi_keahlian = COALESCE(d.kompetensi_keahlian, src.kompetensi_keahlian),
      deskripsi = COALESCE(d.deskripsi, src.deskripsi),
      dbis_id = COALESCE(d.dbis_id, src.dbis_id),
      is_active = d.is_active OR src.is_active,
      updated_at = now()
    WHERE d.id = tgt;
    DELETE FROM divisions WHERE id = src.id;
    INSERT INTO audit_logs (entity, entity_id, action, old_value, new_value, reason, company_id)
    VALUES ('divisions', tgt, 'gabung_divisi', jsonb_build_object('id', src.id, 'name', src.name), jsonb_build_object('name', p_target), alasan, cid);
  END LOOP;
END;
$$ LANGUAGE plpgsql;

-- 0. Nama pengawas dalam kurung dipindah ke kolom PIC peserta yang belum punya PIC, sebelum kurungnya dibuang.
UPDATE participants p
SET pic = initcap(btrim(substring(d.name FROM '\(([^()]*)\)\s*$'))), updated_at = now()
FROM divisions d
WHERE p.division_id = d.id AND d.name ~ '\([^()]*\)\s*$' AND coalesce(btrim(p.pic), '') = '';

-- 1. Nama di file klien. Sumber pertama di setiap baris menjadi divisi dasar bila nama file belum ada.
SELECT pg_temp.gabung_divisi('dtech', 'Proto Casting', ARRAY['PROTO CASTING']);
SELECT pg_temp.gabung_divisi('dtech', 'Punch', ARRAY['PUNCH']);
SELECT pg_temp.gabung_divisi('dtech', 'Inventory & Logistic', ARRAY['INVENTORY PF', 'INVENTORY AU', 'INVENTORY WELDING']);
SELECT pg_temp.gabung_divisi('dtech', 'Laser', ARRAY['Laser Cutting']);
SELECT pg_temp.gabung_divisi('dtech', 'Painting', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'IT SUPPORT', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'Assembly', ARRAY['ASSEMBLY PART', 'ASSEMBLY (Imam)', 'ASSEMBLY TS (ILHAM)']);
SELECT pg_temp.gabung_divisi('dtech', 'Welding', ARRAY['WELDING']);
SELECT pg_temp.gabung_divisi('dtech', 'Inventory & Purchasing', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'Integrator Electrical', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'Anodize', ARRAY['ANODIZE']);
SELECT pg_temp.gabung_divisi('dtech', 'Operator CNC', ARRAY['OP CNC']);
SELECT pg_temp.gabung_divisi('dtech', 'Machining', ARRAY['MACHINING']);
SELECT pg_temp.gabung_divisi('dtech', 'Bubut', ARRAY['BUBUT']);
SELECT pg_temp.gabung_divisi('dtech', 'CAM', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'Procurement', ARRAY['PROCUREMENT']);
SELECT pg_temp.gabung_divisi('dtech', 'Cutting', ARRAY['CUTTING', 'CUTTING - PROCUREMENT (RADEN)']);
SELECT pg_temp.gabung_divisi('dtech', 'After Sales CNC', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'Aftersales', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'Bending', ARRAY['BENDING']);
SELECT pg_temp.gabung_divisi('dtech', 'CCMedia', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'Cutting Hollow', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'DESIGN', ARRAY['Design']);
SELECT pg_temp.gabung_divisi('dtech', 'ARSITEK', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'HRD', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'Elektronika', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'Engine Mounting', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'QC', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'RUBBER', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'INSTALASI PROPERTY', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'Finance', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'Maintenance', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'Marketing Data', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'Marketing XYZ', ARRAY[]::TEXT[]);
-- MARKETING DTECH tidak ada di file; pesertanya di Workshop Bener, paling dekat dengan konten mekanik (keputusan 2026-11-20).
SELECT pg_temp.gabung_divisi('dtech', 'Marketing mekanikcontent', ARRAY['Marketing - Content', 'MARKETING']);
SELECT pg_temp.gabung_divisi('dtech', 'Software', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'Setting', ARRAY['Setting Assembly']);
SELECT pg_temp.gabung_divisi('dtech', 'Tefa & Inventory', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'R&D', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('dtech', 'GA', ARRAY[]::TEXT[]);

SELECT pg_temp.gabung_divisi('bmi', 'Inventory & Logistic', ARRAY['INVENTORY']);
-- Marketing BMI tidak ada di file; satu-satunya divisi marketing BMI di file adalah Marketing Retur.
SELECT pg_temp.gabung_divisi('bmi', 'Marketing Retur', ARRAY['MARKETING RETURN', 'Marketing']);
SELECT pg_temp.gabung_divisi('bmi', 'AV Moto', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('bmi', 'Casting', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('bmi', 'CDI', ARRAY[]::TEXT[]);
SELECT pg_temp.gabung_divisi('bmi', 'Inj. Molding', ARRAY['MOLDING']);
-- PRODUKSI BMI menjadi Operator CNC Muhasa beserta ketiga workshopnya. Kompetensinya dulu dipasang di Workshop Muhasa;
-- kini milik divisi, sehingga berlaku juga untuk Workshop Noborejo dan Bener.
SELECT pg_temp.gabung_divisi('bmi', 'Operator CNC Muhasa', ARRAY['PRODUKSI']);
UPDATE divisions d SET
  aspek_penilaian = w.aspek_penilaian,
  aspek_kepribadian = COALESCE(d.aspek_kepribadian, w.aspek_kepribadian),
  kompetensi_keahlian = COALESCE(d.kompetensi_keahlian, w.kompetensi_keahlian),
  updated_at = now()
FROM workshops w, companies c
WHERE w.division_id = d.id AND c.id = d.company_id AND c.kode = 'bmi'
  AND lower(d.name) = 'operator cnc muhasa' AND lower(w.name) = 'workshop muhasa'
  AND d.aspek_penilaian IS NULL AND w.aspek_penilaian IS NOT NULL;
UPDATE workshops w SET aspek_penilaian = NULL, aspek_kepribadian = NULL, kompetensi_keahlian = NULL, updated_at = now()
FROM divisions d, companies c
WHERE w.division_id = d.id AND c.id = d.company_id AND c.kode = 'bmi'
  AND lower(d.name) = 'operator cnc muhasa' AND lower(w.name) = 'workshop muhasa'
  AND w.aspek_penilaian IS NOT DISTINCT FROM d.aspek_penilaian;

-- 2. Nama pengawas dalam kurung pada divisi lain (data yang belum dikenal di atas) dibuang; bila hasilnya sama dengan
--    divisi yang sudah ada, keduanya digabung.
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT c.kode, d.name FROM divisions d JOIN companies c ON c.id = d.company_id
    WHERE d.name ~ '\(.*\)\s*$' ORDER BY d.id
  LOOP
    PERFORM pg_temp.gabung_divisi(r.kode, btrim(regexp_replace(r.name, '\s*\(.*\)\s*$', '')), ARRAY[r.name]);
  END LOOP;
END $$;

-- 3. Nama yang hanya berbeda huruf besar kecil di satu perusahaan digabung ke yang tertua.
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT c.kode, (array_agg(d.name ORDER BY d.id))[1] AS name
    FROM divisions d JOIN companies c ON c.id = d.company_id
    GROUP BY c.kode, lower(d.name) HAVING count(*) > 1
  LOOP
    PERFORM pg_temp.gabung_divisi(r.kode, r.name, ARRAY[]::TEXT[]);
  END LOOP;
END $$;

-- 4. Nama divisi unik per perusahaan, tanpa memandang huruf besar kecil. Prisma belum mendukung indeks ekspresi di
--    schema, jadi indeks ini hanya ada di migration (seperti users_satu_pic_per_penempatan).
CREATE UNIQUE INDEX "divisions_nama_unik_per_perusahaan" ON "divisions" ("company_id", lower("name"));
