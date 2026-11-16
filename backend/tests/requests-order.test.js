import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { api, auth, loginAs, resetDb } from './helpers.js';

// Urutan prioritas daftar Kebutuhan PKL (permintaan pengguna 2026-11-14): yang masih berjalan di atas (Dibuka, Disetujui,
// Diajukan, Perlu Revisi, Draft), yang sudah selesai atau ditolak (Terpenuhi, Ditolak) di bawah; terbaru dulu di tiap status.
beforeEach(resetDb);

async function setup() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const wsA = await prisma.workshop.create({ data: { divisionId: division.id, name: 'WS Perakitan' } });
  const wsB = await prisma.workshop.create({ data: { divisionId: division.id, name: 'WS Las' } });
  const hrd = await loginAs('hrd');
  const picA = await loginAs('divisi', { divisionId: division.id, workshopId: wsA.id });
  // Dibuat berurutan, jadi yang dibuat belakangan lebih baru (updatedAt terisi otomatis).
  const make = async (status, label, workshopId = wsA.id) => {
    const row = await prisma.placementRequest.create({ data: { divisionId: division.id, workshopId, picUserId: picA.user.id, jumlah: 2, jenis: 'rutin', status, alasan: label } });
    return row.id;
  };
  const ids = {};
  for (const [label, status, ws] of [
    ['terpenuhi', 'terpenuhi'], ['ditolak', 'ditolak'], ['dibuka-lama', 'dibuka'], ['draft', 'draft'], ['disetujui', 'disetujui'],
    ['diajukan', 'diajukan'], ['revisi', 'perlu_revisi'], ['dibuka-baru', 'dibuka'], ['dibuka-lain', 'dibuka', wsB.id],
  ]) ids[label] = await make(status, label, ws);
  return { hrd, picA, ids };
}
const list = (query, who) => api().get(`/api/v1/requests?${query}`).set(auth(who.token));
const names = (res, ids) => res.body.data.map((r) => Object.entries(ids).find(([, id]) => id === r.id)[0]);

describe('daftar kebutuhan: urutan prioritas', () => {
  it('yang masih dibuka di atas, yang sudah terpenuhi atau ditolak di bawah, terbaru dulu di tiap status', async () => {
    const { hrd, ids } = await setup();
    const res = await list('sort=prioritas&limit=50', hrd);
    expect(res.status).toBe(200);
    expect(names(res, ids)).toEqual([
      'dibuka-lain', 'dibuka-baru', 'dibuka-lama', 'disetujui', 'diajukan', 'revisi', 'draft', 'terpenuhi', 'ditolak',
    ]);
    expect(res.body.meta.total).toBe(9);
  });

  it('paginasi mengikuti urutan yang sama tanpa duplikat atau yang hilang', async () => {
    const { hrd, ids } = await setup();
    const pages = [];
    for (const page of [1, 2, 3]) pages.push(...names(await list(`sort=prioritas&limit=4&page=${page}`, hrd), ids));
    expect(pages).toEqual(['dibuka-lain', 'dibuka-baru', 'dibuka-lama', 'disetujui', 'diajukan', 'revisi', 'draft', 'terpenuhi', 'ditolak']);
    expect((await list('sort=prioritas&limit=4&page=3', hrd)).body.data).toHaveLength(1);
  });

  it('saringan status dan pencarian tetap bekerja bersama urutan prioritas', async () => {
    const { hrd, ids } = await setup();
    expect(names(await list('sort=prioritas&status=dibuka', hrd), ids)).toEqual(['dibuka-lain', 'dibuka-baru', 'dibuka-lama']);
    expect(names(await list('sort=prioritas&search=Las', hrd), ids)).toEqual(['dibuka-lain']);
  });

  it('akun Divisi hanya mendapat kebutuhan penempatannya, dengan urutan yang sama', async () => {
    const { picA, ids } = await setup();
    const res = await list('sort=prioritas&limit=50', picA);
    expect(names(res, ids)).toEqual(['dibuka-baru', 'dibuka-lama', 'disetujui', 'diajukan', 'revisi', 'draft', 'terpenuhi', 'ditolak']);
  });

  it('urutan bawaan tanpa sort tidak berubah (terbaru dulu), dan -prioritas membaliknya', async () => {
    const { hrd, ids } = await setup();
    expect(names(await list('limit=50', hrd), ids)[0]).toBe('dibuka-lain');
    expect(names(await list('limit=50', hrd), ids).slice(0, 3)).toEqual(['dibuka-lain', 'dibuka-baru', 'revisi']);
    const reversed = names(await list('sort=-prioritas&limit=50', hrd), ids);
    expect(reversed[0]).toBe('ditolak');
    expect(reversed.at(-1)).toBe('dibuka-lain');
  });
});

