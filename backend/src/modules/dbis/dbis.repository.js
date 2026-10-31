import { prisma } from '../../config/prisma.js';

export const log = (data, db = prisma) => db.dbisSyncLog.create({ data });
export const findLogs = (where, page) => prisma.$transaction([prisma.dbisSyncLog.findMany({ where, ...page }), prisma.dbisSyncLog.count({ where })]);
