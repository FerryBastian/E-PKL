import { readFile } from 'node:fs/promises';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { currentCompanyId } from '../../utils/company-context.js';
import * as audit from '../audit/audit.service.js';
import * as files from '../files/files.service.js';
import { nextCompanySequence } from '../../utils/document-number.js';

// Perusahaan pemakai E-PKL (docs/multi-perusahaan.md).
const publicSelect = { id: true, kode: true, nama: true, namaSingkat: true, kota: true, alamat: true, mapsUrl: true, tema: true, tentang: true, fasilitasPkl: true };

export const listActive = () => prisma.company.findMany({ where: { isActive: true }, orderBy: { id: 'asc' }, select: publicSelect });

// Perusahaan bawaan: yang pertama dibuat (DTECH). Dipakai sementara oleh alur akun instansi yang belum memilih perusahaan
// (chat HRD dan MOU), sampai tahap portal per perusahaan selesai.
export async function defaultCompanyId(db = prisma) {
  const row = await db.company.findFirst({ where: { isActive: true }, orderBy: { id: 'asc' }, select: { id: true } });
  if (!row) throw new Error('No active company');
  return row.id;
}

export async function byKode(kode, db = prisma) {
  const row = await db.company.findFirst({ where: { kode, isActive: true }, select: publicSelect });
  if (!row) throw new AppError('Perusahaan tidak ditemukan.', 404, 'NOT_FOUND');
  return row;
}

// Identitas singkat untuk tema halaman tanpa login (status pengajuan, form data diri).
export const cardById = (id) => prisma.company.findUnique({ where: { id }, select: { kode: true, nama: true, namaSingkat: true, tema: true } });

const profileSelect = {
  id: true, kode: true, nama: true, namaSingkat: true, alamat: true, kota: true, mapsUrl: true, telepon: true, email: true, tema: true, tentang: true, fasilitasPkl: true, penandaTangan: true, jabatanPenandaTangan: true,
  penandaTanganSertifikat: true, jabatanPenandaTanganSertifikat: true, kodeFormulirSertifikat: true, kodeFormulirPernyataan: true, logoFileId: true, capFileId: true, tandaTanganFileId: true, kopFileId: true, tandaTanganSuratFileId: true, capSuratFileId: true, formatNomor: true,
};
function activeId() {
  const id = currentCompanyId();
  if (!id) throw new Error('Company profile needs an active company');
  return id;
}

// Identitas lengkap perusahaan aktif untuk halaman Pengaturan.
export const getActive = (db = prisma) => db.company.findUnique({ where: { id: activeId() }, select: profileSelect });

// Kop surat dan sertifikat perusahaan pemilik surat (perusahaan aktif), dengan nama kolom yang dipakai renderer PDF.
export async function letterProfile(db = prisma) {
  const c = await getActive(db);
  return {
    kode: c.kode, namaSingkat: c.namaSingkat, name: c.nama, address: c.alamat, city: c.kota, mapsUrl: c.mapsUrl, signerName: c.penandaTangan, signerTitle: c.jabatanPenandaTangan,
    kop: await readImage(c.kopFileId),
    signature: await readImage(c.tandaTanganSuratFileId), stamp: await readImage(c.capSuratFileId),
  };
}

// Gambar identitas sebagai Buffer untuk PDF; gambar yang hilang atau rusak dilewati supaya surat tetap terbit.
async function readImage(fileId) {
  if (!fileId) return null;
  try {
    return await readFile((await files.getGeneratedForDownload(fileId)).absolutePath);
  } catch {
    return null;
  }
}

// Superadmin mengubah identitas perusahaan aktif (menggantikan pengaturan company_profile). Kode dan tema tidak berubah di
// sini, karena kode dipakai alamat portal dan tema terikat palet di warna.md.
export async function updateActive(body, user) {
  return prisma.$transaction(async (tx) => {
    const before = await getActive(tx);
    const after = await tx.company.update({ where: { id: before.id }, data: body, select: profileSelect });
    const changed = Object.keys(body).filter((key) => before[key] !== after[key]);
    if (changed.length) {
      await audit.log(tx, {
        entity: 'companies', entityId: before.id, action: 'update',
        oldValue: Object.fromEntries(changed.map((k) => [k, before[k]])), newValue: Object.fromEntries(changed.map((k) => [k, after[k]])), userId: user.id,
      });
    }
    return after;
  });
}

