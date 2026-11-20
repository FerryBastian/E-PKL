import { sentOrHeld } from '../../utils/delivery.js';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { nextDocumentNumber } from '../../utils/document-number.js';
import { pageMeta } from '../../utils/pagination.js';
import { toWhatsappNumber } from '../../utils/phone.js';
import { statusCounts } from '../../utils/status-counts.js';
import * as audit from '../audit/audit.service.js';
import * as letters from '../letters/letters.service.js';
import * as inbox from '../notifications/inbox.service.js';
import * as notifications from '../notifications/notifications.service.js';
import * as participants from '../participants/participants.repository.js';
import { sendDataLink } from '../participants/participants.service.js';
import * as references from '../references/references.repository.js';
import { markFulfilled } from '../requests/requests.service.js';
import { hasActiveMou } from '../schools/mou.service.js';
import * as users from '../users/users.repository.js';
import * as repository from './applicants.repository.js';

// State machine instruksi 6.2: status asal → status tujuan yang sah.
export const TRANSITIONS = {
  pengajuan_masuk: ['interview', 'ditolak'],
  interview: ['diterima', 'ditolak'],
  diterima: [],
  ditolak: [],
};
const LABELS = { pengajuan_masuk: 'Pengajuan Masuk', interview: 'Interview', diterima: 'Diterima', ditolak: 'Ditolak' };

const invalid = (details) => new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', details);
const fmt = (options) => (value) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', ...options }).format(new Date(value));
const longDate = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const time = (value) => `${fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })(value)} WIB`;
const calendarDate = (value) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(`${value}T00:00:00Z`));

export function assertTransition(from, to) {
  if (!TRANSITIONS[from]?.includes(to)) {
    throw new AppError(`Calon peserta PKL berstatus ${LABELS[from]} tidak bisa diubah ke ${LABELS[to]}.`, 409, 'INVALID_TRANSITION');
  }
}

async function getOr404(id, db) {
  const applicant = await repository.findById(id, db);
  if (!applicant) throw new AppError('Calon peserta PKL tidak ditemukan.', 404, 'NOT_FOUND');
  return applicant;
}

const placementText = (request) => [request.division.name, request.workshop?.name].filter(Boolean).join(', ');
// Mahasiswa yang melamar sendiri menyebut programnya magang (seperti menu Lamaran saya); siswa dan mahasiswa yang
// didaftarkan instansinya menyebut PKL.
// Mahasiswa yang mendaftar sendiri disebut magang; siswa SMK/SMA (termasuk yang mendaftar sendiri sejak 2026-11-17) PKL.
const programOf = (applicant) => (applicant.application.source === 'siswa' && applicant.studentDetail?.kategori !== 'siswa' ? 'magang' : 'PKL');

function listWhere(query) {
  const where = {};
  if (query.status) where.status = query.status;
  if (query.majorId) where.majorId = query.majorId;
  const app = {};
  if (query.schoolId) app.schoolId = query.schoolId;
  if (query.requestId) app.requestId = query.requestId;
  if (query.source) app.source = query.source;
  const req = {};
  if (query.divisionId) req.divisionId = query.divisionId;
  if (query.periode) req.periodeMulai = repository.periodRange(query.periode);
  if (Object.keys(req).length) app.request = req;
  if (Object.keys(app).length) where.application = app;
  if (query.search) {
    where.OR = [
      { nama: { contains: query.search, mode: 'insensitive' } },
      { noRegistrasiPeserta: { contains: query.search, mode: 'insensitive' } },
      { nisnNim: { contains: query.search } },
    ];
  }
  return where;
}

