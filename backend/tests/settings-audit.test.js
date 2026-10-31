import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { api, loginAs, resetDb } from './helpers.js';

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
