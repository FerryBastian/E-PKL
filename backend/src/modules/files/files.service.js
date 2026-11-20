import { createHash, randomBytes } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { currentCompanyId } from '../../utils/company-context.js';
import * as settings from '../references/settings.service.js';
import * as repository from './files.repository.js';
import { isSchoolMouFile } from '../schools/mou.repository.js';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
// Jenis tambahan khusus chat. Unggahan lain tetap mengikuti settings.upload_allowed_mimes.
export const CHAT_EXTRA_MIMES = ['image/webp', DOCX, XLSX];
const mimeLabels = { 'application/pdf': 'PDF', 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WEBP', [DOCX]: 'Word', [XLSX]: 'Excel' };

const toPublic = (file) => ({ id: file.id, originalName: file.originalName, mime: file.mime, size: file.size, category: file.category, createdAt: file.createdAt });

export function resolveStoredPath(storedPath) {
  const absolute = path.resolve(env.storagePath, storedPath);
  if (!absolute.startsWith(env.storagePath + path.sep)) throw new Error('Stored path escapes storage directory');
  return absolute;
}

// Tipe ditentukan dari isi file (magic bytes), bukan dari nama atau header yang dikirim browser.
export async function store({ buffer, originalName, category, uploadedBy = null, extraMimes = [] }, db = prisma) {
  if (!buffer?.length) throw new AppError('Pilih file yang akan diunggah.', 400, 'FILE_REQUIRED');
  const allowed = [...await settings.get('upload_allowed_mimes'), ...extraMimes];
  const detected = await fileTypeFromBuffer(buffer);
  if (!detected || !allowed.includes(detected.mime)) {
    const accepted = allowed.map((mime) => mimeLabels[mime] ?? mime).join(', ');
    throw new AppError(`Jenis file tidak diterima. Unggah file ${accepted}.`, 415, 'UNSUPPORTED_FILE_TYPE');
  }
  // Gambar punya batas sendiri (upload_max_image_size_mb); batas umum sudah ditegakkan multer sebelum file sampai di sini.
  if (detected.mime.startsWith('image/')) {
    const maxMb = await settings.get('upload_max_image_size_mb');
    if (buffer.length > maxMb * 1024 * 1024) {
      throw new AppError(`Ukuran gambar melebihi batas ${maxMb} MB. Kecilkan gambar lalu unggah lagi.`, 413, 'FILE_TOO_LARGE');
    }
  }
  const now = new Date();
  const relativeDir = path.join(String(now.getFullYear()), String(now.getMonth() + 1).padStart(2, '0'));
  const storedPath = path.join(relativeDir, `${randomBytes(16).toString('hex')}.${detected.ext}`);
  const absolute = resolveStoredPath(storedPath);
  await mkdir(path.dirname(absolute), { recursive: true, mode: 0o700 });
  await writeFile(absolute, buffer, { flag: 'wx', mode: 0o600 });
  try {
    const file = await repository.create({
      originalName: path.basename(originalName || 'berkas').slice(0, 255),
      storedPath,
      mime: detected.mime,
      size: buffer.length,
      sha256: createHash('sha256').update(buffer).digest('hex'),
      category,
      uploadedBy,
    }, db);
    return toPublic(file);
  } catch (error) {
    await unlink(absolute).catch(() => {});
    throw error;
  }
}

// File buatan sistem (mis. PDF surat): tipe sudah pasti, jadi tidak diperiksa dari isi.
export async function storeGenerated({ buffer, originalName, mime, ext, category, uploadedBy = null }, db = prisma) {
  const now = new Date();
  const storedPath = path.join(String(now.getFullYear()), String(now.getMonth() + 1).padStart(2, '0'), `${randomBytes(16).toString('hex')}.${ext}`);
  const absolute = resolveStoredPath(storedPath);
  await mkdir(path.dirname(absolute), { recursive: true, mode: 0o700 });
  await writeFile(absolute, buffer, { flag: 'wx', mode: 0o600 });
  return repository.create({
    originalName, storedPath, mime, size: buffer.length, sha256: createHash('sha256').update(buffer).digest('hex'), category, uploadedBy,
  }, db);
}

// Menghapus file selamanya, mis. salah unggah di chat. Barisnya ikut transaksi pemanggil; berkasnya dilepas oleh fungsi yang
// dikembalikan, dipanggil setelah commit supaya transaksi yang gagal tidak menghilangkan file.
export async function purge(id, db) {
  const { storedPath } = await repository.removeById(id, db);
  return () => unlink(resolveStoredPath(storedPath)).catch((error) => logger.error('stored file not removed', { id, error: error.message }));
}

// HRD dan admin melihat file staf, termasuk dokumen peserta yang diunggah lewat form tanpa login.
// Pengguna lain (sekolah, divisi) hanya file unggahannya sendiri.
export function canAccess(user, file) {
  if (user.role === 'admin' || user.role === 'hrd') return true;
  return file.uploadedBy === user.id;
}

// HRD hanya file yang tertaut ke data perusahaannya (docs/multi-perusahaan.md). Kueri di bawah otomatis tersaring perusahaan
// aktif, jadi file milik perusahaan lain tidak ditemukan. File unggahan sendiri yang belum tertaut tetap boleh dibuka.
async function linkedToActiveCompany(fileId) {
  const checks = [
    prisma.mou.count({ where: { fileId } }), prisma.mouProposal.count({ where: { fileId } }),
    prisma.application.count({ where: { suratPengajuanFileId: fileId } }), prisma.letter.count({ where: { fileId } }),
    prisma.participantDocument.count({ where: { fileId } }), prisma.participantEvaluation.count({ where: { OR: [{ certificateFileId: fileId }, { signatureFileId: fileId }] } }),
    prisma.message.count({ where: { fileId } }),
    // CV, KTM, dan transkrip lamaran mahasiswa. Tabelnya tidak punya company_id, jadi perusahaan disaring lewat pengajuannya.
    prisma.studentApplicationDetail.count({
      where: { OR: [{ cvFileId: fileId }, { ktmFileId: fileId }, { transkripFileId: fileId }], applicationStudent: { application: { companyId: currentCompanyId() ?? -1 } } },
    }),
    // Logo perusahaan aktif (tabel companies tidak tersaring otomatis). Cap dan tanda tangan sertifikat bukan unggahan
    // lagi sejak 2026-11-20.
    prisma.company.count({ where: { id: currentCompanyId() ?? -1, logoFileId: fileId } }),
  ];
  return (await Promise.all(checks)).some(Boolean);
}

export const findActive = (id) => repository.findActiveById(id);

// File buatan sistem yang aksesnya sudah diperiksa pemanggil (mis. sertifikat lewat tautan status).
export async function getGeneratedForDownload(id) {
  const file = await repository.findActiveById(id);
  if (!file) throw new AppError('File tidak ditemukan.', 404, 'NOT_FOUND');
  return { file, absolutePath: resolveStoredPath(file.storedPath) };
}

export async function getForDownload(id, user) {
  const file = await repository.findActiveById(id);
  if (!file) throw new AppError('File tidak ditemukan.', 404, 'NOT_FOUND');
  // File MOU instansi boleh diunduh semua akun instansi itu, siapa pun yang mengunggahnya.
  const ownMou = user.role === 'pemohon' && file.category === 'mou' && user.schoolId && await isSchoolMouFile(file.id, user.schoolId);
  // File chat boleh dibuka semua akun instansi yang berada di chat itu, termasuk file kiriman HRD.
  const ownChat = user.role === 'pemohon' && file.category === 'chat' && user.schoolId && await repository.isSchoolChatFile(file.id, user.schoolId);
  // Surat yang sudah dikirim ke instansi boleh dibuka akun instansi itu dari Monitoring siswa.
  const ownLetter = user.role === 'pemohon' && file.category === 'surat' && user.schoolId && await repository.isSchoolLetterFile(file.id, user.schoolId);
  // Surat pengajuan boleh dibuka semua akun instansi yang melihat pengajuannya, bukan hanya akun pengunggahnya.
  const ownApplication = user.role === 'pemohon' && file.category === 'surat_pengajuan' && user.schoolId && await repository.isSchoolApplicationFile(file.id, user.schoolId);
  if (!ownMou && !ownChat && !ownLetter && !ownApplication && !canAccess(user, file)) throw new AppError('Anda tidak memiliki akses ke file ini.', 403, 'FORBIDDEN');
  if (user.role === 'hrd' && file.uploadedBy !== user.id && !await linkedToActiveCompany(file.id)) throw new AppError('File tidak ditemukan.', 404, 'NOT_FOUND');
  return { file, absolutePath: resolveStoredPath(file.storedPath) };
}
