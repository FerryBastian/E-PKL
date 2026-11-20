import argon2 from 'argon2';
import { prisma } from '../src/config/prisma.js';
import { currentCompanyId, runWithCompany } from '../src/utils/company-context.js';
import { addDays, fromDateString, today } from '../src/utils/dates.js';
import { generateToken, hashToken } from '../src/utils/tokens.js';
import * as applicants from '../src/modules/applications/applicants.service.js';
import * as applications from '../src/modules/applications/applications.service.js';
import * as authRepository from '../src/modules/auth/auth.repository.js';
import * as files from '../src/modules/files/files.service.js';
import * as institutions from '../src/modules/institutions/institutions.service.js';
import * as letters from '../src/modules/letters/letters.service.js';
import * as messages from '../src/modules/messages/messages.service.js';
import { renderLetterPdf } from '../src/modules/letters/letters.pdf.js';
import * as orientations from '../src/modules/orientations/orientations.service.js';
import * as extensions from '../src/modules/participants/extensions.service.js';
import { sendRoutineReminders, updateDailyStatuses } from '../src/modules/participants/participant-jobs.js';
import * as participants from '../src/modules/participants/participants.service.js';
import * as requests from '../src/modules/requests/requests.service.js';
import { sendMouExpiryReminders } from '../src/modules/schools/mou-reminders.js';
import * as mous from '../src/modules/schools/mou.service.js';
import * as proposals from '../src/modules/schools/mou-proposals.service.js';
import * as schools from '../src/modules/schools/schools.service.js';

// Data demo untuk melihat setiap halaman dalam keadaan berisi. Semua nama, email (.test), nomor HP, dan rekening fiktif.
// Data dibuat lewat service aplikasi supaya nomor dokumen, PDF surat, audit log, dan outbox terbentuk seperti aslinya;
// tanggal yang harus sudah lewat (periode kuota lama, interview, pembekalan) digeser langsung di database sesudahnya.

const T = today();
const day = (n) => addDays(T, n);
const at = (n, time) => `${day(n)}T${time}:00+07:00`;
const birthDate = (age) => addDays(`${Number(T.slice(0, 4)) - age}${T.slice(4)}`, -45);
const ZOOM = 'https://zoom.us/j/8123456701?pwd=demo';

const demoCompany = { name: 'Dokumen contoh E-PKL', address: 'Dibuat oleh seed demo, bukan dokumen asli.', city: 'Jakarta', signerName: '-', signerTitle: '-' };
const demoPdf = (perihal, isi) => renderLetterPdf({ company: demoCompany, nomor: 'CONTOH', tanggal: T, perihal, kepada: ['Arsip E-PKL'], paragraphs: [isi] });

async function upload(category, originalName, perihal, uploadedBy = null) {
  return files.store({ buffer: await demoPdf(perihal, `Berkas contoh untuk ${perihal.toLowerCase()}.`), originalName, category, uploadedBy });
}

// Akun HRD dan Divisi demo milik perusahaan yang sedang diisi (DTECH, lihat seedDemoData).
async function account(email, name, role, password, extra = {}) {
  const companyId = ['hrd', 'divisi'].includes(role) ? currentCompanyId() : null;
  return await prisma.user.findUnique({ where: { email } }) ?? prisma.user.create({
    // Akun instansi demo sudah disetujui bergabung ke instansinya, supaya Monitoring siswa, Chat HRD, dan MOU tampil saat
    // demo (audit 2026-11-19).
    data: {
      email, name, role, companyId, passwordHash: await argon2.hash(password), emailVerifiedAt: new Date(), approvedAt: new Date(),
      ...(role === 'pemohon' && extra.schoolId ? { schoolVerifiedAt: new Date() } : {}), ...extra,
    },
  });
}

// Satuan kerja demo memakai divisi dan workshop asli dari sheet PKL Berjalan DTECH (koreksi klien 2026-11-11, menggantikan
// divisi rekaan Produksi, Maintenance, Quality Control, dan Logistik). Dibuat bila belum ada (database tanpa impor sheet),
// tanpa deskripsi atau kegiatan karena isinya belum dari klien.
export const UNITS = {
  perakitan: ['Assembly', 'Workshop Bener'],
  pengecatan: ['Assembly', 'Workshop Noborejo'],
  mekanik: ['Integrator Electrical', 'Workshop Noborejo'],
  elektrik: ['Integrator Electrical', 'Workshop Noborejo'],
  inspeksi: ['Operator CNC', 'Workshop Noborejo'],
  gudang: ['Inventory & Logistic', 'Workshop Bener'],
};

// Tugas dan kompetensi contoh per divisi untuk detail lowongan (wajib saat kebutuhan diajukan sejak 2026-11-11).
// Isi contoh pengembangan, bukan uraian pekerjaan resmi perusahaan.
export const JOBDESK = {
  'Assembly': ['Membantu operator merakit komponen sesuai gambar kerja\nMemeriksa kelengkapan komponen sebelum dirakit\nMencatat hasil perakitan per shift', 'Membaca gambar kerja\nMemakai perkakas tangan dan alat ukur\nMenerapkan K3 di area perakitan'],
  'Integrator Electrical': ['Membantu teknisi memasang dan merapikan kabel panel\nMemeriksa sensor dan sambungan listrik\nMengisi lembar pemeriksaan harian', 'Membaca diagram kelistrikan\nMemakai multimeter\nMenerapkan K3 listrik'],
  'Operator CNC': ['Menyiapkan benda kerja dan alat potong\nMembantu operator menjalankan mesin CNC\nMengukur hasil potong dan mencatat hasilnya', 'Membaca gambar teknik\nMemakai jangka sorong dan mikrometer\nDasar pengoperasian mesin CNC'],
  'Inventory & Logistic': ['Mencatat barang masuk dan keluar\nMembantu stock opname bulanan\nMenata barang sesuai kode lokasi', 'Administrasi gudang\nMemakai aplikasi pencatatan stok\nMenyusun laporan stok sederhana'],
  'Operator CNC Muhasa': ['Membantu operator di lini produksi\nMemeriksa kualitas hasil produksi secara visual\nMenjaga kebersihan area kerja', 'Alur kerja lini produksi\nPemeriksaan kualitas dasar\nMenerapkan K3 dan 5R'],
  CDI: ['Membantu merakit modul CDI\nMenguji modul dengan alat uji\nMencatat hasil pengujian', 'Dasar elektronika daya\nMemakai alat uji modul\nMembaca skema rangkaian'],
  'AV Moto': ['Membantu pemeriksaan komponen sepeda motor\nMerakit komponen sesuai urutan kerja\nMencatat temuan pemeriksaan', 'Mengenal komponen sepeda motor\nMemakai perkakas bengkel\nMembaca urutan kerja perakitan'],
  Marketing: ['Mencatat pesanan dan stok etalase\nMembantu menyiapkan bahan promosi\nMembalas pertanyaan pelanggan bersama tim', 'Administrasi penjualan\nDasar pemasaran daring\nKomunikasi dengan pelanggan'],
};
const jobdesk = (division) => ({ tugas: JOBDESK[division]?.[0] ?? 'Membantu pekerjaan harian divisi bersama pembimbing.', kompetensi: JOBDESK[division]?.[1] ?? null });