// Master List Pengajuan: satu baris per pelamar, filter periode (bulan mulai PKL), institusi, jurusan, kuota/divisi, status.
export async function list(query) {
  const where = listWhere(query);
  const field = query.sort.replace(/^-/, '');
  const direction = query.sort.startsWith('-') ? 'desc' : 'asc';
  const orderBy = field === 'submittedAt' ? [{ application: { submittedAt: direction } }, { id: direction }] : [{ [field]: direction }, { id: direction }];
  const page = field === 'prioritas'
    ? repository.findManyByPriority(where, query, direction === 'desc')
    : repository.findMany(where, { skip: (query.page - 1) * query.limit, take: query.limit, orderBy });
  const [[items, total], counts] = await Promise.all([page, statusCounts(prisma.applicationStudent, where)]);
  return { items, meta: { ...pageMeta(query, total), statusCounts: counts } };
}

const OPEN = ['pengajuan_masuk', 'interview'];

// Pendaftaran instansi per instansi (permintaan pengguna 2026-11-17): satu kelompok per sekolah/kampus yang punya pelamar
// dari pengajuan instansi yang cocok dengan filter. Instansi yang masih punya pelamar menunggu keputusan di atas, urut
// pelamar terlama menunggu; sisanya urut pengajuan terbaru. Jumlah per status di tiap kelompok mengabaikan filter status.
export async function schoolGroups(query) {
  const where = listWhere({ ...query, source: 'sekolah' });
  const rest = { ...where };
  delete rest.status;
  const rows = await repository.findSchoolGroupRows(rest);
  const bySchool = new Map();
  const counts = {};
  for (const row of rows) {
    const { school, submittedAt: at } = row.application;
    const group = bySchool.get(school.id) ?? { school, total: 0, statusCounts: {}, applications: new Set(), oldestOpen: null, latest: null };
    group.statusCounts[row.status] = (group.statusCounts[row.status] ?? 0) + 1;
    counts[row.status] = (counts[row.status] ?? 0) + 1;
    if (!query.status || row.status === query.status) {
      group.total += 1;
      group.applications.add(row.applicationId);
    }
    if (OPEN.includes(row.status) && (!group.oldestOpen || at < group.oldestOpen)) group.oldestOpen = at;
    if (!group.latest || at > group.latest) group.latest = at;
    bySchool.set(school.id, group);
  }
  const sorted = [...bySchool.values()].filter((g) => g.total > 0).sort((a, b) => {
    if (Boolean(a.oldestOpen) !== Boolean(b.oldestOpen)) return a.oldestOpen ? -1 : 1;
    if (a.oldestOpen) return a.oldestOpen - b.oldestOpen || a.school.id - b.school.id;
    return b.latest - a.latest || a.school.name.localeCompare(b.school.name, 'id');
  });
  const items = sorted.slice((query.page - 1) * query.limit, query.page * query.limit)
    .map((g) => ({ school: g.school, total: g.total, pengajuan: g.applications.size, statusCounts: g.statusCounts }));
  return { items, meta: { ...pageMeta(query, sorted.length), statusCounts: counts } };
}

