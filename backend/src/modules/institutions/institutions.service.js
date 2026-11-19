import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { runWithCompany } from '../../utils/company-context.js';
import { requireInstitution } from '../../utils/institution.js';
import * as audit from '../audit/audit.service.js';
import * as inbox from '../notifications/inbox.service.js';
import * as users from '../users/users.repository.js';
import { hasActiveMou } from '../schools/mou.service.js';
import * as lookup from './lookup.js';

// Identitas instansi akun pemohon (instruksi bagian 4): setiap akun pemohon harus menautkan diri ke satu sekolah atau
// kampus sebelum memakai aplikasi. Beberapa akun boleh menautkan ke instansi yang sama dan berbagi data pengajuannya.
// Instansi tanpa MOU tetap boleh mendaftar; HRD menyelesaikan MOU sebelum menerima peserta.
// Sejak 2026-11-13 (audit keamanan) akun yang menautkan diri ke instansi yang sudah punya akun atau data menunggu
// persetujuan: oleh akun instansi itu yang sudah disetujui, atau oleh HRD bila belum ada. Akun pertama instansi yang belum
// punya data langsung aktif. Selama menunggu, akun hanya bisa mengirim pengajuan dan melihat kirimannya sendiri.

const schoolSelect = { id: true, name: true, type: true, address: true, city: true, province: true, npsn: true, kampusId: true };

// Akun instansi lain yang sudah disetujui; mereka yang memutuskan permintaan bergabung.
const verifiedPeers = (schoolId, userId, db = prisma) => db.user.findMany({
  where: { role: 'pemohon', schoolId, isActive: true, schoolVerifiedAt: { not: null }, id: { not: userId } }, select: { id: true, name: true, email: true },
});

// Instansi sudah punya data bila ada pengajuan, peserta (termasuk hasil impor), MOU, atau chat di perusahaan mana pun.
async function hasData(schoolId, db) {
  return runWithCompany(null, async () => {
    const counts = await Promise.all([
      db.application.count({ where: { schoolId } }), db.participant.count({ where: { schoolId } }),
      db.mou.count({ where: { schoolId } }), db.messageThread.count({ where: { schoolId } }),
    ]);
    return counts.some(Boolean);
  });
}

async function present(user) {
  const account = await prisma.user.findUnique({ where: { id: user.id }, select: { schoolVerifiedAt: true, school: { select: schoolSelect } } });
  const school = account?.school ?? null;
  const submitted = await prisma.application.count({ where: { submittedByUserId: user.id } });
  const menunggu = Boolean(school && !account.schoolVerifiedAt);
  return {
    school: school && { ...school, mouAktif: await hasActiveMou(school.id) },
    // Setelah mengirim pengajuan, instansi tidak bisa diganti sendiri supaya pengajuan tetap pada instansi yang benar.
    locked: submitted > 0 && Boolean(school),
    menunggu,
    // Siapa yang akan menyetujui: akun instansi yang sudah ada, atau HRD bila instansi belum punya akun yang disetujui.
    penyetuju: menunggu ? ((await verifiedPeers(school.id, user.id)).length ? 'instansi' : 'hrd') : null,
    lookup: lookup.lookupSources(),
  };
}

// Permintaan bergabung diberitahukan lewat notifikasi aplikasi, bukan email (2026-11-19). Rekan di instansi yang sama
// diberi tahu saat akun baru menautkan diri, karena merekalah yang menyetujui. Bila instansi belum punya akun yang
// disetujui, HRD yang memutuskan dan baru diberi tahu saat akun itu mengirim pengajuan pertamanya (askHrdApproval).
function notifyApprovers(tx, school, user, peers) {
  return inbox.notify(tx, {
    recipients: peers, jenis: 'akun-instansi-minta-gabung', judul: `${user.name} minta bergabung ke ${school.name}`,
    isi: 'Setujui bila akun ini memang rekan di instansi Anda. Selama belum disetujui, akun itu hanya melihat pengajuan kirimannya sendiri.',
    tautan: '/identitas-instansi', relatedType: 'user', relatedId: user.id,
  });
}

