import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { api, auth, createFile, createSchool, loginAs, resetDb } from './helpers.js';

// Urutan Seleksi pelamar yang rapi (permintaan pengguna 2026-11-14): kuota yang masih Dibuka di atas, yang sudah Terpenuhi di
// bawah; pelamar yang masih diproses (Pengajuan Masuk, Interview) di atas dan yang sudah diputuskan (Diterima, Ditolak) di bawah.
beforeEach(resetDb);

let seq = 0;
async function setup() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const school = await createSchool();
  const surat = await createFile('surat_pengajuan');
  const hrd = await loginAs('hrd');
  const pic = await loginAs('divisi', { divisionId: division.id });
  const quota = (status, label) => prisma.placementRequest.create({ data: { nomor: `REQ-2099-${label}`, divisionId: division.id, picUserId: pic.user.id, jumlah: 9, jenis: 'rutin', status, alasan: label } });
  // Pelamar dibuat dengan waktu pengajuan eksplisit (hari ke-N Januari 2099), supaya urutan terlama dulu bisa diuji.
  async function applicant(request, status, nama, day) {
    seq += 1;
    const app = await prisma.application.create({
      data: {
        noRegistrasi: `REG-2099-${seq}`, requestId: request.id, schoolId: school.id, source: 'sekolah', contactName: 'Guru', contactEmail: 'guru@smk.test', contactPhone: '0812',
        suratPengajuanFileId: surat.id, submittedAt: new Date(`2099-01-${String(day).padStart(2, '0')}T03:00:00Z`),
        students: { create: [{ noRegistrasiPeserta: `REG-2099-${seq}-01`, nama, majorId: major.id, nisnNim: `00${seq}`, email: `p${seq}@uji.test`, phone: '0812', status }] },
      },
    });
    return app;
  }
  return { hrd, quota, applicant };
}
const get = (url, who) => api().get(`/api/v1/application-students${url}`).set(auth(who.token));

describe('urutan kelompok kuota', () => {
  it('kuota Dibuka di atas dan Terpenuhi di bawah, lalu yang punya pelamar menunggu keputusan dulu', async () => {
    const { hrd, quota, applicant } = await setup();
    const penuhMenunggu = await quota('terpenuhi', 'PENUH-MENUNGGU');
    const bukaSelesai = await quota('dibuka', 'BUKA-SELESAI');
    const bukaMenunggu = await quota('dibuka', 'BUKA-MENUNGGU');
    const penuhSelesai = await quota('terpenuhi', 'PENUH-SELESAI');
    await applicant(penuhMenunggu, 'pengajuan_masuk', 'A', 1);
    await applicant(bukaSelesai, 'diterima', 'B', 2);
    await applicant(bukaMenunggu, 'interview', 'C', 3);
    await applicant(penuhSelesai, 'diterima', 'D', 4);

    const res = await get('/groups', hrd);
    expect(res.status).toBe(200);
    expect(res.body.data.map((g) => g.request.nomor)).toEqual(['REQ-2099-BUKA-MENUNGGU', 'REQ-2099-BUKA-SELESAI', 'REQ-2099-PENUH-MENUNGGU', 'REQ-2099-PENUH-SELESAI']);
  });

  it('di antara kuota Dibuka yang sama-sama menunggu, pelamar terlama menunggu dulu', async () => {
    const { hrd, quota, applicant } = await setup();
    const baru = await quota('dibuka', 'BARU');
    const lama = await quota('dibuka', 'LAMA');
    await applicant(baru, 'pengajuan_masuk', 'A', 20);
    await applicant(lama, 'pengajuan_masuk', 'B', 5);
    expect((await get('/groups', hrd)).body.data.map((g) => g.request.nomor)).toEqual(['REQ-2099-LAMA', 'REQ-2099-BARU']);
  });
});

describe('urutan pelamar', () => {
  async function filled() {
    const ctx = await setup();
    const request = await ctx.quota('dibuka', 'ISI');
    const other = await ctx.quota('terpenuhi', 'LAIN');
    // Sengaja bercampur dan tidak berurutan.
    await ctx.applicant(request, 'ditolak', 'Ditolak-1', 1);
    await ctx.applicant(request, 'diterima', 'Diterima-1', 2);
    await ctx.applicant(request, 'interview', 'Interview-2', 9);
    await ctx.applicant(request, 'pengajuan_masuk', 'Masuk-2', 8);
    await ctx.applicant(request, 'interview', 'Interview-1', 3);
    await ctx.applicant(request, 'pengajuan_masuk', 'Masuk-1', 4);
    await ctx.applicant(request, 'diterima', 'Diterima-2', 7);
    await ctx.applicant(other, 'pengajuan_masuk', 'Lain-Masuk', 6);
    return { ...ctx, request };
  }
  const nama = (res) => res.body.data.map((a) => a.nama);

  it('yang masih diproses di atas, yang sudah diputuskan di bawah, terlama dulu di tiap status', async () => {
    const { hrd, request } = await filled();
    const res = await get(`?sort=prioritas&requestId=${request.id}&limit=50`, hrd);
    expect(res.status).toBe(200);
    expect(nama(res)).toEqual(['Masuk-1', 'Masuk-2', 'Interview-1', 'Interview-2', 'Diterima-1', 'Diterima-2', 'Ditolak-1']);
    expect(res.body.meta.total).toBe(7);
  });

  it('daftar semua pelamar memakai urutan yang sama lintas kuota', async () => {
    const { hrd } = await filled();
    const res = await get('?sort=prioritas&limit=50', hrd);
    expect(nama(res)).toEqual(['Masuk-1', 'Lain-Masuk', 'Masuk-2', 'Interview-1', 'Interview-2', 'Diterima-1', 'Diterima-2', 'Ditolak-1']);
  });

  it('paginasi mengikuti urutan yang sama tanpa duplikat atau yang hilang', async () => {
    const { hrd, request } = await filled();
    const all = [];
    for (const page of [1, 2, 3]) all.push(...nama(await get(`?sort=prioritas&requestId=${request.id}&limit=3&page=${page}`, hrd)));
    expect(all).toEqual(['Masuk-1', 'Masuk-2', 'Interview-1', 'Interview-2', 'Diterima-1', 'Diterima-2', 'Ditolak-1']);
  });

  it('saringan status tetap bekerja dan urutan bawaan submittedAt tidak berubah', async () => {
    const { hrd, request } = await filled();
    expect(nama(await get(`?sort=prioritas&requestId=${request.id}&status=interview`, hrd))).toEqual(['Interview-1', 'Interview-2']);
    expect(nama(await get(`?requestId=${request.id}&limit=50`, hrd))).toEqual(['Ditolak-1', 'Diterima-1', 'Interview-1', 'Masuk-1', 'Diterima-2', 'Masuk-2', 'Interview-2']);
  });
});
