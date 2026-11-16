import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { enterCompany } from '../utils/company-context.js';

export const canSwitchAccounts = (user) => Boolean(env.roleSwitchEnabled && user?.isActive && user.canSwitchRole);

const unauthorized = () => new AppError('Sesi Anda sudah berakhir. Silakan masuk kembali.', 401, 'UNAUTHORIZED');

// Pengguna dibaca ulang dari database di setiap request, jadi akun yang dinonaktifkan langsung kehilangan akses.
export const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw unauthorized();
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw unauthorized();
  }
  const user = await prisma.user.findUnique({ where: { id: Number(payload.sub) } });
  if (!user || !user.isActive) throw unauthorized();
  // Token peralihan akun demo (`act` = superadmin) hanya sah selama fitur menyala dan superadmin masih berhak.
  if (payload.act) {
    const actor = await prisma.user.findUnique({ where: { id: Number(payload.act) } });
    if (!canSwitchAccounts(actor)) throw unauthorized();
    req.actor = { id: actor.id, name: actor.name };
  }
  const company = await activeCompany(user, req.get('x-company'));
  // Akun instansi yang belum disetujui bergabung tidak membawa schoolId, supaya data bersama instansi tertutup (src/utils/institution.js).
  const pending = user.role === 'pemohon' && user.schoolId && !user.schoolVerifiedAt;
  req.user = {
    id: user.id, name: user.name, email: user.email, role: user.role, divisionId: user.divisionId, workshopId: user.workshopId, schoolId: pending ? null : user.schoolId,
    pendingSchoolId: pending ? user.schoolId : null, companyId: company?.id ?? null,
  };
  req.company = company;
  // Selalu diisi, juga kosong: konteks perusahaan dari permintaan lain tidak boleh terbawa ke akun tanpa perusahaan aktif.
  enterCompany(company?.id ?? null, { includeShared: user.role === 'admin' });
  next();
});

// Perusahaan aktif (docs/multi-perusahaan.md): HRD dan Divisi selalu perusahaan akunnya; superadmin memilih lewat header
// X-Company (kode perusahaan), bawaannya perusahaan pertama. Akun instansi memakai X-Company hanya untuk MOU dan chat.
const companySelect = { id: true, kode: true, nama: true, namaSingkat: true, tema: true };
async function activeCompany(user, kode) {
  if (['hrd', 'divisi'].includes(user.role)) {
    if (!user.companyId) throw new AppError('Akun ini belum terhubung ke perusahaan. Hubungi administrator.', 403, 'NO_COMPANY');
    return prisma.company.findUnique({ where: { id: user.companyId }, select: companySelect });
  }
  // Akun instansi: perusahaan dipilih per halaman (MOU dan Chat HRD) lewat X-Company; tanpa header, lintas perusahaan.
  if (user.role === 'pemohon') {
    if (!kode) return null;
    const chosen = await prisma.company.findFirst({ where: { kode, isActive: true }, select: companySelect });
    if (!chosen) throw new AppError('Perusahaan tidak dikenal.', 400, 'UNKNOWN_COMPANY');
    return chosen;
  }
  if (user.role !== 'admin') return null;
  if (kode) {
    const chosen = await prisma.company.findFirst({ where: { kode, isActive: true }, select: companySelect });
    if (!chosen) throw new AppError('Perusahaan tidak dikenal.', 400, 'UNKNOWN_COMPANY');
    return chosen;
  }
  return prisma.company.findFirst({ where: { isActive: true }, orderBy: { id: 'asc' }, select: companySelect });
}

export const authorize = (...roles) => Object.assign((req, res, next) => {
  if (!req.user) return next(unauthorized());
  if (!roles.includes(req.user.role)) return next(new AppError('Anda tidak memiliki akses ke fitur ini.', 403, 'FORBIDDEN'));
  next();
}, { openapi: { roles } });