// Master List per kuota: satu kelompok per kuota yang punya pelamar cocok dengan filter. Kuota yang masih Dibuka di atas dan
// yang sudah Terpenuhi di bawah (permintaan pengguna 2026-11-14); di tiap bagian, kelompok yang masih punya pelamar menunggu
// keputusan (Pengajuan Masuk, Interview) di atas, urut pelamar terlama menunggu; sisanya urut pengajuan terbaru.
// Jumlah per status di tiap kelompok mengabaikan filter status supaya kepala kelompok selalu menunjukkan isi kuota itu.
export async function groups(query) {
  const where = listWhere(query);
  const rest = { ...where };
  delete rest.status;
  const rows = await repository.findGroupRows(rest);
  const byRequest = new Map();
  for (const row of rows) {
    const key = row.application.requestId;
    const group = byRequest.get(key) ?? { requestId: key, requestStatus: row.application.request.status, total: 0, statusCounts: {}, oldestOpen: null, latest: null };
    const at = row.application.submittedAt;
    group.statusCounts[row.status] = (group.statusCounts[row.status] ?? 0) + 1;
    if (!query.status || row.status === query.status) group.total += 1;
    if (OPEN.includes(row.status) && (!group.oldestOpen || at < group.oldestOpen)) group.oldestOpen = at;
    if (!group.latest || at > group.latest) group.latest = at;
    byRequest.set(key, group);
  }
  const counts = {};
  for (const row of rows) counts[row.status] = (counts[row.status] ?? 0) + 1;
  const sorted = [...byRequest.values()].filter((g) => g.total > 0).sort((a, b) => {
    if ((a.requestStatus === 'dibuka') !== (b.requestStatus === 'dibuka')) return a.requestStatus === 'dibuka' ? -1 : 1;
    if (Boolean(a.oldestOpen) !== Boolean(b.oldestOpen)) return a.oldestOpen ? -1 : 1;
    if (a.oldestOpen) return a.oldestOpen - b.oldestOpen || a.requestId - b.requestId;
    return b.latest - a.latest || b.requestId - a.requestId;
  });
  const pageItems = sorted.slice((query.page - 1) * query.limit, query.page * query.limit);
  const ids = pageItems.map((g) => g.requestId);
  const [requests, filled] = await Promise.all([repository.findRequests(ids), participants.countByRequests(ids)]);
  const requestById = new Map(requests.map((r) => [r.id, r]));
  const items = pageItems.map((g) => ({
    request: { ...requestById.get(g.requestId), terisi: filled.get(g.requestId) ?? 0 },
    total: g.total,
    statusCounts: g.statusCounts,
  }));
  return { items, meta: { ...pageMeta(query, sorted.length), statusCounts: counts } };
}

export async function get(id) {
  const applicant = await getOr404(id);
  const filled = await participants.countByRequest(applicant.application.request.id);
  const letterList = applicant.participant ? await letters.forParticipant(applicant.participant.id) : [];
  // Instansi tanpa MOU aktif tetap boleh mendaftar; detail menandainya supaya HRD menyelesaikan MOU sebelum menerima.
  const mouAktif = await hasActiveMou(applicant.application.school.id);
  return { ...applicant, mouAktif, kuota: { jumlah: applicant.application.request.jumlah, terisi: filled }, letters: letterList };
}

// Menjadwalkan interview pertama (Pengajuan Masuk → Interview) atau menjadwal ulang. Jadwal lama yang belum terlaksana
// ditandai Dijadwal Ulang, dan undangan baru dikirim.
const assertFuture = (scheduledAt) => {
  if (new Date(scheduledAt) <= new Date()) throw invalid([{ field: 'scheduledAt', message: 'Pilih jadwal yang akan datang.' }]);
};

export async function scheduleInterview(id, body, user) {
  assertFuture(body.scheduledAt);
  await scheduleOne(id, body, user);
  return get(id);
}

