import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { currentCompanyId } from '../../utils/company-context.js';
import * as audit from '../audit/audit.service.js';
import * as files from '../files/files.service.js';

// Perusahaan pemakai E-PKL (docs/multi-perusahaan.md).
const publicSelect = { id: true, kode: true, nama: true, namaSingkat: true, kota: true, alamat: true, mapsUrl: true, tema: true };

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
  id: true, kode: true, nama: true, namaSingkat: true, alamat: true, kota: true, mapsUrl: true, tema: true, penandaTangan: true, jabatanPenandaTangan: true,
  penandaTanganSertifikat: true, jabatanPenandaTanganSertifikat: true, kodeFormulirSertifikat: true, logoFileId: true, capFileId: true, tandaTanganFileId: true,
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
  return { kode: c.kode, namaSingkat: c.namaSingkat, name: c.nama, address: c.alamat, city: c.kota, mapsUrl: c.mapsUrl, signerName: c.penandaTangan, signerTitle: c.jabatanPenandaTangan };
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

// Gambar sertifikat (template klien): logo kop, cap, dan tanda tangan penanda tangan sertifikat. Hanya PNG atau JPG; PNG
// berlatar transparan disarankan untuk cap dan tanda tangan supaya tidak menutupi garis.
export const IMAGE_FIELDS = { logo: 'logoFileId', cap: 'capFileId', tanda_tangan: 'tandaTanganFileId' };
const IMAGE_LABELS = { logo: 'Logo', cap: 'Cap', tanda_tangan: 'Tanda tangan' };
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
