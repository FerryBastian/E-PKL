import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { clearLookupCache } from '../src/modules/institutions/lookup.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createFile, createMou, createSchool, createUser, inboxOf, loginAs, resetDb } from './helpers.js';

const original = { ...env.institutionLookup };
beforeEach(async () => {
  await resetDb();
  clearLookupCache();
  env.institutionLookup = { apiIndonesiaKey: '', freeSchoolLookup: true };
});
afterEach(() => {
  env.institutionLookup = original;
  vi.restoreAllMocks();
});

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const mine = (token) => api().get('/api/v1/my/institution').set(auth(token));
const save = (token, body) => api().put('/api/v1/my/institution').set(auth(token)).send(body);
const manual = { name: 'SMK Harapan Baru', type: 'smk', address: 'Jl. Melati 5', city: 'Kota Salatiga', province: 'Jawa Tengah' };

describe('pencarian data sekolah dan kampus', () => {
  it('tanpa key API Indonesia: sekolah dari API komunitas (dirapikan dan disimpan sementara), kampus diisi manual', async () => {
    const { token } = await loginAs('pemohon');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({
      dataSekolah: [{
        npsn: '20328460', sekolah: 'SMKN 2 SALATIGA', bentuk: 'SMK', status: 'N', alamat_jalan: 'JL. PARIKESIT KEL. DUKUH',
        kecamatan: 'Kec. Sidomukti', kabupaten_kota: 'Kota Salatiga', propinsi: 'Prov. Jawa Tengah',
      }],
    }));
    const res = await api().get('/api/v1/my/institution/search').query({ jenis: 'sekolah', q: 'smkn 2 salatiga' }).set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      source: 'komunitas',
      items: [{
        kind: 'sekolah', id: '20328460', npsn: '20328460', kampusId: null, name: 'SMKN 2 SALATIGA', jenis: 'SMK', type: 'smk', status: 'Negeri',
        address: 'JL. PARIKESIT KEL. DUKUH', city: 'Kota Salatiga', province: 'Jawa Tengah', complete: true,
      }],
    });
    expect(String(fetchMock.mock.calls[0][0])).toContain('api-sekolah-indonesia.vercel.app/sekolah/s?sekolah=smkn%202%20salatiga');
    await api().get('/api/v1/my/institution/search').query({ jenis: 'sekolah', q: 'SMKN 2  Salatiga' }).set(auth(token));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // "SMK Negeri" dicari sebagai "SMKN"; bila kosong, ketikan asli dicoba.
    fetchMock.mockResolvedValueOnce(json({ dataSekolah: [] })).mockResolvedValueOnce(json({ dataSekolah: [] }));
    await api().get('/api/v1/my/institution/search').query({ jenis: 'sekolah', q: 'SMK Negeri 9 Salatiga' }).set(auth(token));
    expect(String(fetchMock.mock.calls.at(-2)[0])).toContain('sekolah=SMKN%209%20Salatiga');
    expect(String(fetchMock.mock.calls.at(-1)[0])).toContain('sekolah=SMK%20Negeri%209%20Salatiga');

    const campus = await api().get('/api/v1/my/institution/search').query({ jenis: 'kampus', q: 'politeknik' }).set(auth(token));
    expect(campus.body.data).toEqual({ source: null, items: [] });
    expect((await api().get('/api/v1/my/institution/search').query({ jenis: 'sekolah', q: 'sm' }).set(auth(token))).status).toBe(400);
  });

  it('dengan key: API Indonesia dipanggil dengan x-api-key; detail sekolah melengkapi alamat dan wilayah', async () => {
    env.institutionLookup = { apiIndonesiaKey: 'aip_live_uji', freeSchoolLookup: true };
    const { token } = await loginAs('pemohon');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/sekolah/search') || String(url).includes('/sekolah?q=')) return json({ data: [{ npsn: '20219557', name: 'SMA NEGERI 3 BANDUNG', jenis: 'SMA', status: 'Negeri' }] });
      if (String(url).includes('/sekolah/20219557')) {
        return json({ data: { npsn: '20219557', name: 'SMA NEGERI 3 BANDUNG', jenis: 'SMA', status: 'Negeri', address: 'Jl. Belitung No. 8', province_name: 'JAWA BARAT', regency_name: 'KOTA BANDUNG' } });
      }
      return json({ data: [{ id: 'pt_001', name: 'INSTITUT TEKNOLOGI BANDUNG', jenis: 'institut', kelompok: 'PTN', address: 'Jl. Ganesha No. 10', province_name: 'JAWA BARAT', regency_name: 'KOTA BANDUNG' }] });
    });
    const school = await api().get('/api/v1/my/institution/search').query({ jenis: 'sekolah', q: 'sma negeri 3' }).set(auth(token));
    expect(school.body.data.source).toBe('apiindonesia');
    expect(school.body.data.items[0]).toMatchObject({ npsn: '20219557', type: 'sma', complete: false, city: null });
    expect(fetchMock.mock.calls[0][1].headers['x-api-key']).toBe('aip_live_uji');

    const byNpsn = await api().get('/api/v1/my/institution/search').query({ jenis: 'sekolah', q: '20219557' }).set(auth(token));
    expect(byNpsn.status).toBe(200);
    expect(String(fetchMock.mock.calls.at(-1)[0])).toContain('/sekolah?q=20219557&per_page=20');

    const detail = await api().get('/api/v1/my/institution/detail').query({ jenis: 'sekolah', id: '20219557' }).set(auth(token));
    expect(detail.body.data).toMatchObject({ address: 'Jl. Belitung No. 8', city: 'KOTA BANDUNG', province: 'JAWA BARAT', complete: true });

    const campus = await api().get('/api/v1/my/institution/search').query({ jenis: 'kampus', q: 'teknologi bandung' }).set(auth(token));
    expect(campus.body.data.items[0]).toMatchObject({ kind: 'kampus', kampusId: 'pt_001', type: 'lainnya', complete: true });
    expect(String(fetchMock.mock.calls.at(-1)[0])).toContain('/kampus/search?q=teknologi%20bandung');
  });

  it('saran diurutkan menurut relevansi: nama diawali ketikan, lalu kata diawali ketikan, lalu sisanya', async () => {
    env.institutionLookup = { apiIndonesiaKey: 'aip_live_uji', freeSchoolLookup: true };
    const { token } = await loginAs('pemohon');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({
      data: [
        { id: 'a', name: 'Akademi Bina Sarana' }, { id: 'b', name: 'Universitas Kristen Satya Wacana' }, { id: 'c', name: 'Satya Negara University' },
      ],
    }));
    const res = await api().get('/api/v1/my/institution/search').query({ jenis: 'kampus', q: 'sat' }).set(auth(token));
    expect(res.body.data.items.map((i) => i.id)).toEqual(['c', 'b', 'a']);
  });

  it('sumber data gagal atau lambat: 503 supaya pengguna mengisi manual; staf tidak punya akses', async () => {
    const { token } = await loginAs('pemohon');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('timeout'));
    const res = await api().get('/api/v1/my/institution/search').query({ jenis: 'sekolah', q: 'smk negeri' }).set(auth(token));
    expect(res.status).toBe(503);
    // Sambungan yang gagal dicoba ulang sekali, lalu pencarian berhenti dengan 503.
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.body.error.code).toBe('LOOKUP_UNAVAILABLE');
    const hrd = await loginAs('hrd');
    expect((await mine(hrd.token)).status).toBe(403);
  });
});

