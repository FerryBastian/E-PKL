import { beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createFile, createSchool, createUser, loginAs, resetDb } from './helpers.js';

// Isi PDF dibaca dari masukan renderLetterPdf, karena teks di dalam PDF terkompresi.
const rendered = vi.hoisted(() => []);
vi.mock('../src/modules/letters/letters.pdf.js', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, renderLetterPdf: async (input) => { rendered.push(input); return actual.renderLetterPdf(input); } };
});
const lastText = () => JSON.stringify(rendered.at(-1));

const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);
beforeEach(async () => {
  rendered.length = 0;
  await resetDb();
});

async function base() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const pic = await createUser('divisi', { divisionId: division.id, email: 'pic@uji.test', name: 'PIC Produksi' });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const school = await createSchool({ name: 'SMK Salah Ketik' });
  const surat = await createFile('surat_pengajuan');
  const quota = await prisma.placementRequest.create({
    data: { nomor: 'REQ-2099-1', divisionId: division.id, picUserId: pic.id, jumlah: 3, jenis: 'rutin', status: 'dibuka', alasan: 'x', periodeMulai: d(T), periodeSelesai: d(addDays(T, 100)), batasPendaftaran: d(addDays(T, 5)), majors: { create: [{ majorId: major.id }] } },
  });
  const app = await prisma.application.create({
    data: {
      noRegistrasi: 'REG-2099-1', requestId: quota.id, schoolId: school.id, source: 'sekolah', contactName: 'Guru', contactEmail: 'guru@smk.test', contactPhone: '0812', suratPengajuanFileId: surat.id,
      students: { create: [{ noRegistrasiPeserta: 'REG-2099-1-01', nama: 'Salsabila Rahmawaty', majorId: major.id, nisnNim: '001', email: 'p1@uji.test', phone: '0812', status: 'diterima' }] },
    },
    include: { students: true },
  });
  const participant = await prisma.participant.create({
    data: {
      kodePeserta: 'PKL-2099-0001', applicationStudentId: app.students[0].id, requestId: quota.id, nama: 'Salsabila Rahmawaty', schoolId: school.id, majorId: major.id,
      nisnNim: '001', email: 'p1@uji.test', tanggalMasuk: d(addDays(T, -10)), tanggalSelesai: d(addDays(T, 30)), divisionId: division.id, status: 'aktif',
    },
  });
  const hrd = await loginAs('hrd');
  return { school, quota, participant, hrd };
}

describe('cetak ulang draft surat', () => {
  it('surat yang emailnya ditahan tetap Disetujui supaya bisa dikirim lagi (audit 2026-11-19)', async () => {
    const ctx = await base();
    await prisma.school.update({ where: { id: ctx.school.id }, data: { contactEmail: 'kontak@smk.test' } });
    const gen = await api().post('/api/v1/letters/generate').set(auth(ctx.hrd.token)).send({ type: 'permohonan', schoolId: ctx.school.id, requestId: ctx.quota.id });
    const id = gen.body.data.id;
    await api().post(`/api/v1/letters/${id}/approve`).set(auth(ctx.hrd.token));
    env.messagingPaused = true;
    try {
      const held = await api().post(`/api/v1/letters/${id}/send`).set(auth(ctx.hrd.token));
      expect(held.status).toBe(200);
      expect(held.body.data.status).toBe('disetujui');
      expect(held.body.message).toMatch(/belum dikirim karena pengiriman email sedang dimatikan/);
      expect(await prisma.letterDelivery.count({ where: { letterId: id } })).toBe(1);
    } finally {
      env.messagingPaused = false;
    }
    const sent = await api().post(`/api/v1/letters/${id}/send`).set(auth(ctx.hrd.token));
    expect(sent.body.data.status).toBe('terkirim');
    expect(sent.body.message).toBe('Surat dikirim ke penerima.');
  });

  it('surat pengembalian dicetak ulang dari data terbaru dengan nomor dan tanggal yang sama; PDF lama dihapus', async () => {
    const ctx = await base();
    await api().post(`/api/v1/participants/${ctx.participant.id}/end`).set(auth(ctx.hrd.token))
      .send({ status: 'dikembalikan', jenis: 'pelanggaran', kategori: 'kedisiplinan', alasan: 'Hasil nurturing.' });
    const before = await prisma.letter.findFirst({ where: { participantId: ctx.participant.id } });
    expect(lastText()).toContain('Salsabila Rahmawaty');

    await prisma.participant.update({ where: { id: ctx.participant.id }, data: { nama: 'Salsabila Rahmawati' } });
    await prisma.school.update({ where: { id: ctx.school.id }, data: { name: 'SMK Negeri 1 Uji' } });
    const res = await api().post(`/api/v1/letters/${before.id}/reprint`).set(auth(ctx.hrd.token));
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Surat dicetak ulang dari data terbaru.');
    expect(res.body.data).toMatchObject({ nomor: before.nomor, status: 'draft', version: 2 });
    expect(res.body.data.file.id).not.toBe(before.fileId);
    expect(await prisma.file.findUnique({ where: { id: before.fileId } })).toBeNull();
    const text = lastText();
    expect(text).toContain('Salsabila Rahmawati');
    expect(text).not.toContain('Rahmawaty');
    expect(text).toContain('SMK Negeri 1 Uji');
    expect(text).toContain('pelanggaran kedisiplinan');
    expect(rendered.at(-1).nomor).toBe(before.nomor);
    expect(await prisma.auditLog.count({ where: { entity: 'letters', entityId: before.id, action: 'reprint' } })).toBe(1);
  });

  it('hanya draft yang bisa dicetak ulang; permohonan dicetak ulang dari kuotanya', async () => {
    const ctx = await base();
    const gen = await api().post('/api/v1/letters/generate').set(auth(ctx.hrd.token)).send({ type: 'permohonan', schoolId: ctx.school.id, requestId: ctx.quota.id });
    const id = gen.body.data.id;
    await prisma.placementRequest.update({ where: { id: ctx.quota.id }, data: { jumlah: 5 } });
    expect((await api().post(`/api/v1/letters/${id}/reprint`).set(auth(ctx.hrd.token))).status).toBe(200);
    expect(lastText()).toContain('5 orang');

    await api().post(`/api/v1/letters/${id}/approve`).set(auth(ctx.hrd.token));
    const approved = await api().post(`/api/v1/letters/${id}/reprint`).set(auth(ctx.hrd.token));
    expect(approved.status).toBe(409);
    expect(approved.body.error.code).toBe('INVALID_STATE');
  });

  it('surat permohonan lama tanpa kuota tercatat tidak bisa dicetak ulang', async () => {
    const ctx = await base();
    const gen = await api().post('/api/v1/letters/generate').set(auth(ctx.hrd.token)).send({ type: 'permohonan', schoolId: ctx.school.id, requestId: ctx.quota.id });
    await prisma.letter.update({ where: { id: gen.body.data.id }, data: { requestId: null, requestIds: [] } });
    const res = await api().post(`/api/v1/letters/${gen.body.data.id}/reprint`).set(auth(ctx.hrd.token));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('REPRINT_UNAVAILABLE');
  });

  it('akun Divisi tidak bisa mencetak ulang', async () => {
    const ctx = await base();
    const gen = await api().post('/api/v1/letters/generate').set(auth(ctx.hrd.token)).send({ type: 'permohonan', schoolId: ctx.school.id, requestId: ctx.quota.id });
    const divisi = await loginAs('divisi');
    expect((await api().post(`/api/v1/letters/${gen.body.data.id}/reprint`).set(auth(divisi.token))).status).toBe(403);
  });
});

