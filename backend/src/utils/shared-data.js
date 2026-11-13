import { prisma } from '../config/prisma.js';
import { AppError } from './app-error.js';
import { currentCompanyId, runWithCompany } from './company-context.js';

// Sekolah dan jurusan dipakai bersama DTECH dan BMI (docs/multi-perusahaan.md). HRD hanya boleh mengubah atau menghapus
// yang tidak dipakai perusahaan lain; data yang dipakai bersama hanya diubah superadmin, supaya HRD satu perusahaan tidak
// mengganti, misalnya, email kontak sekolah tujuan surat perusahaan lain (audit keamanan 2026-11-13).
const otherCompany = () => ({ companyId: { not: currentCompanyId() ?? -1 } });

async function schoolUsedElsewhere(schoolId) {
  const where = { schoolId, ...otherCompany() };
  return runWithCompany(null, async () => (await Promise.all([
    prisma.application.count({ where }), prisma.participant.count({ where }), prisma.mou.count({ where }),
    prisma.mouProposal.count({ where }), prisma.messageThread.count({ where }), prisma.letter.count({ where }),
  ])).some(Boolean));
}

async function majorUsedElsewhere(majorId) {
  const other = otherCompany();
  return runWithCompany(null, async () => (await Promise.all([
    prisma.participant.count({ where: { majorId, ...other } }),
    prisma.applicationStudent.count({ where: { majorId, application: other } }),
    prisma.placementRequestMajor.count({ where: { majorId, request: other } }),
  ])).some(Boolean));
}

const shared = (what) => new AppError(
  `${what} ini juga dipakai perusahaan lain, jadi hanya superadmin yang bisa mengubah atau menghapusnya. Hubungi superadmin.`,
  403, 'SHARED_DATA',
);

export async function assertSchoolEditable(schoolId, actor) {
  if (actor.role !== 'admin' && await schoolUsedElsewhere(schoolId)) throw shared('Sekolah');
}
export async function assertMajorEditable(majorId, actor) {
  if (actor.role !== 'admin' && await majorUsedElsewhere(majorId)) throw shared('Jurusan');
}