async function references() {
  const companyId = currentCompanyId();
  const divisions = {};
  const workshops = {};
  for (const [unit, [divisionName, workshopName]] of Object.entries(UNITS)) {
    const division = divisions[divisionName] ?? await prisma.division.upsert({
      where: { companyId_name: { companyId, name: divisionName } }, update: {}, create: { name: divisionName },
    });
    divisions[divisionName] = division;
    workshops[unit] = await prisma.workshop.upsert({
      where: { divisionId_name: { divisionId: division.id, name: workshopName } }, update: {}, create: { divisionId: division.id, name: workshopName },
    });
  }
  for (const name of ['Teknik Otomasi Industri', 'Teknik Logistik']) await prisma.major.upsert({ where: { name }, update: {}, create: { name } });
  const majors = Object.fromEntries((await prisma.major.findMany()).map((m) => [m.name, m.id]));
  return { divisions, workshops, majors };
}

async function setupSchools(hrd, password) {
  await prisma.school.updateMany({
    where: { name: 'SMK Contoh', address: null },
    data: { address: 'Jl. Pendidikan No. 12, Bekasi', contactName: 'Drs. Sutrisno (Hubin)', contactPhone: '021-8890-1122' },
  });
  const contoh = await prisma.school.findFirst({ where: { name: 'SMK Contoh' } });
  const make = (name, type, address, contactName, contactEmail, contactPhone) => schools.create({ name, type, address, contactName, contactEmail, contactPhone }, hrd);
  const s = {
    contoh,
    sukamaju: await make('SMK Negeri 2 Sukamaju', 'smk', 'Jl. Raya Sukamaju No. 45, Karawang', 'Endang Kurnia, S.Pd.', 'hubin@smkn2sukamaju.test', '0267-440-112'),
    nusantara: await make('SMK Teknologi Nusantara', 'smk', 'Jl. Industri Selatan Blok C3, Cikarang', 'Rudi Hermawan', 'pkl@smkteknus.test', '021-8990-3344'),
    cendana: await make('Politeknik Manufaktur Cendana', 'politeknik', 'Jl. Kampus Cendana No. 1, Purwakarta', 'Dr. Ir. Lina Marlina', 'kerjasama@polmancendana.test', '0264-200-781'),
    harapan: await make('SMA Harapan Bangsa', 'sma', 'Jl. Melati No. 8, Bekasi', 'Hj. Siti Aminah', 'tu@smaharapan.test', '021-8800-5566'),
    sentosa: await make('Universitas Teknik Sentosa', 'universitas', 'Jl. Sentosa Raya No. 100, Bandung', 'Prof. Bambang Wijaya', 'kerjasama@uts.test', '022-250-9900'),
    binakarya: await make('SMK Bina Karya', 'smk', 'Jl. Kenanga No. 21, Bogor', 'Asep Suryana', 'admin@smkbinakarya.test', '0251-833-221'),
  };
  // Kota dan provinsi seperti hasil isian identitas instansi.
  const wilayah = [
    [s.contoh, 'Kota Bekasi'], [s.sukamaju, 'Kabupaten Karawang'], [s.nusantara, 'Kabupaten Bekasi'], [s.cendana, 'Kabupaten Purwakarta'],
    [s.harapan, 'Kota Bekasi'], [s.sentosa, 'Kota Bandung'], [s.binakarya, 'Kota Bogor'],
  ];
  for (const [school, city] of wilayah) await prisma.school.update({ where: { id: school.id }, data: { city, province: 'Jawa Barat' } });

  async function mou(school, nomor, mulai, berakhir, { validate = true, archive = null } = {}) {
    const file = await upload('mou', `MOU-${school.name.replaceAll(' ', '-')}.pdf`, `MOU ${school.name}`, hrd.id);
    const created = await mous.create(school.id, { nomor, tanggalMulai: mulai, tanggalBerakhir: berakhir, fileId: file.id }, hrd);
    if (validate) await mous.validate(created.id, hrd);
    if (archive) await mous.archive(created.id, archive, hrd);
  }
  await mou(s.contoh, 'MOU/HRD-PKL/014/2025', day(-220), day(510));
  await mou(s.sukamaju, 'MOU/HRD-PKL/021/2024', day(-700), day(25));
  await mou(s.nusantara, 'MOU/HRD-PKL/003/2025', day(-290), day(75));
  await mou(s.cendana, 'MOU/HRD-PKL/009/2025', day(-260), day(830));
  await mou(s.harapan, 'MOU/HRD-PKL/030/2021', day(-1500), day(-780), { archive: 'Diganti MOU periode berikutnya.' });
  await mou(s.harapan, 'MOU/HRD-PKL/011/2023', day(-750), day(-20));
  await mou(s.sentosa, 'MOU/HRD-PKL/018/2026', null, null, { validate: false });

  // Akun pemohon mewakili instansinya (guru hubin, bagian kerja sama); hanya instansi yang mendaftarkan PKL.
  await prisma.user.updateMany({ where: { email: 'sekolah@epkl.test', schoolId: null }, data: { schoolId: s.contoh.id } });
  await prisma.user.updateMany({ where: { email: 'sekolah@epkl.test', schoolVerifiedAt: null }, data: { schoolVerifiedAt: new Date() } });
  const users = {
    contoh: await prisma.user.findUnique({ where: { email: 'sekolah@epkl.test' } }),
    sukamaju: await account('hubin@smkn2sukamaju.test', 'Endang Kurnia', 'pemohon', password, { schoolId: s.sukamaju.id }),
    cendana: await account('kerjasama@polmancendana.test', 'Lina Marlina', 'pemohon', password, { schoolId: s.cendana.id }),
    nusantara: await account('pkl@smkteknus.test', 'Rudi Hermawan', 'pemohon', password, { schoolId: s.nusantara.id }),
  };
  // Instansi baru yang mendaftar sendiri lewat form identitas, belum punya MOU.
  const bhakti = await account('bkk@smkbhaktipersada.test', 'Wulan Sari', 'pemohon', password);
  if (!bhakti.schoolId) {
    await institutions.setMine(bhakti, {
      npsn: null, kampusId: null, name: 'SMK Bhakti Persada', type: 'smk', address: 'Jl. Diponegoro No. 17', city: 'Kota Salatiga', province: 'Jawa Tengah',
    });
  }
  users.bhakti = await prisma.user.findUnique({ where: { email: 'bkk@smkbhaktipersada.test' } });
  institutionUsers = Object.values(users);
  return { s, users };
}

