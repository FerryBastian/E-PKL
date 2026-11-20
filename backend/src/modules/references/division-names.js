// Nama divisi resmi mengikuti daftar divisi klien (docs/Kompetensi_Sertifikat_PKL_per_Divisi.xlsx, permintaan pengguna
// 2026-11-20). Data dari sheet PKL atau DBIS bisa memakai nama lama atau menambahkan nama pengawas dalam kurung, mis.
// "ASSEMBLY (Imam)". Sebelum dicocokkan, nama diubah ke nama resmi supaya satu divisi tidak tercatat dua kali.
// Daftar ini sama dengan migration 20261120130000_divisi_dari_daftar_klien, dengan ejaan dari migration
// 20261120140000_nama_divisi_huruf_wajar: tidak huruf besar semua, kecuali singkatan.
export const OFFICIAL_DIVISIONS = {
  dtech: [
    'Proto Casting', 'Punch', 'Inventory & Logistic', 'Laser', 'Painting', 'IT Support', 'Assembly', 'Welding', 'Inventory & Purchasing',
    'Integrator Electrical', 'Anodize', 'Operator CNC', 'Machining', 'Bubut', 'CAM', 'Procurement', 'Cutting', 'After Sales CNC',
    'Aftersales', 'Bending', 'CCMedia', 'Cutting Hollow', 'Design', 'Arsitek', 'HRD', 'Elektronika', 'Engine Mounting', 'QC', 'Rubber',
    'Instalasi Property', 'Finance', 'Maintenance', 'Marketing Data', 'Marketing XYZ', 'Marketing Mekanikcontent', 'Software', 'Setting',
    'Tefa & Inventory', 'R&D', 'GA',
  ],
  bmi: ['Inventory & Logistic', 'Marketing Retur', 'AV Moto', 'Casting', 'CDI', 'Inj. Molding', 'Operator CNC Muhasa'],
};

// Nama lama -> nama resmi, tanpa memandang huruf besar kecil dan setelah nama pengawas dibuang.
const OLD_NAMES = {
  dtech: {
    'inventory pf': 'Inventory & Logistic', 'inventory au': 'Inventory & Logistic', 'inventory welding': 'Inventory & Logistic',
    'laser cutting': 'Laser', 'assembly part': 'Assembly', 'assembly ts': 'Assembly', 'op cnc': 'Operator CNC',
    'cutting - procurement': 'Cutting', 'marketing - content': 'Marketing Mekanikcontent', marketing: 'Marketing Mekanikcontent',
    'setting assembly': 'Setting',
  },
  bmi: { inventory: 'Inventory & Logistic', 'marketing return': 'Marketing Retur', marketing: 'Marketing Retur', molding: 'Inj. Molding', produksi: 'Operator CNC Muhasa' },
};

const SUPERVISOR = /\s*\(([^()]*)\)\s*$/;
const tidy = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();

// Nama pengawas dalam kurung di belakang nama divisi, mis. "ASSEMBLY (Imam)" -> "Imam"; null bila tidak ada.
export function supervisorOf(name) {
  const match = tidy(name).match(SUPERVISOR);
  if (!match || !match[1].trim()) return null;
  return match[1].trim().toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
}

// Nama divisi atau workshop tidak ditulis huruf besar semua (2026-11-20): nama yang seluruhnya huruf besar diubah menjadi
// huruf awal kapital per kata, kecuali singkatan sampai tiga huruf (IT, HRD, QC, CNC, NP, R&D). Nama berhuruf campuran
// dibiarkan. Aturannya sama dengan migration 20261120140000_nama_divisi_huruf_wajar.
export function properCase(name) {
  const text = tidy(name);
  if (text !== text.toUpperCase()) return text;
  return text.split(' ').map((w) => (w.replace(/[^\p{L}]/gu, '').length <= 3 ? w : w.charAt(0) + w.slice(1).toLowerCase())).join(' ');
}

// Nama resmi untuk nama divisi dari data luar di perusahaan `companyKode` ('dtech' atau 'bmi'). Nama yang tidak dikenal
// dikembalikan tanpa nama pengawas dan dengan ejaan properCase.
export function canonicalDivisionName(name, companyKode) {
  const bare = tidy(name).replace(SUPERVISOR, '').trim();
  const lower = bare.toLowerCase();
  const official = (OFFICIAL_DIVISIONS[companyKode] ?? []).find((n) => n.toLowerCase() === lower);
  return official ?? OLD_NAMES[companyKode]?.[lower] ?? properCase(bare);
}
