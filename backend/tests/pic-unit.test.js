import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { api, auth, companyId, createUser, loginAs, resetDb } from './helpers.js';

// Satu penempatan (divisi dan workshop) hanya punya satu PIC Divisi aktif (keputusan pengguna 2026-11-14). PIC tingkat
// divisi, tanpa workshop, juga satu per divisi. Akun nonaktif tidak dihitung.
beforeEach(resetDb);

async function setup() {
  const produksi = await prisma.division.create({ data: { name: 'Produksi' } });
  const maintenance = await prisma.division.create({ data: { name: 'Maintenance' } });
  const wsA = await prisma.workshop.create({ data: { divisionId: produksi.id, name: 'WS Perakitan' } });
  const wsB = await prisma.workshop.create({ data: { divisionId: produksi.id, name: 'WS Las' } });
  const admin = await loginAs('admin');
  let n = 0;
  const create = (body) => api().post('/api/v1/users').set(auth(admin.token)).send({ name: `PIC ${++n}`, email: `pic${n}@uji.test`, role: 'divisi', ...body });
  const update = (id, body) => api().patch(`/api/v1/users/${id}`).set(auth(admin.token)).send(body);
  return { produksi, maintenance, wsA, wsB, admin, create, update };
}

describe('satu PIC per divisi dan workshop (akun dari menu Pengguna)', () => {
  it('akun kedua di divisi dan workshop yang sama ditolak dengan pesan yang menyebut PIC-nya', async () => {
    const ctx = await setup();
    const first = await ctx.create({ divisionId: ctx.produksi.id, workshopId: ctx.wsA.id });
    expect(first.status).toBe(201);
    const dup = await ctx.create({ divisionId: ctx.produksi.id, workshopId: ctx.wsA.id });
    expect(dup.status).toBe(409);
    expect(dup.body.error.details[0].field).toBe('workshopId');
    expect(dup.body.error.details[0].message).toContain('Divisi Produksi, workshop WS Perakitan');
    expect(dup.body.error.details[0].message).toContain(first.body.data.name);
    expect(await prisma.user.count({ where: { role: 'divisi' } })).toBe(1);
  });

  it('workshop lain di divisi yang sama, divisi lain, dan PIC tingkat divisi masing-masing boleh', async () => {
    const ctx = await setup();
    expect((await ctx.create({ divisionId: ctx.produksi.id, workshopId: ctx.wsA.id })).status).toBe(201);
    expect((await ctx.create({ divisionId: ctx.produksi.id, workshopId: ctx.wsB.id })).status).toBe(201);
    expect((await ctx.create({ divisionId: ctx.produksi.id })).status).toBe(201);
    expect((await ctx.create({ divisionId: ctx.maintenance.id })).status).toBe(201);
    const second = await ctx.create({ divisionId: ctx.produksi.id });
    expect(second.status).toBe(409);
    expect(second.body.error.details[0].field).toBe('divisionId');
    expect(second.body.error.details[0].message).toContain('tingkat divisi');
  });

  it('akun nonaktif tidak menghalangi; mengaktifkannya lagi saat penempatannya sudah dipegang PIC lain ditolak', async () => {
    const ctx = await setup();
    const old = await ctx.create({ divisionId: ctx.produksi.id, workshopId: ctx.wsA.id });
    expect((await ctx.update(old.body.data.id, { isActive: false })).status).toBe(200);
    const replacement = await ctx.create({ divisionId: ctx.produksi.id, workshopId: ctx.wsA.id });
    expect(replacement.status).toBe(201);
    const back = await ctx.update(old.body.data.id, { isActive: true });
    expect(back.status).toBe(409);
    expect(back.body.error.details[0].message).toContain(replacement.body.data.name);
    expect((await prisma.user.findUnique({ where: { id: old.body.data.id } })).isActive).toBe(false);
  });

  it('memindahkan PIC ke penempatan yang sudah dipegang ditolak; mengubah data lain di penempatan sendiri tetap boleh', async () => {
    const ctx = await setup();
    const a = await ctx.create({ divisionId: ctx.produksi.id, workshopId: ctx.wsA.id });
    const b = await ctx.create({ divisionId: ctx.produksi.id, workshopId: ctx.wsB.id });
    const move = await ctx.update(b.body.data.id, { workshopId: ctx.wsA.id });
    expect(move.status).toBe(409);
    expect(move.body.error.details[0].message).toContain(a.body.data.name);
    expect((await ctx.update(a.body.data.id, { name: 'PIC Perakitan' })).body.data.name).toBe('PIC Perakitan');
    expect((await prisma.user.findUnique({ where: { id: b.body.data.id } })).workshopId).toBe(ctx.wsB.id);
  });

  it('peran lain tidak terpengaruh: HRD dan admin tidak punya penempatan', async () => {
    const ctx = await setup();
    expect((await ctx.create({ role: 'hrd' })).status).toBe(201);
    expect((await ctx.create({ role: 'hrd' })).status).toBe(201);
  });
});

describe('batas di database', () => {
  it('dua PIC aktif di penempatan yang sama ditolak walau ditulis langsung, termasuk PIC tingkat divisi', async () => {
    const ctx = await setup();
    await createUser('divisi', { divisionId: ctx.produksi.id, workshopId: ctx.wsA.id });
    await expect(createUser('divisi', { divisionId: ctx.produksi.id, workshopId: ctx.wsA.id })).rejects.toThrow();
    await createUser('divisi', { divisionId: ctx.produksi.id });
    await expect(createUser('divisi', { divisionId: ctx.produksi.id })).rejects.toThrow();
    // Nonaktif tidak dihitung, dan penempatan lain bebas.
    await createUser('divisi', { divisionId: ctx.produksi.id, workshopId: ctx.wsA.id, isActive: false });
    await createUser('divisi', { divisionId: ctx.produksi.id, workshopId: ctx.wsB.id });
  });
});

describe('login karyawan DBIS ke penempatan yang sudah punya PIC', () => {
  it('ditolak dengan pesan yang menyebut PIC-nya; bila PIC lama nonaktif, karyawan itu bisa masuk', async () => {
    const admin = await loginAs('admin');
    const dtech = await companyId('dtech');
    const welding = await prisma.division.create({ data: { name: 'WELDING', companyId: dtech } });
    const bener = await prisma.workshop.create({ data: { divisionId: welding.id, name: 'WORKSHOP BENER' } });
    const pic = await createUser('divisi', { divisionId: welding.id, workshopId: bener.id, companyId: dtech, name: 'PIC Welding Lama' });
    const listed = await api().get('/api/v1/job-mappings').set(auth(admin.token));
    expect(listed.body.data).toEqual([]);
    const masuk = () => api().post('/api/v1/auth/login').send({ email: 'budi.welding', password: 'sandi-karyawan-uji' });
    await masuk();
    const [row] = (await api().get('/api/v1/job-mappings').set(auth(admin.token))).body.data;
    await api().patch(`/api/v1/job-mappings/${row.id}`).set(auth(admin.token)).send({ role: 'divisi' });

    const blocked = await masuk();
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('PIC_CONFLICT');
    expect(blocked.body.message).toContain('PIC Welding Lama');
    expect(blocked.body.message).toContain('WORKSHOP BENER');
    expect(await prisma.user.count({ where: { dbisId: 'DT-1002' } })).toBe(0);

    await prisma.user.update({ where: { id: pic.id }, data: { isActive: false } });
    const ok = await masuk();
    expect(ok.status).toBe(200);
    expect(ok.body.data.user).toMatchObject({ role: 'divisi', workshop: { name: 'WORKSHOP BENER' } });
  });
});
