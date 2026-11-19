import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { runWithCompany } from '../src/utils/company-context.js';
import { addDays, today } from '../src/utils/dates.js';
import { sendMouExpiryReminders } from '../src/modules/schools/mou-reminders.js';
import { api, auth, companyId, createFile, createMou, createSchool, createUser, loginAs, resetDb } from './helpers.js';

// Pemisahan data DTECH dan BMI (docs/multi-perusahaan.md, tahap 1).
const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
beforeEach(resetDb);

// Pengingat MOU hampir habis dijalankan job per perusahaan; dipakai untuk memeriksa penerima pesan ke HRD.
async function mouEnding(ctx) {
  await runWithCompany(ctx.id, async () => {
    await createMou(ctx.school.id, { tanggalMulai: addDays(T, -300), tanggalBerakhir: addDays(T, 20) });
    await sendMouExpiryReminders();
  });
}

// Satu perusahaan lengkap: divisi, PIC, HRD, lowongan dibuka, dan satu peserta Aktif.
async function company(kode, prefix) {
  const id = await companyId(kode);
  return runWithCompany(id, async () => {
    const division = await prisma.division.create({ data: { name: 'Produksi' } });
    const pic = await createUser('divisi', { divisionId: division.id, companyId: id, email: `pic-${kode}@uji.test` });
    await createUser('hrd', { companyId: id, email: `hrd-${kode}@uji.test` });
    const major = await prisma.major.upsert({ where: { name: 'Teknik Mesin' }, create: { name: 'Teknik Mesin' }, update: {} });
    const quota = await prisma.placementRequest.create({
      data: {
        nomor: `REQ-${prefix}`, divisionId: division.id, picUserId: pic.id, jumlah: 5, jenis: 'rutin', status: 'dibuka', alasan: 'x',
        periodeMulai: d(addDays(T, 30)), periodeSelesai: d(addDays(T, 200)), batasPendaftaran: d(addDays(T, 10)), majors: { create: [{ majorId: major.id }] },
      },
    });
    const school = await createSchool({ name: `SMK ${prefix}` });
    const app = await prisma.application.create({
      data: {
        noRegistrasi: `REG-${prefix}`, requestId: quota.id, schoolId: school.id, source: 'sekolah', contactName: 'Guru', contactEmail: `guru-${kode}@smk.test`, contactPhone: '0812',
        suratPengajuanFileId: (await createFile('surat_pengajuan')).id,
        students: { create: [{ noRegistrasiPeserta: `REG-${prefix}-01`, nama: `Peserta ${prefix}`, majorId: major.id, nisnNim: `00${prefix}`, email: `p-${kode}@uji.test`, phone: '0812', status: 'diterima' }] },
      },
      include: { students: true },
    });
    const participant = await prisma.participant.create({
      data: {
        kodePeserta: `PKL-${prefix}`, applicationStudentId: app.students[0].id, requestId: quota.id, nama: `Peserta ${prefix}`, schoolId: school.id, majorId: major.id,
        nisnNim: `00${prefix}`, email: `p-${kode}@uji.test`, tanggalMasuk: d(addDays(T, -20)), tanggalSelesai: d(addDays(T, 60)), divisionId: division.id, status: 'aktif',
      },
    });
    const hrd = await loginAs('hrd', { companyId: id });
    const divisi = await loginAs('divisi', { companyId: id, divisionId: division.id });
    return { id, division, quota, major, school, participant, hrd, divisi };
  });
}

