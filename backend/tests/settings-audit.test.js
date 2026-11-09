import { beforeEach, describe, expect, it } from 'vitest';
import { letterTemplates, letterTypes } from '../src/config/letter-templates.js';
import { kepadaFor } from '../src/modules/letters/letters.service.js';
import { prisma } from '../src/config/prisma.js';
import { api, auth, loginAs, resetDb } from './helpers.js';

beforeEach(resetDb);

describe('settings', () => {
  it('menampilkan nilai bawaan untuk kunci yang belum tersimpan', async () => {
    const { token } = await loginAs('hrd');
    const res = await api().get('/api/v1/settings').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.find((s) => s.key === 'cutoff_start_day')).toMatchObject({ value: 26, updatedAt: null });
  });

  it('admin mengubah nilai dan perubahannya tercatat di audit log', async () => {
    const { user, token } = await loginAs('admin');
    const res = await api().patch('/api/v1/settings/reminder_days_before_end').set('Authorization', `Bearer ${token}`).send({ value: 21 });
    expect(res.status).toBe(200);
    expect(res.body.data.value).toBe(21);
    const log = await prisma.auditLog.findFirst({ where: { entity: 'settings' } });
    expect(log).toMatchObject({ action: 'update', oldValue: 30, newValue: 21, userId: user.id });

    const audit = await api().get('/api/v1/audit-logs?entity=settings').set('Authorization', `Bearer ${token}`);
    expect(audit.body.meta.total).toBe(1);
    expect(audit.body.data[0].user).toMatchObject({ id: user.id, role: 'admin' });
  });

  it('menolak nilai yang tidak sesuai, kunci tidak dikenal, dan peran selain admin', async () => {
    const admin = await loginAs('admin');
    const bad = await api().patch('/api/v1/settings/cutoff_start_day').set('Authorization', `Bearer ${admin.token}`).send({ value: 40 });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details[0]).toEqual({ field: 'value', message: 'Nilai maksimal 31.' });
    expect((await api().patch('/api/v1/settings/tidak_ada').set('Authorization', `Bearer ${admin.token}`).send({ value: 1 })).status).toBe(404);
    const hrd = await loginAs('hrd');
    expect((await api().patch('/api/v1/settings/cutoff_start_day').set('Authorization', `Bearer ${hrd.token}`).send({ value: 20 })).status).toBe(403);
  });
});

describe('audit log', () => {
  it('hanya admin dan HRD yang bisa membaca', async () => {
    const { token } = await loginAs('divisi');
    expect((await api().get('/api/v1/audit-logs').set('Authorization', `Bearer ${token}`)).status).toBe(403);
  });
});

describe('template surat ditanam di kode (template klien)', () => {
  const d = { perusahaan: 'PT DTech Inovasi Indonesia', instansi: 'SMK Contoh', mulai: '1 Desember 2026', selesai: '31 Maret 2027', sejak: '9 November 2026' };

  it('setiap jenis surat di database punya template, dan template tidak bisa diubah lewat API', async () => {
    const enumTypes = (await prisma.$queryRaw`SELECT unnest(enum_range(NULL::letter_type))::text AS type`).map((r) => r.type);
    expect([...letterTypes].sort()).toEqual([...enumTypes].sort());
    const admin = await loginAs('admin');
    expect((await api().put('/api/v1/letters/templates/balasan').set(auth(admin.token)).send({ perihal: 'x', body: 'y' })).status).toBe(404);
  });

  it('surat balasan memakai tabel bernomor dan periode PKL', () => {
    const body = letterTemplates.balasan.body({ ...d, peserta: [{ nama: 'Andi', jurusan: 'Teknik Mesin' }] });
    expect(body[0]).toBe('Dengan hormat,');
    expect(body.find((p) => p.table).table).toEqual({ columns: ['No', 'Nama', 'Jurusan'], rows: [['1', 'Andi', 'Teknik Mesin']] });
    expect(body.join(' ')).toContain('dengan periode 1 Desember 2026 sampai 31 Maret 2027');
  });

  it('surat pelanggaran dan pemberhentian menuliskan pelanggarannya, surat ditarik instansi tidak', () => {
    const peserta = [{ nama: 'Andi', divisi: 'Produksi', pelanggaran: 'Tidak hadir dua minggu tanpa keterangan.' }];
    const tableOf = (type) => letterTemplates[type].body({ ...d, peserta }).find((p) => p.table).table;
    expect(tableOf('pengembalian').columns).toEqual(['No', 'Nama', 'Divisi']);
    expect(tableOf('pengembalian_pelanggaran').rows[0]).toContain('Tidak hadir dua minggu tanpa keterangan.');
    expect(tableOf('pemberhentian').columns).toEqual(['No', 'Nama', 'Kategori Pelanggaran']);
    expect(letterTemplates.pengembalian.body({ ...d, peserta }).join(' ')).toContain('terhitung sejak tanggal 9 November 2026');
  });

  it('tujuan surat: Kepala Sekolah untuk sekolah, Kaprodi untuk kampus; surat keterangan tanpa tujuan', () => {
    expect(kepadaFor({ name: 'SMK Contoh', type: 'smk' }, 'Teknik Mesin')).toEqual(['Kepala Sekolah', 'SMK Contoh']);
    expect(kepadaFor({ name: 'Universitas Contoh', type: 'universitas' }, 'Teknik Listrik Industri')).toEqual(['Kaprodi Teknik Listrik Industri', 'Universitas Contoh']);
    expect(kepadaFor({ name: 'Politeknik Contoh', type: 'politeknik' })).toEqual(['Ketua Program Studi', 'Politeknik Contoh']);
    expect(letterTemplates.keterangan_pkl.kepada).toBe(false);
  });
});
