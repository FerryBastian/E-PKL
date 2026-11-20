import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { runWithCompany } from '../../utils/company-context.js';
import { AppError } from '../../utils/app-error.js';
import { today } from '../../utils/dates.js';
import { nextDocumentNumber } from '../../utils/document-number.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { generateToken, hashToken } from '../../utils/tokens.js';
import * as audit from '../audit/audit.service.js';
import { askHrdApproval } from '../institutions/institutions.service.js';
import * as authRepository from '../auth/auth.repository.js';
import { certificateForStudent } from '../evaluations/evaluations.service.js';
import * as files from '../files/files.service.js';
import * as notifications from '../notifications/notifications.service.js';
import * as participants from '../participants/participants.repository.js';
import * as contacts from '../references/hrd-contact.js';
import * as settings from '../references/settings.service.js';
import * as requests from '../requests/requests.repository.js';
import { hasActiveMou } from '../schools/mou.service.js';
import * as schools from '../schools/schools.repository.js';
import * as companies from '../companies/companies.service.js';
import * as repository from './applications.repository.js';

const invalid = (details) => new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', details);


// Validasi instruksi 7.2 dan 7.3. Semua dicek sebelum nomor registrasi dibuat. MOU tidak lagi syarat mendaftar
// (keputusan klien 2026-11-02): pengajuan dari instansi tanpa MOU aktif diterima, tetapi peserta baru bisa diterima
// HRD setelah MOU aktif (applicants.accept).
// Sasaran kuota (2026-11-11): sekolah SMK/SMA hanya ke kuota `sekolah` atau `semua`; kampus dan mahasiswa yang melamar
// sendiri hanya ke kuota `mahasiswa` atau `semua`. Instansi berjenis lainnya tidak dibatasi.
const AUDIENCE_BY_TYPE = { smk: 'sekolah', sma: 'sekolah', universitas: 'mahasiswa', politeknik: 'mahasiswa' };
const AUDIENCE_LABEL = { sekolah: 'SMK/SMA sederajat', mahasiswa: 'mahasiswa' };

export async function validateApplication({ requestId, schoolId, students, audience }) {
  const quota = await requests.findById(requestId);
  if (!quota || !['dibuka', 'terpenuhi'].includes(quota.status)) {
    throw new AppError('Program PKL tidak ditemukan atau belum dibuka.', 409, 'QUOTA_CLOSED', [{ field: 'requestId', message: 'Pilih program PKL yang sedang dibuka.' }]);
  }
  if (quota.status === 'terpenuhi') {
    throw new AppError('Kuota program PKL ini sudah terpenuhi.', 409, 'QUOTA_FULL', [{ field: 'requestId', message: 'Kuota sudah terpenuhi. Pilih program PKL lain.' }]);
  }
  if (quota.batasPendaftaran < today()) {
    throw new AppError('Pendaftaran untuk program PKL ini sudah ditutup.', 409, 'QUOTA_CLOSED', [{ field: 'requestId', message: 'Batas pendaftaran sudah lewat. Pilih program PKL lain.' }]);
  }
  const school = await schools.findActiveById(schoolId);
  if (!school) throw new AppError('Instansi akun ini tidak ditemukan. Lengkapi identitas instansi dulu.', 409, 'INSTITUTION_REQUIRED');
  const pelamar = audience ?? AUDIENCE_BY_TYPE[school.type];
  if (pelamar && quota.sasaran !== 'semua' && quota.sasaran !== pelamar) {
    throw new AppError(`Program PKL ini hanya untuk ${AUDIENCE_LABEL[quota.sasaran]}.`, 409, 'AUDIENCE_MISMATCH', [{ field: 'requestId', message: `Program PKL ini hanya untuk ${AUDIENCE_LABEL[quota.sasaran]}. Pilih program PKL lain.` }]);
  }

  const details = [];
  // Semua jurusan boleh mendaftar ke semua program (permintaan klien 2026-11-20); jurusan kuota menjadi jurusan utama
  // yang ditonjolkan, bukan syarat. Jurusannya tetap harus jurusan aktif dari daftar.
  const activeMajors = new Set((await prisma.major.findMany({
    where: { id: { in: [...new Set(students.map((s) => s.majorId))] }, isActive: true }, select: { id: true },
  })).map((m) => m.id));
  const seen = new Map();
  students.forEach((student, i) => {
    if (!activeMajors.has(student.majorId)) details.push({ field: `students.${i}.majorId`, message: 'Pilih jurusan dari daftar.' });
    if (seen.has(student.nisnNim)) {
      details.push({ field: `students.${i}.nisnNim`, message: `NISN/NIM sama dengan siswa baris ${seen.get(student.nisnNim) + 1}.` });
    } else {
      seen.set(student.nisnNim, i);
    }
  });
  for (const duplicate of await repository.findActiveDuplicates(requestId, students)) {
    const i = students.findIndex((s) => s.nisnNim === duplicate.nisnNim && s.email === duplicate.email);
    details.push({ field: `students.${i}.nisnNim`, message: `Siswa ini sudah punya pengajuan aktif pada program PKL yang sama (${duplicate.noRegistrasiPeserta}).` });
  }
  const returned = await participants.findBlockingReturns({ schoolId: school.id, students });
  students.forEach((student, i) => {
    const row = returned.find((r) => participants.returnMatches(r, student, school.id));
    if (row) details.push({ field: `students.${i}.nisnNim`, message: `Siswa ini pernah dikembalikan dari PKL (${row.kodePeserta}) dan tidak bisa didaftarkan lagi.` });
  });
  if (details.length) throw invalid(details);
  return { quota, school };
}