// `onlyNew` dipakai aksi massal: jadwal ulang tetap dari detail pelamar supaya HRD melihat jadwal lamanya.
async function scheduleOne(id, { scheduledAt, zoomUrl, catatan }, user, { onlyNew = false } = {}) {
  await prisma.$transaction(async (tx) => {
    const applicant = await getOr404(id, tx);
    if (onlyNew && applicant.status === 'interview') {
      throw new AppError('Sudah berstatus Interview. Jadwal ulang dari detail calon peserta PKL.', 409, 'INVALID_TRANSITION');
    }
    if (applicant.status === 'pengajuan_masuk') {
      assertTransition(applicant.status, 'interview');
      const { count } = await repository.updateStatusIf(id, ['pengajuan_masuk'], { status: 'interview' }, tx);
      if (!count) throw new AppError('Status calon peserta PKL baru saja berubah. Muat ulang halaman.', 409, 'INVALID_TRANSITION');
      await audit.log(tx, { entity: 'application_students', entityId: id, action: 'status', oldValue: { status: 'pengajuan_masuk' }, newValue: { status: 'interview' }, userId: user.id });
    } else if (applicant.status !== 'interview') {
      throw new AppError(`Calon peserta PKL berstatus ${LABELS[applicant.status]} tidak bisa dijadwalkan interview.`, 409, 'INVALID_TRANSITION');
    }
    const rescheduled = (await repository.supersedeScheduled(id, tx)).count > 0;
    const interview = await repository.createInterview({
      applicationStudentId: id, scheduledAt: new Date(scheduledAt), zoomUrl, interviewerId: user.id, catatan: catatan || null, createdBy: user.id,
    }, tx);
    const request = applicant.application.request;
    await notifications.enqueue(tx, {
      recipient: applicant.email,
      template: 'undangan-interview',
      data: {
        name: applicant.nama,
        noRegistrasiPeserta: applicant.noRegistrasiPeserta,
        program: programOf(applicant),
        penempatan: placementText(request),
        tanggal: longDate(scheduledAt),
        jam: time(scheduledAt),
        zoomUrl,
        perubahan: rescheduled ? 'Jadwal ini menggantikan jadwal interview sebelumnya.' : 'Hadir tepat waktu dan siapkan kartu pelajar atau KTM.',
        catatan: catatan ? `Catatan dari HRD: ${catatan}` : 'Jika berhalangan, segera hubungi HRD dengan menyebut nomor registrasi Anda.',
      },
      relatedType: 'interview',
      relatedId: interview.id,
      createdBy: user.id,
    });
    await notifyNewInstitution(applicant, scheduledAt, tx);
  });
}

// Instansi yang tercatat dari pendaftaran (akun instansi mengisi identitas, atau kampus dari profil mahasiswa) baru
// diberitahukan ke HRD saat calon pesertanya pertama kali dijadwalkan interview, bukan saat mendaftar (2026-11-17). Hanya
// bila instansi itu belum punya MOU aktif, dan sekali per instansi per perusahaan. Lewat notifikasi aplikasi sejak 2026-11-19.
// HRD yang menjadwalkan ikut diberi tahu: yang diingatkan adalah MOU yang belum ada, bukan jadwalnya.
async function notifyNewInstitution(applicant, scheduledAt, tx) {
  const school = await tx.school.findUnique({ where: { id: applicant.application.school.id }, select: { id: true, name: true, selfRegistered: true, contactName: true, contactEmail: true } });
  if (!school.selfRegistered || await hasActiveMou(school.id, undefined, tx)) return;
  if (await inbox.alreadyNotified(tx, { jenis: 'instansi-baru', relatedType: 'school', relatedId: school.id })) return;
  const asal = school.contactEmail
    ? `Instansi ini mendaftar sendiri lewat akun ${school.contactName}.`
    : 'Instansi ini tercatat dari profil mahasiswa yang melamar sendiri, jadi belum ada kontak dari pihak instansinya.';
  await inbox.notify(tx, {
    recipients: await users.findActiveByRole('hrd', tx), jenis: 'instansi-baru',
    judul: `Instansi baru tanpa MOU: ${school.name}`,
    isi: `${applicant.nama} dijadwalkan interview ${longDate(scheduledAt)} pukul ${time(scheduledAt)}. ${asal}`,
    tautan: `/sekolah/${school.id}`, relatedType: 'school', relatedId: school.id,
  });
}

export async function recordAttendance(interviewId, { status, catatan }, user) {
  const interview = await repository.findInterview(interviewId);
  if (!interview) throw new AppError('Jadwal interview tidak ditemukan.', 404, 'NOT_FOUND');
  if (interview.status !== 'dijadwalkan') throw new AppError('Kehadiran sudah dicatat atau jadwal sudah diganti.', 409, 'INVALID_STATE');
  await prisma.$transaction(async (tx) => {
    await repository.updateInterview(interviewId, { status, catatan: catatan ?? interview.catatan }, tx);
    await audit.log(tx, { entity: 'interviews', entityId: interviewId, action: 'attendance', newValue: { status }, userId: user.id });
  });
  return get(interview.applicationStudentId);
}

