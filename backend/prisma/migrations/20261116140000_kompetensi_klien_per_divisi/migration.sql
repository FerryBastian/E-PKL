-- Daftar kompetensi sertifikat PKL per divisi dari HR klien (docs/Kompetensi_Sertifikat_PKL_per_Divisi.xlsx, 2026-11-16).
-- Dibuat oleh: node scripts/impor-kompetensi.js <file> --sql <berkas ini>. Perapian isi file:
--   Punch: "PENGOPRASIAN ALAT" menjadi "PENGOPERASIAN ALAT"
--   Punch: "PEMAHAMAN MATRIAL" menjadi "PEMAHAMAN MATERIAL"
--   Welding: "MEMAAMI GAMBAR" menjadi "MEMAHAMI GAMBAR"
--   Welding: "MEMAHAMI GAMBAR" dibuang (sudah ada)
--   Marketing Retur: "FOLLOW UP KE EKSPEDISI TERKAIT (MASALAH PAKET RETUN)" menjadi "FOLLOW UP KE EKSPEDISI TERKAIT (MASALAH PAKET RETURN)"
--   After Sales CNC: "PENGECEKAN PART STOK ELEKTRIKAL" dibuang (sudah tercakup "PENGECEKAN PART STOK ELEKTRIKAL & MEKANIKAL")
--   Aftersales: "PENGECEKAN PART STOK ELEKTRIKAL" dibuang (sudah tercakup "PENGECEKAN PART STOK ELEKTRIKAL & MEKANIKAL")
--   CDI: "PENGUNAAN ALAT" menjadi "PENGGUNAAN ALAT"
--   DESIGN: "PENGUASAAN SAD UNTUK KEBUTUHAN MANUFAKTUR" menjadi "PENGUASAAN CAD UNTUK KEBUTUHAN MANUFAKTUR"
--   ARSITEK: "PENGUASAAN SAD UNTUK KEBUTUHAN MANUFAKTUR" menjadi "PENGUASAAN CAD UNTUK KEBUTUHAN MANUFAKTUR"
--   HRD: "Pendataan hasil intervie pelamar" menjadi "Pendataan hasil interview pelamar"
--   HRD: "Pendataan hasil interview pelamar" dibuang (sudah ada)
--   Engine Mounting: "POSES PACKING" menjadi "PROSES PACKING"
--   Engine Mounting: "PROSES PACKING" dibuang (sudah ada)
--   QC: "Asal Sekolah" dibuang (bukan kompetensi)
--   QC: "Menjalankan Prosses QC" menjadi "Menjalankan Proses QC"
--   QC: "Memastikan Kepatuhan terhdap Standar dan Regulasi" menjadi "Memastikan Kepatuhan terhadap Standar dan Regulasi"
--   RUBBER: "PENGETAHUAN PADA PONTENSI BAHAYA BAHAN KIMIA DALAM PRODUKSI" menjadi "PENGETAHUAN PADA POTENSI BAHAYA BAHAN KIMIA DALAM PRODUKSI"
--   Finance: "PANDATAAN MONITORING PRODUKSI" menjadi "PENDATAAN MONITORING PRODUKSI"
--   Maintenance: "PERAWATAN JALUR COOLENT" menjadi "PERAWATAN JALUR COOLANT"
--   Setting: "KALIBRASI ALAT UKUR & MESINANGKA" menjadi "KALIBRASI ALAT UKUR & MESIN"
--   Setting: "KETEPATAN MENGUPULKAN DATA" menjadi "KETEPATAN MENGUMPULKAN DATA"
--   Tefa & Inventory: "ASSAMBLY" menjadi "ASSEMBLY"
--   R&D: "Adaptasi dan Problem Solving (Predikat)" dibuang (bukan kompetensi)
--   R&D: "Kerjasama Tim (Predikat)" dibuang (bukan kompetensi)
--   R&D: "Pemahaman Materi R&D (predikat)" dibuang (bukan kompetensi)
--   R&D: "Ketelitian dan Kualitas Kerja (predikat)" dibuang (bukan kompetensi)
--   R&D: "Efisiensi Kerja (predikat)" dibuang (bukan kompetensi)
--   GA: "Pemeriksaan Kebersihan Workshop dan Fasilititas" menjadi "Pemeriksaan Kebersihan Workshop dan Fasilitas"
--   GA: "Pemeriksaan Fasilitas Kendaraan (PREDIKAT)" dibuang (bukan kompetensi)
--   GA: "Pemeriksaan Kebersihan Workshop dan Fasilititas (PREDIKAT)" dibuang (bukan kompetensi)
--   GA: "Kemampuan Berkomunikasi dengan Karyawan (PREDIKAT)" dibuang (bukan kompetensi)
--   GA: "Kemampuan Menangani Kebutuhan Operasional (PREDIKAT)" dibuang (bukan kompetensi)
--   GA: "Loading dan Unloading (PREDIKAT)" dibuang (bukan kompetensi)

