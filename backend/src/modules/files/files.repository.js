import { prisma } from '../../config/prisma.js';

export const create = (data, db = prisma) => db.file.create({ data });
export const findActiveById = (id, db = prisma) => db.file.findFirst({ where: { id, deletedAt: null } });
export const removeById = (id, db = prisma) => db.file.delete({ where: { id } });
// Surat tentang siswa instansi itu yang sudah dikirim (punya catatan pengiriman).
export const isSchoolLetterFile = async (fileId, schoolId) => Boolean(await prisma.letter.count({ where: { fileId, schoolId, deliveries: { some: {} } } }));
export const isSchoolChatFile = async (fileId, schoolId) => Boolean(await prisma.message.count({ where: { fileId, thread: { schoolId } } }));
