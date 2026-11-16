import { prisma } from '../../config/prisma.js';

// `companyId` null berarti baris pengaturan global; pengaturan per perusahaan selalu memakai id perusahaannya.
export const findAll = (companyId, db = prisma) => db.setting.findMany({
  where: { OR: [{ companyId: null }, ...(companyId ? [{ companyId }] : [])] }, orderBy: { key: 'asc' },
});
export const findByKey = (key, companyId, db = prisma) => db.setting.findFirst({ where: { key, companyId } });

// Unik per (key, perusahaan) dijaga indeks COALESCE di database; Prisma tidak bisa upsert lewat indeks itu.
export async function upsert(key, companyId, value, description, userId, db = prisma) {
  const existing = await findByKey(key, companyId, db);
  if (existing) return db.setting.update({ where: { id: existing.id }, data: { value, updatedBy: userId } });
  return db.setting.create({ data: { key, companyId, value, description, updatedBy: userId } });
}
