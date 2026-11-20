import { randomBytes } from 'node:crypto';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { runWithCompany } from '../../utils/company-context.js';
import { unitName } from '../../utils/unit-scope.js';
import * as audit from '../audit/audit.service.js';
import { canonicalDivisionName, properCase } from '../references/division-names.js';
import * as authRepository from '../auth/auth.repository.js';
import { hashPassword, issueSession } from '../auth/auth.service.js';
import { dbisAdapter } from '../dbis/dbis.adapter.js';
import { findUnitPic } from '../users/users.repository.js';

// Login karyawan lewat DBIS dan pemetaan jabatan ke role (2026-11-13, docs/instruksi-alur-pengeerjaan.md bagian 4).
// Identitas, perusahaan, divisi, dan workshop karyawan diambil dari DBIS setiap kali masuk; role E-PKL diambil dari
// pemetaan jabatan, kecuali superadmin mengatur role akunnya secara manual (`users.role_manual`).
export const MAPPABLE_ROLES = ['hrd', 'divisi'];
const STAFF_ROLES = ['admin', 'hrd', 'divisi'];

export const findMapping = (jabatan, db = prisma) => (jabatan
  ? db.jobMapping.findFirst({ where: { jabatan: { equals: jabatan.trim(), mode: 'insensitive' } } })
  : null);

// Divisi dan workshop E-PKL untuk karyawan: dicocokkan lewat id DBIS, lalu nama (sekali saja, id DBIS-nya lalu disimpan),
// dan dibuat bila belum ada. Divisi dan workshop memang tidak dikelola di E-PKL (instruksi bagian 1).
// Nama divisi dari DBIS diubah ke nama resmi dulu (daftar divisi klien 2026-11-20), supaya nama lama atau nama dengan
// pengawas dalam kurung tidak membuat divisi baru.
async function resolveAssignment(tx, companyId, companyKode, { divisi: raw, workshop: rawWorkshop }) {
  const divisi = raw?.nama ? { ...raw, nama: canonicalDivisionName(raw.nama, companyKode) } : raw;
  const workshop = rawWorkshop?.nama ? { ...rawWorkshop, nama: properCase(rawWorkshop.nama) } : rawWorkshop;
  if (!divisi?.nama) return { divisionId: null, workshopId: null };
  return runWithCompany(companyId, async () => {
    const byName = (name) => ({ name: { equals: name.trim(), mode: 'insensitive' } });
    let division = divisi.id ? await tx.division.findFirst({ where: { dbisId: divisi.id } }) : null;
    division ??= await tx.division.findFirst({ where: byName(divisi.nama) });
    if (!division) division = await tx.division.create({ data: { name: divisi.nama.trim(), dbisId: divisi.id ?? null, companyId } });
    else if (divisi.id && !division.dbisId) division = await tx.division.update({ where: { id: division.id }, data: { dbisId: divisi.id } });
    if (!workshop?.nama) return { divisionId: division.id, workshopId: null };
    let place = workshop.id ? await tx.workshop.findFirst({ where: { divisionId: division.id, dbisId: workshop.id } }) : null;
    place ??= await tx.workshop.findFirst({ where: { divisionId: division.id, ...byName(workshop.nama) } });
    if (!place) place = await tx.workshop.create({ data: { divisionId: division.id, name: workshop.nama.trim(), dbisId: workshop.id ?? null } });
    else if (workshop.id && !place.dbisId) place = await tx.workshop.update({ where: { id: place.id }, data: { dbisId: workshop.id } });
    return { divisionId: division.id, workshopId: place.id };
  });
}

const tracked = (user) => ({ role: user.role, jabatan: user.jabatan, companyId: user.companyId, divisionId: user.divisionId, workshopId: user.workshopId });

