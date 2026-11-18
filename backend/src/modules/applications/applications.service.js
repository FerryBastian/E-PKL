import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { runWithCompany } from '../../utils/company-context.js';
import { AppError } from '../../utils/app-error.js';
import { today } from '../../utils/dates.js';
import { nextDocumentNumber } from '../../utils/document-number.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { generateToken, hashToken } from '../../utils/tokens.js';
import * as audit from '../audit/audit.service.js';
import * as authRepository from '../auth/auth.repository.js';
import { certificateForStudent } from '../evaluations/evaluations.service.js';
import * as files from '../files/files.service.js';
import { askHrdApproval } from '../institutions/institutions.service.js';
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
const formatDate = (value) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(`${value}T00:00:00Z`));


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
  const allowedMajors = new Set(quota.majors.map((m) => m.id));
  const seen = new Map();
  students.forEach((student, i) => {
    if (!allowedMajors.has(student.majorId)) {
      details.push({ field: `students.${i}.majorId`, message: `Jurusan tidak dibuka pada program PKL ini. Pilih: ${quota.majors.map((m) => m.name).join(', ')}.` });
    }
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
// `kategori` (mahasiswa/siswa) hanya untuk pendaftar mandiri: menentukan istilah di bukti pendaftarannya.
export async function createInTransaction({ quota, school, source, kategori = 'mahasiswa', user, contact, students, suratFileId, afterCreate }) {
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

    const penempatan = [quota.division.name, quota.workshop?.name].filter(Boolean).join(', ');
    const periode = `${formatDate(quota.periodeMulai)} sampai ${formatDate(quota.periodeSelesai)}`;
    const daftar = application.students.map((s) => `- ${s.nama} (${s.noRegistrasiPeserta})`).join('\n');
    const pantau = mandiri
      ? `Pantau statusnya di menu Lamaran saya setelah masuk ke DIIP:\n${env.appBaseUrl}/lamaran-saya`
      : `Pantau status setiap siswa di menu Pengajuan PKL setelah masuk ke DIIP:\n${env.appBaseUrl}/pendaftaran/${application.id}\n\nSetiap siswa juga menerima tautan cek status di emailnya masing-masing.`;
    await notifications.enqueue(tx, {
      recipient: contact.email,
      template: mandiri ? 'bukti-lamaran' : 'bukti-pendaftaran',
      // Instansi disapa dengan nama instansinya, mahasiswa dengan nama di profilnya (permintaan pengguna 2026-11-17).
      data: {
        name: mandiri ? contact.name : school.name, noRegistrasi, sekolah: school.name, penempatan, periode, daftar, pantau,
        // Siswa SMK/SMA yang mendaftar sendiri (2026-11-17): istilah PKL dan sekolah, bukan magang dan kampus.
        lamaran: kategori === 'siswa' ? 'Pendaftaran PKL' : 'Lamaran magang', labelInstansi: kategori === 'siswa' ? 'Sekolah' : 'Kampus',
      },
      relatedType: 'application',
      relatedId: application.id,
    });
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
