import { prisma } from '../../config/prisma.js';

export const create = (tx, data) => tx.auditLog.create({ data });

export const findMany = (where, page) => prisma.$transaction([
  prisma.auditLog.findMany({ where, ...page, include: { user: { select: { id: true, name: true, role: true } } } }),
  prisma.auditLog.count({ where }),
]);