// Dipanggil di transaksi pengajuan (dengan perusahaan pengajuan aktif) dari akun yang belum disetujui. Hanya bila instansi
// belum punya akun yang disetujui, dan sekali per akun per perusahaan.
export async function askHrdApproval(tx, { school, user, noRegistrasi }) {
  if ((await verifiedPeers(school.id, user.id, tx)).length) return;
  if (await inbox.alreadyNotified(tx, { jenis: 'akun-instansi-perlu-persetujuan', relatedType: 'user', relatedId: user.id })) return;
  await inbox.notify(tx, {
    recipients: await users.findActiveByRole('hrd', tx), jenis: 'akun-instansi-perlu-persetujuan',
    judul: `Akun ${user.name} menunggu persetujuan`,
    isi: `${school.name} belum punya akun yang disetujui, jadi HRD yang memutuskan. Akun ini sudah mengirim pengajuan ${noRegistrasi}.`,
    tautan: `/sekolah/${school.id}`, relatedType: 'user', relatedId: user.id,
  });
}

export const getMine = (user) => present(user);

// Instansi yang sudah ada dipakai ulang: dicocokkan lewat NPSN atau id kampus, lalu nama (tanpa beda huruf besar kecil).
async function findExisting(body, tx) {
  if (body.npsn) {
    const byNpsn = await tx.school.findFirst({ where: { npsn: body.npsn, deletedAt: null } });
    if (byNpsn) return byNpsn;
  }
  if (body.kampusId) {
    const byKampus = await tx.school.findFirst({ where: { kampusId: body.kampusId, deletedAt: null } });
    if (byKampus) return byKampus;
  }
  return tx.school.findFirst({ where: { name: { equals: body.name, mode: 'insensitive' }, deletedAt: null }, orderBy: { id: 'asc' } });
}

// Instansi dari isian identitas (hasil pencarian atau manual): dipakai ulang bila sudah ada, dibuat bila belum. HRD tidak
// dikirimi pesan soal instansi baru (dihapus 2026-11-18); instansinya tampil di daftar Sekolah dan MOU. Dipakai identitas instansi dan profil mahasiswa (kampusnya). Kampus yang dibuat dari profil
// mahasiswa tidak memakai mahasiswa itu sebagai kontak instansi (`asContact: false`), supaya surat dan pesan untuk
// kampus tidak terkirim ke mahasiswa.
export async function resolveSchool(body, user, tx, { asContact = true } = {}) {
  let school = await findExisting(body, tx);
  if (school) {
    // Data HRD tidak ditimpa; hanya bagian yang masih kosong dilengkapi dari isian instansi. Sejak 2026-11-13 (audit
    // keamanan) hanya untuk instansi yang belum punya akun yang disetujui maupun data, supaya akun luar tidak bisa
    // mengubah data induk instansi yang sudah dipakai.
    const fill = Object.fromEntries(['npsn', 'kampusId', 'address', 'city', 'province']
      .filter((field) => !school[field] && body[field]).map((field) => [field, body[field]]));
    const untouched = Object.keys(fill).length && !(await verifiedPeers(school.id, user.id, tx)).length && !await hasData(school.id, tx);
    if (untouched) school = await tx.school.update({ where: { id: school.id }, data: fill });
  } else {
    school = await tx.school.create({
      data: {
        name: body.name, type: body.type, address: body.address, city: body.city, province: body.province,
        npsn: body.npsn ?? null, kampusId: body.kampusId ?? null, contactName: asContact ? user.name : null, contactEmail: asContact ? user.email : null,
        selfRegistered: true, createdBy: user.id,
      },
    });
    await audit.log(tx, { entity: 'schools', entityId: school.id, action: 'create', newValue: { name: school.name, npsn: school.npsn, kampusId: school.kampusId, selfRegistered: true }, userId: user.id });
  }
  return school;
}

