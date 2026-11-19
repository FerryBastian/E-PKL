import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { fromDateString, toDateString, today } from '../../utils/dates.js';
import { createInTransaction, validateApplication } from '../applications/applications.service.js';
import * as audit from '../audit/audit.service.js';
import { certificateForStudent } from '../evaluations/evaluations.service.js';
import * as files from '../files/files.service.js';
import { resolveSchool } from '../institutions/institutions.service.js';
import { findBlockingReturnForStudent } from '../participants/participants.repository.js';
import { hasActiveMou } from '../schools/mou.service.js';
import { PENDING_APPLICANT, findPendingApplication, findRunningInternship, toPendingApplication } from '../users/users.repository.js';
import { runWithCompany } from '../../utils/company-context.js';

// Jalur mendaftar sendiri. Mahasiswa aktif sejak 2026-11-11 (CV, KTM, dan surat pengantar kampus). Sejak 2026-11-17 siswa
// SMK/SMA juga boleh, karena ada sekolah yang membebaskan siswanya mencari tempat PKL sendiri: isiannya ringkas (NISN,
// sekolah, jurusan, kelas, guru pembimbing, telepon sekolah) dan tanpa surat pengantar. Keduanya berperan `mahasiswa`;
// kategorinya ada di profil. MOU tetap antara perusahaan dan instansi, jadi lamaran dicatat sebagai pengajuan
// instansinya (source `siswa`). Penerimaan tidak mensyaratkan MOU aktif; MOU ditagih setelah peserta bergabung. Lamaran
// yang sudah diterima tampil di akun instansinya, dan instansi dikabari lewat telepon instansi (applicants.service).

const invalid = (details) => new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', details);
const fileSelect = { id: true, originalName: true, mime: true, size: true };

// Akun Google baru selalu dibuat sebagai pemohon. Sebelum mengisi identitas instansi, pemiliknya boleh memilih menjadi
// mahasiswa; setelah menautkan instansi atau mengirim pengajuan, jenis akun tidak bisa diganti sendiri.
export async function becomeStudent(user, jenis = 'mahasiswa') {
  const submitted = await prisma.application.count({ where: { submittedByUserId: user.id } });
  if (user.schoolId || user.pendingSchoolId || submitted) {
    throw new AppError('Akun ini sudah dipakai sebagai akun instansi. Hubungi HRD bila perlu diubah.', 409, 'INVALID_STATE');
  }
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { role: 'mahasiswa' } });
    await audit.log(tx, { entity: 'users', entityId: user.id, action: 'update', oldValue: { role: 'pemohon' }, newValue: { role: 'mahasiswa' }, userId: user.id });
  });
  // Kategori disimpan bersama profil; jenis yang dipilih di sini hanya membuka form profil yang sesuai.
  return { role: 'mahasiswa', kategori: jenis };
}

// Membatalkan pilihan jenis akun (permintaan pengguna 2026-11-17: salah pilih, mis. mau jadi instansi tetapi menekan
// Siswa). Hanya selama akun belum pernah mendaftar ke program PKL; profil yang sudah tersimpan ikut dihapus. Akun kembali
// menjadi pemohon tanpa instansi, jadi diarahkan lagi ke halaman Pilih jenis akun.
export async function cancelStudentAccount(user) {
  const applied = await runWithCompany(null, () => prisma.application.count({ where: { submittedByUserId: user.id } }));
  if (applied) {
    throw new AppError('Akun ini sudah pernah mendaftar ke program PKL, jadi jenis akunnya tidak bisa diganti sendiri. Hubungi HRD bila perlu diubah.', 409, 'INVALID_STATE');
  }
  await prisma.$transaction(async (tx) => {
    const profile = await tx.studentProfile.findUnique({ where: { userId: user.id }, select: { id: true, kategori: true } });
    if (profile) await tx.studentProfile.delete({ where: { id: profile.id } });
    await tx.user.update({ where: { id: user.id }, data: { role: 'pemohon' } });
    await audit.log(tx, {
      entity: 'users', entityId: user.id, action: 'update',
      oldValue: { role: 'mahasiswa', kategori: profile?.kategori ?? null }, newValue: { role: 'pemohon' }, userId: user.id,
    });
  });
  return { role: 'pemohon' };
}

