import { randomBytes } from 'node:crypto';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { runWithCompany } from '../../utils/company-context.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { unitName } from '../../utils/unit-scope.js';
import * as audit from '../audit/audit.service.js';
import * as authRepository from '../auth/auth.repository.js';
import * as files from '../files/files.service.js';
import { hashPassword, sendPasswordLink } from '../auth/auth.service.js';
import * as references from '../references/references.repository.js';
import * as settings from '../references/settings.service.js';
import { findMapping } from '../employees/employees.service.js';
import * as repository from './users.repository.js';

const invalid = (field, message) => new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', [{ field, message }]);

// Akun divisi wajib terikat ke satu divisi aktif dan boleh terikat ke satu workshop di divisi itu; admin, HRD, dan
// pemohon tidak terikat. Workshop lama yang tidak lagi cocok (divisi diganti tanpa memilih workshop) dilepas diam-diam;
// workshop yang dipilih di form tetapi tidak cocok ditolak.
async function normalizeAssignment({ role, divisionId, workshopId, workshopFromBody = true }) {
  if (role !== 'divisi') return { divisionId: null, workshopId: null, schoolId: null };
  if (!divisionId) throw invalid('divisionId', 'Pilih divisi untuk akun Divisi.');
  const division = await references.findDivisionById(divisionId);
  if (!division?.isActive) throw invalid('divisionId', 'Divisi tidak ditemukan atau sudah nonaktif.');
  if (!workshopId) return { divisionId, workshopId: null, schoolId: null };
  const workshop = await references.findWorkshopById(workshopId);
  if (workshop?.isActive && workshop.divisionId === divisionId) return { divisionId, workshopId, schoolId: null };
  if (!workshopFromBody) return { divisionId, workshopId: null, schoolId: null };
  throw invalid('workshopId', 'Pilih workshop aktif di divisi akun ini.');
}

// Satu penempatan (divisi dan workshop) hanya punya satu PIC Divisi aktif, dan PIC tingkat divisi satu per divisi
// (keputusan pengguna 2026-11-14). Akun nonaktif tidak dihitung; mengaktifkan akun lama atau memindahkan akun ke
// penempatan yang sudah dipegang ditolak dengan pesan yang menyebut PIC-nya.
async function assertUnitFree({ role, isActive, divisionId, workshopId }, exceptId = null, db = prisma) {
  if (role !== 'divisi' || isActive === false || !divisionId) return;
  const pic = await repository.findUnitPic(divisionId, workshopId, exceptId, db);
  if (!pic) return;
  const message = pic.workshop
    ? `Sudah ada PIC aktif untuk ${unitName(pic.division.name, pic.workshop.name)}: ${pic.name} (${pic.email}). Satu divisi dan workshop hanya punya satu PIC; nonaktifkan atau pindahkan PIC itu lebih dulu.`
    : `Sudah ada PIC aktif tingkat divisi untuk ${unitName(pic.division.name)}: ${pic.name} (${pic.email}). Satu divisi hanya punya satu PIC tingkat divisi; nonaktifkan atau pindahkan PIC itu lebih dulu.`;
  throw new AppError(message, 409, 'CONFLICT', [{ field: pic.workshop ? 'workshopId' : 'divisionId', message }]);
}

const auditFields = (user) => ({
  companyId: user.companyId, role: user.role, divisionId: user.divisionId, workshopId: user.workshopId, schoolId: user.schoolId, isActive: user.isActive, name: user.name, phone: user.phone,
});

// HRD dan Divisi milik satu perusahaan (docs/multi-perusahaan.md): daftar memuat akun perusahaan aktif, ditambah akun admin
// dan instansi yang dipakai bersama.
const STAFF_ROLES = ['hrd', 'divisi'];
const companyOf = (role, actor) => (STAFF_ROLES.includes(role) ? actor.companyId : null);

export async function list(query, actor) {
  const where = { OR: [{ role: { notIn: STAFF_ROLES } }, { companyId: actor.companyId ?? -1 }] };
  if (query.role) where.role = query.role;
  if (query.isActive !== undefined) where.isActive = query.isActive;
  if (query.search) {
    where.AND = [{ OR: ['name', 'email', 'dbisUsername'].map((field) => ({ [field]: { contains: query.search, mode: 'insensitive' } })) }];
  }
  const page = toPrismaPage(query);
  // Akun yang belum pernah masuk selalu di bawah, ke arah mana pun urutan Terakhir masuk (PostgreSQL menaruh NULL paling
  // atas pada urutan menurun).
  if (page.orderBy.lastLoginAt) page.orderBy = [{ lastLoginAt: { sort: page.orderBy.lastLoginAt, nulls: 'last' } }, { name: 'asc' }];
  const [items, total] = await repository.findMany(where, page);
  return { items, meta: pageMeta(query, total) };
}