// Pengajuan menjadi milik perusahaan pemilik lowongannya (docs/multi-perusahaan.md). Akun instansi tidak punya perusahaan
// aktif, jadi pengajuan dan notifikasinya dijalankan di dalam konteks perusahaan lowongan itu.
// `afterCreate(tx, application)` menyimpan data tambahan di transaksi yang sama (mis. detail lamaran mahasiswa).
export async function createInTransaction({ quota, school, source, user, contact, students, suratFileId, afterCreate }) {
  const { companyId } = await prisma.placementRequest.findUniqueOrThrow({ where: { id: quota.id }, select: { companyId: true } });
  const ttlDays = await settings.get('status_link_ttl_days', prisma, { companyId });
  return runWithCompany(companyId, () => prisma.$transaction(async (tx) => {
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

    // Setiap siswa mendapat tautan cek status sendiri; token hanya disimpan sebagai hash. Mahasiswa yang melamar sendiri
    // memantau lamarannya dari akunnya, jadi tidak perlu tautan status terpisah.
    const mandiri = source === 'siswa';
    const links = new Map();
    for (const student of mandiri ? [] : application.students) {
      const token = generateToken();
      await authRepository.createSecureToken({
        tokenHash: hashToken(token), purpose: 'status_pengajuan', subjectType: 'application_student', subjectId: student.id,
        expiresAt: new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000),
      }, tx);
      links.set(student.id, `${env.appBaseUrl}/status/${token}`);
    }

    // Tidak ada bukti pengajuan maupun bukti lamaran (instansi sejak 2026-11-18, pendaftar mandiri sejak 2026-11-19): yang
    // menerima adalah orang yang baru saja mengirim, dan nomor registrasinya tampil di layar serta di akunnya.
    const penempatan = [quota.division.name, quota.workshop?.name].filter(Boolean).join(', ');
    for (const student of mandiri ? [] : application.students) {
      await notifications.enqueue(tx, {
        recipient: student.email,
        template: 'tautan-status',
        data: { name: student.nama, noRegistrasiPeserta: student.noRegistrasiPeserta, sekolah: school.name, penempatan, url: links.get(student.id) },
        relatedType: 'application_student',
        relatedId: student.id,
        sensitive: true,
      });
    }
    await audit.log(tx, {
      entity: 'applications', entityId: application.id, action: 'create',
      newValue: { noRegistrasi, requestId: quota.id, schoolId: school.id, source, students: application.students.length }, userId: user?.id ?? null,
    });
    if (afterCreate) await afterCreate(tx, application);
    return application.id;
  }));
}

