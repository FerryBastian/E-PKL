// Karyawan contoh untuk login DBIS mode mock (2026-11-13), supaya alur login karyawan dan pemetaan jabatan bisa dicoba
// sebelum API DBIS tersedia. Bentuknya mengikuti kontrak verifyEmployee di dbis.adapter.js. Divisi dan workshop memakai
// nama yang ada di data sheet PKL, jadi tercocokkan lewat nama; jabatan "Operator Produksi" sengaja belum punya akses.
export const mockEmployees = [
  { dbisId: 'DT-1001', username: 'maya.hrd', nama: 'Maya Lestari', email: 'maya.lestari@karyawan.test', jabatan: 'Staff HRD', perusahaan: 'dtech', divisi: { id: 'DT-HRD', nama: 'HRD' }, workshop: null },
  { dbisId: 'DT-1002', username: 'budi.welding', nama: 'Budi Santoso', email: 'budi.santoso@karyawan.test', jabatan: 'Supervisor Produksi', perusahaan: 'dtech', divisi: { id: 'DT-WELD', nama: 'WELDING' }, workshop: { id: 'LOK-BENER', nama: 'Workshop Bener' } },
  { dbisId: 'DT-1003', username: 'rina.design', nama: 'Rina Kusuma', email: 'rina.kusuma@karyawan.test', jabatan: 'Kepala Divisi', perusahaan: 'dtech', divisi: { id: 'DT-DSGN', nama: 'Design' }, workshop: { id: 'LOK-CANDEN', nama: 'Kantor Canden' } },
  { dbisId: 'DT-1004', username: 'agus.cnc', nama: 'Agus Pratama', email: 'agus.pratama@karyawan.test', jabatan: 'Operator Produksi', perusahaan: 'dtech', divisi: { id: 'DT-CNC', nama: 'Operator CNC' }, workshop: { id: 'LOK-NOBOREJO', nama: 'Workshop Noborejo' } },
  { dbisId: 'BM-2001', username: 'sari.hrd', nama: 'Sari Wulandari', email: 'sari.wulandari@karyawan.test', jabatan: 'Staff HRD', perusahaan: 'bmi', divisi: { id: 'BM-HRD', nama: 'HRD' }, workshop: null },
  { dbisId: 'BM-2002', username: 'dedi.casting', nama: 'Dedi Kurniawan', email: 'dedi.kurniawan@karyawan.test', jabatan: 'Supervisor Produksi', perusahaan: 'bmi', divisi: { id: 'BM-CAST', nama: 'Casting' }, workshop: { id: 'LOK-NOBOREJO', nama: 'Workshop Noborejo' } },
];