-- Proto Casting
UPDATE "divisions" d SET "aspek_penilaian" = '["Pemahaman Dasar CAM","Pemahaman dan Pengoperasian Mesin CNC","Analisis dan Pemecahan Masalah pada Proses Trial dan Molding","Keselamatan Kerja","QUALITY CONTROL BENDA KERJA"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('PROTO CASTING');
-- Punch
UPDATE "divisions" d SET "aspek_penilaian" = '["PENGOPERASIAN ALAT","PEMAHAMAN GAMBAR","PEMAHAMAN MATERIAL","PEMAHAMAN ALAT UKUR","PEMAHAMAN KUALITAS PRODUK (QC)","PENGGUNAAN SAFETY"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('PUNCH');
-- Inventory & Logistic
UPDATE "divisions" d SET "aspek_penilaian" = '["RECEIVE PARTS","PREPARING PARTS","STOCK OPNAME","ISSUED PART / MATERIAL","PACKING BARANG"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('INVENTORY PF');
-- Inventory & Logistic
UPDATE "divisions" d SET "aspek_penilaian" = '["RECEIVE PARTS","PREPARING PARTS","STOCK OPNAME","ISSUED PART / MATERIAL","PACKING BARANG"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('INVENTORY AU');
-- Inventory & Logistic
UPDATE "divisions" d SET "aspek_penilaian" = '["RECEIVE PARTS","PREPARING PARTS","STOCK OPNAME","ISSUED PART / MATERIAL","PACKING BARANG"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('INVENTORY WELDING');
-- Inventory & Logistic
UPDATE "divisions" d SET "aspek_penilaian" = '["RECEIVE PARTS","PREPARING PARTS","STOCK OPNAME","ISSUED PART / MATERIAL","PACKING BARANG"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'bmi' AND lower(d."name") = lower('INVENTORY');
-- Laser
UPDATE "divisions" d SET "aspek_penilaian" = '["PENGGUNAAN SAFETY","PENGGUNAAN ALAT KERJA","FINISHING BENDA KERJA","QC BENDA KERJA","PENGGUNAAN MESIN LASER CUTTING"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('Laser Cutting');
-- Painting
UPDATE "divisions" d SET "aspek_penilaian" = '["PROSES","FINISHING","QC BEFORE","PROSES PAINTING","QC AFTER"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('Painting');
-- IT SUPPORT
UPDATE "divisions" d SET "aspek_penilaian" = '["PEMAHAMAN TEKNIS DAN ALUR KERJA","KEMAMPUAN BELAJAR DAN ADAPTASI","IMPLEMENTASI IDE, LOGIKA","PEMECAHAN MASALAH","PEMROGRAMAN"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('IT SUPPORT');
-- Assembly
UPDATE "divisions" d SET "aspek_penilaian" = '["SAFETY BEKERJA","PROBLEM SOLVING","PENGUKURAN DAN KUALITAS PRODUK","PENGGUNAAN TOOLS MANUAL DAN OTOMATIS","PENGETAHUAN TOOLS FASTENING DAN OTSP ASSY"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('ASSEMBLY PART');
-- Assembly
UPDATE "divisions" d SET "aspek_penilaian" = '["SAFETY BEKERJA","PROBLEM SOLVING","PENGUKURAN DAN KUALITAS PRODUK","PENGGUNAAN TOOLS MANUAL DAN OTOMATIS","PENGETAHUAN TOOLS FASTENING DAN OTSP ASSY"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('ASSEMBLY (Imam)');
-- Assembly
UPDATE "divisions" d SET "aspek_penilaian" = '["SAFETY BEKERJA","PROBLEM SOLVING","PENGUKURAN DAN KUALITAS PRODUK","PENGGUNAAN TOOLS MANUAL DAN OTOMATIS","PENGETAHUAN TOOLS FASTENING DAN OTSP ASSY"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('ASSEMBLY TS (ILHAM)');
-- Welding
UPDATE "divisions" d SET "aspek_penilaian" = '["MENGOPERASIKAN ALAT","MEMAHAMI GAMBAR","MEMAHAMI UKURAN","MEMAHAMI MATERIAL","SOP PENGELASAN"]'::jsonb, "aspek_kepribadian" = '["KEAKTIFAN","AWARENESS","KEPEDULIAN","KETELITIAN","KEJUJURAN"]'::jsonb, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('WELDING');
-- Marketing Retur
UPDATE "divisions" d SET "aspek_penilaian" = '["KECEPATAN UPDATE TRACKING RESI","FOLLOW UP KE EKSPEDISI TERKAIT (MASALAH PAKET RETURN)","INPUT RETURN","PENGECEKAN QUANTITY"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'bmi' AND lower(d."name") = lower('MARKETING RETURN');
-- Inventory & Purchasing
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'Inventory & Purchasing', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('Inventory & Purchasing'));
UPDATE "divisions" d SET "aspek_penilaian" = '["Receiving dan QC Part","Preparing Part","Stock Opname","Issued Out Part","Packing Barang Kirim"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('Inventory & Purchasing');
-- Integrator Electrical
UPDATE "divisions" d SET "aspek_penilaian" = '["SAFETY","DASAR","SOLDERING","KOMPONEN","ALAT","INSTALASI","MOTOR"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('Integrator Electrical');
-- Anodize
UPDATE "divisions" d SET "aspek_penilaian" = '["PREPARATION","ETCHING","POLISHING","DESMUTING","RUNNING","PEMBILASAN","PEWARNAAN","SEALING"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('ANODIZE');
-- Operator CNC
UPDATE "divisions" d SET "aspek_penilaian" = '["MENYIAPKAN","MENGOPERASIKAN CNC","KONVENSIONAL","FINISHING","DEBURRING","QC"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('OP CNC');
-- Machining
UPDATE "divisions" d SET "aspek_penilaian" = '["TEKNOLOGI DIGITAL","MATERIAL DAN BAHAN","MENGOPERASIKAN CNC","DESIGN & MODELING","DRAWING 2D & 3D","CAM","MEMAHAMI G-CODE & M-CODE","PEMODELAN & PEMBUATAN JIG & FIXTURE"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('MACHINING');
-- Bubut
UPDATE "divisions" d SET "aspek_penilaian" = '["MENYIAPKAN","MENGOPERASIKAN CNC","KONVENSIONAL","FINISHING","DEBURRING","QC"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('BUBUT');
-- CAM
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'CAM', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('CAM'));
UPDATE "divisions" d SET "aspek_penilaian" = '["TEKNOLOGI DIGITAL","MATERIAL TEKNIK","MENGOPERASIKAN MESIN CNC","DESIGN DAN MODELLING","GAMBAR TEKNIK 2D DAN 3D","CAM DAN PEMBUATAN PROGRAM CNC","PEMAHAMAN G-CODE DAN M-CODE","PEMODELAN DAN PEMBUATAN JIG DAN FIXTURE"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('CAM');
-- Procurement
UPDATE "divisions" d SET "aspek_penilaian" = '["RECEIVE PARTS","QC PARTS","STOCK OPNAME","PREPARING PARTS","PACKING BARANG"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('PROCUREMENT');
-- Cutting
UPDATE "divisions" d SET "aspek_penilaian" = '["PROSES MAL","PENGUKURAN DIMENSI","KESELAMATAN KERJA","KERAPIAN HASIL","KEPRESISIAN"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('CUTTING');
-- Cutting
UPDATE "divisions" d SET "aspek_penilaian" = '["PROSES MAL","PENGUKURAN DIMENSI","KESELAMATAN KERJA","KERAPIAN HASIL","KEPRESISIAN"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('CUTTING - PROCUREMENT (RADEN)');
-- AV Moto
UPDATE "divisions" d SET "aspek_penilaian" = '["TEKNOLOGI DIGITAL","MATERIAL TEKNIK","MENGOPERASIKAN MESIN CNC","DESIGN DAN MODELLING","GAMBAR TEKNIK 2D DAN 3D","CAM DAN PEMBUATAN PROGRAM CNC","PEMAHAMAN G-CODE DAN M-CODE","PEMODELAN DAN PEMBUATAN JIG DAN FIXTURE"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'bmi' AND lower(d."name") = lower('AV Moto');
-- After Sales CNC
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'After Sales CNC', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('After Sales CNC'));
UPDATE "divisions" d SET "aspek_penilaian" = '["STO CUTTING TOOLS & SPAREPART MESIN CNC","PENYIAPAN PART SERVIS","PENYIAPAN TOOLS PENGIRIMAN MESIN","PENGECEKAN PART STOK ELEKTRIKAL & MEKANIKAL","ASSIST MAINTENANCE MESIN CNC"]'::jsonb, "aspek_kepribadian" = '["KEAKTIFAN","AWARENESS","KEPEDULIAN","KETELITIAN","KEJUJURAN"]'::jsonb, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('After Sales CNC');
-- Aftersales
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'Aftersales', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('Aftersales'));
UPDATE "divisions" d SET "aspek_penilaian" = '["STO CUTTING TOOLS & SPAREPART MESIN CNC","PENYIAPAN PART SERVIS","PENYIAPAN TOOLS PENGIRIMAN MESIN","PENGECEKAN PART STOK ELEKTRIKAL & MEKANIKAL","ASSIST MAINTENANCE MESIN CNC","MAINTENANCE MESIN CNC"]'::jsonb, "aspek_kepribadian" = '["KEAKTIFAN","AWARENESS","KEPEDULIAN","KETELITIAN","KEJUJURAN"]'::jsonb, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('Aftersales');
-- Bending
UPDATE "divisions" d SET "aspek_penilaian" = '["SOP PENGUKURAN","PEMBENTUKAN RADIUS","PENGATURAN & PEMBENTUKAN SUDUT","BENDING MANUAL","BENDING HIDRAULIS","PROSES MAL","PENGUKURAN DIMENSI","KESELAMATAN KERJA","KERAPIAN HASIL","KEPRESISIAN"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('BENDING');
-- Casting
UPDATE "divisions" d SET "aspek_penilaian" = '["PEMAHAMAN CASTING","PENGGUNAAN MESIN POTONG","KESELAMATAN KERJA","FINISHING","PROSES PRODUKSI"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'bmi' AND lower(d."name") = lower('Casting');
-- CCMedia
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'CCMedia', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('CCMedia'));
UPDATE "divisions" d SET "aspek_penilaian" = '["DESIGN","EDITING VIDEO","PENGAMBILAN GAMBAR","SOSIAL MEDIA"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('CCMedia');
-- CDI
UPDATE "divisions" d SET "aspek_penilaian" = '["PEMAHAMAN","ASSY KOMPONEN","SOLDERING","PENGGUNAAN ALAT","PENGERJAAN JOB"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'bmi' AND lower(d."name") = lower('CDI');
-- Cutting Hollow
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'Cutting Hollow', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('Cutting Hollow'));
UPDATE "divisions" d SET "aspek_penilaian" = '["PENGGUNAAN SAFETY BEKERJA","PENGGUNAAN ALAT KERJA","PROSES PEMOTONGAN BENDA KERJA","PROSES PENGEBORAN","FINISHING BENDA KERJA"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('Cutting Hollow');
-- DESIGN
UPDATE "divisions" d SET "aspek_penilaian" = '["KEMAMPUAN SKETSA MANUAL","KEMAMPUAN MODELING 3D","PENGUASAAN CAD UNTUK KEBUTUHAN MANUFAKTUR","PENYUSUNAN TECHNICAL DRAWING","KERAPIAN & AKURASI DESAIN"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('Design');
-- ARSITEK
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'ARSITEK', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('ARSITEK'));
UPDATE "divisions" d SET "aspek_penilaian" = '["PEMAHAMAN DASAR ARSITEKTUR","KEMAMPUAN MENGGAMBAR TEKNIK","KEMAMPUAN PENGOPERASIAN SOFTWARE ARSITEKTUR","PENYUSUNAN DAN PENGEMBANGAN DESAIN","PEMBUATAN DESAIN 3D SEDERHANA","KEMAMPUAN SKETSA MANUAL","KEMAMPUAN MODELING 3D","PENGUASAAN CAD UNTUK KEBUTUHAN MANUFAKTUR","PENYUSUNAN TECHNICAL DRAWING","KERAPIAN & AKURASI DESAIN"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('ARSITEK');
-- HRD
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'HRD', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('HRD'));
UPDATE "divisions" d SET "aspek_penilaian" = '["Observasi proses interview pelamar","Pendataan hasil interview pelamar","Kemampuan pendataan matrik absensi karyawan","Kemampuan notulensi / rekap hasil meeting","Pendataan surat ijin karyawan","Pendataan dan review hasil KPI karyawan"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('HRD');
-- Elektronika
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'Elektronika', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('Elektronika'));
UPDATE "divisions" d SET "aspek_penilaian" = '["SAFETY","DASAR","SOLDERING","KOMPONEN","ALAT","INSTALASI","MOTOR"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('Elektronika');
-- Engine Mounting
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'Engine Mounting', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('Engine Mounting'));
UPDATE "divisions" d SET "aspek_penilaian" = '["PENGGUNAAN ALAT","QC AFTER PAINTING","PROSES ASSEMBLY","QC AFTER ASSEMBLY","PROSES PACKING"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('Engine Mounting');
-- QC
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'QC', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('QC'));
UPDATE "divisions" d SET "aspek_penilaian" = '["Memahami Standar QC","Menjalankan Proses QC","Memastikan Kepatuhan terhadap Standar dan Regulasi","Mengoptimalkan Efisiensi Proses Deburring","Mengontrol Hasil Finishing"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('QC');
-- Operator CNC Muhasa
UPDATE "workshops" w SET "aspek_penilaian" = '["MENYIAPKAN","MENGOPERASIKAN CNC","KONVENSIONAL","FINISHING","DEBURRING"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "divisions" d, "companies" c WHERE w."division_id" = d."id" AND d."company_id" = c."id" AND c."kode" = 'bmi' AND lower(d."name") = lower('PRODUKSI') AND lower(w."name") = lower('WORKSHOP MUHASA');
-- Inj. Molding
UPDATE "divisions" d SET "aspek_penilaian" = '["MENYIAPKAN ALAT DAN BAHAN","MENGOPERASIKAN MESIN","PEMERIKSAAN MESIN","FINISHING","DEBURRING","KONVENSIONAL"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'bmi' AND lower(d."name") = lower('MOLDING');
-- RUBBER
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'RUBBER', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('RUBBER'));
UPDATE "divisions" d SET "aspek_penilaian" = '["KEMAMPUAN MEMAHAMI BAHAN BAKU KARET SERTA PENGARUHNYA DI PROSES PRODUKSI","KEMAMPUAN PENGUMPULAN DATA DALAM PROSES PRODUKSI SECARA SISTEMATIS","KEMAMPUAN ANALISIS PERMASALAHAN PRODUKSI","KEMAMPUAN PENGGUNAAN METODE DALAM RISET PROSES PRODUKSI","PENGETAHUAN PADA POTENSI BAHAYA BAHAN KIMIA DALAM PRODUKSI"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('RUBBER');
-- INSTALASI PROPERTY
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'INSTALASI PROPERTY', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('INSTALASI PROPERTY'));
UPDATE "divisions" d SET "aspek_penilaian" = '["PENGUASAAN MATERI INSTALASI LISTRIK","KEMAMPUAN PENGGUNAAN ALAT KERJA","KETELITIAN DALAM PEMASANGAN INSTALASI","KEPATUHAN PADA SOP K3","KEMAMPUAN DALAM MENYELESAIKAN PEKERJAAN"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('INSTALASI PROPERTY');
-- Finance
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'Finance', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('Finance'));
UPDATE "divisions" d SET "aspek_penilaian" = '["MEMPERSIAPKAN INVOICE","PENYESUAIAN SALDO PETTY CASH","PENDATAAN PENJUALAN","PENDATAAN MONITORING PRODUKSI","MENYIAPKAN DOKUMEN","MENGELOLA & MEMERIKSA DOKUMEN TRANSAKSI"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('Finance');
-- Maintenance
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'Maintenance', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('Maintenance'));
UPDATE "divisions" d SET "aspek_penilaian" = '["PERAWATAN PELUMASAN AXIS","KEBERSIHAN AXIS","PERAWATAN JALUR COOLANT","PERAWATAN KOMPRESOR"]'::jsonb, "aspek_kepribadian" = '["KEAKTIFAN","AWARENESS","KEPEDULIAN","KETELITIAN","KEJUJURAN"]'::jsonb, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('Maintenance');
-- Marketing Data
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'Marketing Data', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('Marketing Data'));
UPDATE "divisions" d SET "aspek_penilaian" = '["KECEPATAN INPUT DATA","RISET GMV PRODUK IDEATION","RISET GMV PRODUK EXISTED","PENGECEKAN QUANTITY"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('Marketing Data');
-- Marketing XYZ
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'Marketing XYZ', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('Marketing XYZ'));
UPDATE "divisions" d SET "aspek_penilaian" = '["KEMAMPUAN DALAM PENGUMPULAN DATA","KEMAMPUAN DALAM PENGELOLAAN DATA","KEMAMPUAN DALAM MENGUKUR AKURASI DATA","KEMAMPUAN MENGIDENTIFIKASI COPY MEREK DAN COPY DESIGN INDUSTRI","KEMAMPUAN MENCIPTAKAN IDE KREATIVITAS VISUAL DALAM VIDEOGRAFI","KEMAMPUAN MENGHASILKAN VIDEO YANG SIAP TAYANG","KEMAMPUAN DALAM PENYIMPANAN DAN PENGELOLAAN DATA"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('Marketing XYZ');
-- Marketing mekanikcontent
UPDATE "divisions" d SET "aspek_penilaian" = '["Keterampilan Perakitan dan Pembongkaran Komponen Motor","MEMAHAMI KELISTRIKAN MOTOR","KETELITIAN PEMASANGAN BAUT MOTOR","KEMAMPUAN MENGGUNAKAN TOOLKIT","Kemampuan Diagnostik dan Troubleshooting Sistem Mekanis"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('Marketing - Content');
-- Software
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'Software', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('Software'));
UPDATE "divisions" d SET "aspek_penilaian" = '["CYCLE TIME","CODE SIMPLICITY","ESCAPED FAULTS"]'::jsonb, "aspek_kepribadian" = '["KEAKTIFAN","AWARENESS","KEPEDULIAN","KETELITIAN","KEJUJURAN"]'::jsonb, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('Software');
-- Setting
UPDATE "divisions" d SET "aspek_penilaian" = '["PEMAHAMAN CNC","ASSEMBLY","ALAT UKUR","KALIBRASI ALAT UKUR & MESIN","WAKTU PENGERJAAN","KETEPATAN MENGUMPULKAN DATA","SOP","KUALITAS"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('Setting Assembly');
-- Tefa & Inventory
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'Tefa & Inventory', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('Tefa & Inventory'));
UPDATE "divisions" d SET "aspek_penilaian" = '["PERHITUNGAN BARANG","LASER MARKING","PROSES PRA-PRODUKSI","KERAPIAN BENDA PACKING","ASSEMBLY","QC","MENYIAPKAN","MENGOPERASIKAN CNC","KONVENSIONAL","FINISHING","DEBURRING"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('Tefa & Inventory');
-- R&D
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'R&D', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('R&D'));
UPDATE "divisions" d SET "aspek_penilaian" = '["Adaptasi dan Problem Solving","Kerjasama Tim","Pemahaman Materi R&D","Ketelitian dan Kualitas Kerja","Efisiensi Kerja"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('R&D');
-- GA
INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", 'GA', CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = 'dtech' AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower('GA'));
UPDATE "divisions" d SET "aspek_penilaian" = '["Pemeriksaan Fasilitas Kendaraan","Pemeriksaan Kebersihan Workshop dan Fasilitas","Kemampuan Berkomunikasi dengan Karyawan","Kemampuan Menangani Kebutuhan Operasional","Loading dan Unloading"]'::jsonb, "aspek_kepribadian" = NULL, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE d."company_id" = c."id" AND c."kode" = 'dtech' AND lower(d."name") = lower('GA');

-- Predikat dari file klien (>=90 A, >=80 B, >=70 C, >=60 D, sisanya E); pengaturan yang pernah disimpan diganti.
UPDATE "settings" SET "value" = '["90 A Sangat Baik","80 B Baik","70 C Cukup","60 D Kurang","0 E Sangat Kurang"]'::jsonb, "updated_at" = CURRENT_TIMESTAMP WHERE "key" = 'evaluation_predicates';
