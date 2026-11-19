import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { addDays, today } from '../src/utils/dates.js';
import { sentOrHeld } from '../src/utils/delivery.js';
import { api, auth, createFile, createMou, createSchool, createUser, loginAs, resetDb } from './helpers.js';

// Perbaikan hasil pemeriksaan 2026-11-19, nomor 19 sampai 28.
const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);
beforeEach(resetDb);
afterEach(() => { env.messagingPaused = false; });

let seq = 0;
async function participant(ctx, school, data = {}) {
  seq += 1;
  return prisma.participant.create({
    data: {
      kodePeserta: `PKL-2099-${String(seq).padStart(4, '0')}`, nama: `Peserta ${seq}`, schoolId: school.id, majorId: ctx.major.id, nisnNim: `00${seq}`,
      email: `p${seq}@uji.test`, tanggalMasuk: d(addDays(T, -10)), tanggalSelesai: d(addDays(T, 60)), divisionId: ctx.division.id, status: 'menunggu_data', ...data,
    },
  });
}
async function base() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  return { division, major, hrd: await loginAs('hrd') };
}

describe('angka Monitoring sama dengan daftar yang dibukanya', () => {
  it('sekolah tanpa MOU aktif yang punya peserta berjalan', async () => {
    const ctx = await base();
    const berpeserta = await createSchool({ name: 'SMK Berpeserta' });
    await createSchool({ name: 'SMK Kosong' });
    const ber = await createSchool({ name: 'SMK Ber MOU' });
    await createMou(ber.id, { tanggalMulai: addDays(T, -10), tanggalBerakhir: addDays(T, 300) });
    await participant(ctx, berpeserta);
    await participant(ctx, ber);
    const summary = (await api().get('/api/v1/dashboard/summary').set(auth(ctx.hrd.token))).body.data;
    const list = await api().get('/api/v1/schools?mou=tidak_aktif&peserta=berjalan').set(auth(ctx.hrd.token));
    expect(list.body.data.map((s) => s.name)).toEqual(['SMK Berpeserta']);
    expect(list.body.meta.total).toBe(summary.tanpaMou.total);
  });

  it('peserta belum mengunggah dokumen wajib dan dokumen ditolak', async () => {
    const ctx = await base();
    const school = await createSchool();
    const lengkap = await participant(ctx, school);
    for (const type of ['kartu_pelajar', 'kk', 'surat_pernyataan']) {
      await prisma.participantDocument.create({ data: { participantId: lengkap.id, type, fileId: (await createFile('dokumen_peserta')).id, status: type === 'kk' ? 'ditolak' : 'diunggah' } });
    }
    const kosong = await participant(ctx, school);
    await participant(ctx, school, { status: 'aktif' });
    const summary = (await api().get('/api/v1/dashboard/summary').set(auth(ctx.hrd.token))).body.data;
    const ids = async (q) => (await api().get(`/api/v1/participants/data-diri?${q}`).set(auth(ctx.hrd.token))).body.data.map((p) => p.id);
    expect(await ids('dokumen=belum_unggah')).toEqual([kosong.id]);
    expect(summary.dokumen.belumUnggah).toBe(1);
    expect(await ids('dokumen=ditolak')).toEqual([lengkap.id]);
    expect(summary.dokumen.ditolak).toBe(1);
  });
});

describe('jumlah lowongan per perusahaan untuk pendaftar mandiri', () => {
  it('mengikuti saringan sasaran yang sama dengan daftarnya', async () => {
    const ctx = await base();
    const pic = await createUser('divisi', { divisionId: ctx.division.id });
    const open = (sasaran, nomor) => prisma.placementRequest.create({
      data: {
        nomor, divisionId: ctx.division.id, picUserId: pic.id, jumlah: 2, jenis: 'rutin', status: 'dibuka', alasan: 'x', sasaran,
        periodeMulai: d(addDays(T, 30)), periodeSelesai: d(addDays(T, 120)), batasPendaftaran: d(addDays(T, 10)), majors: { create: [{ majorId: ctx.major.id }] },
      },
    });
    await open('sekolah', 'REQ-1');
    await open('mahasiswa', 'REQ-2');
    await open('semua', 'REQ-3');
    const count = async (q) => (await api().get(`/api/v1/public/companies${q}`)).body.data.find((c) => c.kode === 'dtech').lowonganDibuka;
    expect(await count('')).toBe(3);
    expect(await count('?sasaran=mahasiswa')).toBe(2);
    expect((await api().get('/api/v1/public/quotas?sasaran=mahasiswa&perusahaan=dtech')).body.meta.total).toBe(2);
  });
});

describe('kalimat pengiriman mengikuti saklar MESSAGING_PAUSED', () => {
  it('menyebut ditahan selama pengiriman dimatikan', async () => {
    expect(sentOrHeld('dikirim', 'ditahan')).toBe('dikirim');
    env.messagingPaused = true;
    expect(sentOrHeld('dikirim', 'ditahan')).toBe('ditahan');
    const admin = await loginAs('admin');
    const target = await createUser('hrd');
    const res = await api().post(`/api/v1/users/${target.id}/password-link`).set(auth(admin.token));
    expect(res.body.message).toBe('Tautan baru dibuat, tetapi ditahan karena pengiriman email sedang dimatikan.');
  });
});