// Gambar identitas (template klien): logo kop sertifikat, cap, tanda tangan penanda tangan sertifikat, kop surat selebar
// halaman, serta tanda tangan dan cap atau logo di blok tanda tangan surat. Hanya PNG atau JPG; PNG berlatar transparan
// disarankan untuk cap dan tanda tangan.
export const IMAGE_FIELDS = {
  logo: 'logoFileId', cap: 'capFileId', tanda_tangan: 'tandaTanganFileId', kop: 'kopFileId', tanda_tangan_surat: 'tandaTanganSuratFileId', cap_surat: 'capSuratFileId',
};
const IMAGE_LABELS = { logo: 'Logo', cap: 'Cap', tanda_tangan: 'Tanda tangan', kop: 'Kop surat', tanda_tangan_surat: 'Tanda tangan surat', cap_surat: 'Cap surat' };
const IMAGE_MIMES = ['image/png', 'image/jpeg'];

export async function setImage(jenis, upload, user) {
  if (!upload?.buffer?.length) throw new AppError('Pilih gambar yang akan diunggah.', 400, 'FILE_REQUIRED');
  const file = await files.store({ buffer: upload.buffer, originalName: upload.originalname, category: 'identitas', uploadedBy: user.id });
  if (!IMAGE_MIMES.includes(file.mime)) throw new AppError(`${IMAGE_LABELS[jenis]} harus berupa gambar PNG atau JPG.`, 415, 'UNSUPPORTED_FILE_TYPE');
  return saveImage(jenis, file.id, user);
}

export const removeImage = (jenis, user) => saveImage(jenis, null, user);

async function saveImage(jenis, fileId, user) {
  const field = IMAGE_FIELDS[jenis];
  return prisma.$transaction(async (tx) => {
    const before = await getActive(tx);
    const after = await tx.company.update({ where: { id: before.id }, data: { [field]: fileId }, select: profileSelect });
    await audit.log(tx, { entity: 'companies', entityId: before.id, action: 'update', oldValue: { [field]: before[field] }, newValue: { [field]: fileId }, userId: user.id });
    return after;
  });
}

// Nomor surat dan sertifikat (nomor yang biasa dipakai klien, 2026-11-10): satu format per jenis surat dan untuk
// sertifikat, per perusahaan. Jenis yang formatnya sama berbagi satu urutan (mis. 11.001, 11.002 untuk balasan,
// permohonan, dan perpanjangan DTECH); urutan direset setiap tahun.
export const NUMBER_TYPES = ['balasan', 'permohonan', 'perpanjangan', 'keterangan_pkl', 'pengembalian', 'pengembalian_pelanggaran', 'pemberhentian', 'sertifikat'];
const TYPE_CODES = {
  balasan: 'BLS', permohonan: 'PMH', keterangan_pkl: 'KET', pengembalian: 'PGB', pengembalian_pelanggaran: 'PGL', pemberhentian: 'PBH', perpanjangan: 'PPJ', sertifikat: 'SRT',
};
// Dipakai bila perusahaan belum punya format untuk jenis itu.
const FALLBACK_FORMAT = '{nomor}/{jenis}/{perusahaan}/{bulan_romawi}/{tahun}';
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export async function nextOfficialNumber(tx, jenis, date) {
  const company = await getActive(tx);
  const format = company.formatNomor?.[jenis] || FALLBACK_FORMAT;
  const year = Number(date.slice(0, 4));
  const number = await nextCompanySequence(tx, `NOMOR:${format}`, year);
  return format
    .replaceAll('{nomor4}', String(number).padStart(4, '0'))
    .replaceAll('{nomor}', String(number).padStart(3, '0'))
    .replaceAll('{perusahaan}', company.namaSingkat)
    .replaceAll('{jenis}', TYPE_CODES[jenis])
    .replaceAll('{bulan_romawi}', ROMAN[Number(date.slice(5, 7)) - 1])
    .replaceAll('{tahun}', String(year));
}

// Superadmin mengganti format nomor perusahaan aktif; nomor yang sudah terbit tidak berubah.
export async function setNumberFormats(formats, user) {
  return prisma.$transaction(async (tx) => {
    const before = await getActive(tx);
    const after = await tx.company.update({ where: { id: before.id }, data: { formatNomor: formats }, select: profileSelect });
    await audit.log(tx, { entity: 'companies', entityId: before.id, action: 'format_nomor', oldValue: { formatNomor: before.formatNomor }, newValue: { formatNomor: formats }, userId: user.id });
    return after;
  });
}

