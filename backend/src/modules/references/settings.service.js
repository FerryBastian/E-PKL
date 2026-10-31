import { prisma } from '../../config/prisma.js';
import { settingDefinitions } from '../../config/settings-definitions.js';
import { AppError } from '../../utils/app-error.js';
import * as audit from '../audit/audit.service.js';
import * as repository from './settings.repository.js';

// Kunci yang belum ada di tabel memakai nilai bawaan dari definisi, jadi modul lain tidak gagal sebelum seed.
export async function get(key, db = prisma) {
  const definition = settingDefinitions[key];
  if (!definition) throw new Error(`Unknown setting: ${key}`);
  const row = await repository.findByKey(key, db);
  return row ? row.value : definition.value;
}

export async function list() {
  const rows = new Map((await repository.findAll()).map((row) => [row.key, row]));
  return Object.entries(settingDefinitions).map(([key, definition]) => ({
    key,
    value: rows.has(key) ? rows.get(key).value : definition.value,
    description: definition.description,
    updatedAt: rows.get(key)?.updatedAt ?? null,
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
  return prisma.$transaction(async (tx) => {
    const before = await repository.findByKey(key, tx);
    const row = await repository.upsert(key, parsed.data, definition.description, user.id, tx);
    await audit.log(tx, {
      entity: 'settings', entityId: row.id, action: 'update', oldValue: before?.value ?? definition.value, newValue: parsed.data, userId: user.id,
    });
    return { key, value: row.value, description: definition.description, updatedAt: row.updatedAt };
  });
}

// Aturan unggah yang boleh dibaca semua pengguna yang sudah masuk, untuk keterangan di field unggah.
export async function uploadRules() {
  return { maxSizeMb: await get('upload_max_size_mb'), allowedMimes: await get('upload_allowed_mimes') };
}
