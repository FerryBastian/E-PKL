import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import * as audit from '../audit/audit.service.js';
import * as notifications from '../notifications/notifications.service.js';
import { hasActiveMou } from '../schools/mou.service.js';
import * as users from '../users/users.repository.js';
import * as lookup from './lookup.js';

// Identitas instansi akun pemohon (instruksi bagian 4): setiap akun pemohon harus menautkan diri ke satu sekolah atau
// kampus sebelum memakai aplikasi. Beberapa akun boleh menautkan ke instansi yang sama dan berbagi data pengajuannya.
// Instansi tanpa MOU tetap boleh mendaftar; HRD menyelesaikan MOU sebelum menerima peserta.

const schoolSelect = { id: true, name: true, type: true, address: true, city: true, province: true, npsn: true, kampusId: true };

async function present(user) {
  const account = await prisma.user.findUnique({ where: { id: user.id }, select: { school: { select: schoolSelect } } });
  const school = account?.school ?? null;
  const submitted = await prisma.application.count({ where: { submittedByUserId: user.id } });
  return {
    school: school && { ...school, mouAktif: await hasActiveMou(school.id) },
    // Setelah mengirim pengajuan, instansi tidak bisa diganti sendiri supaya pengajuan tetap pada instansi yang benar.
    locked: submitted > 0,
    lookup: lookup.lookupSources(),
  };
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

// Instansi dari isian identitas (hasil pencarian atau manual): dipakai ulang bila sudah ada, dibuat bila belum, dan HRD
// diberi tahu instansi baru supaya bisa memulai MOU. Dipakai identitas instansi dan profil mahasiswa (kampusnya). Kampus
// yang dibuat dari profil mahasiswa tidak memakai mahasiswa itu sebagai kontak instansi (`asContact: false`), supaya surat
// dan pesan untuk kampus tidak terkirim ke mahasiswa.
export async function resolveSchool(body, user, tx, { asContact = true } = {}) {
  let school = await findExisting(body, tx);
  if (school) {
    // Data HRD tidak ditimpa; hanya bagian yang masih kosong dilengkapi dari isian instansi.
    const fill = Object.fromEntries(['npsn', 'kampusId', 'address', 'city', 'province']
      .filter((field) => !school[field] && body[field]).map((field) => [field, body[field]]));
    if (Object.keys(fill).length) school = await tx.school.update({ where: { id: school.id }, data: fill });
  } else {
    school = await tx.school.create({
      data: {
        name: body.name, type: body.type, address: body.address, city: body.city, province: body.province,
        npsn: body.npsn ?? null, kampusId: body.kampusId ?? null, contactName: asContact ? user.name : null, contactEmail: asContact ? user.email : null,
        selfRegistered: true, createdBy: user.id,
      },
    });
    await audit.log(tx, { entity: 'schools', entityId: school.id, action: 'create', newValue: { name: school.name, npsn: school.npsn, kampusId: school.kampusId, selfRegistered: true }, userId: user.id });
    // HRD diberi tahu ada instansi baru supaya bisa memulai proses MOU.
    for (const hrd of await users.findActiveByRole('hrd', tx)) {
      await notifications.enqueue(tx, {
        recipient: hrd.email,
        template: 'instansi-baru',
        data: {
          name: hrd.name, instansi: school.name, wilayah: [school.city, school.province].filter(Boolean).join(', '),
          pendaftar: user.name, email: user.email, url: `${env.appBaseUrl}/sekolah/${school.id}`,
          // Kampus dari profil mahasiswa tidak "didaftarkan" mahasiswa itu; ia hanya menyebut kampusnya.
          cara: asContact ? 'mendaftarkan instansi berikut di E-PKL sebagai perwakilan instansi' : 'menyebut kampus berikut di profil mahasiswanya, dan kampus ini belum tercatat di E-PKL',
        },
        relatedType: 'school',
        relatedId: school.id,
      });
    }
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
    if (current.school?.id !== school.id) {
      await tx.user.update({ where: { id: user.id }, data: { schoolId: school.id } });
      await audit.log(tx, { entity: 'users', entityId: user.id, action: 'update', oldValue: { schoolId: current.school?.id ?? null }, newValue: { schoolId: school.id }, userId: user.id });
    }
  });
  return present(user);
}

export const search = (query) => lookup.search(query.jenis, query.q);

export async function detail(query) {
  const found = await lookup.detail(query.jenis, query.id);
  if (!found) throw new AppError('Data instansi tidak ditemukan di sumber data.', 404, 'NOT_FOUND');
  return found;
}