// Penerimaan (instruksi 7.1): baris kuota dikunci, kuota dicek, peserta dibuat, kuota ditandai terpenuhi bila penuh,
// lalu surat balasan dibuat dan dikirim. Semua di satu transaksi supaya dua penerimaan bersamaan tidak melebihi kuota.
export async function accept(id, body, user) {
  if (body.tanggalSelesai <= body.tanggalMasuk) throw invalid([{ field: 'tanggalSelesai', message: 'Tanggal selesai harus setelah tanggal masuk.' }]);
  const division = await references.findDivisionById(body.divisionId);
  if (!division?.isActive) throw invalid([{ field: 'divisionId', message: 'Pilih divisi yang aktif.' }]);
  if (body.workshopId) {
    const workshop = await references.findWorkshopById(body.workshopId);
    if (!workshop?.isActive || workshop.divisionId !== body.divisionId) throw invalid([{ field: 'workshopId', message: 'Pilih workshop aktif di divisi tersebut.' }]);
  }

  const result = await prisma.$transaction(async (tx) => {
    const applicant = await getOr404(id, tx);
    assertTransition(applicant.status, 'diterima');
    // Pengajuan yang masuk sebelum siswanya dikembalikan dari PKL lain tidak bisa diterima (2026-11-13).
    const [returned] = await participants.findBlockingReturns({ schoolId: applicant.application.school.id, students: [applicant], anySchoolEmail: true });
    if (returned) {
      const di = returned.company.namaSingkat ?? returned.company.nama;
      throw new AppError(`Siswa ini pernah dikembalikan dari PKL di ${di} dan tidak bisa diterima lagi. Tolak pengajuan ini.`, 409, 'PARTICIPATION_RETURNED');
    }
    // Peserta boleh diterima tanpa MOU aktif (keputusan klien 2026-11-11, mengganti keputusan 2026-11-02 di instruksi 7.2).
    // MOU tetap wajib dilengkapi setelah bergabung: email penerimaan memintanya dan Monitoring mendaftar instansinya.
    const mouAktif = await hasActiveMou(applicant.application.school.id, undefined, tx);
    const request = await repository.lockRequest(applicant.application.request.id, tx);
    // Pelamar yang didaftarkan HRD dengan kursi tambahan (2026-11-20) tetap bisa diterima di program yang sudah Terpenuhi;
    // kursinya dicadangkan, jadi pelamar lain tidak bisa memakainya selama pelamar itu masih diproses.
    const extraSeat = applicant.kursiTambahan === true;
    if (request.status !== 'dibuka' && !(extraSeat && request.status === 'terpenuhi')) throw new AppError('Program PKL ini sudah terpenuhi atau tidak dibuka.', 409, 'QUOTA_FULL');
    const filled = await participants.countByRequest(request.id, tx);
    const reserved = extraSeat ? 0 : await tx.applicationStudent.count({
      where: { kursiTambahan: true, status: { in: ['pengajuan_masuk', 'interview'] }, application: { requestId: request.id } },
    });
    if (filled + reserved >= request.jumlah) throw new AppError('Kuota sudah penuh.', 409, 'QUOTA_FULL');

    const { count } = await repository.updateStatusIf(id, ['interview'], { status: 'diterima' }, tx);
    if (!count) throw new AppError('Status calon peserta PKL baru saja berubah. Muat ulang halaman.', 409, 'INVALID_TRANSITION');
    await repository.supersedeScheduled(id, tx);
    const participant = await participants.create({
      kodePeserta: await nextDocumentNumber(tx, 'PKL'),
      applicationStudentId: id,
      requestId: request.id,
      nama: applicant.nama,
      schoolId: applicant.application.school.id,
      majorId: applicant.majorId,
      nisnNim: applicant.nisnNim,
      phone: applicant.phone,
      email: applicant.email,
      tanggalMasuk: body.tanggalMasuk,
      tanggalSelesai: body.tanggalSelesai,
      divisionId: body.divisionId,
      workshopId: body.workshopId ?? null,
      status: 'menunggu_data',
      createdBy: user.id,
    }, tx);
    await audit.log(tx, { entity: 'application_students', entityId: id, action: 'status', oldValue: { status: 'interview' }, newValue: { status: 'diterima' }, userId: user.id });
    await audit.log(tx, {
      entity: 'participants', entityId: participant.id, action: 'create',
      newValue: { kodePeserta: participant.kodePeserta, tanggalMasuk: body.tanggalMasuk, tanggalSelesai: body.tanggalSelesai, divisionId: body.divisionId, workshopId: body.workshopId ?? null },
      userId: user.id,
    });
    if (request.status === 'dibuka' && filled + 1 === request.jumlah) await markFulfilled(tx, request.id);

    const workshop = body.workshopId ? await references.findWorkshopById(body.workshopId) : null;
    const penempatan = [division.name, workshop?.name].filter(Boolean).join(', ');
    const periode = `${calendarDate(body.tanggalMasuk)} sampai ${calendarDate(body.tanggalSelesai)}`;
    const school = applicant.application.school;
    const letter = await letters.generate(tx, {
      type: 'balasan',
      data: {
        peserta: [{ nama: applicant.nama, jurusan: applicant.major.name }],
        mulai: letters.letterDate(body.tanggalMasuk), selesai: letters.letterDate(body.tanggalSelesai),
      },
      jurusan: applicant.major.name,
      schoolId: school.id,
      participantId: participant.id,
      applicationId: applicant.application.id,
      createdBy: user.id,
    });

    // Surat balasan ke pemohon dan siswa (instruksi bagian 9). Siswa mandiri adalah pemohon itu sendiri, jadi cukup satu email.
    const recipients = [...new Set([applicant.email, applicant.application.contactEmail])];
    const mandiri = applicant.application.source === 'siswa';
    const outbox = [];
    for (const recipient of recipients) {
      const forStudent = recipient === applicant.email;
      // Catatan MOU hanya untuk pihak yang bisa menindaklanjutinya: akun instansi, atau mahasiswa yang melamar sendiri.
      let catatanMou = '';
      if (!mouAktif && !forStudent) {
        catatanMou = `${school.name} belum memiliki MOU aktif dengan perusahaan. Peserta tetap diterima, tetapi MOU wajib dilengkapi: unggah MOU yang sudah ditandatangani di halaman Identitas instansi pada akun Anda, atau hubungi HRD.`;
      } else if (!mouAktif && mandiri) {
        const instansi = applicant.studentDetail?.kategori === 'siswa' ? 'sekolah' : 'kampus';
        catatanMou = `${school.name} belum memiliki MOU aktif dengan perusahaan. Anda tetap diterima, tetapi MOU wajib dilengkapi setelah Anda bergabung. HRD akan menghubungi ${instansi} Anda; sampaikan juga hal ini ke bagian kerja sama ${instansi}.`;
      }
      outbox.push(await notifications.enqueue(tx, {
        recipient,
        template: forStudent ? 'hasil-diterima' : 'surat-balasan',
        data: {
          name: forStudent ? applicant.nama : applicant.application.school.name,
          nama: applicant.nama, kodePeserta: participant.kodePeserta, penempatan, periode, nomorSurat: letter.nomor, sekolah: school.name, catatanMou,
          program: programOf(applicant), url: `${env.appBaseUrl}/pendaftaran/${applicant.application.id}`,
        },
        attachments: [letter.fileId],
        relatedType: 'letter',
        relatedId: letter.id,
        createdBy: user.id,
      }));
    }
    if (mandiri) outbox.push(...await notifyInstitutionOfAcceptance(tx, { applicant, participant, letter, penempatan, periode, mouAktif, user }));
    else {
      await notifyInstitutionAccounts(tx, applicant, `${applicant.nama} diterima PKL`,
        `Kode peserta ${participant.kodePeserta}, ${penempatan}, ${periode}. Surat balasan ${sentOrHeld('dikirim ke email kontak pengajuan', 'menyusul lewat email kontak pengajuan')} ${applicant.application.noRegistrasi}.`);
    }
    await letters.recordDeliveries(tx, letter.id, outbox);
    await sendDataLink(tx, participant, user.id);
    return { participant, letter };
  });
  return { ...(await get(id)), accepted: result };
}