const profileInclude = {
  user: { select: { name: true, email: true } },
  school: { select: { id: true, name: true, type: true, address: true, city: true, province: true, npsn: true, kampusId: true } },
  major: { select: { id: true, name: true } },
  cv: { select: fileSelect },
  ktm: { select: fileSelect },
  transkrip: { select: fileSelect },
};

function presentProfile(row) {
  if (!row) return null;
  const { user, ipk, aktifDinyatakanAt, ...rest } = row;
  return {
    ...rest, nama: user.name, email: user.email, ipk: ipk === null ? null : Number(ipk), aktifDinyatakanAt,
    // Lengkap = boleh melamar: telepon instansi terisi (wajib sejak 2026-11-17), dan untuk mahasiswa CV dan KTM sudah diunggah.
    lengkap: Boolean(row.teleponInstansi) && (row.kategori === 'siswa' || Boolean(row.cvFileId && row.ktmFileId)),
  };
}

export const getProfile = async (user) => presentProfile(await prisma.studentProfile.findUnique({ where: { userId: user.id }, include: profileInclude }));

// Berkas profil harus unggahan akun ini sendiri dengan kategori yang sesuai.
async function checkFile(fileId, category, user, field, message) {
  if (!fileId) return null;
  const file = await files.findActive(fileId);
  if (!file || file.uploadedBy !== user.id || file.category !== category) return { field, message };
  return null;
}

export async function saveProfile(user, body) {
  const siswa = body.kategori === 'siswa';
  const major = await prisma.major.findFirst({ where: { id: body.majorId, isActive: true } });
  const details = [
    !major && { field: 'majorId', message: siswa ? 'Pilih jurusan dari daftar.' : 'Pilih program studi dari daftar.' },
    ...(siswa ? [] : [
      await checkFile(body.cvFileId, 'cv', user, 'cvFileId', 'Unggah ulang CV.'),
      await checkFile(body.ktmFileId, 'ktm', user, 'ktmFileId', 'Unggah ulang KTM.'),
      await checkFile(body.transkripFileId, 'transkrip', user, 'transkripFileId', 'Unggah ulang transkrip.'),
    ]),
  ].filter(Boolean);
  if (details.length) throw invalid(details);
  // Kategori tidak bisa diganti setelah mendaftar ke program PKL, supaya lamaran lama tetap sesuai profilnya.
  const current = await prisma.studentProfile.findUnique({ where: { userId: user.id }, select: { kategori: true } });
  if (current && current.kategori !== body.kategori) {
    const applied = await runWithCompany(null, () => prisma.application.count({ where: { submittedByUserId: user.id, source: 'siswa' } }));
    if (applied) throw new AppError('Anda sudah pernah mendaftar ke program PKL, jadi jenis pendaftar tidak bisa diganti. Hubungi HRD bila perlu diubah.', 409, 'INVALID_STATE');
  }
  await prisma.$transaction(async (tx) => {
    const school = await resolveSchool(body.kampus, user, tx, { asContact: false });
    const data = {
      kategori: body.kategori, nim: body.nim, schoolId: school.id, majorId: major.id, phone: body.phone, teleponInstansi: body.teleponInstansi,
      // Isian khusus satu kategori dikosongkan untuk kategori lainnya.
      jenjang: siswa ? null : body.jenjang, semester: siswa ? null : body.semester, ipk: siswa ? null : body.ipk,
      kelas: siswa ? body.kelas : null, guruPembimbing: siswa ? body.guruPembimbing : null,
      cvFileId: siswa ? null : body.cvFileId ?? null, ktmFileId: siswa ? null : body.ktmFileId ?? null,
      transkripFileId: siswa ? null : body.transkripFileId ?? null, portofolioUrl: siswa ? null : body.portofolioUrl ?? null,
      aktifDinyatakanAt: new Date(),
    };
    const before = await tx.studentProfile.findUnique({ where: { userId: user.id } });
    const saved = await tx.studentProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });
    // Nama dan nomor HP akun ikut diperbarui: nama dipakai di surat, nomor dipakai notifikasi WhatsApp.
    const account = await tx.user.update({ where: { id: user.id }, data: { name: body.nama, phone: body.phone } });
    // Nama baru juga dipakai lamaran yang masih diseleksi (2026-11-11), supaya undangan interview dan hasil seleksi tidak
    // memakai nama akun Google yang belum diganti. Lamaran yang sudah diterima atau ditolak tidak diubah. Lamaran bisa
    // berada di perusahaan mana pun, jadi tanpa batas perusahaan aktif.
    await runWithCompany(null, async () => {
      const where = { source: 'siswa', submittedByUserId: user.id };
      await tx.applicationStudent.updateMany({
        where: { application: where, status: { in: ['pengajuan_masuk', 'interview'] } },
        data: { nama: account.name },
      });
      await tx.application.updateMany({ where: { ...where, students: { some: { status: { in: ['pengajuan_masuk', 'interview'] } } } }, data: { contactName: account.name } });
    });
    await audit.log(tx, {
      entity: 'student_profiles', entityId: saved.id, action: before ? 'update' : 'create',
      newValue: { kategori: data.kategori, nim: data.nim, schoolId: data.schoolId, majorId: data.majorId, jenjang: data.jenjang, semester: data.semester, kelas: data.kelas }, userId: user.id,
    });
  });
  return getProfile(user);
}