async function setupProposals(s, hrd) {
  // Berkas proposal berkategori proposal_mou (assertMouFile di mou-proposals.service.js, audit keamanan 2026-11-13).
  const file = (school) => upload('proposal_mou', `Proposal-MOU-${school.name.replaceAll(' ', '-')}.pdf`, `Proposal MOU ${school.name}`, hrd.id);
  const step = (id, to, catatan, extra = {}) => proposals.transition(id, { to, catatan, ...extra }, hrd);

  await proposals.create({ schoolId: s.sukamaju.id, judul: 'Perpanjangan kerja sama PKL 2026–2029', catatan: 'MOU lama berakhir bulan depan.' }, hrd);

  const binakarya = await proposals.create({ schoolId: s.binakarya.id, judul: 'Kerja sama PKL jurusan TKR dan TKJ', fileId: (await file(s.binakarya)).id }, hrd);
  await step(binakarya.id, 'review_internal');
  await step(binakarya.id, 'dikirim', 'Dikirim lewat email ke bagian Hubin.');

  const sentosa = await proposals.create({ schoolId: s.sentosa.id, judul: 'Kerja sama magang mahasiswa Teknik Industri', fileId: (await file(s.sentosa)).id }, hrd);
  await step(sentosa.id, 'review_internal');
  await step(sentosa.id, 'dikirim');
  await step(sentosa.id, 'direspons', 'Kampus meminta durasi magang 6 bulan dan tambahan jurusan Teknik Otomasi Industri.');
  await step(sentosa.id, 'pembahasan', 'Rapat pembahasan dijadwalkan dengan bagian kerja sama kampus.');
  await proposals.addNote(sentosa.id, 'Legal meminta pasal kerahasiaan data ditambahkan sebelum finalisasi.', hrd);

  const harapan = await proposals.create({ schoolId: s.harapan.id, judul: 'Pembaruan MOU PKL 2026–2028', fileId: (await file(s.harapan)).id }, hrd);
  await step(harapan.id, 'review_internal');
  await step(harapan.id, 'dikirim');
  await step(harapan.id, 'direspons', 'Sekolah menyetujui draf tanpa perubahan.');
  await step(harapan.id, 'final');
  const signed = await upload('mou', 'MOU-final-SMA-Harapan-Bangsa.pdf', 'MOU final SMA Harapan Bangsa', hrd.id);
  await step(harapan.id, 'ditandatangani', 'Ditandatangani kedua pihak.', {
    mou: { nomor: 'MOU/HRD-PKL/027/2026', tanggalMulai: day(-5), tanggalBerakhir: day(725), fileId: signed.id },
  });
}

async function request(pic, hrd, { batas, catatanReview = null, ...body }, flow) {
  let r = await requests.create(body, pic);
  if (flow === 'draft') return r;
  r = await requests.submit(r.id, pic);
  if (flow === 'diajukan') return r;
  if (flow === 'perlu_revisi' || flow === 'ditolak') return requests.review(r.id, { keputusan: flow, catatan: catatanReview }, hrd);
  r = await requests.review(r.id, { keputusan: 'disetujui', catatan: catatanReview }, hrd);
  if (flow === 'disetujui') return r;
  return requests.publish(r.id, { batasPendaftaran: batas }, hrd);
}

// [PIC divisi, satuan kerja (UNITS), jumlah, jenis, jurusan, alasan, mulai, selesai, batas pendaftaran] dalam hari dari hari ini.
export const OPEN_QUOTAS = [
  ['maintenance', 'mekanik', 2, 'rutin', ['Teknik Mesin'], 'Pendamping teknisi perawatan mesin bubut dan frais.', 25, 205, 5],
  ['pengecatan', 'pengecatan', 3, 'tambahan', ['Teknik Kendaraan Ringan'], 'Lonjakan pesanan rangka bercat untuk bulan depan.', 21, 111, 12],
  ['logistik', 'gudang', 2, 'rutin', ['Teknik Logistik', 'Akuntansi'], 'Pencatatan barang masuk dan keluar serta rekonsiliasi stok bulanan.', 35, 215, 25],
  ['maintenance', 'elektrik', 2, 'rutin', ['Teknik Elektro', 'Teknik Otomasi Industri'], 'Pemeriksaan panel kontrol dan pemasangan sensor lini perakitan.', 30, 210, 18],
  ['qc', 'inspeksi', 2, 'rutin', ['Teknik Mesin', 'Teknik Elektro'], 'Pengujian sampel produk dan pencatatan hasil uji harian.', 40, 220, 30],
];

const student = (nama, majorId, nisnNim, email, phone) => ({ nama, majorId, nisnNim, email, phone });

async function applyBySchool(schoolUser, quota, contact, students) {
  const surat = await upload('surat_pengajuan', 'Surat-pengajuan-PKL.pdf', 'Surat pengajuan PKL', schoolUser.id);
  const app = await applications.createBySchool({ requestId: quota.id, ...contact, suratFileId: surat.id, students }, schoolUser);
  return Object.fromEntries(app.students.map((x) => [x.nama, x]));
}

// Satu siswa didaftarkan oleh akun instansinya (jalur mandiri sudah tidak ada).
let institutionUsers = [];
async function applyAsStudent(quota, schoolId, data) {
  const user = institutionUsers.find((u) => u.schoolId === schoolId);
  const contact = { contactName: user.name, contactEmail: user.email, contactPhone: '0812-0000-1234' };
  return (await applyBySchool(user, quota, contact, [data]))[data.nama];
}

async function latestInterview(applicantId) {
  return prisma.interview.findFirst({ where: { applicationStudentId: applicantId }, orderBy: { id: 'desc' } });
}

// Interview dijadwalkan besok (service menolak jadwal lampau), lalu dipindah ke tanggal sebenarnya.
async function interviewDone(applicantId, hrd, kehadiran, onDay) {
  await applicants.scheduleInterview(applicantId, { scheduledAt: at(1, '09:00'), zoomUrl: ZOOM }, hrd);
  const interview = await latestInterview(applicantId);
  await applicants.recordAttendance(interview.id, { status: kehadiran }, hrd);
  if (onDay !== undefined) await prisma.interview.update({ where: { id: interview.id }, data: { scheduledAt: new Date(at(onDay, '09:00')) } });
}

async function accept(applicantId, hrd, placement, masuk, selesai, interviewDay) {
  await interviewDone(applicantId, hrd, 'hadir', interviewDay);
  await applicants.accept(applicantId, { divisionId: placement.division.id, workshopId: placement.workshop?.id ?? null, tanggalMasuk: masuk, tanggalSelesai: selesai }, hrd);
  return prisma.participant.findUnique({ where: { applicationStudentId: applicantId } });
}

async function formLink(participantId) {
  const token = generateToken();
  await authRepository.expireUnusedSecureTokens('participant', participantId, 'data_diri');
  await authRepository.createSecureToken({
    tokenHash: hashToken(token), purpose: 'data_diri', subjectType: 'participant', subjectId: participantId, expiresAt: new Date(Date.now() + 14 * 86400000),
  });
  return token;
}

// Surat pernyataan bermaterai wajib sejak 2026-11-10, jadi selalu ikut diunggah dan diverifikasi bersama dokumen lain;
// tanpa itu peserta demo tidak bisa ditandai Data Lengkap.
const withStatement = (documents) => [...new Set([...documents, 'surat_pernyataan'])];

async function fillForm(participant, profile, documents = ['kartu_pelajar', 'kk']) {
  const uploads = {};
  for (const type of withStatement(documents)) {
    uploads[type] = { buffer: await demoPdf(`Dokumen ${type}`, `Contoh dokumen ${type} milik ${participant.nama}.`), originalname: `${type}-${participant.kodePeserta}.pdf` };
  }
  await participants.submitForm(await formLink(participant.id), {
    tempatLahir: profile.tempat, tanggalLahir: birthDate(profile.umur), alamat: profile.alamat, phone: participant.phone,
    phoneWali: profile.wali ?? '', bankName: profile.bank, noRekening: profile.rekening,
    namaPemilikRekening: profile.pemilik ?? participant.nama, hubunganPemilik: profile.pemilik ? 'orang_tua' : 'sendiri', persetujuanWali: profile.umur < 18,
  }, uploads);
}