// Hasil seleksi siswa yang didaftarkan instansi juga masuk lonceng akun instansi itu (2026-11-19), di samping email ke
// kontak pengajuan: email di formulir belum tentu milik akun yang dipakai masuk, jadi rekan lain ikut tahu. Pengirim
// pengajuan ikut walau akunnya masih menunggu persetujuan bergabung, karena ia tetap melihat kirimannya sendiri.
async function notifyInstitutionAccounts(tx, applicant, judul, isi) {
  const application = await tx.application.findUnique({ where: { id: applicant.application.id }, select: { submittedByUserId: true } });
  const accounts = await tx.user.findMany({
    where: { role: 'pemohon', isActive: true, schoolId: applicant.application.school.id, schoolVerifiedAt: { not: null } }, select: { id: true },
  });
  await inbox.notify(tx, {
    recipients: [...accounts, application?.submittedByUserId], jenis: 'hasil-seleksi-instansi', judul, isi,
    tautan: `/pendaftaran/${applicant.application.id}`, relatedType: 'application_student', relatedId: applicant.id,
  });
}

// Instansi pendaftar mandiri dikabari saat pelamar diterima (permintaan pengguna 2026-11-17: sekolah harus tahu
// siswanya PKL di mana, tetapi tidak dikabari saat baru mendaftar). Pesan dan surat balasan dikirim lewat WhatsApp ke
// telepon instansi yang diisi pelamar bila nomornya nomor HP, dan lewat email ke kontak instansi bila tercatat.
// Nomor kantor tidak punya WhatsApp; nomornya tampil di detail pelamar supaya HRD bisa menelepon sendiri.
async function notifyInstitutionOfAcceptance(tx, { applicant, participant, letter, penempatan, periode, mouAktif, user }) {
  const detail = applicant.studentDetail;
  const siswa = detail?.kategori === 'siswa';
  const school = await tx.school.findUnique({ where: { id: applicant.application.school.id }, select: { name: true, contactEmail: true } });
  const data = {
    name: school.name, nama: applicant.nama, kodePeserta: participant.kodePeserta, sekolah: school.name, penempatan, periode, nomorSurat: letter.nomor,
    program: programOf(applicant), pelamar: siswa ? 'siswa' : 'mahasiswa',
    guru: siswa && detail.guruPembimbing ? `Guru pembimbing yang dicantumkan: ${detail.guruPembimbing}.` : '',
    catatanMou: mouAktif ? '' : `${school.name} belum memiliki MOU aktif dengan perusahaan. Peserta tetap diterima, tetapi MOU perlu dilengkapi; HRD akan menghubungi pihak ${siswa ? 'sekolah' : 'kampus'}.`,
  };
  const message = { template: 'pendaftar-mandiri-diterima', data, attachments: [letter.fileId], relatedType: 'letter', relatedId: letter.id, createdBy: user.id };
  const sent = [];
  const whatsapp = env.whatsapp.baseUrl ? toWhatsappNumber(detail?.teleponInstansi) : null;
  if (whatsapp) sent.push(await notifications.enqueue(tx, { ...message, channel: 'whatsapp', recipient: whatsapp }));
  if (school.contactEmail && school.contactEmail !== applicant.email) sent.push(await notifications.enqueue(tx, { ...message, recipient: school.contactEmail }));
  return sent.filter(Boolean);
}

