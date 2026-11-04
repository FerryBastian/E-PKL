import { prisma } from '../../config/prisma.js';

export const create = (data, db = prisma) => db.file.create({ data });
export const findActiveById = (id, db = prisma) => db.file.findFirst({ where: { id, deletedAt: null } });
export const removeById = (id, db = prisma) => db.file.delete({ where: { id } });
export const isSchoolChatFile = async (fileId, schoolId) => Boolean(await prisma.message.count({ where: { fileId, thread: { schoolId } } }));