// Hanya instansi yang mendaftarkan PKL (instruksi bagian 4): pemohon mendaftarkan banyak siswa dari instansi yang
// ditautkan ke akunnya. Surat resmi diunggah lebih dulu lewat /files oleh akun yang sama.
export async function createBySchool(body, user) {
  // Akun yang menunggu persetujuan bergabung tetap boleh mengirim pengajuan untuk instansinya (2026-11-13).
  const schoolId = user.schoolId ?? user.pendingSchoolId;
  if (!schoolId) {
    throw new AppError('Lengkapi identitas instansi Anda sebelum mendaftarkan siswa.', 409, 'INSTITUTION_REQUIRED');
  }
  // Surat dicek lebih dulu, supaya isian siswa tidak bisa diperiksa tanpa surat resmi (audit keamanan 2026-11-13).
  const surat = await files.findActive(body.suratFileId);
  if (!surat || surat.uploadedBy !== user.id) throw invalid([{ field: 'suratFileId', message: 'Unggah surat pengajuan dari sekolah.' }]);
  const { quota, school } = await validateApplication({ requestId: body.requestId, schoolId, students: body.students });
  // Akun yang belum disetujui dan instansinya tanpa akun yang bisa menyetujui: HRD diberi tahu bersama pengajuan ini.
  const afterCreate = user.pendingSchoolId ? (tx, application) => askHrdApproval(tx, { school, user, noRegistrasi: application.noRegistrasi }) : undefined;
  const id = await createInTransaction({
    quota, school, source: 'sekolah', user, contact: { name: body.contactName, email: body.contactEmail, phone: body.contactPhone }, students: body.students, suratFileId: surat.id,
    afterCreate,
  });
  return { ...await repository.findById(id), mouAktif: await hasActiveMou(school.id) };
}

// HRD mendaftarkan satu pelamar di program yang sudah ditutup (persetujuan klien 2026-11-20). Program tetap tertutup dan
// tidak tampil di portal; kuotanya ditambah satu khusus untuk pelamar ini (kursiTambahan), lalu pelamar menempuh tahapan
// biasa: interview, diterima, data diri, dan pembekalan. Di aplikasi pelamar ini tampil sama seperti pelamar lain; hanya
// audit log yang mencatat penambahan kuota dan siapa yang mendaftarkan. Kontak pengajuan memakai kontak sekolah atau
// kampus bila tercatat (surat balasan sampai ke instansinya), atau pelamar sendiri.
export const programClosed = (quota) => quota.status === 'terpenuhi' || (quota.status === 'dibuka' && Boolean(quota.batasPendaftaran) && quota.batasPendaftaran < today());
export async function createByHrd(requestId, body, user) {
  const quota = await requests.findById(requestId);
  if (!quota || !['dibuka', 'terpenuhi'].includes(quota.status)) throw new AppError('Program PKL tidak ditemukan atau belum pernah dibuka.', 404, 'NOT_FOUND');
  if (!programClosed(quota)) {
    throw new AppError('Program ini masih menerima pendaftaran. Pelamar bisa didaftarkan lewat portal seperti biasa.', 409, 'QUOTA_OPEN');
  }
  const surat = await files.findActive(body.suratFileId);
  if (!surat || surat.uploadedBy !== user.id) throw invalid([{ field: 'suratFileId', message: 'Unggah surat pengajuan dari sekolah atau kampus.' }]);
  const school = await schools.findActiveById(body.schoolId);
  if (!school) throw invalid([{ field: 'schoolId', message: 'Pilih sekolah atau kampus yang terdaftar.' }]);
  const student = { nama: body.nama, majorId: body.majorId, nisnNim: body.nisnNim, email: body.email, phone: body.phone };
  const details = [];
  if (!await prisma.major.count({ where: { id: body.majorId, isActive: true } })) details.push({ field: 'majorId', message: 'Pilih jurusan dari daftar.' });
  const [duplicate] = await repository.findActiveDuplicates(requestId, [student]);
  if (duplicate) details.push({ field: 'nisnNim', message: `Pelamar ini sudah punya pengajuan aktif pada program PKL yang sama (${duplicate.noRegistrasiPeserta}).` });
  const [returned] = await participants.findBlockingReturns({ schoolId: school.id, students: [student] });
  if (returned) details.push({ field: 'nisnNim', message: `Pelamar ini pernah dikembalikan dari PKL (${returned.kodePeserta}) dan tidak bisa didaftarkan lagi.` });
  if (details.length) throw invalid(details);

  const contact = school.contactEmail
    ? { name: school.contactName || school.name, email: school.contactEmail, phone: school.contactPhone || student.phone }
    : { name: student.nama, email: student.email, phone: student.phone };
  const afterCreate = async (tx, application) => {
    await tx.$queryRaw`SELECT id FROM placement_requests WHERE id = ${requestId} FOR UPDATE`;
    const before = await tx.placementRequest.findUnique({ where: { id: requestId }, select: { jumlah: true } });
    await tx.placementRequest.update({ where: { id: requestId }, data: { jumlah: before.jumlah + 1 } });
    await audit.log(tx, {
      entity: 'placement_requests', entityId: requestId, action: 'tambah_kuota', oldValue: { jumlah: before.jumlah }, newValue: { jumlah: before.jumlah + 1 },
      reason: `Kuota ditambah satu untuk pelamar yang didaftarkan HRD (${application.noRegistrasi}).`, userId: user.id,
    });
  };
  const id = await createInTransaction({
    quota, school, source: 'sekolah', user, contact, students: [{ ...student, kursiTambahan: true }], suratFileId: surat.id, afterCreate,
  });
  return repository.findById(id);
}

