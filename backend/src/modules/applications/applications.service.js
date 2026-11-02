import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { today } from '../../utils/dates.js';
import { nextDocumentNumber } from '../../utils/document-number.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { generateToken, hashToken } from '../../utils/tokens.js';
import * as audit from '../audit/audit.service.js';
import * as authRepository from '../auth/auth.repository.js';
import { hashPassword, sendPasswordLink } from '../auth/auth.service.js';
import * as files from '../files/files.service.js';
import * as notifications from '../notifications/notifications.service.js';
import * as settings from '../references/settings.service.js';
import * as requests from '../requests/requests.repository.js';
import { hasActiveMou } from '../schools/mou.service.js';
import * as schools from '../schools/schools.repository.js';
import * as users from '../users/users.repository.js';
import * as repository from './applications.repository.js';

const invalid = (details) => new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', details);
const formatDate = (value) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(`${value}T00:00:00Z`));

async function hrdContactSentence() {
  const contact = await settings.get('hrd_contact');
  const parts = [contact.email, contact.phone].filter(Boolean);
  return parts.length ? `Hubungi HRD di ${parts.join(' atau ')}.` : 'Hubungi HRD perusahaan.';
}

// Validasi instruksi 7.2 dan 7.3. Semua dicek sebelum file disimpan dan sebelum nomor registrasi dibuat.
async function validateApplication({ requestId, schoolId, students }) {
  const quota = await requests.findById(requestId);
  if (!quota || !['dibuka', 'terpenuhi'].includes(quota.status)) {
    throw new AppError('Kuota tidak ditemukan atau belum dibuka.', 409, 'QUOTA_CLOSED', [{ field: 'requestId', message: 'Pilih kuota yang sedang dibuka.' }]);
  }
  if (quota.status === 'terpenuhi') {
    throw new AppError('Kuota ini sudah terpenuhi.', 409, 'QUOTA_FULL', [{ field: 'requestId', message: 'Kuota sudah terpenuhi. Pilih kuota lain.' }]);
  }
  if (quota.batasPendaftaran < today()) {
    throw new AppError('Pendaftaran untuk kuota ini sudah ditutup.', 409, 'QUOTA_CLOSED', [{ field: 'requestId', message: 'Batas pendaftaran sudah lewat. Pilih kuota lain.' }]);
  }
  const school = await schools.findActiveById(schoolId);
  if (!school || !await hasActiveMou(schoolId)) {
    throw new AppError(`Sekolah belum memiliki MOU aktif dengan perusahaan, jadi pendaftaran belum bisa diterima. ${await hrdContactSentence()}`, 409, 'MOU_INACTIVE',
      [{ field: 'schoolId', message: 'Sekolah belum memiliki MOU aktif.' }]);
  }

  const details = [];
  const allowedMajors = new Set(quota.majors.map((m) => m.id));
  const seen = new Map();
  students.forEach((student, i) => {
    if (!allowedMajors.has(student.majorId)) {
      details.push({ field: `students.${i}.majorId`, message: `Jurusan tidak dibuka pada kuota ini. Pilih: ${quota.majors.map((m) => m.name).join(', ')}.` });
    }
    if (seen.has(student.nisnNim)) {
      details.push({ field: `students.${i}.nisnNim`, message: `NISN/NIM sama dengan siswa baris ${seen.get(student.nisnNim) + 1}.` });
    } else {
      seen.set(student.nisnNim, i);
    }
  });
  for (const duplicate of await repository.findActiveDuplicates(requestId, students)) {
    const i = students.findIndex((s) => s.nisnNim === duplicate.nisnNim && s.email === duplicate.email);
    details.push({ field: `students.${i}.nisnNim`, message: `Siswa ini sudah punya pengajuan aktif pada kuota yang sama (${duplicate.noRegistrasiPeserta}).` });
  }
  if (details.length) throw invalid(details);
  return { quota, school };
}