// Kebutuhan per divisi untuk HRD (permintaan pengguna 2026-11-16).
describe('daftar kebutuhan per divisi', () => {
  const groups = (query, who) => api().get(`/api/v1/requests/groups?${query}`).set(auth(who.token));

  it('satu kelompok per divisi dengan jumlah per status; divisi dengan pengajuan menunggu review di atas', async () => {
    const { hrd, picA } = await setup();
    const anodize = await prisma.division.create({ data: { name: 'Anodize' } });
    const cnc = await prisma.division.create({ data: { name: 'OP CNC' } });
    await prisma.placementRequest.create({ data: { divisionId: anodize.id, picUserId: picA.user.id, jumlah: 4, jenis: 'tambahan', status: 'dibuka', alasan: 'x' } });
    await prisma.placementRequest.create({ data: { divisionId: cnc.id, picUserId: picA.user.id, jumlah: 1, jenis: 'rutin', status: 'disetujui', alasan: 'x' } });
    const res = await groups('', hrd);
    expect(res.status).toBe(200);
    expect(res.body.data.map((g) => g.division.name)).toEqual(['Produksi', 'Anodize', 'OP CNC']);
    expect(res.body.data[0]).toMatchObject({ total: 9, statusCounts: { dibuka: 3, diajukan: 1, terpenuhi: 1 } });
    // Rincian per workshop: urut nama, kuota tanpa workshop ("Semua workshop") di akhir.
    expect(res.body.data[0].workshops.map((w) => [w.workshop?.name ?? null, w.total])).toEqual([['WS Las', 1], ['WS Perakitan', 8]]);
    expect(res.body.data[0].workshops[0].statusCounts).toEqual({ dibuka: 1 });
    expect(res.body.data[1].workshops).toEqual([{ workshop: null, total: 1, statusCounts: { dibuka: 1 } }]);
    expect(res.body.meta).toMatchObject({ total: 3, statusCounts: { dibuka: 4, disetujui: 2 } });
  });

  it('saringan status menghitung ulang isi kelompok dan menyembunyikan divisi yang kosong; pencarian ikut', async () => {
    const { hrd } = await setup();
    const cnc = await prisma.division.create({ data: { name: 'OP CNC' } });
    await prisma.placementRequest.create({ data: { divisionId: cnc.id, picUserId: hrd.user.id, jumlah: 1, jenis: 'rutin', status: 'disetujui', alasan: 'x' } });
    const res = await groups('status=dibuka', hrd);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({ division: { name: 'Produksi' }, total: 3 });
    expect(res.body.data[0].statusCounts.diajukan).toBe(1);
    // Workshop tanpa kuota di status itu tidak ikut; hitungan statusnya tetap utuh.
    expect(res.body.data[0].workshops.map((w) => [w.workshop.name, w.total])).toEqual([['WS Las', 1], ['WS Perakitan', 2]]);
    expect(res.body.data[0].workshops[1].statusCounts.diajukan).toBe(1);
    expect((await groups('search=CNC', hrd)).body.data.map((g) => g.division.name)).toEqual(['OP CNC']);
  });

  it('hanya untuk HRD dan admin', async () => {
    const { picA } = await setup();
    expect((await groups('', picA)).status).toBe(403);
  });
});