// Satu lamaran diproses dalam satu waktu (2026-11-11): lamaran baru ditolak selama ada yang Pengajuan Masuk atau Interview.
const LOCK_LAMARAN = 7301;
const pendingError = (pending) => new AppError(
  pending
    ? `Anda masih punya lamaran yang sedang diproses (${pending.noRegistrasi}, ${pending.penempatan}, ${pending.perusahaan}). Program PKL lain bisa dilamar jika lamaran itu tidak diterima.`
    : 'Anda masih punya lamaran yang sedang diproses. Program PKL lain bisa dilamar jika lamaran itu tidak diterima.',
  409, 'APPLICATION_PENDING',
);

// Mahasiswa yang pernah dikembalikan tidak bisa melamar lagi, akunnya tetap aktif untuk melihat riwayat (2026-11-13).
const returnedError = (row) => new AppError(
  `Magang Anda di ${row.company.namaSingkat ?? row.company.nama} diakhiri dengan status Dikembalikan, jadi Anda tidak bisa melamar program PKL lagi. Hubungi HRD bila ada pertanyaan.`,
  409, 'PARTICIPATION_RETURNED',
);

// Lamaran ke satu kuota. Mahasiswa: profil lengkap, surat pengantar kampus, jenis magang, dan periode yang diinginkan;
// kuota untuk mahasiswa atau semua. Siswa SMK/SMA: cukup profil (periode mengikuti kuota); kuota untuk SMK/SMA atau
// semua. Validasi kuota lainnya sama dengan pengajuan instansi.
export async function apply(user, body) {
  const profile = await prisma.studentProfile.findUnique({ where: { userId: user.id }, include: { user: { select: { name: true, email: true } } } });
  if (!profile) throw new AppError('Lengkapi profil Anda sebelum mendaftar.', 409, 'PROFILE_REQUIRED');
  const siswa = profile.kategori === 'siswa';
  if (!siswa && (!profile.cvFileId || !profile.ktmFileId)) {
    throw new AppError('Unggah CV dan KTM di profil Anda sebelum melamar.', 409, 'PROFILE_INCOMPLETE');
  }
  if (!profile.teleponInstansi) {
    throw new AppError(`Isi nomor telepon ${siswa ? 'sekolah' : 'kampus'} yang bisa dihubungi terkait PKL di profil Anda.`, 409, 'PROFILE_INCOMPLETE');
  }
  const running = await findRunningInternship(user.id);
  if (running) {
    const perusahaan = running.company.namaSingkat ?? running.company.nama;
    throw new AppError(`Anda sedang magang di ${perusahaan}. Program PKL lain bisa dilamar setelah magang Anda selesai.`, 409, 'INTERNSHIP_RUNNING');
  }
  const returned = await findBlockingReturnForStudent(user.id);
  if (returned) throw returnedError(returned);
  const pending = toPendingApplication(await findPendingApplication(user.id));
  if (pending) throw pendingError(pending);
  const details = siswa ? [] : [
    !body.suratPengantarFileId
      ? { field: 'suratPengantarFileId', message: 'Unggah surat pengantar dari kampus.' }
      : await checkFile(body.suratPengantarFileId, 'surat_pengajuan', user, 'suratPengantarFileId', 'Unggah surat pengantar dari kampus.'),
    !body.jenisMagang && { field: 'jenisMagang', message: 'Pilih jenis magang.' },
    !body.periodeMulai && { field: 'periodeMulai', message: 'Isi tanggal mulai.' },
    !body.periodeSelesai && { field: 'periodeSelesai', message: 'Isi tanggal selesai.' },
    body.periodeMulai && body.periodeSelesai && body.periodeSelesai < body.periodeMulai && { field: 'periodeSelesai', message: 'Tanggal selesai harus setelah tanggal mulai.' },
    body.periodeSelesai && body.periodeSelesai < today() && { field: 'periodeSelesai', message: 'Tanggal selesai tidak boleh sebelum hari ini.' },
  ].filter(Boolean);
  if (details.length) throw invalid(details);
  const student = { nama: profile.user.name, majorId: profile.majorId, nisnNim: profile.nim, email: profile.user.email, phone: profile.phone };
  let validated;
  try {
    validated = await validateApplication({ requestId: body.requestId, schoolId: profile.schoolId, students: [student], audience: siswa ? 'sekolah' : 'mahasiswa' });
  } catch (error) {
    // Galat per baris siswa diarahkan ke isian profil yang bersangkutan.
    if (error.details) {
      error.details = error.details.map((d) => ({ ...d, field: d.field.endsWith('majorId') ? 'majorId' : d.field.endsWith('nisnNim') ? 'requestId' : d.field }));
    }
    throw error;
  }
  const id = await createInTransaction({
    ...validated, source: 'siswa', user, contact: { name: profile.user.name, email: profile.user.email, phone: profile.phone },
    students: [student], suratFileId: siswa ? null : body.suratPengantarFileId,
    afterCreate: async (tx, application) => {
      // Dua lamaran yang dikirim bersamaan sama-sama lolos pemeriksaan di atas. Kunci per akun menahan lamaran kedua
      // sampai yang pertama selesai, lalu hitungan di bawah melihat lamaran pertama dan menolak yang kedua.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCK_LAMARAN}::int, ${user.id}::int)`;
      const open = await runWithCompany(null, () => tx.applicationStudent.count({
        where: { status: { in: PENDING_APPLICANT }, application: { submittedByUserId: user.id, source: 'siswa' } },
      }));
      if (open > 1) throw pendingError(toPendingApplication(await findPendingApplication(user.id)));
      // Siswa tidak memilih periode sendiri; periodenya mengikuti kuota.
      const periode = siswa ? { mulai: validated.quota.periodeMulai, selesai: validated.quota.periodeSelesai } : { mulai: body.periodeMulai, selesai: body.periodeSelesai };
      await tx.studentApplicationDetail.create({
        data: {
          applicationStudentId: application.students[0].id, kategori: profile.kategori, jenjang: profile.jenjang, semester: profile.semester, ipk: profile.ipk,
          kelas: profile.kelas, guruPembimbing: profile.guruPembimbing, teleponInstansi: profile.teleponInstansi,
          cvFileId: profile.cvFileId, ktmFileId: profile.ktmFileId, transkripFileId: profile.transkripFileId, portofolioUrl: profile.portofolioUrl,
          jenisMagang: siswa ? null : body.jenisMagang, periodeMulai: fromDateString(periode.mulai), periodeSelesai: fromDateString(periode.selesai),
          motivasi: body.motivasi ?? null,
        },
      });
    },
  });
  return (await listApplications(user)).find((item) => item.applicationId === id);
}