// Username tanpa "@" di form Masuk (auth.controller). Jabatan yang belum dikenal tercatat di pemetaan supaya superadmin
// tinggal memberi akses.
export async function loginWithDbis(username, password, meta) {
  const adapter = dbisAdapter();
  if (!adapter.supportsLogin) {
    throw new AppError('Masuk dengan akun karyawan DBIS belum tersedia. Masuk dengan email dan kata sandi.', 409, 'DBIS_LOGIN_UNAVAILABLE');
  }
  let employee;
  try {
    employee = await adapter.verifyEmployee(username.trim(), password);
  } catch {
    throw new AppError('DBIS sedang tidak bisa dihubungi. Coba lagi beberapa saat.', 503, 'DBIS_UNAVAILABLE');
  }
  if (!employee) throw new AppError('Username atau kata sandi DBIS salah.', 401, 'INVALID_CREDENTIALS');
  const company = await prisma.company.findFirst({ where: { kode: employee.perusahaan, isActive: true } });
  if (!company) throw new AppError('Perusahaan Anda di DBIS belum memakai DIIP.', 403, 'NO_COMPANY');

  const outcome = await prisma.$transaction(async (tx) => {
    const now = new Date();
    let mapping = await findMapping(employee.jabatan, tx);
    if (mapping) await tx.jobMapping.update({ where: { id: mapping.id }, data: { lastSeenAt: now } });
    else mapping = await tx.jobMapping.create({ data: { jabatan: employee.jabatan.trim(), role: null, lastSeenAt: now } });

    let user = await tx.user.findUnique({ where: { dbisId: employee.dbisId } });
    if (!user && employee.email) {
      const byEmail = await tx.user.findFirst({ where: { email: { equals: employee.email, mode: 'insensitive' } } });
      if (byEmail && !STAFF_ROLES.includes(byEmail.role)) return { conflict: true };
      // Akun staf yang dibuat superadmin dengan email yang sama ditautkan ke karyawan ini; rolenya tetap manual.
      user = byEmail;
    }
    const role = user?.roleManual ? user.role : mapping.role;
    if (!role) return { denied: mapping.jabatan };
    if (user && !user.isActive) return { inactive: true };

    const data = {
      name: employee.nama, dbisId: employee.dbisId, jabatan: employee.jabatan.trim(), role,
      // Ditampilkan di daftar Pengguna (2026-11-18); divisi DBIS dicatat juga untuk HRD yang tidak terikat divisi.
      dbisUsername: employee.username?.trim().toLowerCase() || null, dbisDivisi: employee.divisi?.nama?.trim() || null,
      companyId: role === 'admin' ? null : company.id, lastLoginAt: now,
      // Hanya PIC Divisi yang terikat divisi (sama dengan akun buatan menu Pengguna); HRD tidak membuat divisi "HRD".
      ...(role === 'divisi' ? await resolveAssignment(tx, company.id, company.kode, employee) : { divisionId: null, workshopId: null }),
    };
    // Satu penempatan hanya punya satu PIC aktif (2026-11-14): karyawan lain di divisi dan workshop yang sama tidak bisa
    // masuk sebagai PIC sampai PIC lama dinonaktifkan atau dipindahkan.
    if (role === 'divisi' && data.divisionId) {
      const pic = await findUnitPic(data.divisionId, data.workshopId, user?.id ?? null, tx);
      if (pic) return { unitTaken: pic };
    }
    if (user) {
      const updated = await tx.user.update({ where: { id: user.id }, data });
      if (JSON.stringify(tracked(user)) !== JSON.stringify(tracked(updated))) {
        await audit.log(tx, { entity: 'users', entityId: user.id, action: 'sinkron_dbis', oldValue: tracked(user), newValue: tracked(updated), userId: user.id, companyId: updated.companyId });
      }
      return { user: updated };
    }
    const created = await tx.user.create({
      data: {
        ...data, email: employee.email?.toLowerCase() ?? `${employee.dbisId.toLowerCase()}@karyawan.invalid`, roleManual: false,
        passwordHash: await hashPassword(randomBytes(32).toString('base64url')), emailVerifiedAt: now, approvedAt: now,
      },
    });
    await audit.log(tx, { entity: 'users', entityId: created.id, action: 'create', newValue: { ...tracked(created), via: 'dbis' }, userId: created.id, companyId: created.companyId });
    return { user: created };
  });

  if (outcome.conflict) throw new AppError('Email karyawan ini sudah dipakai akun instansi atau mahasiswa di DIIP. Hubungi superadmin.', 409, 'CONFLICT');
  if (outcome.unitTaken) {
    const { division, workshop, name } = outcome.unitTaken;
    throw new AppError(`${unitName(division.name, workshop?.name)} sudah punya PIC aktif di DIIP: ${name}. Hubungi superadmin DIIP.`, 409, 'PIC_CONFLICT');
  }
  if (outcome.denied) throw new AppError(`Jabatan Anda di DBIS (${outcome.denied}) belum punya akses ke DIIP. Hubungi superadmin DIIP.`, 403, 'NO_ACCESS');
  if (outcome.inactive) throw new AppError('Akun Anda di DIIP dinonaktifkan. Hubungi superadmin DIIP.', 403, 'ACCOUNT_INACTIVE');
  return prisma.$transaction((tx) => issueSession(outcome.user, meta, tx));
}

