import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createFile, createSchool, loginAs, resetDb } from './helpers.js';

const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);
beforeEach(resetDb);

let seq = 0;
// Satu divisi dengan dua workshop, satu divisi kosong, satu pengajuan dibuka di workshop pertama.
async function setup() {
  const divisi = await prisma.division.create({ data: { name: 'Integrator Electrical' } });
  const kosong = await prisma.division.create({ data: { name: 'Divisi Kosong' } });
  const w1 = await prisma.workshop.create({ data: { divisionId: divisi.id, name: 'WORKSHOP NOBOREJO' } });
  const w2 = await prisma.workshop.create({ data: { divisionId: divisi.id, name: 'WORKSHOP BENER' } });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const school = await createSchool({ name: 'SMK Pantau' });
  const surat = await createFile('surat_pengajuan');
  const pic = await prisma.user.create({ data: { email: 'pic@uji.test', name: 'PIC', role: 'divisi', divisionId: divisi.id, passwordHash: 'x' } });

  const request = (workshopId, status, jumlah) => prisma.placementRequest.create({
    data: { nomor: `REQ-2099-${++seq}`, divisionId: divisi.id, workshopId, picUserId: pic.id, jumlah, jenis: 'rutin', status, alasan: 'x', batasPendaftaran: d(addDays(T, 5)) },
  });
  async function student(req, status) {
    seq += 1;
    const app = await prisma.application.create({
      data: {
        noRegistrasi: `REG-2099-${seq}`, requestId: req.id, schoolId: school.id, source: 'sekolah', contactName: 'Guru', contactEmail: 'guru@smk.test', contactPhone: '0812', suratPengajuanFileId: surat.id,
        students: { create: [{ noRegistrasiPeserta: `REG-2099-${seq}-01`, nama: `Siswa ${seq}`, majorId: major.id, nisnNim: `00${seq}`, email: `s${seq}@uji.test`, phone: '0812', status }] },
      },
      include: { students: true },
    });
    return app.students[0];
  }
  async function participant(req, workshopId, status, selesai = addDays(T, 90)) {
    const s = await student(req, 'diterima');
    return prisma.participant.create({
      data: {
        kodePeserta: `PKL-2099-${String(++seq).padStart(4, '0')}`, applicationStudentId: s.id, requestId: req.id, nama: `Peserta ${seq}`, schoolId: school.id, majorId: major.id,
        nisnNim: `00${seq}`, email: `p${seq}@uji.test`, tanggalMasuk: d(addDays(T, -30)), tanggalSelesai: d(selesai), divisionId: divisi.id, workshopId, status,
      },
    });
  }
  return { divisi, kosong, w1, w2, request, student, participant };
}

const get = async () => {
  const hrd = await loginAs('hrd');
  return api().get('/api/v1/dashboard/summary').set(auth(hrd.token));
};

describe('ringkasan per divisi dan workshop', () => {
  it('menghitung peserta, akan selesai, sisa kursi, dan pelamar per workshop; baris kosong tidak dikirim', async () => {
    const c = await setup();
    const open = await c.request(c.w1.id, 'dibuka', 5);
    await c.participant(open, c.w1.id, 'aktif');
    await c.participant(open, c.w1.id, 'aktif');
    await c.participant(open, c.w1.id, 'siap_mulai');
    await c.participant(open, c.w1.id, 'selesai', addDays(T, -2));
    const closed = await c.request(c.w2.id, 'terpenuhi', 1);
    await c.participant(closed, c.w2.id, 'aktif', addDays(T, 5));
    await c.participant(closed, null, 'aktif');
    await c.participant(closed, c.w2.id, 'mengundurkan_diri');
    await c.student(open, 'pengajuan_masuk');
    await c.student(open, 'interview');
    await c.student(open, 'ditolak');

    const res = await get();
    expect(res.status).toBe(200);
    const rows = res.body.data.perDivisi;
    expect(rows.map((r) => r.name)).toEqual(['Integrator Electrical']);
    const dv = rows[0];
    expect(dv).toMatchObject({ id: c.divisi.id, aktif: 4, siapMulai: 1, selesai: 1, akanSelesai: 1, kursiSisa: 1, pelamar: 2 });

    const byName = Object.fromEntries(dv.workshops.map((w) => [w.name, w]));
    expect(byName['WORKSHOP NOBOREJO']).toMatchObject({ id: c.w1.id, aktif: 2, siapMulai: 1, selesai: 1, akanSelesai: 0, kursiSisa: 1, pelamar: 2 });
    expect(byName['WORKSHOP BENER']).toMatchObject({ id: c.w2.id, aktif: 1, siapMulai: 0, selesai: 0, akanSelesai: 1, kursiSisa: 0, pelamar: 0 });
    expect(byName['Tanpa workshop']).toMatchObject({ id: null, aktif: 1 });
  });

  it('kursi tersisa tidak negatif dan hanya dari pengajuan Dibuka', async () => {
    const c = await setup();
    const open = await c.request(c.w1.id, 'dibuka', 1);
    await c.participant(open, c.w1.id, 'aktif');
    await c.participant(open, c.w1.id, 'aktif');
    await c.request(c.w2.id, 'disetujui', 9);
    const dv = (await get()).body.data.perDivisi[0];
    expect(dv.kursiSisa).toBe(0);
  });

  it('divisi diurutkan dari peserta aktif terbanyak lalu nama', async () => {
    const c = await setup();
    const lain = await prisma.division.create({ data: { name: 'Assembly' } });
    const ws = await prisma.workshop.create({ data: { divisionId: lain.id, name: 'WORKSHOP A' } });
    const picLain = await prisma.user.create({ data: { email: 'pic2@uji.test', name: 'PIC2', role: 'divisi', divisionId: lain.id, passwordHash: 'x' } });
    const req = await prisma.placementRequest.create({
      data: { nomor: 'REQ-2099-900', divisionId: lain.id, workshopId: ws.id, picUserId: picLain.id, jumlah: 3, jenis: 'rutin', status: 'dibuka', alasan: 'x', batasPendaftaran: d(addDays(T, 5)) },
    });
    const open = await c.request(c.w1.id, 'dibuka', 3);
    await c.participant(open, c.w1.id, 'aktif');
    await c.participant(open, c.w1.id, 'aktif');
    expect(req.id).toBeTruthy();
    const rows = (await get()).body.data.perDivisi;
    expect(rows.map((r) => r.name)).toEqual(['Integrator Electrical', 'Assembly']);
  });
});
