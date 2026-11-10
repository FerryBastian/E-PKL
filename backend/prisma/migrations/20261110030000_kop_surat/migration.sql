-- Kop surat berupa gambar per perusahaan (review klien butir 9: kop DTECH di template "SURAT PKL", kop BMI di folder
-- Drive klien). Bila kosong, surat tetap memakai kop teks (nama dan alamat perusahaan).
ALTER TABLE "companies" ADD COLUMN "kop_file_id" INTEGER;
