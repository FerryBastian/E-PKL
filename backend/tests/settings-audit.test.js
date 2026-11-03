import { beforeEach, describe, expect, it } from 'vitest';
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
    expect(log).toMatchObject({ action: 'update', oldValue: 14, newValue: 21, userId: user.id });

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

describe('template surat (administrator)', () => {
  it('admin menyimpan versi baru; variabel tidak dikenal ditolak; HRD hanya membaca; surat baru memakai versi terbaru', async () => {
    const admin = await loginAs('admin');
    const hrd = await loginAs('hrd');
    const list = await api().get('/api/v1/letters/templates').set(auth(hrd.token));
    expect(list.status).toBe(200);
    const balasan = list.body.data.find((t) => t.type === 'balasan');
    expect(balasan.variables).toContain('sekolah');

    expect((await api().put('/api/v1/letters/templates/balasan').set(auth(hrd.token)).send({ perihal: 'Balasan PKL', body: balasan.body })).status).toBe(403);
    const typo = await api().put('/api/v1/letters/templates/balasan').set(auth(admin.token)).send({ perihal: 'Balasan PKL', body: `${balasan.body}\n\n{{sekola}}` });
    expect(typo.status).toBe(400);
    expect(typo.body.error.details[0].message).toContain('{{sekola}}');

    const saved = await api().put('/api/v1/letters/templates/balasan').set(auth(admin.token)).send({ perihal: 'Balasan Permohonan PKL (revisi)', body: balasan.body });
    expect(saved.body.data).toMatchObject({ perihal: 'Balasan Permohonan PKL (revisi)', bawaan: false });
    const again = await api().put('/api/v1/letters/templates/balasan').set(auth(admin.token)).send({ perihal: 'Balasan v3', body: balasan.body });
    expect(again.body.data.version).toBe(saved.body.data.version + 1);
    expect(await prisma.letterTemplate.count({ where: { type: 'balasan', isActive: true } })).toBe(1);
  });
});