async function completeData(participant, hrd, documents = ['kartu_pelajar', 'kk']) {
  for (const type of withStatement(documents)) await participants.verifyDocument(participant.id, type, { status: 'terverifikasi' }, hrd);
}

// Sesi dibuat bertanggal hari ini karena undangan hanya untuk sesi yang belum lewat, lalu digeser ke tanggalnya.
async function orientation(hrd, onDay, waktu, attendees) {
  const session = await orientations.create({
    tanggal: T, waktu, lokasi: 'Ruang Pembekalan HRD, Gedung A lantai 2', kontakNama: 'Maya Lestari (HRD)', kontakNomor: '0812-3456-7801',
    catatan: 'Bawa kartu pelajar/KTM dan HP yang sudah terpasang aplikasi DBIS.',
  }, hrd);
  await orientations.invite(session.id, attendees.map((a) => a.participant.id), hrd);
  const items = attendees.filter((a) => a.kehadiran).map((a) => ({ participantId: a.participant.id, kehadiran: a.kehadiran }));
  if (items.length) await orientations.recordAttendance(session.id, items, hrd);
  if (onDay !== 0) await prisma.orientationSession.update({ where: { id: session.id }, data: { tanggal: fromDateString(day(onDay)) } });
}

async function backdateQuota(quota, masuk, selesai) {
  const opened = new Date(`${addDays(masuk, -40)}T09:00:00+07:00`);
  await prisma.placementRequest.update({
    where: { id: quota.id },
    data: {
      periodeMulai: fromDateString(masuk), periodeSelesai: fromDateString(selesai), batasPendaftaran: fromDateString(addDays(masuk, -21)),
      createdAt: new Date(opened.getTime() - 7 * 86400000), submittedAt: new Date(opened.getTime() - 6 * 86400000),
      reviewedAt: new Date(opened.getTime() - 2 * 86400000), publishedAt: opened,
    },
  });
  await prisma.application.updateMany({ where: { requestId: quota.id }, data: { submittedAt: new Date(opened.getTime() + 5 * 86400000) } });
}

const profiles = {
  raka: { umur: 16, tempat: 'Bekasi', alamat: 'Perum Griya Asri Blok D2 No. 7, Bekasi', bank: 'Bank Rakyat Indonesia (BRI)', rekening: '034501009876503', pemilik: 'Suryadi Pratama', wali: '0813-1100-2233' },
  nabila: { umur: 18, tempat: 'Bekasi', alamat: 'Jl. Cempaka Putih No. 3, Bekasi', bank: 'Bank Central Asia (BCA)', rekening: '7410332190' },
  dimas: { umur: 17, tempat: 'Jakarta', alamat: 'Jl. Kemuning II No. 15, Bekasi', bank: 'Bank Mandiri', rekening: '1560012345678', pemilik: 'Wartini', wali: '0812-9090-1212' },
  salsabila: { umur: 20, tempat: 'Purwakarta', alamat: 'Kp. Ciseureuh RT 02/05, Purwakarta', bank: 'Bank Negara Indonesia (BNI)', rekening: '0987123456' },
  fajar: { umur: 18, tempat: 'Karawang', alamat: 'Dusun Krajan RT 01/03, Karawang', bank: 'Bank BJB', rekening: '0112233445566' },
  intan: { umur: 18, tempat: 'Karawang', alamat: 'Perum Bumi Teluk Jambe Blok F No. 9, Karawang', bank: 'Bank Syariah Indonesia (BSI)', rekening: '7123456789' },
  galih: { umur: 19, tempat: 'Karawang', alamat: 'Jl. Tuparev No. 77, Karawang', bank: 'Bank Rakyat Indonesia (BRI)', rekening: '012301004455509' },
  hendra: { umur: 21, tempat: 'Subang', alamat: 'Jl. Otista No. 40, Subang', bank: 'Bank Mandiri', rekening: '1320098765432' },
  laras: { umur: 18, tempat: 'Bekasi', alamat: 'Jl. Teuku Umar No. 5, Cikarang', bank: 'Bank Central Asia (BCA)', rekening: '5210098877' },
  arif: { umur: 17, tempat: 'Karawang', alamat: 'Jl. Kertabumi No. 21, Karawang', bank: 'Bank BJB', rekening: '0199988877766', pemilik: 'Sumarni', wali: '0812-4545-6767' },
  wahyu: { umur: 18, tempat: 'Cikarang', alamat: 'Perum Lippo Cikarang Blok K No. 2', bank: 'Bank CIMB Niaga', rekening: '800123456700' },
  nadia: { umur: 20, tempat: 'Purwakarta', alamat: 'Jl. Veteran No. 12, Purwakarta', bank: 'Bank Negara Indonesia (BNI)', rekening: '0456789123' },
  mega: { umur: 19, tempat: 'Bogor', alamat: 'Jl. Pajajaran No. 88, Bogor', bank: 'Bank Mandiri', rekening: '1330044556677' },
  andre: { umur: 19, tempat: 'Bogor', alamat: 'Jl. Sukasari III No. 4, Bogor', bank: 'Bank Danamon', rekening: '003612345678' },
};

// Seed memakai klien Prisma sendiri; klien aplikasi yang dipakai service di sini ditutup terpisah.
// Data demo diisi per perusahaan: semua query lewat prisma aplikasi tersaring dan terisi perusahaan yang sedang diisi.
export async function seedDemoData(password) {
  try {
    const companyId = async (kode) => (await prisma.company.findUnique({ where: { kode }, select: { id: true } })).id;
    await runWithCompany(await companyId('dtech'), () => run(password));
    await runWithCompany(await companyId('bmi'), () => runBmi(password));
  } finally {
    await prisma.$disconnect();
  }
}

// Chat instansi dengan HRD: SMK Contoh sudah dibalas HRD, SMK Negeri 2 Sukamaju menunggu balasan (antrean beranda HRD).
async function setupMessages(schoolUsers, hrd) {
  const contoh = await messages.send('Selamat pagi, Bapak/Ibu HRD. Raka Aditya Pratama ada ujian praktik di sekolah Kamis dan Jumat minggu depan. Apakah boleh izin dua hari?', schoolUsers.contoh);
  await messages.send('Surat dari sekolah sudah kami siapkan.', schoolUsers.contoh);
  await messages.reply(contoh.id, 'Boleh. Izin kami catat sebagai kegiatan sekolah. Mohon Raka tetap mengajukan izin lewat DBIS dan melampirkan suratnya.', hrd);
  await messages.send('Baik, terima kasih.', schoolUsers.contoh);
  // Chat yang dibuka HRD langsung ditangani (tombol Tandai ditangani sudah diganti, 2026-11-13).
  await messages.get(contoh.id, hrd);

  await messages.send('MOU kami berakhir dalam dua bulan. Kapan kami bisa bertemu untuk membahas perpanjangannya?', schoolUsers.sukamaju);
}