describe('identitas instansi akun pemohon', () => {
  it('isian manual membuat instansi baru tanpa MOU dan menautkan akun, tanpa pesan ke HRD saat baru mendaftar', async () => {
    await createUser('hrd', { email: 'hrd@uji.test' });
    const { token, user } = await loginAs('pemohon', { name: 'Bu Sari' });
    expect((await mine(token)).body.data).toMatchObject({ school: null, locked: false, lookup: { sekolah: 'komunitas', kampus: null } });

    const res = await save(token, { ...manual, npsn: '' });
    expect(res.status).toBe(200);
    expect(res.body.data.school).toMatchObject({ name: 'SMK Harapan Baru', city: 'Kota Salatiga', npsn: null, mouAktif: false });
    const school = await prisma.school.findFirst({ where: { name: 'SMK Harapan Baru' } });
    expect(school).toMatchObject({ selfRegistered: true, createdBy: user.id, contactName: 'Bu Sari', contactEmail: user.email });
    expect((await prisma.user.findUnique({ where: { id: user.id } })).schoolId).toBe(school.id);
    // HRD baru diberi tahu saat pelamar pertama dari instansi ini dijadwalkan interview (tests/selection.test.js).
    expect(await prisma.notificationOutbox.count({ where: { recipient: 'hrd@uji.test' } })).toBe(0);

    // Profil sesi ikut memuat instansi, dipakai frontend untuk berhenti mengarahkan ke form identitas.
    expect((await api().get('/api/v1/auth/me').set(auth(token))).body.data.school).toMatchObject({ id: school.id });
  });

  it('akun lain dengan NPSN yang sama memakai instansi yang sama; instansi buatan HRD dicocokkan lewat nama', async () => {
    await createUser('hrd', { email: 'hrd@uji.test' });
    const first = await loginAs('pemohon');
    await save(first.token, { ...manual, npsn: '20328460' });
    const second = await loginAs('pemohon');
    await save(second.token, { ...manual, name: 'SMKN 2 Salatiga (ditulis lain)', npsn: '20328460' });
    expect(await prisma.school.count({ where: { npsn: '20328460' } })).toBe(1);
    // Akun kedua meminta persetujuan ke akun pertama, bukan ke HRD, dan instansi baru belum disampaikan ke HRD.
    expect(await prisma.notificationOutbox.count({ where: { recipient: 'hrd@uji.test' } })).toBe(0);

    const existing = await createSchool({ name: 'SMK Bermou' });
    await createMou(existing.id, { tanggalMulai: addDays(today(), -10), tanggalBerakhir: addDays(today(), 300) });
    const third = await loginAs('pemohon');
    const res = await save(third.token, { ...manual, name: 'smk bermou', npsn: '20111111' });
    // Instansi yang sudah punya data tidak dilengkapi dari isian akun luar, dan akunnya menunggu persetujuan HRD.
    expect(res.body.data.school).toMatchObject({ id: existing.id, name: 'SMK Bermou', npsn: null, mouAktif: true });
    expect(res.body.data).toMatchObject({ menunggu: true, penyetuju: 'hrd' });
    expect(await prisma.school.count()).toBe(2);
  });

  it('validasi isian dan instansi terkunci setelah akun mengirim pengajuan', async () => {
    const { token, user } = await loginAs('pemohon');
    const invalid = await save(token, { ...manual, npsn: '123', type: '', city: '' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details).toEqual(expect.arrayContaining([
      { field: 'npsn', message: 'NPSN terdiri dari 8 angka.' },
      { field: 'type', message: 'Pilih jenis instansi.' },
      { field: 'city', message: 'Wajib diisi.' },
    ]));

    await save(token, manual);
    const school = await prisma.school.findFirst({ where: { name: manual.name } });
    const division = await prisma.division.create({ data: { name: 'Produksi' } });
    const pic = await createUser('divisi', { divisionId: division.id });
    const quota = await prisma.placementRequest.create({
      data: {
        nomor: 'REQ-2099-0001', divisionId: division.id, picUserId: pic.id, jumlah: 1, jenis: 'rutin', status: 'dibuka', alasan: 'x',
        periodeMulai: new Date(), periodeSelesai: new Date(), batasPendaftaran: new Date(),
      },
    });
    const surat = await createFile('surat_pengajuan');
    await prisma.application.create({
      data: {
        noRegistrasi: 'REG-2099-0001', requestId: quota.id, schoolId: school.id, source: 'sekolah', submittedByUserId: user.id,
        contactName: 'x', contactEmail: 'x@uji.test', contactPhone: '0811', suratPengajuanFileId: surat.id,
      },
    });
    expect((await mine(token)).body.data.locked).toBe(true);
    const res = await save(token, { ...manual, name: 'SMK Lain' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_STATE');
  });
});

// Persetujuan bergabung dengan instansi (audit keamanan 2026-11-13).
describe('persetujuan akun instansi', () => {
  const quotaFor = async (school) => {
    const division = await prisma.division.create({ data: { name: 'Produksi' } });
    const pic = await createUser('divisi', { divisionId: division.id });
    const quota = await prisma.placementRequest.create({
      data: { nomor: 'REQ-2099-0009', divisionId: division.id, picUserId: pic.id, jumlah: 1, jenis: 'rutin', status: 'dibuka', alasan: 'x', periodeMulai: new Date(), periodeSelesai: new Date(), batasPendaftaran: new Date() },
    });
    return async (submittedByUserId) => prisma.application.create({
      data: {
        noRegistrasi: `REG-2099-${submittedByUserId}`, requestId: quota.id, schoolId: school.id, source: 'sekolah', submittedByUserId,
        contactName: 'x', contactEmail: 'x@uji.test', contactPhone: '0811', suratPengajuanFileId: (await createFile('surat_pengajuan')).id,
      },
    });
  };
  const get = (token, path) => api().get(`/api/v1${path}`).set(auth(token));
  // Sejak 2026-11-18 persetujuan akun instansi tidak mengirim email atau WhatsApp; sejak 2026-11-19 diberitahukan lewat
  // notifikasi aplikasi.
  const noMessages = async () => expect(await prisma.notificationOutbox.count()).toBe(0);

  it('akun pertama instansi baru langsung aktif; akun berikutnya menunggu persetujuan dan hanya melihat kirimannya sendiri', async () => {
    const first = await loginAs('pemohon');
    expect((await save(first.token, manual)).body.data).toMatchObject({ menunggu: false, penyetuju: null });
    const school = await prisma.school.findFirst({ where: { name: manual.name } });
    const second = await loginAs('pemohon');
    expect((await save(second.token, manual)).body.data).toMatchObject({ menunggu: true, penyetuju: 'instansi' });
    const [ask] = await inboxOf(first.user.id, 'akun-instansi-minta-gabung');
    expect(ask).toMatchObject({ judul: `${second.user.name} minta bergabung ke ${manual.name}`, tautan: '/identitas-instansi' });
    expect((await get(second.token, '/auth/me')).body.data.institutionPending).toBe(true);

    const application = await quotaFor(school);
    await application(first.user.id);
    expect((await get(first.token, '/applications')).body.data).toHaveLength(1);
    expect((await get(second.token, '/applications')).body.data).toEqual([]);
    for (const path of ['/my/students', '/my/messages', '/my/mou', '/my/institution/accounts']) {
      const res = await get(second.token, path);
      expect(res.status, path).toBe(403);
      expect(res.body.error.code, path).toBe('INSTITUTION_PENDING');
    }

    const accounts = (await get(first.token, '/my/institution/accounts')).body.data;
    expect(accounts.map((a) => [a.email, a.menunggu])).toEqual([[second.user.email, true], [first.user.email, false]]);
    const approved = await api().post(`/api/v1/my/institution/accounts/${second.user.id}/approve`).set(auth(first.token));
    expect(approved.status).toBe(200);
    expect((await get(second.token, '/applications')).body.data).toHaveLength(1);
    expect((await get(second.token, '/my/students')).status).toBe(200);
    expect((await inboxOf(second.user.id, 'akun-instansi-disetujui')).map((n) => n.judul)).toEqual([`Permintaan bergabung ke ${manual.name} disetujui`]);
    await noMessages();
    expect((await api().post(`/api/v1/my/institution/accounts/${second.user.id}/approve`).set(auth(first.token))).status).toBe(404);
  });

  it('permintaan yang ditolak melepas tautan instansi; pengajuan kiriman sendiri tetap terlihat dan instansi bisa dipilih lagi', async () => {
    const first = await loginAs('pemohon');
    await save(first.token, manual);
    const school = await prisma.school.findFirst({ where: { name: manual.name } });
    const stranger = await loginAs('pemohon');
    await save(stranger.token, manual);
    const application = await quotaFor(school);
    await application(stranger.user.id);
    const rejected = await api().post(`/api/v1/my/institution/accounts/${stranger.user.id}/reject`).set(auth(first.token));
    expect(rejected.body.data.map((a) => a.email)).toEqual([first.user.email]);
    expect((await prisma.user.findUnique({ where: { id: stranger.user.id } })).schoolId).toBeNull();
    expect((await get(stranger.token, '/applications')).body.data).toHaveLength(1);
    expect((await get(stranger.token, '/my/institution')).body.data).toMatchObject({ school: null, locked: false });
    expect(await inboxOf(stranger.user.id, 'akun-instansi-ditolak')).toHaveLength(1);
    await noMessages();
  });

  it('instansi yang sudah punya data tanpa akun disetujui: akun pertama menunggu HRD, dan HRD yang memutuskan', async () => {
    const hrd = await loginAs('hrd');
    const imported = await createSchool({ name: 'SMK Impor Sheet' });
    await createMou(imported.id, { tanggalMulai: addDays(today(), -10), tanggalBerakhir: addDays(today(), 300) });
    const claimant = await loginAs('pemohon');
    expect((await save(claimant.token, { ...manual, name: 'smk impor sheet' })).body.data).toMatchObject({ menunggu: true, penyetuju: 'hrd' });
    expect((await get(claimant.token, '/my/mou')).status).toBe(403);

    // Pengajuan dari akun yang menunggu memberi tahu HRD sekali lewat notifikasi aplikasi, tanpa email.
    const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
    const quota = await prisma.placementRequest.create({
      data: {
        nomor: 'REQ-2099-0010', divisionId: (await prisma.division.create({ data: { name: 'Produksi' } })).id, picUserId: hrd.user.id, jumlah: 5, jenis: 'rutin', status: 'dibuka', alasan: 'x',
        periodeMulai: new Date(`${addDays(today(), 30)}T00:00:00Z`), periodeSelesai: new Date(`${addDays(today(), 200)}T00:00:00Z`), batasPendaftaran: new Date(`${addDays(today(), 10)}T00:00:00Z`),
        majors: { create: [{ majorId: major.id }] },
      },
    });
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
    const submit = async (nisnNim) => {
      const surat = await api().post('/api/v1/files').set(auth(claimant.token)).field('category', 'surat_pengajuan').attach('file', png, 'surat.png');
      return api().post('/api/v1/applications').set(auth(claimant.token)).send({
        requestId: quota.id, contactName: 'Bu Guru', contactEmail: 'guru@smk.test', contactPhone: '0811111111', suratFileId: surat.body.data.id,
        students: [{ nama: `Siswa ${nisnNim}`, majorId: major.id, nisnNim, email: `${nisnNim}@uji.test`, phone: '081234567890' }],
      });
    };
    const first = await submit('0011111111');
    expect(first.status).toBe(201);
    expect((await submit('0022222222')).status).toBe(201);
    expect(await prisma.notificationOutbox.count({ where: { recipient: hrd.user.email } })).toBe(0);
    const asks = await inboxOf(hrd.user.id, 'akun-instansi-perlu-persetujuan');
    expect(asks).toHaveLength(1);
    expect(asks[0]).toMatchObject({ tautan: `/schools/${imported.id}`.replace('/schools', '/sekolah'), isi: expect.stringContaining(first.body.data.noRegistrasi) });

    const accounts = await get(hrd.token, `/schools/${imported.id}/accounts`);
    expect(accounts.body.data).toEqual([expect.objectContaining({ email: claimant.user.email, menunggu: true })]);
    expect((await api().post(`/api/v1/schools/${imported.id}/accounts/${claimant.user.id}/approve`).set(auth(hrd.token))).status).toBe(200);
    expect((await get(claimant.token, '/my/mou')).status).toBe(200);
    const divisi = await loginAs('divisi');
    expect((await get(divisi.token, `/schools/${imported.id}/accounts`)).status).toBe(403);
  });
});