// Lamaran milik akun ini, terbaru dulu: kuota, status seleksi, jadwal interview, status peserta setelah diterima, dan
// sertifikat. Tanpa catatan internal HRD.
export async function listApplications(user) {
  const rows = await prisma.applicationStudent.findMany({
    where: { application: { submittedByUserId: user.id, source: 'siswa' } },
    orderBy: { id: 'desc' },
    include: {
      major: { select: { name: true } },
      application: {
        select: {
          id: true, noRegistrasi: true, submittedAt: true, schoolId: true, school: { select: { name: true } },
          company: { select: { nama: true, namaSingkat: true } },
          request: { select: { periodeMulai: true, periodeSelesai: true, division: { select: { name: true } }, workshop: { select: { name: true } } } },
        },
      },
      interviews: { where: { status: 'dijadwalkan' }, orderBy: { scheduledAt: 'desc' }, take: 1, select: { scheduledAt: true, zoomUrl: true } },
      participant: { select: { kodePeserta: true, status: true, tanggalMasuk: true, tanggalSelesai: true, evaluation: { select: { status: true } } } },
      studentDetail: { select: { kategori: true, jenisMagang: true, periodeMulai: true, periodeSelesai: true } },
    },
  });
  return Promise.all(rows.map(async (row) => {
    const { application: app } = row;
    return {
      // Pendaftar mandiri memakai nomor per orang (REG-…-01), sama dengan HRD dan email undangan (audit 2026-11-19).
      id: row.id, applicationId: app.id, noRegistrasi: row.noRegistrasiPeserta, noRegistrasiPengajuan: app.noRegistrasi, noRegistrasiPeserta: row.noRegistrasiPeserta, submittedAt: app.submittedAt,
      perusahaan: app.company.namaSingkat ?? app.company.nama, kampus: app.school.name, jurusan: row.major.name,
      penempatan: { division: app.request.division.name, workshop: app.request.workshop?.name ?? null },
      periodeKuota: { mulai: toDateString(app.request.periodeMulai), selesai: toDateString(app.request.periodeSelesai) },
      periodeDiinginkan: row.studentDetail && { mulai: toDateString(row.studentDetail.periodeMulai), selesai: toDateString(row.studentDetail.periodeSelesai) },
      jenisMagang: row.studentDetail?.jenisMagang ?? null,
      kategori: row.studentDetail?.kategori ?? 'mahasiswa',
      status: row.status,
      alasanDitolak: row.status === 'ditolak' ? row.rejectReason : null,
      interview: row.status === 'interview' ? row.interviews[0] ?? null : null,
      peserta: row.participant && {
        kodePeserta: row.participant.kodePeserta, status: row.participant.status,
        tanggalMasuk: toDateString(row.participant.tanggalMasuk), tanggalSelesai: toDateString(row.participant.tanggalSelesai),
      },
      sertifikatTersedia: row.participant?.evaluation?.status === 'siap_diunduh',
      // Kampus belum ber-MOU: lamaran tetap diproses dan bisa diterima; MOU ditagih setelah mahasiswa bergabung.
      mouKampusAktif: await hasActiveMou(app.schoolId),
    };
  }));
}

export async function certificate(user, applicationStudentId) {
  const own = await prisma.applicationStudent.count({ where: { id: applicationStudentId, application: { submittedByUserId: user.id, source: 'siswa' } } });
  const evaluation = own ? await certificateForStudent(applicationStudentId) : null;
  if (!evaluation) throw new AppError('Sertifikat belum tersedia.', 404, 'NOT_FOUND');
  return files.getGeneratedForDownload(evaluation.certificateFileId);
}