// Surat permohonan untuk beberapa kuota sekaligus (permintaan pengguna 2026-11-16: permohonan sering untuk beberapa divisi,
// mis. Assembly, CNC, dan Anodize). Setiap kuota satu baris tabel; periode surat dari mulai paling awal sampai selesai
// paling akhir, karena template klien hanya punya satu kalimat periode.
describe('surat permohonan beberapa kuota', () => {
  async function twoQuotas() {
    const ctx = await base();
    const cnc = await prisma.division.create({ data: { name: 'OP CNC' } });
    const pic = await createUser('divisi', { divisionId: cnc.id });
    const elektro = await prisma.major.create({ data: { name: 'Teknik Elektro' } });
    const second = await prisma.placementRequest.create({
      data: { nomor: 'REQ-2099-2', divisionId: cnc.id, picUserId: pic.id, jumlah: 4, jenis: 'rutin', status: 'disetujui', alasan: 'x', periodeMulai: d(addDays(T, -20)), periodeSelesai: d(addDays(T, 150)), majors: { create: [{ majorId: elektro.id }] } },
    });
    return { ...ctx, second };
  }
  const longDate = (s) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d(s));

  it('satu surat berisi satu baris per kuota, periode gabungan, dan dicetak ulang dari semua kuotanya', async () => {
    const ctx = await twoQuotas();
    const gen = await api().post('/api/v1/letters/generate').set(auth(ctx.hrd.token))
      .send({ type: 'permohonan', schoolId: ctx.school.id, requestIds: [ctx.quota.id, ctx.second.id] });
    expect(gen.status).toBe(201);
    const letter = await prisma.letter.findUnique({ where: { id: gen.body.data.id } });
    expect(letter).toMatchObject({ requestId: ctx.quota.id, requestIds: [ctx.quota.id, ctx.second.id] });
    const table = rendered.at(-1).paragraphs.find((p) => p.table).table;
    expect(table.rows).toEqual([['1', 'Produksi', '3 orang', 'Teknik Mesin'], ['2', 'OP CNC', '4 orang', 'Teknik Elektro']]);
    expect(lastText()).toContain(`${longDate(addDays(T, -20))} - ${longDate(addDays(T, 150))}`);

    await prisma.placementRequest.update({ where: { id: ctx.second.id }, data: { jumlah: 6 } });
    expect((await api().post(`/api/v1/letters/${letter.id}/reprint`).set(auth(ctx.hrd.token))).status).toBe(200);
    expect(rendered.at(-1).paragraphs.find((p) => p.table).table.rows.map((r) => r[2])).toEqual(['3 orang', '6 orang']);
  });

  it('menolak kuota ganda, daftar kosong, dan kuota yang belum disetujui; satu requestId lama tetap diterima', async () => {
    const ctx = await twoQuotas();
    const send = (body) => api().post('/api/v1/letters/generate').set(auth(ctx.hrd.token)).send({ type: 'permohonan', schoolId: ctx.school.id, ...body });
    expect((await send({ requestIds: [ctx.quota.id, ctx.quota.id] })).status).toBe(400);
    expect((await send({ requestIds: [] })).status).toBe(400);
    await prisma.placementRequest.update({ where: { id: ctx.second.id }, data: { status: 'diajukan' } });
    const draft = await send({ requestIds: [ctx.quota.id, ctx.second.id] });
    expect(draft.status).toBe(409);
    expect(draft.body.message).toContain('REQ-2099-2');
    const legacy = await send({ requestId: ctx.quota.id });
    expect(legacy.status).toBe(201);
    expect((await prisma.letter.findUnique({ where: { id: legacy.body.data.id } })).requestIds).toEqual([ctx.quota.id]);
  });
});
