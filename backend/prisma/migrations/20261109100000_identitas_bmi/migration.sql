-- Identitas BMI dari portal rekrutmen grup (rekrutmen.naladinamika.com, direktori perusahaan). Hanya isian yang masih
-- sementara (bertanda [ ]) yang diganti, supaya isian yang sudah diubah superadmin di Pengaturan tidak tertimpa.
-- Penanda tangan surat belum diketahui dan tetap isian sementara.
UPDATE "companies" SET "nama" = 'PT Bakti Maju Inovasi' WHERE "kode" = 'bmi' AND "nama" = '[NAMA PT BMI]';
UPDATE "companies" SET "alamat" = 'Jl. Hasanudin Gang Mangga, RT.02/RW.06, Mangunsari, Kec. Sidomukti, Kota Salatiga, Jawa Tengah 50721'
WHERE "kode" = 'bmi' AND "alamat" = '[ALAMAT BMI]';
UPDATE "companies" SET "kota" = 'Salatiga' WHERE "kode" = 'bmi' AND "kota" = '[KOTA BMI]';
UPDATE "companies" SET "maps_url" = 'https://maps.app.goo.gl/KU1Esc6raVx5upLv6' WHERE "kode" = 'bmi' AND "maps_url" IS NULL;
-- Tautan peta DTECH dari direktori yang sama, bila belum diisi.
UPDATE "companies" SET "maps_url" = 'https://maps.app.goo.gl/G1YvQDZ9XVbYEYsm6' WHERE "kode" = 'dtech' AND "maps_url" IS NULL;