async function run(password) {
  if (await prisma.placementRequest.count()) {
    console.log('Data demo dilewati: database sudah berisi pengajuan kebutuhan.');
    return;
  }
  const hrd = await prisma.user.findUnique({ where: { email: 'hrd@epkl.test' } });
  const produksi = await prisma.user.findUnique({ where: { email: 'divisi@epkl.test' } });
  if (!hrd || !produksi) throw new Error('Data demo butuh akun hrd@epkl.test dan divisi@epkl.test (isi SEED_DEV_PASSWORD).');

  const { divisions: D, workshops: W, majors: M } = await references();
  // Satu penempatan (divisi dan workshop) hanya punya satu PIC (keputusan pengguna 2026-11-14): tiap akun di bawah memegang
  // satu workshop sejak dibuat, dan kebutuhan hanya diajukan oleh PIC workshop yang bersangkutan. `divisi@epkl.test`
  // (seed.js) memegang Assembly, Workshop Bener, jadi Workshop Noborejo di divisi itu punya PIC sendiri.
  const maintenance = await account('maintenance@epkl.test', 'Bagus Wirawan', 'divisi', password, { divisionId: D['Integrator Electrical'].id, workshopId: W.mekanik.id });
  const qc = await account('qc@epkl.test', 'Ratna Sari Dewi', 'divisi', password, { divisionId: D['Operator CNC'].id, workshopId: W.inspeksi.id });
  const logistik = await account('logistik@epkl.test', 'Yudi Hartono', 'divisi', password, { divisionId: D['Inventory & Logistic'].id, workshopId: W.gudang.id });
  const pengecatan = await account('pengecatan@epkl.test', 'Akun Divisi Pengecatan Contoh', 'divisi', password, { divisionId: D['Assembly'].id, workshopId: W.pengecatan.id });
  // Akun lama yang sudah ada tanpa workshop (database yang di-seed sebelum aturan ini) diisi workshopnya.
  const picWorkshops = { 'maintenance@epkl.test': 'mekanik', 'qc@epkl.test': 'inspeksi', 'logistik@epkl.test': 'gudang', 'pengecatan@epkl.test': 'pengecatan' };
  for (const [email, workshop] of Object.entries(picWorkshops)) {
    await prisma.user.updateMany({ where: { email, workshopId: null }, data: { workshopId: W[workshop].id } });
  }

  // Kontak HRD per perusahaan (2026-11-16): kontak contoh DTECH dan BMI dibedakan supaya terlihat siapa yang dihubungi.
  const demoContacts = { dtech: { email: 'hrd@epkl.test', phone: '021-5550-1234' }, bmi: { email: 'hrd-bmi@epkl.test', phone: '021-5550-5678' } };
  for (const [kode, value] of Object.entries(demoContacts)) {
    const company = await prisma.company.findUnique({ where: { kode }, select: { id: true } });
    if (!company) continue;
    const contact = await prisma.setting.findFirst({ where: { key: 'hrd_contact', companyId: company.id } });
    if (contact?.value?.email) continue;
    if (contact) await prisma.setting.update({ where: { id: contact.id }, data: { value } });
    else await prisma.setting.create({ data: { key: 'hrd_contact', companyId: company.id, value } });
  }

  const { s, users: schoolUsers } = await setupSchools(hrd, password);
  await setupProposals(s, hrd);

  const place = (unit) => ({ division: D[UNITS[unit][0]], workshop: W[unit] });
  const syarat = 'Siswa kelas XI/XII atau mahasiswa semester 5 ke atas. Sehat jasmani, bersedia mengikuti shift pagi atau siang.';
  const base = (unit, jumlah, jenis, majorIds, alasan, mulai = day(30), selesai = day(210), batas = day(20)) => ({
    workshopId: W[unit].id, jumlah, jenis, periodeMulai: mulai, periodeSelesai: selesai, alasan, persyaratan: syarat, majorIds, batas,
    ...jobdesk(UNITS[unit][0]),
  });

  // Kuota yang pesertanya sudah berjalan atau selesai: dibuka dulu, lalu periodenya digeser ke belakang.
  const qMaint = await request(maintenance, hrd, base('elektrik', 3, 'rutin', [M['Teknik Elektro'], M['Teknik Otomasi Industri']], 'Pengganti peserta periode lalu untuk perawatan panel listrik lini 2.', day(1), day(180), day(1)), 'dibuka');
  const qProd = await request(produksi, hrd, base('perakitan', 4, 'rutin', [M['Teknik Mesin'], M['Teknik Kendaraan Ringan']], 'Penambahan operator bantu perakitan rangka.', day(1), day(180), day(1)), 'dibuka');
  const qQcOld = await request(qc, hrd, base('inspeksi', 2, 'rutin', [M['Teknik Mesin'], M['Teknik Elektro']], 'Pendamping inspektor pengecekan dimensi.', day(1), day(180), day(1)), 'dibuka');
  const qLog = await request(logistik, hrd, base('gudang', 2, 'tambahan', [M['Teknik Logistik'], M.Akuntansi], 'Stock opname akhir tahun dan penataan ulang gudang suku cadang.', day(5), day(95), day(3)), 'dibuka');

  // Kuota yang sedang menerima pendaftaran dan pengajuan di tiap tahap review.
  const qOpen = await request(produksi, hrd, base('perakitan', 4, 'rutin', [M['Teknik Mesin'], M['Teknik Kendaraan Ringan']], 'Peserta periode berjalan selesai akhir bulan depan; dibutuhkan pengganti.'), 'dibuka');
  const qQc = await request(qc, hrd, base('inspeksi', 3, 'tambahan', [M['Teknik Mesin'], M['Teknik Otomasi Industri'], M['Teknik Elektro']], 'Audit pelanggan bulan depan, butuh tambahan pendamping inspeksi.', day(14), day(104), day(10)), 'dibuka');
  // Lowongan dibuka tambahan tanpa pelamar, supaya portal publik punya contoh daftar yang lebih panjang
  // dan batas pendaftaran yang beragam (ada yang segera ditutup).
  for (const [pic, workshop, jumlah, jenis, majors, alasan, mulai, selesai, batas] of OPEN_QUOTAS) {
    await request({ maintenance, pengecatan, qc, logistik }[pic], hrd, base(workshop, jumlah, jenis, majors.map((m) => M[m]), alasan, day(mulai), day(selesai), day(batas)), 'dibuka');
  }
  await request(maintenance, hrd, { ...base('mekanik', 2, 'rutin', [M['Teknik Mesin']], 'Pemeliharaan preventif mesin press.', day(45), day(225)), catatanReview: 'Kuota disetujui sesuai jumlah pengajuan.' }, 'disetujui');
  await request(pengecatan, hrd, base('pengecatan', 2, 'rutin', [M['Teknik Kendaraan Ringan']], 'Bantuan persiapan permukaan sebelum pengecatan.', day(40), day(220)), 'diajukan');
  await request(maintenance, hrd, { ...base('mekanik', 5, 'tambahan', [M['Teknik Mesin'], M['Teknik Elektro']], 'Overhaul tahunan.', day(35), day(95)), catatanReview: 'Jumlah 5 orang terlalu banyak untuk satu pembimbing. Kurangi menjadi 3 atau tambahkan pembimbing kedua.' }, 'perlu_revisi');
  await request(qc, hrd, { ...base('inspeksi', 4, 'tambahan', [M['Teknik Mesin']], 'Pengecekan ulang stok lama.', day(30), day(90)), catatanReview: 'Tidak dapat menerima ajuan karena melebihi kuota bulanan.' }, 'ditolak');
  await request(produksi, hrd, base('perakitan', 2, 'tambahan', [M['Teknik Mesin']], 'Persiapan lini produk baru.', day(60), day(150)), 'draft');

  const contoh = { contactName: 'Drs. Sutrisno', contactEmail: 'sekolah@epkl.test', contactPhone: '0812-1100-3344' };
  const sukamaju = { contactName: 'Endang Kurnia', contactEmail: 'hubin@smkn2sukamaju.test', contactPhone: '0812-2200-5566' };
  const cendana = { contactName: 'Lina Marlina', contactEmail: 'kerjasama@polmancendana.test', contactPhone: '0812-3300-7788' };

  // Kuota Operator CNC lama: dua peserta sudah selesai.
  const oldQcStart = day(-220), oldQcEnd = day(-35);
  const applicantHendra = (await applyBySchool(schoolUsers.cendana, qQcOld, cendana, [student('Hendra Gunawan', M['Teknik Mesin'], '2203110045', 'hendra.gunawan@mhs.test', '0857-1234-0001')]))['Hendra Gunawan'];
  const applicantLaras = await applyAsStudent(qQcOld, s.nusantara.id, student('Laras Wulandari', M['Teknik Elektro'], '0061234567', 'laras.wulandari@siswa.test', '0857-1234-0002'));
  const hendra = await accept(applicantHendra.id, hrd, place('inspeksi'), oldQcStart, oldQcEnd, -235);
  const laras = await accept(applicantLaras.id, hrd, place('inspeksi'), oldQcStart, oldQcEnd, -235);

  // Kuota Integrator Electrical: tiga peserta aktif, satu selesai dalam 10 hari (pengingat H-14 dan perpanjangan).
  const maintStart = day(-75);
  const mApp = await applyBySchool(schoolUsers.sukamaju, qMaint, sukamaju, [
    student('Fajar Nugroho', M['Teknik Elektro'], '0059876001', 'fajar.nugroho@siswa.test', '0857-2222-1001'),
    student('Intan Permatasari', M['Teknik Elektro'], '0059876002', 'intan.permatasari@siswa.test', '0857-2222-1002'),
    student('Galih Prakoso', M['Teknik Otomasi Industri'], '0059876003', 'galih.prakoso@siswa.test', '0857-2222-1003'),
  ]);
  const fajar = await accept(mApp['Fajar Nugroho'].id, hrd, place('elektrik'), maintStart, day(10), -90);
  const intan = await accept(mApp['Intan Permatasari'].id, hrd, place('elektrik'), maintStart, day(40), -90);
  const galih = await accept(mApp['Galih Prakoso'].id, hrd, place('elektrik'), maintStart, day(20), -90);

  // Kuota Assembly: dua aktif, satu mengundurkan diri, satu dikembalikan ke kampus.
  const prodStart = day(-40), prodEnd = day(140);
  const pApp = await applyBySchool(schoolUsers.contoh, qProd, contoh, [
    student('Raka Aditya Pratama', M['Teknik Mesin'], '0081122001', 'raka.pratama@siswa.test', '0857-3333-2001'),
    student('Nabila Putri Lestari', M['Teknik Kendaraan Ringan'], '0081122002', 'nabila.lestari@siswa.test', '0857-3333-2002'),
    student('Dimas Arya Saputra', M['Teknik Mesin'], '0081122003', 'dimas.saputra@siswa.test', '0857-3333-2003'),
  ]);
  const applicantSalsabila = (await applyBySchool(schoolUsers.cendana, qProd, cendana, [student('Salsabila Rahmawati', M['Teknik Mesin'], '2203110077', 'salsabila.r@mhs.test', '0857-3333-2004')]))['Salsabila Rahmawati'];
  const raka = await accept(pApp['Raka Aditya Pratama'].id, hrd, place('perakitan'), prodStart, prodEnd, -55);
  const nabila = await accept(pApp['Nabila Putri Lestari'].id, hrd, place('perakitan'), prodStart, prodEnd, -55);
  const dimas = await accept(pApp['Dimas Arya Saputra'].id, hrd, place('perakitan'), prodStart, prodEnd, -55);
  const salsabila = await accept(applicantSalsabila.id, hrd, place('perakitan'), prodStart, prodEnd, -55);

  // Kuota Inventory & Logistic: keduanya Data Lengkap; satu hadir pembekalan (Siap Mulai), satu tidak hadir.
  const lApp = await applyBySchool(schoolUsers.contoh, qLog, contoh, [
    student('Mega Oktaviani', M.Akuntansi, '0081122010', 'mega.oktaviani@siswa.test', '0857-4444-3001'),
    student('Andre Kurniawan', M['Teknik Logistik'], '0081122011', 'andre.kurniawan@siswa.test', '0857-4444-3002'),
  ]);
  const mega = await accept(lApp['Mega Oktaviani'].id, hrd, place('gudang'), day(5), day(95), -12);
  const andre = await accept(lApp['Andre Kurniawan'].id, hrd, place('gudang'), day(5), day(95), -12);

  for (const [p, key, docs] of [
    [hendra, 'hendra', ['kartu_pelajar', 'kk', 'ktp']], [laras, 'laras'], [fajar, 'fajar', ['kartu_pelajar', 'kk', 'ktp', 'bpjs_tk']], [intan, 'intan'], [galih, 'galih', ['kartu_pelajar', 'kk', 'ktp']],
    [raka, 'raka'], [nabila, 'nabila', ['kartu_pelajar', 'kk', 'ktp']], [dimas, 'dimas'], [salsabila, 'salsabila', ['kartu_pelajar', 'kk', 'ktp']], [mega, 'mega', ['kartu_pelajar', 'kk', 'ktp']], [andre, 'andre'],
  ]) {
    await fillForm(p, profiles[key], docs);
    await completeData(p, hrd, docs);
  }

  await orientation(hrd, -225, '08:30', [{ participant: hendra, kehadiran: 'hadir' }, { participant: laras, kehadiran: 'hadir' }]);
  await orientation(hrd, -80, '08:30', [fajar, intan, galih].map((participant) => ({ participant, kehadiran: 'hadir' })));
  await orientation(hrd, -45, '13:00', [raka, nabila, dimas, salsabila].map((participant) => ({ participant, kehadiran: 'hadir' })));
  await orientation(hrd, -3, '08:30', [{ participant: mega, kehadiran: 'hadir' }, { participant: andre, kehadiran: 'tidak_hadir' }]);

  for (const [quota, masuk, selesai] of [[qQcOld, oldQcStart, oldQcEnd], [qMaint, maintStart, day(40)], [qProd, prodStart, prodEnd], [qLog, day(5), day(95)]]) {
    await backdateQuota(quota, masuk, selesai);
  }

  // Kuota yang sedang dibuka: pelamar di semua tahap seleksi.
  const oApp = await applyBySchool(schoolUsers.contoh, qOpen, contoh, [
    student('Bima Satria Wicaksono', M['Teknik Mesin'], '0081122020', 'bima.wicaksono@siswa.test', '0857-5555-4001'),
    student('Citra Ayuningtyas', M['Teknik Kendaraan Ringan'], '0081122021', 'citra.ayu@siswa.test', '0857-5555-4002'),
    student('Yoga Mahendra', M['Teknik Mesin'], '0081122022', 'yoga.mahendra@siswa.test', '0857-5555-4003'),
    student('Putri Anggraini', M['Teknik Kendaraan Ringan'], '0081122023', 'putri.anggraini@siswa.test', '0857-5555-4004'),
  ]);
  const sApp = await applyBySchool(schoolUsers.sukamaju, qOpen, sukamaju, [
    student('Rizky Maulana', M['Teknik Mesin'], '0059876010', 'rizky.maulana@siswa.test', '0857-6666-5001'),
    student('Dewi Safitri', M['Teknik Kendaraan Ringan'], '0059876011', 'dewi.safitri@siswa.test', '0857-6666-5002'),
    student('Arif Setiawan', M['Teknik Mesin'], '0059876012', 'arif.setiawan@siswa.test', '0857-6666-5003'),
  ]);
  const keisha = await applyAsStudent(qOpen, s.cendana.id, student('Keisha Amelia', M['Teknik Mesin'], '2203110101', 'keisha.amelia@mhs.test', '0857-7777-6001'));
  // Instansi tanpa MOU: pengajuan tetap masuk; HRD harus menyelesaikan MOU sebelum menerima pesertanya.
  const bApp = await applyBySchool(schoolUsers.bhakti, qOpen, { contactName: 'Wulan Sari', contactEmail: 'bkk@smkbhaktipersada.test', contactPhone: '0298-321-456' }, [
    student('Galang Pratama', M['Teknik Mesin'], '0091234501', 'galang.pratama@siswa.test', '0857-9999-8001'),
    student('Sinta Lestari', M['Teknik Kendaraan Ringan'], '0091234502', 'sinta.lestari@siswa.test', '0857-9999-8002'),
  ]);
  await applicants.scheduleInterview(bApp['Galang Pratama'].id, { scheduledAt: at(3, '09:00'), zoomUrl: ZOOM }, hrd);

  const bima = await accept(oApp['Bima Satria Wicaksono'].id, hrd, place('perakitan'), day(30), day(210), -6);
  const arif = await accept(sApp['Arif Setiawan'].id, hrd, place('perakitan'), day(30), day(210), -6);
  await applicants.scheduleInterview(oApp['Citra Ayuningtyas'].id, { scheduledAt: at(2, '10:00'), zoomUrl: ZOOM, catatan: 'Siapkan portofolio praktik bengkel.' }, hrd);
  await applicants.scheduleInterview(oApp['Yoga Mahendra'].id, { scheduledAt: at(2, '11:00'), zoomUrl: ZOOM }, hrd);
  await interviewDone(sApp['Rizky Maulana'].id, hrd, 'tidak_hadir', -3);
  await applicants.reject(sApp['Rizky Maulana'].id, { alasan: 'Tidak hadir interview dan tidak memberi kabar sampai batas waktu.' }, hrd);

  // Arif sudah mengunggah dokumen: KK ditolak HRD, kartu pelajar dan KTP masih menunggu verifikasi.
  await fillForm(arif, profiles.arif, ['kartu_pelajar', 'kk', 'ktp']);
  await participants.verifyDocument(arif.id, 'kk', { status: 'ditolak', note: 'Foto KK buram, nomor KK tidak terbaca. Unggah ulang hasil pindai yang jelas.' }, hrd);

  // Kuota Operator CNC tambahan: pelamar mandiri, dua Data Lengkap menunggu pembekalan, satu ditolak tanpa interview.
  const qcApplicants = [
    await applyAsStudent(qQc, s.nusantara.id, student('Wahyu Hidayat', M['Teknik Otomasi Industri'], '0061234570', 'wahyu.hidayat@siswa.test', '0857-8888-7001')),
    await applyAsStudent(qQc, s.cendana.id, student('Nadia Zahra', M['Teknik Elektro'], '2203110120', 'nadia.zahra@mhs.test', '0857-8888-7002')),
  ];
  const taufik = await applyAsStudent(qQc, s.nusantara.id, student('Taufik Ramadhan', M['Teknik Mesin'], '0061234571', 'taufik.ramadhan@siswa.test', '0857-8888-7003'));
  await applicants.reject(taufik.id, { alasan: 'Nilai praktik belum memenuhi persyaratan inspeksi dimensi.' }, hrd);
  const ready = [];
  for (const [applicant, key] of [[qcApplicants[0], 'wahyu'], [qcApplicants[1], 'nadia']]) {
    const p = await accept(applicant.id, hrd, place('inspeksi'), day(14), day(104), -4);
    await fillForm(p, profiles[key]);
    await completeData(p, hrd);
    ready.push(p);
  }

  const upcoming = await orientations.create({
    tanggal: day(4), waktu: '08:30', lokasi: 'Ruang Pembekalan HRD, Gedung A lantai 2', kontakNama: 'Maya Lestari (HRD)', kontakNomor: '0812-3456-7801', catatan: 'Peserta QC membawa sepatu keselamatan.',
  }, hrd);
  await orientations.invite(upcoming.id, ready.map((p) => p.id), hrd);
  await orientations.create({ tanggal: day(18), waktu: '13:00', lokasi: 'Ruang Pembekalan HRD, Gedung A lantai 2', kontakNama: 'Maya Lestari (HRD)', kontakNomor: '0812-3456-7801' }, hrd);

  await updateDailyStatuses(T);

  await extensions.create({ participantId: fajar.id, alasan: 'Proyek penggantian panel MDP belum selesai; peserta sudah memegang dokumentasi.', tanggalSelesaiBaru: day(40) }, hrd);
  await extensions.create({ participantId: intan.id, alasan: 'Dibutuhkan sampai pemeliharaan tahunan bulan depan selesai.', tanggalSelesaiBaru: day(70) }, maintenance);
  await extensions.create({ participantId: galih.id, alasan: 'Sekolah meminta tambahan 1 bulan untuk memenuhi jam praktik.', tanggalSelesaiBaru: day(50) }, maintenance)
    .then((ext) => extensions.approve(ext.id, hrd));
  await extensions.create({ participantId: nabila.id, alasan: 'Peserta meminta perpanjangan 2 bulan.', tanggalSelesaiBaru: day(200) }, hrd)
    .then((ext) => extensions.reject(ext.id, 'Kuota WS Perakitan periode berikutnya sudah terisi.', produksi));

  await participants.endParticipation(dimas.id, { status: 'mengundurkan_diri', alasan: 'Mengundurkan diri karena pindah domisili mengikuti orang tua.' }, hrd);
  await participants.endParticipation(salsabila.id, { status: 'dikembalikan', jenis: 'ditarik_instansi', alasan: 'Dikembalikan atas permintaan kampus untuk mengikuti ujian tengah semester.' }, hrd);

  const ketHendra = await letters.generateManual({ type: 'keterangan_pkl', participantId: hendra.id }, hrd);
  await letters.approve(ketHendra.id, hrd);
  await letters.send(ketHendra.id, hrd);
  await letters.generateManual({ type: 'keterangan_pkl', participantId: laras.id }, hrd);
  const approvedQuota = await prisma.placementRequest.findFirst({ where: { status: 'disetujui' } });
  const pmhSukamaju = await letters.generateManual({ type: 'permohonan', schoolId: s.sukamaju.id, requestId: approvedQuota.id }, hrd);
  await letters.approve(pmhSukamaju.id, hrd);
  await letters.send(pmhSukamaju.id, hrd);
  await letters.generateManual({ type: 'permohonan', schoolId: s.binakarya.id, requestId: qQc.id }, hrd);

  await sendRoutineReminders(T);
  await sendMouExpiryReminders(T);

  // Tiga notifikasi dibuat gagal supaya halaman Notifikasi dan Monitoring punya contoh kirim ulang.
  const failing = [
    [{ relatedType: 'interview', channel: 'email' }, 'connect ETIMEDOUT 10.20.0.15:587'],
    [{ relatedType: 'letter', channel: 'email' }, '550 5.1.1 Alamat penerima tidak ditemukan'],
    [{ channel: 'dbis' }, 'DBIS: koneksi ditolak (503)'],
  ];
  for (const [where, lastError] of failing) {
    const row = await prisma.notificationOutbox.findFirst({ where: { status: 'pending', ...where }, orderBy: { id: 'asc' } });
    if (row) await prisma.notificationOutbox.update({ where: { id: row.id }, data: { status: 'failed', attempts: 3, lastError } });
  }

  const bimaToken = await formLink(bima.id);
  const statusToken = generateToken();
  await authRepository.createSecureToken({
    tokenHash: hashToken(statusToken), purpose: 'status_pengajuan', subjectType: 'application_student', subjectId: keisha.id, expiresAt: new Date(Date.now() + 365 * 86400000),
  });
  await setupMessages(schoolUsers, hrd);

  // Alamat demo (.test) tidak nyata: email yang masih antre ditandai terkirim supaya worker tidak mengirimnya lewat SMTP.
  await prisma.notificationOutbox.updateMany({ where: { status: 'pending' }, data: { status: 'sent', sentAt: new Date() } });
  const appUrl = process.env.APP_BASE_URL || 'http://localhost:5190';
  console.log(`Data demo dibuat. Akun Divisi tambahan: maintenance@epkl.test, qc@epkl.test, logistik@epkl.test, pengecatan@epkl.test; akun instansi: hubin@smkn2sukamaju.test, kerjasama@polmancendana.test, pkl@smkteknus.test, bkk@smkbhaktipersada.test (tanpa MOU) (kata sandi SEED_DEV_PASSWORD).`);
  console.log(`Form data diri (Bima Satria Wicaksono): ${appUrl}/data-diri/${bimaToken}`);
  console.log(`Cek status pengajuan (Keisha Amelia): ${appUrl}/status/${statusToken}`);
}

