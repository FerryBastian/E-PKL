import { addDays } from '../../utils/dates.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import * as repository from './audit.repository.js';

// Wajib dipanggil dengan `tx` dari transaksi yang mengubah data, supaya log dan perubahan selalu tersimpan bersama.
// `companyId` (boleh null) menggantikan perusahaan aktif, untuk data yang perusahaannya tidak sama dengan pilihan admin.
export function log(tx, { entity, entityId = null, action, oldValue = null, newValue = null, reason = null, userId = null, companyId }) {
  if (!tx) throw new Error('audit.log requires a transaction client');
  return repository.create(tx, { entity, entityId, action, oldValue, newValue, reason, userId, ...(companyId !== undefined ? { companyId } : {}) });
}

export async function list(query) {
  const where = {};
  if (query.entity) where.entity = query.entity;
  if (query.entityId) where.entityId = query.entityId;
  if (query.userId) where.userId = query.userId;
  // Rentang tanggal dihitung dalam zona aplikasi (process.env.TZ), dari awal hari `from` sampai akhir hari `to`.
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from) where.createdAt.gte = new Date(`${query.from}T00:00:00`);
    if (query.to) where.createdAt.lt = new Date(`${addDays(query.to, 1)}T00:00:00`);
  }
  if (query.search) {
    where.OR = [
      { action: { contains: query.search, mode: 'insensitive' } }, { reason: { contains: query.search, mode: 'insensitive' } },
      ...(query.aksi?.length ? [{ action: { in: query.aksi } }] : []), ...(query.jenis?.length ? [{ entity: { in: query.jenis } }] : []),
    ];
  }
  const [items, total] = await repository.findMany(where, toPrismaPage(query));
  return { items, meta: pageMeta(query, total) };
}
