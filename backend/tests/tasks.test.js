import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, companyId, createMou, createSchool, createUser, loginAs, resetDb } from './helpers.js';

// Penanda tugas tertunda di sidebar (permintaan pengguna 2026-11-19).
const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);
beforeEach(resetDb);

const tasks = async (who) => (await api().get('/api/v1/dashboard/tasks').set(auth(who.token))).body.data;

async function requestIn(division, pic, status, nomor) {
  return prisma.placementRequest.create({
    data: {
      nomor, divisionId: division.id, picUserId: pic.id, jumlah: 2, jenis: 'rutin', status, alasan: 'x',
      periodeMulai: d(addDays(T, 30)), periodeSelesai: d(addDays(T, 200)),
    },
  });
}

describe('tugas tertunda per menu', () => {
  it('HRD: kebutuhan menunggu review atau dibuka, MOU dari instansi, dan pesan keluar gagal; cocok dengan daftarnya', async () => {
    const division = await prisma.division.create({ data: { name: 'Produksi' } });
    const pic = await createUser('divisi', { divisionId: division.id });
    await requestIn(division, pic, 'diajukan', 'REQ-1');
    await requestIn(division, pic, 'disetujui', 'REQ-2');
    await requestIn(division, pic, 'dibuka', 'REQ-3');
    await requestIn(division, pic, 'draft', null);
    const school = await createSchool();
    const draft = await createMou(school.id, { status: 'draft', tanggalMulai: T, tanggalBerakhir: addDays(T, 300) });
    await prisma.mou.update({ where: { id: draft.id }, data: { fromInstitution: true } });
    await prisma.notificationOutbox.create({ data: { channel: 'email', recipient: 'x@uji.test', subject: 'x', body: 'x', status: 'failed', companyId: await companyId() } });
    const hrd = await loginAs('hrd');

    const data = await tasks(hrd);
    expect(data).toMatchObject({ kebutuhan: 2, sekolah: 1, 'pesan-keluar': 1, seleksi: 0, 'seleksi-mandiri': 0, nurturing: 0, rolling: 0 });
    const review = await api().get('/api/v1/requests?status=diajukan').set(auth(hrd.token));
    const approved = await api().get('/api/v1/requests?status=disetujui').set(auth(hrd.token));
    expect(data.kebutuhan).toBe(review.body.meta.total + approved.body.meta.total);
  });

  it('Divisi: kebutuhan draft atau perlu revisi miliknya saja; divisi lain tidak ikut dihitung', async () => {
    const division = await prisma.division.create({ data: { name: 'Produksi' } });
    const other = await prisma.division.create({ data: { name: 'Maintenance' } });
    const divisi = await loginAs('divisi', { divisionId: division.id });
    const otherPic = await createUser('divisi', { divisionId: other.id });
    await requestIn(division, divisi.user, 'perlu_revisi', 'REQ-1');
    await requestIn(division, divisi.user, 'draft', null);
    await requestIn(division, divisi.user, 'diajukan', 'REQ-2');
    await requestIn(other, otherPic, 'draft', null);
    expect(await tasks(divisi)).toEqual({ kebutuhan: 2, penilaian: 0, perpanjangan: 0, rolling: 0 });
  });

  it('akun instansi: permintaan bergabung yang menunggu; akun yang masih menunggu dan peran lain mendapat objek kosong', async () => {
    const school = await createSchool();
    const first = await loginAs('pemohon', { schoolId: school.id });
    const waiting = await loginAs('pemohon', { schoolId: school.id, schoolVerifiedAt: null });
    expect(await tasks(first)).toEqual({ 'identitas-instansi': 1 });
    expect(await tasks(waiting)).toEqual({});
    expect(await tasks(await loginAs('mahasiswa'))).toEqual({});
  });
});