// Akun siswa per email (instruksi bagian 4): pengajuan ditautkan ke akun siswa dengan email yang sama, akun baru
// menerima tautan Buat kata sandi. Email milik akun peran lain tidak ditautkan supaya akun sekolah atau staf
// tidak ikut melihat pengajuan siswa. Kata sandi tidak pernah dikirim; akun baru memakai hash kata sandi acak.
// `invite: false` dipakai skrip backfill: akun dibuat tanpa email, siswa mengaktifkannya lewat Lupa kata sandi.
export async function linkStudentAccount(tx, student, { passwordHash, ttlMinutes, invite = true }) {
  const existing = await users.findByEmail(student.email, tx);
  if (existing && existing.role !== 'siswa') return null;
  const account = existing ?? await users.create({
    name: student.nama, email: student.email, phone: student.phone, role: 'siswa', passwordHash, approvedAt: new Date(),
  }, tx);
  await repository.linkStudentUser(student.id, account.id, tx);
  if (existing) return 'ada';
  await audit.log(tx, { entity: 'users', entityId: account.id, action: 'create', newValue: { role: 'siswa', applicationStudentId: student.id } });
  if (invite) await sendPasswordLink(tx, account, { template: 'akun-siswa', ttlMinutes });
  return 'baru';
}

async function createInTransaction({ quota, school, source, user, contact, students, suratFileId }) {
  const ttlDays = await settings.get('status_link_ttl_days');
  const accountOptions = { passwordHash: await hashPassword(generateToken()), ttlMinutes: (await settings.get('account_invite_ttl_hours')) * 60 };
  return prisma.$transaction(async (tx) => {
    const noRegistrasi = await nextDocumentNumber(tx, 'REG');
    const application = await repository.create({
      noRegistrasi,
      requestId: quota.id,
      schoolId: school.id,
      source,
      submittedByUserId: user?.id ?? null,
      contactName: contact.name,
      contactEmail: contact.email,
      contactPhone: contact.phone,
      suratPengajuanFileId: suratFileId,
      students: students.map((s, i) => ({ ...s, noRegistrasiPeserta: `${noRegistrasi}-${String(i + 1).padStart(2, '0')}` })),
    }, tx);

    // Setiap siswa mendapat tautan cek status sendiri; token hanya disimpan sebagai hash.
    const links = new Map();
    for (const student of application.students) {
      const token = generateToken();
      await authRepository.createSecureToken({
        tokenHash: hashToken(token), purpose: 'status_pengajuan', subjectType: 'application_student', subjectId: student.id,
        expiresAt: new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000),
      }, tx);
      links.set(student.id, `${env.appBaseUrl}/status/${token}`);
    }

    const penempatan = [quota.division.name, quota.workshop?.name].filter(Boolean).join(', ');
    const periode = `${formatDate(quota.periodeMulai)} sampai ${formatDate(quota.periodeSelesai)}`;
    const daftar = application.students.map((s) => `- ${s.nama} (${s.noRegistrasiPeserta})`).join('\n');
    const pantau = source === 'siswa'
      ? `Pantau status pengajuan Anda lewat tautan ini (simpan email ini):\n${links.get(application.students[0].id)}`
      : `Pantau status setiap siswa di menu Pendaftaran PKL setelah masuk ke E-PKL:\n${env.appBaseUrl}/pendaftaran/${application.id}\n\nSetiap siswa juga menerima tautan cek status di emailnya masing-masing.`;
    await notifications.enqueue(tx, {
      recipient: contact.email,
      template: 'bukti-pendaftaran',
      data: { name: contact.name, noRegistrasi, sekolah: school.name, penempatan, periode, daftar, pantau },
      relatedType: 'application',
      relatedId: application.id,
      sensitive: source === 'siswa',
    });
    if (source === 'sekolah') {
      for (const student of application.students) {
        await notifications.enqueue(tx, {
          recipient: student.email,
          template: 'tautan-status',
          data: { name: student.nama, noRegistrasiPeserta: student.noRegistrasiPeserta, sekolah: school.name, penempatan, url: links.get(student.id) },
          relatedType: 'application_student',
          relatedId: student.id,
          sensitive: true,
        });
      }
    }
    const accounts = new Map();
    for (const student of application.students) accounts.set(student.id, await linkStudentAccount(tx, student, accountOptions));
    await audit.log(tx, {
      entity: 'applications', entityId: application.id, action: 'create',
      newValue: { noRegistrasi, requestId: quota.id, schoolId: school.id, source, students: application.students.length }, userId: user?.id ?? null,
    });
    return { id: application.id, accounts };
  });
}