// Lowongan contoh BMI, supaya portal publik dan halaman HRD BMI tidak kosong. Divisi dan workshop memakai nama di sheet
// PKL BMI (hasil impor, docs/multi-perusahaan.md tahap 5); bila belum diimpor, dibuat tanpa deskripsi dan kegiatan
// supaya beranda publik tidak memuat kegiatan karangan. Kebutuhan PKL selalu diajukan dari akun Divisi, jadi divisi yang
// bukan milik divisi-bmi@epkl.test mendapat akun PIC contoh sendiri.
// [divisi, workshop, jumlah, jenis, jurusan, alasan, mulai, selesai, batas pendaftaran, alur] dalam hari dari hari ini.
export const BMI_QUOTAS = [
  ['Operator CNC Muhasa', 'Workshop Muhasa', 3, 'rutin', ['Teknik Mesin', 'Teknik Otomasi Industri'], 'Pengganti peserta yang selesai bulan depan di lini perakitan.', 20, 200, 6, 'dibuka'],
  ['Operator CNC Muhasa', 'Workshop Noborejo', 2, 'tambahan', ['Teknik Mesin'], 'Tambahan tenaga bantu selama pesanan meningkat.', 30, 150, 14, 'dibuka'],
  ['CDI', 'Workshop Pelita', 2, 'rutin', ['Teknik Elektro', 'Teknik Otomasi Industri'], 'Perakitan dan pengujian modul CDI.', 25, 205, 10, 'dibuka'],
  ['AV Moto', 'Workshop NP', 2, 'rutin', ['Teknik dan Bisnis Sepeda Motor', 'Teknik Kendaraan Ringan'], 'Pemeriksaan dan perakitan komponen sepeda motor.', 35, 215, 21, 'dibuka'],
  ['Marketing Retur', 'Workshop Canden', 2, 'rutin', ['Bisnis Daring dan Pemasaran', 'Akuntansi'], 'Pendamping tim penjualan untuk pencatatan pesanan dan stok etalase.', 30, 210, 18, 'dibuka'],
  ['Operator CNC Muhasa', 'Workshop Bener', 2, 'rutin', ['Teknik Mesin'], 'Pengganti peserta periode berjalan.', 45, 225, 30, 'diajukan'],
];