describe('pemisahan data per perusahaan', () => {
  it('HRD dan Divisi hanya melihat data perusahaannya; data perusahaan lain menjawab 404', async () => {
    const dtech = await company('dtech', 'DT');
    const bmi = await company('bmi', 'BM');
    const names = async (token, path) => (await api().get(path).set(auth(token))).body.data.map((x) => x.nama ?? x.participant?.nama);

    expect(await names(dtech.hrd.token, '/api/v1/participants')).toEqual(['Peserta DT']);
    expect(await names(bmi.hrd.token, '/api/v1/participants')).toEqual(['Peserta BM']);
    expect((await api().get(`/api/v1/participants/${bmi.participant.id}`).set(auth(dtech.hrd.token))).status).toBe(404);
    expect((await api().get(`/api/v1/requests/${dtech.quota.id}`).set(auth(bmi.divisi.token))).status).toBe(404);
    const requests = await api().get('/api/v1/requests').set(auth(bmi.hrd.token));
    expect(requests.body.data.map((r) => r.nomor)).toEqual(['REQ-BM']);
    const summary = await api().get('/api/v1/dashboard/summary').set(auth(bmi.hrd.token));
    expect(summary.status).toBe(200);
    expect(summary.body.data.kuota.pengajuan).toBe(1);
  });

  it('superadmin memilih perusahaan lewat X-Company; bawaannya perusahaan pertama', async () => {
    await company('dtech', 'DT');
    await company('bmi', 'BM');
    const admin = await loginAs('admin');
    const list = (kode) => api().get('/api/v1/participants').set({ ...auth(admin.token), ...(kode ? { 'X-Company': kode } : {}) });
    expect((await list()).body.data.map((p) => p.nama)).toEqual(['Peserta DT']);
    expect((await list('bmi')).body.data.map((p) => p.nama)).toEqual(['Peserta BM']);
    expect((await list('tidak-ada')).status).toBe(400);
  });

  it('HRD tanpa perusahaan ditolak dengan pesan jelas', async () => {
    const orphan = await loginAs('hrd', { companyId: null });
    const res = await api().get('/api/v1/participants').set(auth(orphan.token));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NO_COMPANY');
  });

  it('pengajuan instansi ke lowongan BMI menjadi milik BMI, dan hanya HRD BMI yang menerimanya', async () => {
    await company('dtech', 'DT');
    const bmi = await company('bmi', 'BM');
    const pemohon = await loginAs('pemohon', { schoolId: bmi.school.id });
    const file = await api().post('/api/v1/files').set(auth(pemohon.token)).field('category', 'surat_pengajuan').attach('file', png, 'surat.png');
    const res = await api().post('/api/v1/applications').set(auth(pemohon.token)).send({
      requestId: bmi.quota.id, contactName: 'Bu Guru', contactEmail: 'guru@smk.test', contactPhone: '0811111111', suratFileId: file.body.data.id,
      students: [{ nama: 'Budi', majorId: bmi.major.id, nisnNim: '0099887766', email: 'budi@uji.test', phone: '081234567890' }],
    });
    expect(res.status).toBe(201);
    expect((await prisma.application.findUnique({ where: { id: res.body.data.id } })).companyId).toBe(bmi.id);

    const forBmi = await api().get('/api/v1/application-students').set(auth(bmi.hrd.token));
    expect(forBmi.body.data.map((a) => a.nama)).toContain('Budi');
    const forDtech = await api().get('/api/v1/application-students').set(auth((await loginAs('hrd')).token));
    expect(forDtech.body.data.map((a) => a.nama)).not.toContain('Budi');
  });

  it('notifikasi ke HRD hanya untuk HRD perusahaan yang bersangkutan', async () => {
    await company('dtech', 'DT');
    const bmi = await company('bmi', 'BM');
    await mouEnding(bmi);
    // Pengingat ke staf lewat notifikasi aplikasi sejak 2026-11-19, bukan email.
    const rows = await prisma.inboxNotification.findMany({ where: { jenis: 'mou-akan-berakhir' }, select: { companyId: true, user: { select: { email: true } } } });
    const recipients = rows.map((r) => r.user.email);
    expect(recipients).toContain('hrd-bmi@uji.test');
    expect(recipients).not.toContain('hrd-dtech@uji.test');
    expect(rows.every((r) => r.companyId === bmi.id)).toBe(true);
    expect(await prisma.notificationOutbox.count({ where: { channel: 'email', recipient: 'hrd-bmi@uji.test' } })).toBe(0);
  });

  it('nomor surat diurutkan per perusahaan', async () => {
    const dtech = await company('dtech', 'DT');
    const bmi = await company('bmi', 'BM');
    await runWithCompany(bmi.id, () => createMou(bmi.school.id, { tanggalMulai: addDays(T, -10), tanggalBerakhir: addDays(T, 300) }));
    const gen = (ctx) => api().post('/api/v1/letters/generate').set(auth(ctx.hrd.token)).send({ type: 'keterangan_pkl', participantId: ctx.participant.id });
    const first = (await gen(dtech)).body.data;
    const second = (await gen(dtech)).body.data;
    const bmiFirst = (await gen(bmi)).body.data;
    expect(first.nomor).toMatch(/^69\.001\/DTECH\/SKM\//);
    expect(second.nomor).toMatch(/^69\.002\/DTECH\/SKM\//);
    expect(bmiFirst.nomor).toMatch(/^69\.001\/BMI\/SKM\//);
    expect(bmiFirst.companyId).toBe(bmi.id);
  });

  it('superadmin yang memilih BMI membuat akun HRD milik BMI; daftar pengguna memuat staf BMI saja', async () => {
    await company('dtech', 'DT');
    const bmi = await company('bmi', 'BM');
    const admin = await loginAs('admin');
    const asBmi = { ...auth(admin.token), 'X-Company': 'bmi' };
    const created = await api().post('/api/v1/users').set(asBmi).send({ name: 'HRD Baru', email: 'hrd-baru@uji.test', role: 'hrd' });
    expect(created.status).toBe(201);
    expect((await prisma.user.findUnique({ where: { email: 'hrd-baru@uji.test' } })).companyId).toBe(bmi.id);
    const emails = (await api().get('/api/v1/users?limit=100').set(asBmi)).body.data.map((u) => u.email);
    expect(emails).toContain('hrd-baru@uji.test');
    expect(emails).toContain('hrd-bmi@uji.test');
    expect(emails).not.toContain('hrd-dtech@uji.test');
  });
});

describe('profil akun membawa perusahaan', () => {
  it('HRD melihat perusahaannya; superadmin melihat perusahaan aktif dan daftar pilihannya', async () => {
    const bmiId = await companyId('bmi');
    const hrd = await loginAs('hrd', { companyId: bmiId });
    const me = (await api().get('/api/v1/auth/me').set(auth(hrd.token))).body.data;
    expect(me).toMatchObject({ company: { kode: 'bmi', tema: 'merah' }, activeCompany: { kode: 'bmi' } });
    expect(me.companies).toBeUndefined();
    const admin = await loginAs('admin');
    const asAdmin = (await api().get('/api/v1/auth/me').set({ ...auth(admin.token), 'X-Company': 'bmi' })).body.data;
    expect(asAdmin.activeCompany.kode).toBe('bmi');
    expect(asAdmin.companies.map((c) => c.kode)).toEqual(['dtech', 'bmi']);
  });
});

describe('pesan keluar dan audit log per perusahaan', () => {
  it('HRD hanya melihat email dan audit perusahaannya; superadmin juga melihat catatan tanpa perusahaan', async () => {
    const dtech = await company('dtech', 'DT');
    const bmi = await company('bmi', 'BM');
    const report = await api().post('/api/v1/nurturings').set(auth(dtech.divisi.token))
      .send({ participantId: dtech.participant.id, kategori: 'absensi', tanggalKejadian: T, kronologi: 'Tidak hadir tiga hari tanpa izin.' });
    // Panggilan nurturing ke peserta adalah email milik perusahaan (pesan ke staf sudah lewat notifikasi aplikasi).
    await api().post(`/api/v1/nurturings/${report.body.data.id}/schedule`).set(auth(dtech.hrd.token))
      .send({ tanggal: addDays(T, 1), waktu: '09:00', lokasi: 'Ruang HRD', kontakHrd: 'Bu Rina' });
    // Lupa kata sandi tidak terjadi di dalam perusahaan mana pun.
    await api().post('/api/v1/auth/forgot-password').send({ email: 'hrd-bmi@uji.test' });

    const outbox = async (headers) => (await api().get('/api/v1/notifications/outbox?limit=100').set(headers)).body.data.map((r) => r.recipient);
    const forBmi = await outbox(auth(bmi.hrd.token));
    expect(forBmi).not.toContain('p-dtech@uji.test');
    expect(forBmi).not.toContain('hrd-bmi@uji.test');
    expect(await outbox(auth(dtech.hrd.token))).toContain('p-dtech@uji.test');
    const admin = await loginAs('admin');
    const forAdminBmi = await outbox({ ...auth(admin.token), 'X-Company': 'bmi' });
    expect(forAdminBmi).toContain('hrd-bmi@uji.test');
    expect(forAdminBmi).not.toContain('p-dtech@uji.test');

    const audits = async (token) => (await api().get('/api/v1/audit-logs?entity=nurturings').set(auth(token))).body.meta.total;
    expect(await audits(dtech.hrd.token)).toBe(2);
    expect(await audits(bmi.hrd.token)).toBe(0);
  });
});

describe('berkas per perusahaan', () => {
  it('HRD tidak bisa mengunduh berkas milik perusahaan lain; superadmin bisa', async () => {
    await company('dtech', 'DT');
    const bmi = await company('bmi', 'BM');
    const app = await prisma.application.findFirst({ where: { noRegistrasi: 'REG-BM' } });
    const path = `/api/v1/files/${app.suratPengajuanFileId}`;
    expect((await api().get(path).set(auth((await loginAs('hrd')).token))).status).toBe(404);
    expect((await api().get(path).set(auth(bmi.hrd.token))).status).not.toBe(404);
    const admin = await loginAs('admin');
    expect((await api().get(path).set(auth(admin.token))).status).not.toBe(404);
  });
});

describe('portal publik dan akun instansi per perusahaan (tahap 3)', () => {
  it('portal menyaring lowongan per perusahaan; daftar perusahaan membawa jumlah lowongan dibuka', async () => {
    const dtech = await company('dtech', 'DT');
    const bmi = await company('bmi', 'BM');
    const companies = (await api().get('/api/v1/public/companies')).body.data;
    expect(companies.map((c) => [c.kode, c.lowonganDibuka])).toEqual([['dtech', 1], ['bmi', 1]]);
    const forBmi = (await api().get('/api/v1/public/quotas?perusahaan=bmi')).body.data;
    expect(forBmi.map((q) => q.id)).toEqual([bmi.quota.id]);
    expect(forBmi[0].company).toMatchObject({ kode: 'bmi', namaSingkat: 'BMI', tema: 'merah' });
    expect((await api().get('/api/v1/public/quotas')).body.data).toHaveLength(2);
    // Portal publik satu untuk semua perusahaan: divisi membawa perusahaannya, daftar perusahaan membawa alamat untuk kaki halaman.
    const divisions = (await api().get('/api/v1/public/divisions')).body.data;
    expect(new Set(divisions.map((d) => d.company?.kode))).toEqual(new Set(['dtech', 'bmi']));
    expect(companies[0]).toHaveProperty('alamat');
    expect((await api().get('/api/v1/public/company?perusahaan=bmi')).body.data).toMatchObject({ kode: 'bmi', tema: 'merah' });
    expect((await api().get(`/api/v1/public/quotas/${dtech.quota.id}`)).body.data.company.kode).toBe('dtech');
    expect((await api().get('/api/v1/public/quotas?perusahaan=tidak-ada')).status).toBe(404);
  });

  it('instansi mengunggah MOU dan chat ke perusahaan yang dipilih; HRD perusahaan lain tidak melihatnya', async () => {
    const dtech = await company('dtech', 'DT');
    const bmi = await company('bmi', 'BM');
    const pemohon = await loginAs('pemohon', { schoolId: bmi.school.id });
    const asBmi = { ...auth(pemohon.token), 'X-Company': 'bmi' };
    await api().post('/api/v1/my/messages').set(asBmi).send({ isi: 'Halo HRD BMI.' });
    await api().post('/api/v1/my/messages').set(auth(pemohon.token)).send({ isi: 'Halo HRD DTECH.' });
    const threads = await prisma.messageThread.findMany({ where: { schoolId: bmi.school.id }, orderBy: { companyId: 'asc' } });
    expect(threads.map((t) => t.companyId)).toEqual([dtech.id, bmi.id]);
    const inbox = (token) => api().get('/api/v1/institution-messages').set(auth(token));
    const bmiInbox = (await inbox(bmi.hrd.token)).body.data;
    expect(bmiInbox.map((t) => t.id)).toEqual([threads[1].id]);
    expect((await inbox(dtech.hrd.token)).body.data.map((t) => t.id)).toEqual([threads[0].id]);
    expect((await api().get('/api/v1/my/messages').set(asBmi)).body.data.messages.map((m) => m.isi)).toEqual(['Halo HRD BMI.']);

    const file = await api().post('/api/v1/files').set(auth(pemohon.token)).field('category', 'mou').attach('file', png, 'mou.png');
    const mou = await api().post('/api/v1/my/mou').set(asBmi).send({ fileId: file.body.data.id, nomor: 'MOU/BMI/1', tanggalMulai: T, tanggalBerakhir: addDays(T, 365) });
    expect(mou.status).toBe(201);
    expect((await prisma.mou.findFirst({ where: { nomor: 'MOU/BMI/1' } })).companyId).toBe(bmi.id);
    expect((await api().get('/api/v1/my/mou').set(asBmi)).body.data.items.map((m) => m.nomor)).toEqual(['MOU/BMI/1']);
    expect((await api().get('/api/v1/my/mou').set({ ...auth(pemohon.token), 'X-Company': 'dtech' })).body.data.items).toEqual([]);
  });

  it('status pengajuan dan daftar pengajuan instansi membawa perusahaannya', async () => {
    const bmi = await company('bmi', 'BM');
    const pemohon = await loginAs('pemohon', { schoolId: bmi.school.id });
    const list = await api().get('/api/v1/applications').set(auth(pemohon.token));
    expect(list.body.data[0].company).toMatchObject({ kode: 'bmi', namaSingkat: 'BMI' });
  });
});

describe('surat dan identitas per perusahaan (tahap 4)', () => {
  it('superadmin mengubah identitas perusahaan aktif; HRD hanya membaca; tercatat di audit log', async () => {
    await company('bmi', 'BM');
    const admin = await loginAs('admin');
    const asBmi = { ...auth(admin.token), 'X-Company': 'bmi' };
    const body = {
      nama: 'PT Contoh BMI', namaSingkat: 'BMI', alamat: 'Jl Contoh 1, Semarang', kota: 'Semarang', mapsUrl: null,
      penandaTangan: 'Penanda Tangan Contoh', jabatanPenandaTangan: 'HRD Manager',
    };
    const saved = await api().patch('/api/v1/companies/active').set(asBmi).send(body);
    expect(saved.status).toBe(200);
    expect(saved.body.data).toMatchObject({ kode: 'bmi', nama: 'PT Contoh BMI', kota: 'Semarang' });
    expect((await prisma.company.findUnique({ where: { kode: 'dtech' } })).nama).not.toBe('PT Contoh BMI');
    expect(await prisma.auditLog.count({ where: { entity: 'companies', action: 'update' } })).toBe(1);

    const hrd = await loginAs('hrd', { companyId: await companyId('bmi') });
    expect((await api().get('/api/v1/companies/active').set(auth(hrd.token))).body.data.nama).toBe('PT Contoh BMI');
    expect((await api().patch('/api/v1/companies/active').set(auth(hrd.token)).send(body)).status).toBe(403);
    expect((await api().patch('/api/v1/companies/active').set(asBmi).send({ ...body, nama: '' })).body.error.details[0].field).toBe('nama');
  });

  it('telepon dan email kop sertifikat per perusahaan; email kosong disimpan sebagai null, email salah ditolak', async () => {
    const admin = await loginAs('admin');
    const body = {
      nama: 'PT DTech Inovasi Indonesia', namaSingkat: 'DTECH', alamat: 'Jalan Nusantara 18 Canden, Salatiga 50742', kota: 'Salatiga',
      penandaTangan: 'Penanda', jabatanPenandaTangan: 'HRD', telepon: '(0298) 343 0015', email: 'support@dtech-engineering.com',
    };
    const saved = await api().patch('/api/v1/companies/active').set(auth(admin.token)).send(body);
    expect(saved.body.data).toMatchObject({ telepon: '(0298) 343 0015', email: 'support@dtech-engineering.com' });
    expect((await api().patch('/api/v1/companies/active').set(auth(admin.token)).send({ ...body, email: '' })).body.data.email).toBeNull();
    expect((await api().patch('/api/v1/companies/active').set(auth(admin.token)).send({ ...body, email: 'bukan-email' })).body.error.details[0].field).toBe('email');
  });

  it('surat memakai identitas dan format nomor perusahaan pemiliknya; format mengenal {perusahaan} dan {jenis}', async () => {
    const bmi = await company('bmi', 'BM');
    await prisma.company.update({ where: { kode: 'bmi' }, data: { nama: 'PT Contoh BMI', kota: 'Semarang', penandaTangan: 'Penanda Tangan BMI' } });
    const original = (await prisma.company.findUnique({ where: { kode: 'bmi' } })).formatNomor;
    try {
      await prisma.company.update({ where: { kode: 'bmi' }, data: { formatNomor: { ...original, keterangan_pkl: '{nomor}/{perusahaan}/{jenis}/{tahun}' } } });
      const res = await api().post('/api/v1/letters/generate').set(auth(bmi.hrd.token)).send({ type: 'keterangan_pkl', participantId: bmi.participant.id });
      expect(res.status).toBe(201);
      expect(res.body.data.nomor).toBe(`001/BMI/KET/${T.slice(0, 4)}`);
      expect(res.body.data.companyId).toBe(bmi.id);
    } finally {
      await prisma.company.update({ where: { kode: 'bmi' }, data: { formatNomor: original } });
    }
  });

  it('format nomor per jenis diubah superadmin untuk perusahaan aktif; wajib memuat {nomor}', async () => {
    const admin = await loginAs('admin');
    const hrd = await loginAs('hrd', { companyId: await companyId('bmi') });
    const asBmi = { ...auth(admin.token), 'X-Company': 'bmi' };
    const original = (await prisma.company.findUnique({ where: { kode: 'bmi' } })).formatNomor;
    expect(original.balasan).toBe('09.{nomor}/BMI/HR/{bulan_romawi}/{tahun}');
    expect(original.permohonan).toBe('15.{nomor}/BMI/HR/{bulan_romawi}/{tahun}');
    try {
      const body = { ...original, sertifikat: '13.{nomor4}/BMI/{bulan_romawi}/{tahun}' };
      expect((await api().put('/api/v1/companies/active/number-formats').set(auth(hrd.token)).send(body)).status).toBe(403);
      const bad = await api().put('/api/v1/companies/active/number-formats').set(asBmi).send({ ...body, balasan: '09/BMI/HR/{tahun}' });
      expect(bad.body.error.details[0]).toMatchObject({ field: 'balasan', message: 'Format wajib memuat {nomor} atau {nomor4}.' });
      const ok = await api().put('/api/v1/companies/active/number-formats').set(asBmi).send(body);
      expect(ok.body.data.formatNomor.sertifikat).toBe('13.{nomor4}/BMI/{bulan_romawi}/{tahun}');
      expect(await prisma.auditLog.count({ where: { entity: 'companies', action: 'format_nomor' } })).toBe(1);
    } finally {
      await prisma.company.update({ where: { kode: 'bmi' }, data: { formatNomor: original } });
    }
  });
});

// Temuan audit keamanan 2026-11-13: celah lintas perusahaan dan data pribadi untuk Divisi.
describe('audit keamanan 2026-11-13', () => {
  it('HRD tidak bisa menempelkan berkas orang lain ke MOU untuk mengunduhnya; berkas MOU unggahannya sendiri bisa', async () => {
    const dtech = await company('dtech', 'DT');
    const bmi = await company('bmi', 'BM');
    const app = await prisma.application.findFirst({ where: { noRegistrasi: 'REG-DT' } });
    const attach = (fileId) => api().post(`/api/v1/schools/${bmi.school.id}/mou`).set(auth(bmi.hrd.token)).send({ fileId });
    const pasted = await attach(app.suratPengajuanFileId);
    expect(pasted.status).toBe(400);
    expect((await api().get(`/api/v1/files/${app.suratPengajuanFileId}`).set(auth(bmi.hrd.token))).status).toBe(404);
    const own = await createFile('mou', bmi.hrd.user.id);
    expect((await attach(own.id)).status).toBe(201);
    expect(dtech.id).not.toBe(bmi.id);
  });

  it('hitungan chat belum dibaca HRD hanya dari perusahaannya', async () => {
    const dtech = await company('dtech', 'DT');
    const bmi = await company('bmi', 'BM');
    const pemohon = await loginAs('pemohon', { schoolId: dtech.school.id });
    await api().post('/api/v1/my/messages').set({ ...auth(pemohon.token), 'X-Company': 'dtech' }).send({ isi: 'Rahasia untuk HRD DTECH.' });
    const unread = async (token) => (await api().get('/api/v1/institution-messages/unread').set(auth(token))).body.data;
    expect(await unread(bmi.hrd.token)).toEqual({ count: 0, latest: null });
    expect((await unread(dtech.hrd.token)).count).toBe(1);
  });

  it('ringkasan MOU sekolah dan saringan MOU aktif hanya memakai MOU perusahaan sendiri', async () => {
    const dtech = await company('dtech', 'DT');
    const bmi = await company('bmi', 'BM');
    await runWithCompany(dtech.id, () => createMou(dtech.school.id, { tanggalMulai: addDays(T, -10), tanggalBerakhir: addDays(T, 300) }));
    const detail = (token) => api().get(`/api/v1/schools/${dtech.school.id}`).set(auth(token));
    expect((await detail(dtech.hrd.token)).body.data.mou.state).toBe('aktif');
    expect((await detail(bmi.hrd.token)).body.data.mou.state).toBe('tidak_ada');
    const aktif = await api().get('/api/v1/schools?mou=aktif').set(auth(bmi.hrd.token));
    expect(aktif.body.data).toEqual([]);
  });

  it('log sinkronisasi DBIS dipisah per perusahaan', async () => {
    const dtech = await company('dtech', 'DT');
    const bmi = await company('bmi', 'BM');
    await runWithCompany(dtech.id, async () => prisma.dbisSyncLog.create({ data: { direction: 'impor', entity: 'participants', status: 'sukses', response: { tidakDitemukan: ['p-dtech@uji.test'] } } }));
    const logs = async (token) => (await api().get('/api/v1/dbis/logs').set(auth(token))).body.data;
    expect(await logs(bmi.hrd.token)).toEqual([]);
    expect(await logs(dtech.hrd.token)).toHaveLength(1);
  });

  it('Divisi tidak menerima email dan NISN peserta di penilaian dan nurturing', async () => {
    const dtech = await company('dtech', 'DT');
    const evaluation = await api().get(`/api/v1/evaluations/${dtech.participant.id}`).set(auth(dtech.divisi.token));
    expect(evaluation.status).toBe(200);
    expect(evaluation.body.data).not.toHaveProperty('email');
    expect(evaluation.body.data).not.toHaveProperty('nisnNim');
    const report = await api().post('/api/v1/nurturings').set(auth(dtech.divisi.token))
      .send({ participantId: dtech.participant.id, kategori: 'kedisiplinan', tanggalKejadian: T, kronologi: 'Terlambat tiga hari berturut-turut.' });
    expect(report.status).toBe(201);
    expect(report.body.data.participant).not.toHaveProperty('email');
    const asHrd = await api().get(`/api/v1/nurturings/${report.body.data.id}`).set(auth(dtech.hrd.token));
    expect(asHrd.body.data.participant.email).toBe('p-dtech@uji.test');
  });

  it('Divisi tidak bisa menolak perpanjangan yang sudah menunggu keputusan HRD', async () => {
    const dtech = await company('dtech', 'DT');
    const created = await api().post('/api/v1/extension-requests').set(auth(dtech.divisi.token))
      .send({ participantId: dtech.participant.id, alasan: 'Proyek belum selesai.', tanggalSelesaiBaru: addDays(T, 90) });
    expect(created.body.data.status).toBe('disetujui_divisi');
    const reject = (token) => api().post(`/api/v1/extension-requests/${created.body.data.id}/reject`).set(auth(token)).send({ alasan: 'Batal.' });
    expect((await reject(dtech.divisi.token)).status).toBe(409);
    expect((await reject(dtech.hrd.token)).status).toBe(200);
  });
});

// Sekolah dan jurusan yang dipakai kedua perusahaan hanya diubah superadmin (2026-11-13).
describe('data bersama sekolah dan jurusan', () => {
  it('HRD mengubah sekolah yang hanya dipakai perusahaannya; sekolah yang juga dipakai perusahaan lain hanya oleh superadmin', async () => {
    const dtech = await company('dtech', 'DT');
    const bmi = await company('bmi', 'BM');
    const patch = (token, schoolId) => api().patch(`/api/v1/schools/${schoolId}`).set(auth(token)).send({ contactEmail: 'tu@sekolah.test' });
    expect((await patch(dtech.hrd.token, dtech.school.id)).status).toBe(200);
    // BMI tidak memakai sekolah DTECH, tetapi DTECH memakainya: HRD BMI ditolak.
    const blocked = await patch(bmi.hrd.token, dtech.school.id);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('SHARED_DATA');
    expect((await api().delete(`/api/v1/schools/${dtech.school.id}`).set(auth(bmi.hrd.token))).status).toBe(403);
    const admin = await loginAs('admin');
    expect((await patch(admin.token, dtech.school.id)).status).toBe(200);
  });

  it('jurusan yang dipakai kedua perusahaan hanya diubah superadmin', async () => {
    const dtech = await company('dtech', 'DT');
    await company('bmi', 'BM');
    const rename = (token) => api().patch(`/api/v1/majors/${dtech.major.id}`).set(auth(token)).send({ name: 'Teknik Mesin Industri' });
    expect((await rename(dtech.hrd.token)).status).toBe(403);
    expect((await rename((await loginAs('admin')).token)).status).toBe(200);
    const own = await prisma.major.create({ data: { name: 'Jurusan Baru' } });
    expect((await api().patch(`/api/v1/majors/${own.id}`).set(auth(dtech.hrd.token)).send({ name: 'Jurusan Baru Sekali' })).status).toBe(200);
  });
});