export async function create(body, actor) {
  if (await repository.findByEmail(body.email)) throw new AppError('Email sudah dipakai akun lain.', 409, 'CONFLICT', [{ field: 'email', message: 'Email sudah dipakai akun lain.' }]);
  const assignment = await normalizeAssignment(body);
  await assertUnitFree({ role: body.role, isActive: true, ...assignment });
  const ttlHours = await settings.get('account_invite_ttl_hours');
  // Kata sandi acak yang tidak diketahui siapa pun; pengguna membuat kata sandinya sendiri lewat tautan email.
  const passwordHash = await hashPassword(randomBytes(32).toString('base64url'));
  const id = await prisma.$transaction(async (tx) => {
    const user = await repository.create({
      name: body.name, email: body.email, phone: body.phone ?? null, role: body.role, companyId: companyOf(body.role, actor), ...assignment, passwordHash, createdBy: actor.id, approvedAt: new Date(), approvedBy: actor.id,
    }, tx);
    // Log akun mengikuti perusahaan akun itu, bukan perusahaan yang sedang dipilih admin (audit keamanan 2026-11-13).
    await audit.log(tx, { entity: 'users', entityId: user.id, action: 'create', newValue: auditFields(user), userId: actor.id, companyId: user.companyId ?? null });
    await sendPasswordLink(tx, user, { template: 'akun-baru', ttlMinutes: ttlHours * 60, createdBy: actor.id });
    return user.id;
  }).catch(async (error) => {
    // Dua permintaan bersamaan ke penempatan yang sama: indeks unik menolak yang kedua; ubah menjadi pesan yang jelas.
    if (error.code === 'P2002') await assertUnitFree({ role: body.role, isActive: true, ...assignment });
    throw error;
  });
  return repository.findListItem(id);
}

export async function update(id, body, actor) {
  const current = await repository.findById(id);
  if (!current) throw new AppError('Pengguna tidak ditemukan.', 404, 'NOT_FOUND');
  if (id === actor.id && body.role && body.role !== current.role) throw invalid('role', 'Anda tidak bisa mengubah peran akun sendiri.');
  if (id === actor.id && body.isActive === false) throw invalid('isActive', 'Anda tidak bisa menonaktifkan akun sendiri.');
  if (['pemohon', 'mahasiswa'].includes(current.role) && body.role && body.role !== current.role) throw invalid('role', 'Peran akun instansi atau mahasiswa tidak bisa diubah karena pengajuannya tertaut ke akun ini.');

  // Karyawan DBIS (2026-11-13): role yang diubah superadmin menjadi manual; `ikutiJabatan` mengembalikannya ke pemetaan.
  let roleManual = current.roleManual;
  let mappedRole = null;
  if (body.ikutiJabatan) {
    if (!current.dbisId) throw invalid('ikutiJabatan', 'Hanya akun karyawan dari DBIS yang mengikuti pemetaan jabatan.');
    mappedRole = (await findMapping(current.jabatan))?.role;
    if (!mappedRole) throw invalid('ikutiJabatan', `Jabatan ${current.jabatan} belum diberi akses di Pemetaan jabatan.`);
    roleManual = false;
  } else if (current.dbisId && body.role && body.role !== current.role) {
    roleManual = true;
  }
  const role = mappedRole ?? body.role ?? current.role;
  const assignment = await normalizeAssignment({
    role,
    divisionId: body.divisionId !== undefined ? body.divisionId : current.divisionId,
    workshopId: body.workshopId !== undefined ? body.workshopId : current.workshopId,
    workshopFromBody: body.workshopId !== undefined,
  });
  // Akun yang sudah milik perusahaan tetap di perusahaannya; akun yang baru menjadi HRD atau Divisi masuk ke perusahaan aktif.
  const companyId = STAFF_ROLES.includes(role) ? (current.companyId ?? actor.companyId) : null;
  const data = { ...assignment, role, companyId, roleManual };
  if (body.name !== undefined) data.name = body.name;
  if (body.phone !== undefined) data.phone = body.phone;
  if (body.isActive !== undefined) data.isActive = body.isActive;
  const unit = { role, isActive: data.isActive ?? current.isActive, ...assignment };
  await assertUnitFree(unit, id);

  await prisma.$transaction(async (tx) => {
    const updated = await repository.update(id, data, tx);
    if (current.isActive && !updated.isActive) await authRepository.revokeAllRefreshTokens(id, tx);
    await audit.log(tx, { entity: 'users', entityId: id, action: 'update', oldValue: auditFields(current), newValue: auditFields(updated), userId: actor.id, companyId: current.companyId ?? null });
  }).catch(async (error) => {
    if (error.code === 'P2002') await assertUnitFree(unit, id);
    throw error;
  });
  return repository.findListItem(id);
}

export async function resendPasswordLink(id, actor) {
  const user = await repository.findById(id);
  if (!user) throw new AppError('Pengguna tidak ditemukan.', 404, 'NOT_FOUND');
  if (!user.isActive) throw new AppError('Akun nonaktif. Aktifkan akun dulu sebelum mengirim tautan.', 409, 'INVALID_STATE');
  const ttlHours = await settings.get('account_invite_ttl_hours');
  await prisma.$transaction((tx) => sendPasswordLink(tx, user, { template: 'akun-baru', ttlMinutes: ttlHours * 60, createdBy: actor.id }));
}

