import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { cutoffRange, currentPeriode } from '../src/modules/attendance/attendance.service.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createFile, createSchool, loginAs, resetDb } from './helpers.js';

const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);
beforeEach(resetDb);

let seq = 0;
// Satu peserta aktif yang masa PKL-nya melingkupi beberapa periode cut-off sebelum dan sesudah hari ini.
async function aktif(masuk = addDays(T, -200), selesai = addDays(T, 200)) {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const pic = await prisma.user.create({ data: { email: `pic${++seq}@uji.test`, name: 'PIC', role: 'divisi', divisionId: division.id, passwordHash: 'x' } });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const school = await createSchool({ name: 'SMK Pantau' });
  const surat = await createFile('surat_pengajuan');
  const request = await prisma.placementRequest.create({
    data: { nomor: `REQ-2099-${++seq}`, divisionId: division.id, picUserId: pic.id, jumlah: 2, jenis: 'rutin', status: 'dibuka', alasan: 'x', batasPendaftaran: d(addDays(T, 5)) },
  });
  const app = await prisma.application.create({
    data: {
      noRegistrasi: `REG-2099-${seq}`, requestId: request.id, schoolId: school.id, source: 'sekolah', contactName: 'Guru', contactEmail: 'guru@smk.test', contactPhone: '0812', suratPengajuanFileId: surat.id,
      students: { create: [{ noRegistrasiPeserta: `REG-2099-${seq}-01`, nama: 'Siswa', majorId: major.id, nisnNim: `00${seq}`, email: `s${seq}@uji.test`, phone: '0812', status: 'diterima' }] },
    },
    include: { students: true },
  });
  return prisma.participant.create({
    data: {
      kodePeserta: `PKL-2099-${String(++seq).padStart(4, '0')}`, applicationStudentId: app.students[0].id, requestId: request.id, nama: 'Peserta', schoolId: school.id, majorId: major.id,
      nisnNim: `00${seq}`, email: `p${seq}@uji.test`, tanggalMasuk: d(masuk), tanggalSelesai: d(selesai), divisionId: division.id, status: 'aktif',
    },
  });
}
const get = async () => {
  const hrd = await loginAs('hrd');
  return { hrd, res: await api().get('/api/v1/dashboard/summary').set(auth(hrd.token)) };
};

describe('ringkasan absensi di dashboard', () => {
  it('memuat periode cut-off berjalan beserta jumlah peserta yang tercakup', async () => {
    await aktif();
    const { res } = await get();
    const periode = await currentPeriode();
    const { dari, sampai } = await cutoffRange(periode);
    expect(res.body.data.absensi.periodeBerjalan).toEqual({ periode, dari, sampai, peserta: 1 });
  });

  it('mendaftar periode yang sudah berakhir dan belum divalidasi, lalu mengurangi yang sudah', async () => {
    await aktif();
    const first = (await get()).res.body.data.absensi;
    expect(first.belumDivalidasi.total).toBe(3);
    expect(first.belumDivalidasi.items).toHaveLength(3);
    expect(first.belumDivalidasi.items[0]).toMatchObject({ peserta: 1 });
    expect(first.terakhirDivalidasi).toBeNull();

    const hrd = await prisma.user.findFirst({ where: { role: 'hrd' } });
    const periode = first.belumDivalidasi.items[0].periode;
    const range = await cutoffRange(periode);
    await prisma.worktimeValidation.create({ data: { periode, dari: d(range.dari), sampai: d(range.sampai), totals: [], validatedBy: hrd.id, validatedAt: new Date() } });
    const after = (await get()).res.body.data.absensi;
    expect(after.belumDivalidasi.total).toBe(2);
    expect(after.belumDivalidasi.items.map((x) => x.periode)).not.toContain(periode);
    expect(after.terakhirDivalidasi).toMatchObject({ periode });
    expect(typeof after.terakhirDivalidasi.validatedAt).toBe('string');
  });

  it('tanpa peserta, tidak ada periode yang menunggu validasi', async () => {
    const { res } = await get();
    expect(res.body.data.absensi.periodeBerjalan.peserta).toBe(0);
    expect(res.body.data.absensi.belumDivalidasi).toEqual({ total: 0, items: [] });
  });
});