// Jalur sekolah: banyak siswa, surat sudah diunggah lewat /files oleh akun sekolah yang sama.
export async function createBySchool(body, user) {
  if (!user.schoolId) throw new AppError('Akun Anda belum terhubung ke sekolah. Hubungi HRD.', 409, 'INVALID_STATE');
  const { quota, school } = await validateApplication({ requestId: body.requestId, schoolId: user.schoolId, students: body.students });
  const surat = await files.findActive(body.suratFileId);
  if (!surat || surat.uploadedBy !== user.id) throw invalid([{ field: 'suratFileId', message: 'Unggah surat pengajuan dari sekolah.' }]);
  const { id } = await createInTransaction({
    quota, school, source: 'sekolah', user, contact: { name: body.contactName, email: body.contactEmail, phone: body.contactPhone }, students: body.students, suratFileId: surat.id,
  });
  return repository.findById(id);
}

// Jalur siswa mandiri (tanpa login): satu siswa, surat ikut dalam request yang sama.
export async function createByStudent(body, suratUpload) {
  const student = { nama: body.nama, majorId: body.majorId, nisnNim: body.nisnNim, email: body.email, phone: body.phone };
  const { quota, school } = await validateApplication({ requestId: body.requestId, schoolId: body.schoolId, students: [student] });
  if (!suratUpload?.buffer?.length) throw invalid([{ field: 'surat', message: 'Unggah surat pengajuan dari sekolah atau kampus.' }]);
  const surat = await files.store({ buffer: suratUpload.buffer, originalName: suratUpload.originalname, category: 'surat_pengajuan' });
  const { id, accounts } = await createInTransaction({
    quota, school, source: 'siswa', user: null, contact: { name: body.nama, email: body.email, phone: body.phone }, students: [student], suratFileId: surat.id,
  });
  const application = await repository.findById(id);
  const created = application.students[0];
  // `akun`: 'baru' (tautan Buat kata sandi dikirim), 'ada' (email sudah punya akun siswa), null (email dipakai akun lain).
  return { noRegistrasi: application.noRegistrasi, noRegistrasiPeserta: created.noRegistrasiPeserta, email: body.email, akun: accounts.get(created.id) };
}

const scope = (user) => (user.role === 'sekolah' ? { schoolId: user.schoolId ?? -1 } : {});

export async function list(query, user) {
  const where = { ...scope(user) };
  if (query.requestId) where.requestId = query.requestId;
  if (query.search) {
    where.OR = [
      { noRegistrasi: { contains: query.search, mode: 'insensitive' } },
      { students: { some: { nama: { contains: query.search, mode: 'insensitive' } } } },
      { school: { name: { contains: query.search, mode: 'insensitive' } } },
    ];
  }
  const [items, total] = await repository.findMany(where, toPrismaPage(query));
  return { items, meta: pageMeta(query, total) };
}

export async function get(id, user) {
  const application = await repository.findById(id);
  if (!application || (user.role === 'sekolah' && application.schoolId !== user.schoolId)) {
    throw new AppError('Pengajuan tidak ditemukan.', 404, 'NOT_FOUND');
  }
  return application;
}

// Cek status lewat tautan token. Hanya data yang perlu dilihat pemilik tautan; tanpa NISN, email, atau nomor HP.
export async function statusByToken(rawToken) {
  const stored = await authRepository.findSecureToken(hashToken(rawToken), 'status_pengajuan');
  if (!stored || stored.expiresAt <= new Date() || stored.subjectType !== 'application_student') {
    throw new AppError(`Tautan ini sudah tidak berlaku. ${await hrdContactSentence()}`, 404, 'TOKEN_INVALID');
  }
  const student = await repository.findStudentForStatus(stored.subjectId);
  if (!student) throw new AppError('Pengajuan tidak ditemukan.', 404, 'NOT_FOUND');
  const { application } = student;
  return {
    noRegistrasi: application.noRegistrasi,
    noRegistrasiPeserta: student.noRegistrasiPeserta,
    nama: student.nama,
    jurusan: student.major.name,
    sekolah: application.school.name,
    penempatan: { division: application.request.division.name, workshop: application.request.workshop?.name ?? null },
    periodeMulai: application.request.periodeMulai,
    periodeSelesai: application.request.periodeSelesai,
    status: student.status,
    alasanDitolak: student.status === 'ditolak' ? student.rejectReason : null,
    submittedAt: application.submittedAt,
  };
}