export async function reject(id, body, user) {
  await rejectOne(id, body, user);
  return get(id);
}

async function rejectOne(id, { alasan }, user) {
  await prisma.$transaction(async (tx) => {
    const applicant = await getOr404(id, tx);
    assertTransition(applicant.status, 'ditolak');
    const { count } = await repository.updateStatusIf(id, [applicant.status], { status: 'ditolak', rejectReason: alasan }, tx);
    if (!count) throw new AppError('Status calon peserta PKL baru saja berubah. Muat ulang halaman.', 409, 'INVALID_TRANSITION');
    await repository.supersedeScheduled(id, tx);
    await audit.log(tx, {
      entity: 'application_students', entityId: id, action: 'status', oldValue: { status: applicant.status }, newValue: { status: 'ditolak' }, reason: alasan, userId: user.id,
    });
    // Kursi tambahan dari HRD (2026-11-20) dikembalikan bila pelamarnya tidak jadi diterima, supaya kuota tetap sesuai.
    if (applicant.kursiTambahan) {
      const requestId = applicant.application.request.id;
      await tx.$queryRaw`SELECT id FROM placement_requests WHERE id = ${requestId} FOR UPDATE`;
      const { jumlah } = await tx.placementRequest.findUnique({ where: { id: requestId }, select: { jumlah: true } });
      await tx.placementRequest.update({ where: { id: requestId }, data: { jumlah: jumlah - 1 } });
      await audit.log(tx, {
        entity: 'placement_requests', entityId: requestId, action: 'kurangi_kuota', oldValue: { jumlah }, newValue: { jumlah: jumlah - 1 },
        reason: `Kuota dikembalikan karena pelamar ${applicant.noRegistrasiPeserta} tidak diterima.`, userId: user.id,
      });
    }
    // Siswa atau mahasiswa dan instansi pengajunya menerima pesan masing-masing, berisi penolakan dan alasannya saja
    // (permintaan klien 2026-11-12: tanpa ajakan mendaftar ke lowongan lain).
    const mandiri = applicant.application.source === 'siswa';
    const common = { nama: applicant.nama, noRegistrasiPeserta: applicant.noRegistrasiPeserta, penempatan: placementText(applicant.application.request), alasan };
    await notifications.enqueue(tx, {
      recipient: applicant.email,
      template: 'hasil-ditolak',
      data: {
        ...common, name: applicant.nama, program: programOf(applicant), jenisPengajuan: mandiri ? 'lamaran Anda' : 'pengajuan Anda',
      },
      relatedType: 'application_student',
      relatedId: id,
      createdBy: user.id,
    });
    if (!mandiri) await notifyInstitutionAccounts(tx, applicant, `${applicant.nama} tidak lolos seleksi`, `Pengajuan ${applicant.application.noRegistrasi}. Alasan: ${alasan}`);
    const contact = applicant.application.contactEmail;
    if (contact && contact !== applicant.email) {
      await notifications.enqueue(tx, {
        recipient: contact,
        template: 'hasil-ditolak-instansi',
        data: { ...common, name: applicant.application.school.name },
        relatedType: 'application_student',
        relatedId: id,
        createdBy: user.id,
      });
    }
  });
}

// Aksi massal dari Master List per kuota. Setiap pelamar diproses di transaksinya sendiri dengan aturan yang sama seperti
// aksi satuan; pelamar yang gagal (status sudah berubah, tidak ditemukan) dilaporkan tanpa membatalkan yang berhasil.
async function eachApplicant(ids, run) {
  const names = new Map((await repository.findNames(ids)).map((row) => [row.id, row.nama]));
  const berhasil = [];
  const gagal = [];
  for (const id of ids) {
    try {
      await run(id);
      berhasil.push(id);
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      gagal.push({ id, nama: names.get(id) ?? null, message: error.message });
    }
  }
  return { berhasil, gagal };
}

export async function bulkSchedule({ ids, ...body }, user) {
  assertFuture(body.scheduledAt);
  return eachApplicant(ids, (id) => scheduleOne(id, body, user, { onlyNew: true }));
}

export const bulkReject = ({ ids, alasan }, user) => eachApplicant(ids, (id) => rejectOne(id, { alasan }, user));
