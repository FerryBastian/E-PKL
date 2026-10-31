import { prisma } from '../../config/prisma.js';

export const findAll = (db = prisma) => db.setting.findMany({ orderBy: { key: 'asc' } });
export const findByKey = (key, db = prisma) => db.setting.findUnique({ where: { key } });
export const upsert = (key, value, description, userId, db = prisma) => db.setting.upsert({
  where: { key },
  update: { value, updatedBy: userId },
  create: { key, value, description, updatedBy: userId },
});
