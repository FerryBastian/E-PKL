-- Telepon dan email perusahaan di kop sertifikat (template klien: "Telp. ... | Email: ..."). Kosong berarti memakai
-- pengaturan hrd_contact.
ALTER TABLE "companies" ADD COLUMN "telepon" TEXT;
ALTER TABLE "companies" ADD COLUMN "email" TEXT;