// Pemohon melihat semua pengajuan instansinya, termasuk yang dikirim akun lain dari instansi yang sama, dan lamaran
// mandiri mahasiswanya yang sudah diterima (repository.visibleToInstitution); admin dan HRD melihat semua. Akun yang
// menunggu persetujuan bergabung hanya melihat pengajuan kirimannya sendiri (2026-11-13).
const scope = (user) => {
  if (user.role !== 'pemohon') return {};
  return user.schoolId ? repository.visibleToInstitution(user.schoolId) : { submittedByUserId: user.id };
};

export async function list(query, user) {
  const conditions = [scope(user)];
  if (query.requestId) conditions.push({ requestId: query.requestId });
  if (query.search) {
    conditions.push({
      OR: [
        { noRegistrasi: { contains: query.search, mode: 'insensitive' } },
        { students: { some: { nama: { contains: query.search, mode: 'insensitive' } } } },
        { school: { name: { contains: query.search, mode: 'insensitive' } } },
      ],
    });
  }
  const [items, total] = await repository.findMany({ AND: conditions }, toPrismaPage(query));
  return { items, meta: pageMeta(query, total) };
}

export async function get(id, user) {
  const application = await repository.findById(id);
  if (!application || (user.role === 'pemohon' && !await prisma.application.count({ where: { id, ...scope(user) } }))) {
    throw new AppError('Pengajuan tidak ditemukan.', 404, 'NOT_FOUND');
  }
  return application;
}

// Cek status lewat tautan token. Hanya data yang perlu dilihat pemilik tautan; tanpa NISN, email, atau nomor HP.
async function studentIdFromToken(rawToken) {
  const stored = await authRepository.findSecureToken(hashToken(rawToken), 'status_pengajuan');
  if (!stored || stored.expiresAt <= new Date() || stored.subjectType !== 'application_student') {
    // Tautan kedaluwarsa masih menunjuk pengajuannya, jadi HRD perusahaannya bisa disebut; tautan asing menyebut semua HRD.
    const student = stored?.subjectType === 'application_student'
      ? await prisma.applicationStudent.findUnique({ where: { id: stored.subjectId }, select: { application: { select: { companyId: true } } } })
      : null;
    throw new AppError(`Tautan ini sudah tidak berlaku. ${await contacts.contactSentence(student?.application.companyId)}`, 404, 'TOKEN_INVALID');
  }
  return stored.subjectId;
}

// Sertifikat PKL lewat tautan status (workflow bagian C: siswa mengunduh sertifikat); hanya bila sudah diterbitkan HRD.
export async function certificateByToken(rawToken) {
  const evaluation = await certificateForStudent(await studentIdFromToken(rawToken));
  if (!evaluation) throw new AppError('Sertifikat belum tersedia.', 404, 'NOT_FOUND');
  return files.getGeneratedForDownload(evaluation.certificateFileId);
}

export async function statusByToken(rawToken) {
  const stored = { subjectId: await studentIdFromToken(rawToken) };
  const student = await repository.findStudentForStatus(stored.subjectId);
  if (!student) throw new AppError('Pengajuan tidak ditemukan.', 404, 'NOT_FOUND');
  const { application } = student;
  return {
    company: await companies.cardById(application.companyId),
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
    sertifikat: await certificateForStudent(student.id).then((c) => (c ? { nomor: c.certificateNumber } : null)),
  };
}
