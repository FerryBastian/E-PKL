import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createMou, createSchool, loginAs, resetDb } from './helpers.js';

const T = today();
beforeEach(resetDb);

describe('sekolah', () => {
  it('HRD menambah, mengubah, dan menghapus (soft) sekolah', async () => {
    const { token } = await loginAs('hrd');
    const created = await api().post('/api/v1/schools').set(auth(token))
      .send({ name: 'SMK Negeri Uji', type: 'smk', contactEmail: 'TU@SMKUJI.test', contactPhone: '' });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ contactEmail: 'tu@smkuji.test', contactPhone: null, mou: { state: 'tidak_ada' } });
    const id = created.body.data.id;

    expect((await api().patch(`/api/v1/schools/${id}`).set(auth(token)).send({ address: 'Jl. Uji 1' })).body.data.address).toBe('Jl. Uji 1');
    expect((await api().post('/api/v1/schools').set(auth(token)).send({ name: 'X', type: 'pesantren' })).status).toBe(400);

    expect((await api().delete(`/api/v1/schools/${id}`).set(auth(token))).status).toBe(204);
    expect((await api().get(`/api/v1/schools/${id}`).set(auth(token))).status).toBe(404);
    expect((await api().get('/api/v1/schools').set(auth(token))).body.meta.total).toBe(0);
  });

  it('ringkasan dan filter status MOU dihitung dari tanggal', async () => {
    const { token } = await loginAs('hrd');
    const aktif = await createSchool({ name: 'A Aktif' });
    await createMou(aktif.id, { tanggalMulai: addDays(T, -10), tanggalBerakhir: addDays(T, 400) });
    const habis = await createSchool({ name: 'B Akan Berakhir' });
    await createMou(habis.id, { tanggalMulai: addDays(T, -300), tanggalBerakhir: addDays(T, 40) });
    const lewat = await createSchool({ name: 'C Lewat' });
    await createMou(lewat.id, { tanggalMulai: addDays(T, -300), tanggalBerakhir: addDays(T, -2) });
    await createSchool({ name: 'D Tanpa' });

    const all = await api().get('/api/v1/schools').set(auth(token));
    expect(all.body.data.map((s) => [s.name, s.mou.state])).toEqual([
      ['A Aktif', 'aktif'], ['B Akan Berakhir', 'akan_berakhir'], ['C Lewat', 'kedaluwarsa'], ['D Tanpa', 'tidak_ada'],
    ]);
    const names = async (mou) => (await api().get(`/api/v1/schools?mou=${mou}`).set(auth(token))).body.data.map((s) => s.name);
    expect(await names('aktif')).toEqual(['A Aktif', 'B Akan Berakhir']);
    expect(await names('akan_berakhir')).toEqual(['B Akan Berakhir']);
    expect(await names('tidak_aktif')).toEqual(['C Lewat', 'D Tanpa']);
  });

  it('divisi dan sekolah tidak bisa membuka data sekolah', async () => {
    for (const role of ['divisi', 'pemohon']) {
      const { token } = await loginAs(role);
      expect((await api().get('/api/v1/schools').set(auth(token))).status).toBe(403);
    }
  });
});

describe('referensi divisi, workshop, jurusan', () => {
  it('nama unik tanpa memperhatikan huruf besar kecil', async () => {
    const { token } = await loginAs('hrd');
    expect((await api().post('/api/v1/divisions').set(auth(token)).send({ name: 'Produksi' })).status).toBe(201);
    const dup = await api().post('/api/v1/divisions').set(auth(token)).send({ name: 'produksi' });
    expect(dup.status).toBe(409);
    expect(dup.body.error.details[0]).toEqual({ field: 'name', message: 'Nama divisi sudah dipakai.' });
    expect((await api().post('/api/v1/majors').set(auth(token)).send({ name: 'Teknik Mesin' })).status).toBe(201);
    expect((await api().post('/api/v1/majors').set(auth(token)).send({ name: 'TEKNIK MESIN' })).status).toBe(409);
  });

  it('workshop hanya bisa dibuat di divisi aktif; data nonaktif tersembunyi dari peran lain', async () => {
    const hrd = await loginAs('hrd');
    const division = (await api().post('/api/v1/divisions').set(auth(hrd.token)).send({ name: 'Maintenance' })).body.data;
    const ws = await api().post('/api/v1/workshops').set(auth(hrd.token)).send({ divisionId: division.id, name: 'WS Mekanik' });
    expect(ws.status).toBe(201);
    await api().patch(`/api/v1/divisions/${division.id}`).set(auth(hrd.token)).send({ isActive: false });
    const blocked = await api().post('/api/v1/workshops').set(auth(hrd.token)).send({ divisionId: division.id, name: 'WS Baru' });
    expect(blocked.status).toBe(400);

    const divisi = await loginAs('divisi');
    expect((await api().get('/api/v1/divisions?includeInactive=true').set(auth(divisi.token))).body.meta.total).toBe(0);
    const staffView = await api().get('/api/v1/divisions?includeInactive=true').set(auth(hrd.token));
    expect(staffView.body.data[0]).toMatchObject({ name: 'Maintenance', isActive: false, workshops: [{ name: 'WS Mekanik' }] });
    expect((await api().post('/api/v1/divisions').set(auth(divisi.token)).send({ name: 'X' })).status).toBe(403);
  });

  it('deskripsi divisi dan kegiatan workshop untuk beranda publik bisa diisi dan dikosongkan', async () => {
    const { token } = await loginAs('hrd');
    const division = (await api().post('/api/v1/divisions').set(auth(token)).send({ name: 'Logistik', deskripsi: 'Mengelola gudang.' })).body.data;
    expect(division.deskripsi).toBe('Mengelola gudang.');
    const ws = (await api().post('/api/v1/workshops').set(auth(token)).send({ divisionId: division.id, name: 'WS Gudang', kegiatan: 'Stock opname\nPenataan rak' })).body.data;
    expect(ws.kegiatan).toBe('Stock opname\nPenataan rak');
    const cleared = await api().patch(`/api/v1/divisions/${division.id}`).set(auth(token)).send({ deskripsi: '  ' });
    expect(cleared.body.data.deskripsi).toBeNull();
    const long = await api().patch(`/api/v1/workshops/${ws.id}`).set(auth(token)).send({ kegiatan: 'x'.repeat(1001) });
    expect(long.status).toBe(400);
  });
});