// Daftar pemetaan untuk superadmin: jabatan yang belum diberi akses di atas, dengan jumlah akun karyawan per jabatan.
export async function listMappings() {
  const [rows, accounts] = await Promise.all([
    prisma.jobMapping.findMany({ orderBy: [{ role: { sort: 'asc', nulls: 'first' } }, { jabatan: 'asc' }] }),
    prisma.user.groupBy({ by: ['jabatan'], where: { dbisId: { not: null } }, _count: { _all: true } }),
  ]);
  const count = new Map(accounts.map((a) => [a.jabatan?.toLowerCase(), a._count._all]));
  return rows.map((row) => ({ ...row, jumlahAkun: count.get(row.jabatan.toLowerCase()) ?? 0 }));
}

// Role baru langsung berlaku untuk akun karyawan dengan jabatan itu yang rolenya tidak diatur manual, dan sesi tersimpannya
// dicabut supaya mereka masuk lagi lewat DBIS: divisi PIC Divisi ikut disinkronkan saat itu. Jabatan yang aksesnya dicabut
// tidak bisa masuk lagi; akses yang sedang berjalan habis bersama token aksesnya (paling lama ACCESS_TOKEN_TTL).
async function applyMapping(tx, jabatan, role) {
  const where = { dbisId: { not: null }, roleManual: false, jabatan: { equals: jabatan, mode: 'insensitive' } };
  const affected = await tx.user.findMany({ where, select: { id: true } });
  if (role) await tx.user.updateMany({ where, data: { role } });
  for (const { id } of affected) await authRepository.revokeAllRefreshTokens(id, tx);
}

const notFound = () => new AppError('Pemetaan jabatan tidak ditemukan.', 404, 'NOT_FOUND');

export async function createMapping({ jabatan, role }, actor) {
  if (await findMapping(jabatan)) {
    throw new AppError('Jabatan ini sudah ada di daftar.', 409, 'CONFLICT', [{ field: 'jabatan', message: 'Jabatan ini sudah ada di daftar. Ubah rolenya di baris yang ada.' }]);
  }
  await prisma.$transaction(async (tx) => {
    const row = await tx.jobMapping.create({ data: { jabatan, role, updatedBy: actor.id } });
    await applyMapping(tx, jabatan, role);
    await audit.log(tx, { entity: 'job_mappings', entityId: row.id, action: 'create', newValue: { jabatan, role }, userId: actor.id, companyId: null });
  });
  return listMappings();
}

export async function updateMapping(id, { role }, actor) {
  await prisma.$transaction(async (tx) => {
    const current = await tx.jobMapping.findUnique({ where: { id } });
    if (!current) throw notFound();
    await tx.jobMapping.update({ where: { id }, data: { role, updatedBy: actor.id } });
    await applyMapping(tx, current.jabatan, role);
    await audit.log(tx, { entity: 'job_mappings', entityId: id, action: 'update', oldValue: { role: current.role }, newValue: { jabatan: current.jabatan, role }, userId: actor.id, companyId: null });
  });
  return listMappings();
}

export async function removeMapping(id, actor) {
  await prisma.$transaction(async (tx) => {
    const current = await tx.jobMapping.findUnique({ where: { id } });
    if (!current) throw notFound();
    await tx.jobMapping.delete({ where: { id } });
    await applyMapping(tx, current.jabatan, null);
    await audit.log(tx, { entity: 'job_mappings', entityId: id, action: 'delete', oldValue: { jabatan: current.jabatan, role: current.role }, userId: actor.id, companyId: null });
  });
  return listMappings();
}
