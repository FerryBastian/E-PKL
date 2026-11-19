import { prisma } from '../../config/prisma.js';
import { isPerCompany, settingDefinitions } from '../../config/settings-definitions.js';
import { AppError } from '../../utils/app-error.js';
import { currentCompanyId } from '../../utils/company-context.js';
import * as audit from '../audit/audit.service.js';
import * as repository from './settings.repository.js';

// Pemilik baris: perusahaan untuk pengaturan per perusahaan (yang diminta, atau perusahaan aktif), null untuk global.
// Pengaturan per perusahaan tanpa perusahaan sengaja gagal: aturan DTECH tidak boleh diam-diam dipakai untuk BMI.
function ownerOf(key, companyId) {
  if (!isPerCompany(key)) return null;
  const id = companyId ?? currentCompanyId();
  if (!id) throw new Error(`Setting ${key} berlaku per perusahaan, tetapi perusahaannya tidak diketahui.`);
  return id;
}

// Kunci yang belum ada di tabel memakai nilai bawaan dari definisi, jadi modul lain tidak gagal sebelum seed.
// `companyId` untuk alur tanpa perusahaan aktif yang tahu perusahaannya sendiri (mis. form data diri peserta).
export async function get(key, db = prisma, { companyId } = {}) {
  const definition = settingDefinitions[key];
  if (!definition) throw new Error(`Unknown setting: ${key}`);
  const row = await repository.findByKey(key, ownerOf(key, companyId), db);
  return row ? row.value : definition.value;
}

// Daftar untuk halaman Pengaturan: pengaturan per perusahaan milik perusahaan aktif, ditandai `perPerusahaan`.
export async function list() {
  const companyId = currentCompanyId();
  const rows = await repository.findAll(companyId);
  const find = (key) => rows.find((row) => row.key === key && row.companyId === (isPerCompany(key) ? companyId : null));
  return Object.entries(settingDefinitions).map(([key, definition]) => ({
    key,
    value: find(key)?.value ?? definition.value,
    description: definition.description,
    perPerusahaan: isPerCompany(key),
    updatedAt: find(key)?.updatedAt ?? null,
  }));
}

export async function update(key, value, user) {
  const definition = settingDefinitions[key];
  if (!definition) throw new AppError('Parameter tidak ditemukan.', 404, 'NOT_FOUND');
  const parsed = definition.schema.safeParse(value);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => ({ field: ['value', ...issue.path].join('.'), message: issue.message }));
    throw new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', details);
  }
  if (isPerCompany(key) && !currentCompanyId()) throw new AppError('Pilih perusahaan dulu, karena parameter ini berlaku per perusahaan.', 400, 'NO_COMPANY');
  const owner = ownerOf(key);
  return prisma.$transaction(async (tx) => {
    const before = await repository.findByKey(key, owner, tx);
    const row = await repository.upsert(key, owner, parsed.data, definition.description, user.id, tx);
    await audit.log(tx, {
      // Dicatat per kunci ({ kunci: nilai }) supaya Audit log menampilkan nilai lama dan barunya (audit 2026-11-19).
      entity: 'settings', entityId: row.id, action: 'update', oldValue: { [key]: before?.value ?? definition.value }, newValue: { [key]: parsed.data }, userId: user.id, companyId: owner,
    });
    return { key, value: row.value, description: definition.description, perPerusahaan: isPerCompany(key), updatedAt: row.updatedAt };
  });
}

// Aturan unggah yang boleh dibaca semua pengguna yang sudah masuk, untuk keterangan di field unggah.
export async function uploadRules() {
  return { maxSizeMb: await get('upload_max_size_mb'), maxImageSizeMb: await get('upload_max_image_size_mb'), allowedMimes: await get('upload_allowed_mimes') };
}