export async function setMine(user, body) {
  const current = await present(user);
  if (current.locked) {
    throw new AppError('Instansi tidak bisa diganti karena akun ini sudah mengirim pengajuan. Hubungi HRD bila instansi perlu dikoreksi.', 409, 'INVALID_STATE');
  }
  await prisma.$transaction(async (tx) => {
    const school = await resolveSchool(body, user, tx);
    if (current.school?.id === school.id) return;
    const peers = await verifiedPeers(school.id, user.id, tx);
    const verified = !peers.length && !await hasData(school.id, tx);
    await tx.user.update({ where: { id: user.id }, data: { schoolId: school.id, schoolVerifiedAt: verified ? new Date() : null, schoolVerifiedBy: null } });
    if (!verified) await notifyApprovers(tx, school, user, peers);
    await audit.log(tx, {
      entity: 'users', entityId: user.id, action: 'update', oldValue: { schoolId: current.school?.id ?? null }, newValue: { schoolId: school.id, menungguPersetujuan: !verified }, userId: user.id,
    });
  });
  return present(user);
}

// Daftar akun instansi beserta permintaan bergabung yang menunggu, untuk akun instansi yang sudah disetujui dan untuk HRD.
export async function listAccounts(schoolId) {
  const rows = await prisma.user.findMany({
    where: { role: 'pemohon', schoolId, isActive: true },
    select: { id: true, name: true, email: true, schoolVerifiedAt: true },
    orderBy: [{ schoolVerifiedAt: { sort: 'asc', nulls: 'first' } }, { name: 'asc' }],
  });
  return rows.map(({ schoolVerifiedAt, ...row }) => ({ ...row, menunggu: !schoolVerifiedAt, disetujuiAt: schoolVerifiedAt }));
}
export const listMyAccounts = (user) => listAccounts(requireInstitution(user));

// Menyetujui atau menolak permintaan bergabung. Ditolak berarti tautan ke instansi dilepas; akun itu bisa memilih instansi
// lagi, dan pengajuan yang sudah dikirimnya tetap terlihat olehnya.
export async function decideJoin(schoolId, targetId, approve, actor) {
  await prisma.$transaction(async (tx) => {
    const target = await tx.user.findFirst({ where: { id: targetId, role: 'pemohon', schoolId, schoolVerifiedAt: null } });
    if (!target) throw new AppError('Permintaan bergabung ini tidak ditemukan atau sudah diputuskan.', 404, 'NOT_FOUND');
    await tx.user.update({
      where: { id: targetId }, data: approve ? { schoolVerifiedAt: new Date(), schoolVerifiedBy: actor.id } : { schoolId: null, schoolVerifiedBy: null },
    });
    await audit.log(tx, { entity: 'users', entityId: targetId, action: approve ? 'setujui_gabung_instansi' : 'tolak_gabung_instansi', newValue: { schoolId }, userId: actor.id });
    const school = await tx.school.findUnique({ where: { id: schoolId }, select: { name: true } });
    await inbox.notify(tx, {
      recipients: [targetId], jenis: approve ? 'akun-instansi-disetujui' : 'akun-instansi-ditolak',
      judul: `Permintaan bergabung ke ${school.name} ${approve ? 'disetujui' : 'ditolak'}`,
      isi: approve
        ? 'Akun Anda sekarang bisa melihat semua pengajuan, siswa, dan MOU instansi ini.'
        : 'Akun Anda tidak lagi tertaut ke instansi itu. Pilih instansi lagi di Identitas instansi bila perlu.',
      tautan: '/identitas-instansi', relatedType: 'school', relatedId: schoolId,
    });
  });
  return listAccounts(schoolId);
}
export const decideMine = (user, targetId, approve) => decideJoin(requireInstitution(user), targetId, approve, user);

export const search = (query) => lookup.search(query.jenis, query.q);

export async function detail(query) {
  const found = await lookup.detail(query.jenis, query.id);
  if (!found) throw new AppError('Data instansi tidak ditemukan di sumber data.', 404, 'NOT_FOUND');
  return found;
}