// Hapus pengguna permanen (permintaan pengguna 2026-11-11), di samping penonaktifan yang tetap ada. Hanya untuk akun tanpa
// jejak kerja: akun yang sudah mengirim pengajuan, menjadi PIC kebutuhan, menilai, dan seterusnya ditolak supaya riwayat
// PKL tetap utuh; untuk akun seperti itu pakai Nonaktifkan. Bila orang yang sama masuk lagi dengan Google, ia mulai dari
// awal sebagai akun baru. Pemeriksaan lintas perusahaan, karena satu akun bisa punya jejak di DTECH maupun BMI.
const HISTORY = [
  ['pengajuan atau lamaran PKL', (id) => prisma.application.count({ where: { submittedByUserId: id } })],
  ['kebutuhan PKL', (id) => prisma.placementRequest.count({ where: { OR: [{ picUserId: id }, { reviewedBy: id }, { closedBy: id }] } })],
  ['interview', (id) => prisma.interview.count({ where: { interviewerId: id } })],
  ['chat', (id) => prisma.message.count({ where: { authorId: id } }).then(async (n) => n + await prisma.messageThread.count({ where: { handledBy: id } }))],
  ['MOU', (id) => prisma.mou.count({ where: { OR: [{ createdBy: id }, { validatedBy: id }] } }).then(async (n) => n + await prisma.mouProposalLog.count({ where: { actorId: id } }))],
  ['nurturing', (id) => prisma.nurturing.count({ where: { OR: [{ reportedBy: id }, { scheduledBy: id }, { completedBy: id }] } })],
  ['penilaian', (id) => prisma.participantEvaluation.count({ where: { OR: [{ evaluatedBy: id }, { verifiedBy: id }, { correctedBy: id }] } })],
  ['rolling atau perbantuan', (id) => prisma.placementChange.count({ where: { OR: [{ requestedBy: id }, { divisionApprovedBy: id }, { hrdApprovedBy: id }] } })],
  ['validasi worktime', (id) => prisma.worktimeValidation.count({ where: { validatedBy: id } })],
];
// Berkas pribadi yang ikut dihapus: unggahan akun ini yang tidak dipakai data lain (profil mahasiswa, surat yang batal dikirim).
const PERSONAL_FILE_CATEGORIES = ['cv', 'ktm', 'transkrip', 'surat_pengajuan', 'lainnya'];

export async function historyOf(id) {
  const found = [];
  for (const [label, count] of HISTORY) if (await count(id)) found.push(label);
  return found;
}

export async function remove(id, actor) {
  if (id === actor.id) throw new AppError('Anda tidak bisa menghapus akun sendiri.', 409, 'INVALID_STATE');
  return runWithCompany(null, async () => {
    const current = await repository.findById(id);
    if (!current) throw new AppError('Pengguna tidak ditemukan.', 404, 'NOT_FOUND');
    const history = await historyOf(id);
    if (history.length) {
      throw new AppError(`Akun ini tidak bisa dihapus karena sudah punya data ${history.join(', ')}. Nonaktifkan akun ini sebagai gantinya.`, 409, 'USER_HAS_HISTORY', history.map((label) => ({ field: 'id', message: label })));
    }
    const removeStored = [];
    await prisma.$transaction(async (tx) => {
      await tx.studentProfile.deleteMany({ where: { userId: id } });
      const owned = await tx.file.findMany({ where: { uploadedBy: id, category: { in: PERSONAL_FILE_CATEGORIES } }, select: { id: true } });
      for (const { id: fileId } of owned) {
        const used = await tx.application.count({ where: { suratPengajuanFileId: fileId } })
          + await tx.studentApplicationDetail.count({ where: { OR: [{ cvFileId: fileId }, { ktmFileId: fileId }, { transkripFileId: fileId }] } })
          + await tx.studentProfile.count({ where: { OR: [{ cvFileId: fileId }, { ktmFileId: fileId }, { transkripFileId: fileId }] } });
        if (!used) removeStored.push(await files.purge(fileId, tx));
      }
      await tx.refreshToken.deleteMany({ where: { userId: id } });
      await tx.secureToken.deleteMany({ where: { subjectType: 'user', subjectId: id } });
      await tx.user.delete({ where: { id } });
      // Audit log lama akun ini tetap ada dengan pelaku kosong (ON DELETE SET NULL); penghapusannya sendiri dicatat di sini.
      await audit.log(tx, { entity: 'users', entityId: id, action: 'delete', oldValue: { email: current.email, name: current.name, role: current.role }, userId: actor.id, companyId: current.companyId ?? null });
    });
    // Berkas di penyimpanan dilepas setelah transaksi berhasil, supaya kegagalan tidak menghilangkan berkas.
    await Promise.all(removeStored.map((unlink) => unlink()));
  });
}
