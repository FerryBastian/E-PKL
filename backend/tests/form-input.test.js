import { afterEach, describe, expect, it } from 'vitest';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { formDate, formId, formNumber } from '../src/config/zod.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import { submitBody } from '../src/modules/evaluations/evaluations.schema.js';
import { createBody as createChangeBody } from '../src/modules/placement-changes/placement-changes.schema.js';
import { toProfile } from '../src/modules/users/users.repository.js';
import { TTD, api, auth, loginAs, resetDb } from './helpers.js';

// Isian formulir yang dikosongkan (audit 2026-11-19): dulu "" menjadi 0, jadi nilai kosong tersimpan sebagai 0 dan pilihan
// kosong ditolak dengan "Nilai minimal 0.".
const messages = (result) => result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);

describe('isian angka, pilihan, dan tanggal yang kosong', () => {
  it('nilai kosong ditolak, bukan disimpan sebagai 0; angka sah tetap diterima', () => {
    const empty = submitBody.safeParse({ aspek: [{ nama: 'K3', nilai: '' }, { nama: 'Disiplin', nilai: null }], tandaTangan: TTD });
    expect(messages(empty)).toEqual(['aspek.0.nilai: Isi nilai 0 sampai 100.', 'aspek.1.nilai: Isi nilai 0 sampai 100.']);
    expect(submitBody.parse({ aspek: [{ nama: 'K3', nilai: '0' }, { nama: 'Disiplin', nilai: 85 }], tandaTangan: TTD }).aspek.map((a) => a.nilai)).toEqual([0, 85]);
    expect(messages(submitBody.safeParse({ aspek: [{ nama: 'K3', nilai: '101' }], tandaTangan: TTD }))).toEqual(['aspek.0.nilai: Nilai 0 sampai 100.']);
  });

  it('pilihan kosong menyebut apa yang perlu dipilih', () => {
    const result = createChangeBody.safeParse({ participantId: '', jenis: 'rolling', toDivisionId: '', alasan: 'x', tanggalMulai: '' });
    expect(messages(result)).toEqual(expect.arrayContaining(['participantId: Pilih peserta.', 'toDivisionId: Pilih divisi tujuan.', 'tanggalMulai: Isi tanggal.']));
  });

  it('helper: kosong, null, teks bukan angka, dan nilai yang boleh kosong', () => {
    const id = formId('Pilih divisi.');
    expect(id.safeParse('').error.issues[0].message).toBe('Pilih divisi.');
    expect(id.safeParse(null).error.issues[0].message).toBe('Pilih divisi.');
    expect(id.parse('12')).toBe(12);
    expect(id.nullable().optional().parse(null)).toBeNull();
    expect(formNumber().safeParse('abc').error.issues[0].message).toBe('Isi dengan angka.');
    expect(formNumber((n) => n.int()).safeParse('7.5').error.issues[0].message).toBe('Isi dengan bilangan bulat.');
    expect(formDate().safeParse('').error.issues.map((i) => i.message)).toEqual(['Isi tanggal.']);
    expect(formDate().safeParse('2026-13-40').error.issues.map((i) => i.message)).toEqual(['Tanggal tidak valid.']);
  });
});

describe('respons error', () => {
  afterEach(() => { env.nodeEnv = 'test'; });

  it('jejak kode tidak pernah dikirim ke browser, juga di mode development', () => {
    env.nodeEnv = 'development';
    let body;
    const res = { status: () => res, json: (b) => { body = b; } };
    errorHandler(new Error('rusak di /home/server/src/x.js'), { id: 'req-1' }, res, () => {});
    expect(body).toEqual({ success: false, message: 'Terjadi kesalahan pada server. Silakan coba lagi.', error: { code: 'INTERNAL_ERROR', requestId: 'req-1' } });
  });
});

describe('profil masuk pendaftar mandiri', () => {
  it('membawa jurusannya, supaya program yang tidak membuka jurusan itu ditandai', () => {
    expect(toProfile({ id: 1, role: 'mahasiswa', studentProfile: { kategori: 'mahasiswa', majorId: 7 } })).toMatchObject({ jurusanId: 7, kategoriPelamar: 'mahasiswa' });
    expect(toProfile({ id: 2, role: 'mahasiswa', studentProfile: null })).toMatchObject({ jurusanId: null });
  });
});

describe('pencarian audit log memakai label yang terlihat', () => {
  it('kode tindakan dan jenis data hasil pencocokan label ikut dicari', async () => {
    await resetDb();
    const admin = await loginAs('admin');
    await prisma.auditLog.createMany({ data: [
      { entity: 'mou', entityId: 1, action: 'approve', userId: admin.user.id },
      { entity: 'nurturings', entityId: 2, action: 'schedule', userId: admin.user.id },
      { entity: 'users', entityId: 3, action: 'update', userId: admin.user.id },
    ] });
    const find = async (query) => (await api().get(`/api/v1/audit-logs?${query}`).set(auth(admin.token))).body.data.map((r) => r.action).sort();
    expect(await find('search=Disetujui')).toEqual([]);
    expect(await find('search=Disetujui&aksi=approve')).toEqual(['approve']);
    expect(await find('search=Nurturing&jenis=nurturings')).toEqual(['schedule']);
  });
});