async function runBmi(password) {
  if (await prisma.placementRequest.count()) {
    console.log('Data demo BMI dilewati: BMI sudah punya pengajuan kebutuhan.');
    return;
  }
  const hrd = await prisma.user.findUnique({ where: { email: 'hrd-bmi@epkl.test' } });
  const divisiBmi = await prisma.user.findUnique({ where: { email: 'divisi-bmi@epkl.test' } });
  if (!hrd || !divisiBmi) throw new Error('Data demo BMI butuh akun hrd-bmi@epkl.test dan divisi-bmi@epkl.test (isi SEED_DEV_PASSWORD).');

  const companyId = currentCompanyId();
  const division = (name) => prisma.division.upsert({ where: { companyId_name: { companyId, name } }, update: {}, create: { name } });
  const workshop = (divisionId, name) => prisma.workshop.upsert({ where: { divisionId_name: { divisionId, name } }, update: {}, create: { divisionId, name } });
  const majorId = async (name) => (await prisma.major.upsert({ where: { name }, update: {}, create: { name } })).id;
  // Satu penempatan (divisi dan workshop) hanya punya satu PIC (keputusan pengguna 2026-11-14): tiap workshop di bawah punya
  // akun PIC sendiri. `divisi-bmi@epkl.test` (seed.js) memegang Operator CNC Muhasa, Workshop Muhasa; workshop Operator CNC Muhasa lain dan
  // divisi lain mendapat akun sendiri, dengan nama workshop di email dan nama akun bila divisinya punya beberapa workshop.
  const slugOf = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const picOf = async (d, w) => {
    if (divisiBmi.divisionId === d.id && divisiBmi.workshopId === w.id) return divisiBmi;
    const shared = divisiBmi.divisionId === d.id;
    const wsSlug = shared ? `-${slugOf(w.name.replace(/^WORKSHOP /i, ''))}` : '';
    return account(
      `${slugOf(d.name)}${wsSlug}-bmi@epkl.test`, `Akun Divisi ${shared ? `${d.name} ${w.name}` : d.name} BMI Contoh`, 'divisi', password, { divisionId: d.id, workshopId: w.id },
    );
  };
  const syarat = 'Siswa kelas XI/XII atau mahasiswa semester 5 ke atas. Sehat jasmani, bersedia mengikuti shift pagi atau siang.';

  const pics = new Set();
  for (const [divisi, ws, jumlah, jenis, jurusan, alasan, mulai, selesai, batas, flow] of BMI_QUOTAS) {
    const d = await division(divisi);
    const w = await workshop(d.id, ws);
    const pic = await picOf(d, w);
    pics.add(pic.email);
    const body = {
      workshopId: w.id, jumlah, jenis, periodeMulai: day(mulai), periodeSelesai: day(selesai), alasan, persyaratan: syarat,
      majorIds: await Promise.all(jurusan.map(majorId)), batas: day(batas), ...jobdesk(divisi),
    };
    await request(pic, hrd, body, flow);
  }
  console.log(`Data demo BMI dibuat. Akun Divisi BMI yang dipakai: ${[...pics].join(', ')} (kata sandi SEED_DEV_PASSWORD).`);
}
