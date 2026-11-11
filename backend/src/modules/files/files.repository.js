import { prisma } from '../../config/prisma.js';
import { visibleToInstitution } from '../applications/applications.repository.js';

export const create = (data, db = prisma) => db.file.create({ data });
export const findActiveById = (id, db = prisma) => db.file.findFirst({ where: { id, deletedAt: null } });
export const removeById = (id, db = prisma) => db.file.delete({ where: { id } });
// Surat tentang siswa instansi itu yang sudah dikirim (punya catatan pengiriman).
export const isSchoolLetterFile = async (fileId, schoolId) => Boolean(await prisma.letter.count({ where: { fileId, schoolId, deliveries: { some: {} } } }));
// Surat pengajuan (atau surat pengantar kampus) dari pengajuan yang tampil di akun instansi itu.
export const isSchoolApplicationFile = async (fileId, schoolId) => Boolean(await prisma.application.count({
  where: { suratPengajuanFileId: fileId, ...visibleToInstitution(schoolId) },
}));
export const isSchoolChatFile = async (fileId, schoolId) => Boolean(await prisma.message.count({ where: { fileId, thread: { schoolId } } }));
