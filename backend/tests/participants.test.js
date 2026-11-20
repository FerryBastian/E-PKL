import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { isEWallet, sendDataLink } from '../src/modules/participants/participants.service.js';
import { addDays, today } from '../src/utils/dates.js';
import { api, auth, createFile, createSchool, createUser, loginAs, resetDb } from './helpers.js';

const T = today();
const d = (s) => new Date(`${s}T00:00:00Z`);
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
const yearsAgo = (n) => `${Number(T.slice(0, 4)) - n}${T.slice(4)}`;

beforeEach(resetDb);

async function setup() {
  const division = await prisma.division.create({ data: { name: 'Produksi' } });
  const other = await prisma.division.create({ data: { name: 'Maintenance' } });
  const workshop = await prisma.workshop.create({ data: { divisionId: division.id, name: 'WS Perakitan' } });
  const pic = await createUser('divisi', { divisionId: division.id });
  const major = await prisma.major.create({ data: { name: 'Teknik Mesin' } });
  const school = await createSchool();
  const quota = await prisma.placementRequest.create({
    data: { nomor: 'REQ-2099-0001', divisionId: division.id, picUserId: pic.id, jumlah: 3, jenis: 'rutin', status: 'dibuka', alasan: 'x', periodeMulai: d(addDays(T, 30)), periodeSelesai: d(addDays(T, 200)), batasPendaftaran: d(addDays(T, 10)) },
  });
  const surat = await createFile('surat_pengajuan');
  const app = await prisma.application.create({
    data: {
      noRegistrasi: 'REG-2099-0001', requestId: quota.id, schoolId: school.id, source: 'siswa', contactName: 'Rina', contactEmail: 'rina@uji.test', contactPhone: '0812', suratPengajuanFileId: surat.id,
      students: { create: [{ noRegistrasiPeserta: 'REG-2099-0001-01', nama: 'Rina', majorId: major.id, nisnNim: '0012345678', email: 'rina@uji.test', phone: '0812', status: 'diterima' }] },
    },
    include: { students: true },
  });
  const participant = await prisma.participant.create({
    data: {
      kodePeserta: 'PKL-2099-0001', applicationStudentId: app.students[0].id, requestId: quota.id, nama: 'Rina', schoolId: school.id, majorId: major.id, nisnNim: '0012345678',
      email: 'rina@uji.test', phone: '0812', tanggalMasuk: d(addDays(T, 30)), tanggalSelesai: d(addDays(T, 200)), divisionId: division.id, workshopId: workshop.id,
    },
  });
  const hrd = await loginAs('hrd');
  return { division, other, workshop, participant, hrd };
}

async function newLink(participant) {
  await prisma.$transaction((tx) => sendDataLink(tx, participant));
  const row = await prisma.notificationOutbox.findFirst({ where: { recipient: participant.email, subject: { startsWith: 'Lengkapi data diri' } }, orderBy: { id: 'desc' } });
  return row.body.match(/\/data-diri\/([\w-]+)/)[1];
}

const validFields = (extra = {}) => ({
  tempatLahir: 'Bekasi', tanggalLahir: yearsAgo(16), alamat: 'Jl. Melati No. 5, Bekasi', phone: '081234567890', phoneWali: '081298765432',
  bankName: 'Bank Rakyat Indonesia (BRI)', noRekening: '123456789012', namaPemilikRekening: 'Siti Aminah', hubunganPemilik: 'orang_tua', persetujuanWali: 'true',
  namaOrangTua: 'Siti Aminah', pekerjaanOrangTua: 'Wiraswasta', butuhUangSaku: 'ya', alasanUangSaku: '', ...extra,
});
function submit(token, fields, docs = { kartu_pelajar: png, kk: png, surat_pernyataan: png }) {
  let req = api().post(`/api/v1/public/participant-form/${token}`);
  for (const [k, v] of Object.entries(fields)) req = req.field(k, String(v));
  for (const [type, buffer] of Object.entries(docs)) req = req.attach(type, buffer, `${type}.png`);
  return req;
}

describe('form data diri lewat tautan', () => {
  it('kesalahan isian, rekening, dan dokumen tampil dalam satu kali kirim (audit 2026-11-19)', async () => {
    const ctx = await setup();
    const token = await newLink(ctx.participant);
    const res = await submit(token, validFields({ tempatLahir: '', nik: '123', noRekening: '' }), {});
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['tempatLahir', 'nik', 'noRekening', 'dokumen.kartu_pelajar', 'dokumen.kk']));
    expect(new Set(fields).size).toBe(fields.length);
  });

  it('tautan dikirim otomatis saat pelamar diterima', async () => {
    const ctx = await setup();
    const token = await newLink(ctx.participant);
    const mail = await prisma.notificationOutbox.findFirst({ where: { subject: { startsWith: 'Lengkapi data diri' } } });
    expect(mail.payload.sensitive).toBe(true);
    // Daftar dokumen di pesan mengikuti pengaturan dokumen peserta, bukan teks tetap.
    expect(mail.body).toContain('Dokumen wajib: Kartu pelajar atau KTM, Kartu Keluarga, dan Surat pernyataan bermaterai.\nBila ada, unggah juga: KTP dan Kartu BPJS Ketenagakerjaan.');
    const form = await api().get(`/api/v1/public/participant-form/${token}`);
    expect(form.status).toBe(200);
    expect(form.body.data).toMatchObject({ kodePeserta: 'PKL-2099-0001', nama: 'Rina', penempatan: 'Produksi, WS Perakitan' });
    expect(form.body.data.documents.map((x) => [x.type, x.required])).toEqual([['kartu_pelajar', true], ['kk', true], ['surat_pernyataan', true], ['ktp', false], ['bpjs_tk', false]]);
    expect(form.body.data.banks).toContain('Bank Mandiri');
    expect(form.body.data.banks.some((b) => isEWallet(b))).toBe(false);
    expect(form.body.data.banks).toContain('Bank Danamon');
  });

  it('menolak e-wallet, bank di luar daftar, wali kosong untuk peserta di bawah umur, dan dokumen wajib yang belum ada', async () => {
    const ctx = await setup();
    const token = await newLink(ctx.participant);
    const ewallet = await submit(token, validFields({ bankName: 'GoPay' }));
    expect(ewallet.body.error.details).toContainEqual({ field: 'bankName', message: 'Rekening e-wallet tidak diterima. Gunakan rekening bank atas nama sendiri atau orang tua.' });
    expect((await submit(token, validFields({ bankName: 'Bank Antah Berantah' }))).body.error.details[0]).toEqual({ field: 'bankName', message: 'Pilih bank dari daftar.' });
    expect((await submit(token, validFields({ phoneWali: '' }))).body.error.details[0].field).toBe('phoneWali');
    expect((await submit(token, validFields({ persetujuanWali: 'false' }))).body.error.details[0]).toEqual({ field: 'persetujuanWali', message: 'Peserta di bawah 18 tahun wajib menyatakan persetujuan orang tua atau wali.' });
    // Peserta dewasa tidak perlu menyatakan persetujuan wali.
    expect((await submit(token, validFields({ tanggalLahir: yearsAgo(19), persetujuanWali: '', phoneWali: '' }), {})).body.error.details.map((x) => x.field)).toEqual(['dokumen.kartu_pelajar', 'dokumen.kk']);
    const noDocs = await submit(token, validFields(), {});
    expect(noDocs.body.error.details.map((x) => x.field)).toEqual(['dokumen.kartu_pelajar', 'dokumen.kk']);
    const wrongType = await submit(token, validFields(), { kartu_pelajar: png, kk: Buffer.from('bukan gambar') });
    expect(wrongType.body.error.details[0].field).toBe('dokumen.kk');
    expect((await submit(token, validFields({ noRekening: '12-34' }))).body.error.details[0].field).toBe('noRekening');
  });

  it('kiriman valid menyimpan data, mengenkripsi rekening, dan tautan tidak bisa dipakai lagi', async () => {
    const ctx = await setup();
    const token = await newLink(ctx.participant);
    const res = await submit(token, validFields());
    expect(res.status).toBe(200);
    const row = await prisma.participant.findUnique({ where: { id: ctx.participant.id }, include: { documents: true } });
    expect(row.noRekening.startsWith('v1:')).toBe(true);
    expect(row.noRekening).not.toContain('123456789012');
    expect(row).toMatchObject({ isMinor: true, tempatLahir: 'Bekasi', bankName: 'Bank Rakyat Indonesia (BRI)', status: 'data_lengkap' });
    expect(row.emailVerifiedAt).toBeInstanceOf(Date);
    expect(row.persetujuanWaliAt).toBeInstanceOf(Date);
    // Dokumen dari form langsung terverifikasi sejak 2026-11-20, tanpa persetujuan HRD.
    expect(row.documents.map((x) => [x.type, x.status]).sort()).toEqual([['kartu_pelajar', 'terverifikasi'], ['kk', 'terverifikasi'], ['surat_pernyataan', 'terverifikasi']]);
    expect(row).toMatchObject({ namaOrangTua: 'Siti Aminah', pekerjaanOrangTua: 'Wiraswasta', butuhUangSaku: true, alasanUangSaku: null });
    expect((await api().get(`/api/v1/public/participant-form/${token}`)).status).toBe(404);
    expect((await submit(token, validFields())).status).toBe(404);
    const log = await prisma.auditLog.findFirst({ where: { entity: 'participants', action: 'data_diri' } });
    expect(JSON.stringify(log.newValue)).not.toContain('123456789012');
  });
});

describe('pengenalan e-wallet', () => {
  it('nama e-wallet dikenali tanpa salah menolak nama bank', () => {
    for (const name of ['GoPay', 'Go Pay', 'OVO', 'DANA', 'ShopeePay', 'LinkAja']) expect(isEWallet(name), name).toBe(true);
    for (const name of ['Bank Danamon', 'Bank Panin', 'Bank Mandiri', 'Bank Jago']) expect(isEWallet(name), name).toBe(false);
  });

  it('peserta yang memilih Bank Danamon diterima', async () => {
    const ctx = await setup();
    const token = await newLink(ctx.participant);
    expect((await submit(token, validFields({ bankName: 'Bank Danamon' }))).status).toBe(200);
  });
});

describe('Master Data dan verifikasi HRD', () => {
  async function filled(ctx) {
    await submit(await newLink(ctx.participant), validFields());
  }

  it('daftar menyamarkan rekening, detail HRD membukanya, divisi hanya melihat data kerja', async () => {
    const ctx = await setup();
    await filled(ctx);
    const list = await api().get('/api/v1/participants').set(auth(ctx.hrd.token));
    expect(list.body.data[0].noRekening).toBeUndefined();
    const detail = await api().get(`/api/v1/participants/${ctx.participant.id}`).set(auth(ctx.hrd.token));
    expect(detail.body.data.noRekening).toBe('123456789012');

    const divisi = await loginAs('divisi', { divisionId: ctx.division.id });
    const seen = await api().get(`/api/v1/participants/${ctx.participant.id}`).set(auth(divisi.token));
    expect(Object.keys(seen.body.data).sort()).toEqual([
      'division', 'id', 'kodePeserta', 'major', 'nama', 'pic', 'school', 'status', 'tanggalMasuk', 'tanggalSelesai', 'workshop',
    ]);
    const otherDivisi = await loginAs('divisi', { divisionId: ctx.other.id });
    expect((await api().get(`/api/v1/participants/${ctx.participant.id}`).set(auth(otherDivisi.token))).status).toBe(404);
    expect((await api().get('/api/v1/participants').set(auth(otherDivisi.token))).body.meta.total).toBe(0);
    const sekolah = await loginAs('pemohon');
    expect((await api().get('/api/v1/participants').set(auth(sekolah.token))).status).toBe(403);
  });

  it('Master Data seperti sheet klien: penanggung jawab dari sheet atau PIC kebutuhan, urut tanggal masuk lalu nama', async () => {
    const ctx = await setup();
    const quota = await prisma.placementRequest.findFirst({ include: { pic: true } });
    const base = await prisma.participant.findUnique({ where: { id: ctx.participant.id } });
    const clone = (nama, kode, masuk, extra = {}) => prisma.participant.create({
      data: {
        kodePeserta: kode, nama, schoolId: base.schoolId, majorId: base.majorId, divisionId: base.divisionId, tanggalMasuk: d(masuk), tanggalSelesai: d(addDays(T, 300)), ...extra,
      },
    });
    await clone('Zaki', 'PKL-2099-0002', addDays(T, -30), { pic: 'KUSEN' });
    await clone('Ayu', 'PKL-2099-0003', addDays(T, -30));
    const res = await api().get('/api/v1/participants?sort=tanggalMasuk').set(auth(ctx.hrd.token));
    expect(res.body.data.map((p) => [p.nama, p.penanggungJawab])).toEqual([['Ayu', null], ['Zaki', 'KUSEN'], ['Rina', quota.pic.name]]);
    const divisi = await loginAs('divisi', { divisionId: ctx.division.id });
    const seen = await api().get('/api/v1/participants?sort=tanggalMasuk').set(auth(divisi.token));
    expect(seen.body.data.map((p) => p.penanggungJawab)).toEqual([null, 'KUSEN', quota.pic.name]);
  });

  it('dokumen hanya bisa diunduh HRD dan admin', async () => {
    const ctx = await setup();
    await filled(ctx);
    const doc = await prisma.participantDocument.findFirst();
    expect((await api().get(`/api/v1/files/${doc.fileId}`).set(auth(ctx.hrd.token))).status).toBe(200);
    for (const role of ['divisi', 'pemohon']) {
      const { token } = await loginAs(role, role === 'divisi' ? { divisionId: ctx.division.id } : {});
      expect((await api().get(`/api/v1/files/${doc.fileId}`).set(auth(token))).status).toBe(403);
    }
  });

  it('Data Lengkap otomatis saat form data diri dikirim lengkap', async () => {
    const ctx = await setup();
    await filled(ctx);
    const id = ctx.participant.id;
    // Tombol Tandai data lengkap dan persetujuan dokumen oleh HRD dihapus 2026-11-20; endpoint lamanya tidak ada lagi.
    expect((await api().post(`/api/v1/participants/${id}/data-complete`).set(auth(ctx.hrd.token))).status).toBe(404);
    expect((await api().post(`/api/v1/participants/${id}/documents/kk/verify`).set(auth(ctx.hrd.token)).send({ status: 'ditolak' })).status).toBe(400);
    const done = await api().get(`/api/v1/participants/${id}`).set(auth(ctx.hrd.token));
    expect(done.body.data.status).toBe('data_lengkap');
    expect(done.body.data.documents.every((d) => d.status === 'terverifikasi')).toBe(true);
    expect(done.body.data.kekuranganData).toBeUndefined();
    expect(await prisma.auditLog.count({ where: { entity: 'participants', entityId: id, action: 'status', reason: { contains: 'otomatis' } } })).toBe(1);
    // Tanpa pesan ke peserta (2026-11-19); langkah berikutnya, undangan pembekalan, tetap dikirim.
    expect(await prisma.notificationOutbox.count({ where: { subject: { startsWith: 'Data peserta PKL' } } })).toBe(0);
    // Sejak 2026-11-13 data diri tetap bisa diminta setelah Data Lengkap (mode pembaruan); statusnya tidak berubah.
    const update = await api().post(`/api/v1/participants/${id}/data-link`).set(auth(ctx.hrd.token));
    expect(update.status).toBe(200);
    const token = update.body.data.url.match(/\/data-diri\/([\w-]+)/)[1];
    expect((await api().get(`/api/v1/public/participant-form/${token}`)).body.data.mode).toBe('pembaruan');
  });

  it('dokumen ditolak: tautan baru, form menampilkan catatan, unggah ulang wajib', async () => {
    const ctx = await setup();
    await filled(ctx);
    const id = ctx.participant.id;
    // Dokumen dari form sudah terverifikasi; HRD tetap bisa menolaknya, dan status Data Lengkap tidak mundur.
    const rejected = await api().post(`/api/v1/participants/${id}/documents/kk/verify`).set(auth(ctx.hrd.token)).send({ status: 'ditolak', note: 'Foto KK buram.' });
    expect(rejected.body.data).toMatchObject({ status: 'data_lengkap' });
    expect(rejected.body.data.documents.find((x) => x.type === 'kk')).toMatchObject({ status: 'ditolak', note: 'Foto KK buram.' });
    expect((await api().post(`/api/v1/participants/${id}/data-link`).set(auth(ctx.hrd.token))).status).toBe(200);
    const row = await prisma.notificationOutbox.findFirst({ where: { subject: { startsWith: 'Lengkapi data diri' } }, orderBy: { id: 'desc' } });
    const token = row.body.match(/\/data-diri\/([\w-]+)/)[1];
    const form = await api().get(`/api/v1/public/participant-form/${token}`);
    expect(form.body.data.documents.find((x) => x.type === 'kk')).toMatchObject({ status: 'ditolak', note: 'Foto KK buram.' });
    expect(form.body.data.data.noRekeningTersimpan).toBe('•••• 9012');
    const noReupload = await submit(token, validFields({ noRekening: '' }), {});
    expect(noReupload.body.error.details).toEqual([{ field: 'dokumen.kk', message: 'Kartu Keluarga ditolak HRD. Unggah ulang dokumen yang benar.' }]);
    expect((await submit(token, validFields({ noRekening: '' }), { kk: png })).status).toBe(200);
    const docs = await prisma.participantDocument.findMany({ where: { participantId: id }, orderBy: { type: 'asc' } });
    expect(docs.map((x) => x.status)).toEqual(['terverifikasi', 'terverifikasi', 'terverifikasi']);
    const kept = await api().get(`/api/v1/participants/${id}`).set(auth(ctx.hrd.token));
    expect(kept.body.data.noRekening).toBe('123456789012');
  });

  it('perubahan tanggal dan penempatan wajib beralasan dan tercatat di audit log', async () => {
    const ctx = await setup();
    const id = ctx.participant.id;
    const noReason = await api().patch(`/api/v1/participants/${id}`).set(auth(ctx.hrd.token)).send({ tanggalSelesai: addDays(T, 220) });
    expect(noReason.body.error.details[0].field).toBe('alasan');
    expect((await api().patch(`/api/v1/participants/${id}`).set(auth(ctx.hrd.token)).send({ tanggalSelesai: addDays(T, 10), alasan: 'x' })).body.error.details[0].field).toBe('tanggalSelesai');
    const moved = await api().patch(`/api/v1/participants/${id}`).set(auth(ctx.hrd.token))
      .send({ divisionId: ctx.other.id, workshopId: null, tanggalSelesai: addDays(T, 220), alasan: 'Dipindah sesuai kebutuhan Maintenance.' });
    expect(moved.body.data).toMatchObject({ division: { name: 'Maintenance' }, workshop: null, tanggalSelesai: addDays(T, 220) });
    const log = await prisma.auditLog.findFirst({ where: { entity: 'participants', entityId: id, action: 'update_penempatan' } });
    expect(log).toMatchObject({ reason: 'Dipindah sesuai kebutuhan Maintenance.', oldValue: { divisionId: ctx.division.id, tanggalSelesai: addDays(T, 200) }, newValue: { divisionId: ctx.other.id, tanggalSelesai: addDays(T, 220) } });
    const divisi = await loginAs('divisi', { divisionId: ctx.division.id });
    expect((await api().patch(`/api/v1/participants/${id}`).set(auth(divisi.token)).send({ phone: '0811111111' })).status).toBe(403);
  });

  it.each(['mengundurkan_diri', 'dikembalikan', 'selesai'])('peserta berstatus %s tidak bisa diubah penempatan atau tanggalnya, data kontak masih bisa', async (status) => {
    const ctx = await setup();
    const { id } = ctx.participant;
    await prisma.participant.update({ where: { id }, data: { status } });
    const patch = (body) => api().patch(`/api/v1/participants/${id}`).set(auth(ctx.hrd.token)).send(body);

    const moved = await patch({ divisionId: ctx.other.id, workshopId: null, alasan: 'Salah penempatan.' });
    expect(moved.status).toBe(409);
    expect(moved.body.error.code).toBe('INVALID_STATE');
    expect((await patch({ tanggalSelesai: addDays(T, 300), alasan: 'Diperpanjang.' })).status).toBe(409);
    const row = await prisma.participant.findUnique({ where: { id } });
    expect(row.divisionId).toBe(ctx.division.id);
    expect(await prisma.auditLog.count({ where: { entity: 'participants', entityId: id, action: 'update_penempatan' } })).toBe(0);

    expect((await patch({ phone: '0811111111' })).status).toBe(200);
  });

  it('mengubah tanggal tidak menghapus field lain yang tidak dikirim', async () => {
    const ctx = await setup();
    await submit(await newLink(ctx.participant), validFields());
    const id = ctx.participant.id;
    await api().patch(`/api/v1/participants/${id}`).set(auth(ctx.hrd.token)).send({ tanggalSelesai: addDays(T, 230), alasan: 'Perpanjangan.' });
    const row = await prisma.participant.findUnique({ where: { id } });
    expect(row).toMatchObject({ phoneWali: '081298765432', phone: '081234567890', alamat: 'Jl. Melati No. 5, Bekasi' });
    const log = await prisma.auditLog.findFirst({ where: { entity: 'participants', entityId: id, action: 'update_penempatan' } });
    expect(Object.keys(log.newValue)).toEqual(['tanggalSelesai']);
    await api().patch(`/api/v1/participants/${id}`).set(auth(ctx.hrd.token)).send({ phoneWali: '' });
    expect((await prisma.participant.findUnique({ where: { id } })).phoneWali).toBeNull();
  });
});

describe('Peserta divisi per tahap', () => {
  it('jumlah dan isi per tahap hanya untuk divisi akun', async () => {
    const ctx = await setup();
    const base = await prisma.participant.findUnique({ where: { id: ctx.participant.id } });
    let n = 1;
    const clone = async (status, tanggalSelesai, divisionId = base.divisionId) => {
      n += 1;
      const student = await prisma.applicationStudent.create({
        data: { applicationId: (await prisma.applicationStudent.findUnique({ where: { id: base.applicationStudentId } })).applicationId, noRegistrasiPeserta: `REG-2099-0001-${n}`, nama: `Peserta ${n}`, majorId: base.majorId, nisnNim: `00999${n}`, email: `s${n}@uji.test`, phone: '0812', status: 'diterima' },
      });
      return prisma.participant.create({
        data: {
          kodePeserta: `PKL-2099-01${n}`, applicationStudentId: student.id, requestId: base.requestId, nama: `Peserta ${n}`, schoolId: base.schoolId, majorId: base.majorId, nisnNim: `00999${n}`,
          email: `s${n}@uji.test`, phone: '0812', tanggalMasuk: d(addDays(T, -100)), tanggalSelesai: d(tanggalSelesai), divisionId, status,
        },
      });
    };
    const soon = await clone('aktif', addDays(T, 10));
    await clone('aktif', addDays(T, 90));
    await clone('selesai', addDays(T, -5));
    await clone('aktif', addDays(T, 5), ctx.other.id);

    const divisi = await loginAs('divisi', { divisionId: ctx.division.id });
    const stages = await api().get('/api/v1/participants/stages').set(auth(divisi.token));
    expect(stages.body.data).toEqual({ segera_selesai: 1, berjalan: 1, akan_masuk: 1, selesai: 1 });
    const list = await api().get('/api/v1/participants?tahap=segera_selesai&sort=tanggalSelesai').set(auth(divisi.token));
    expect(list.body.data.map((p) => p.id)).toEqual([soon.id]);
    expect((await api().get('/api/v1/participants/stages').set(auth(ctx.hrd.token))).body.data.segera_selesai).toBe(2);
  });
});

// Surat pernyataan PKL (review klien butir 7): PDF terisi, tanda tangan di atas materai, scan diunggah.
describe('surat pernyataan PKL', () => {
  const pdf = (res, cb) => { const chunks = []; res.on('data', (c) => chunks.push(c)); res.on('end', () => cb(null, Buffer.concat(chunks))); };

  it('data diri boleh dikirim lebih dulu; tautan tetap berlaku sampai scan surat pernyataan diunggah', async () => {
    const ctx = await setup();
    const token = await newLink(ctx.participant);
    const first = await submit(token, validFields({ butuhUangSaku: 'tidak', alasanUangSaku: 'Dibiayai orang tua.' }), { kartu_pelajar: png, kk: png });
    expect(first.status).toBe(200);
    expect(first.body.data.menungguSuratPernyataan).toBe(true);
    expect(first.body.message).toMatch(/Unggah scan surat pernyataan/);
    const form = await api().get(`/api/v1/public/participant-form/${token}`);
    expect(form.status).toBe(200);
    expect(form.body.data.data).toMatchObject({ namaOrangTua: 'Siti Aminah', butuhUangSaku: 'tidak', alasanUangSaku: 'Dibiayai orang tua.' });
    expect(form.body.data.documents.find((x) => x.type === 'surat_pernyataan')).toMatchObject({ required: true, status: null });

    const second = await submit(token, validFields({ noRekening: '' }), { surat_pernyataan: png });
    expect(second.body.data.menungguSuratPernyataan).toBe(false);
    expect((await api().get(`/api/v1/public/participant-form/${token}`)).status).toBe(404);
  });

  it('pratinjau PDF dari isian form tidak memakai tautan; isian orang tua dan pilihan uang saku wajib', async () => {
    const ctx = await setup();
    const token = await newLink(ctx.participant);
    const body = { tempatLahir: 'Bekasi', tanggalLahir: yearsAgo(16), alamat: 'Jl. Melati No. 5, Bekasi', namaOrangTua: 'Siti Aminah', pekerjaanOrangTua: 'Guru', butuhUangSaku: 'ya' };
    const res = await api().post(`/api/v1/public/participant-form/${token}/surat-pernyataan`).send(body).buffer(true).parse(pdf);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toContain('Surat-pernyataan-PKL-2099-0001.pdf');
    expect(res.body.subarray(0, 5).toString()).toBe('%PDF-');
    const bad = await api().post(`/api/v1/public/participant-form/${token}/surat-pernyataan`).send({ ...body, namaOrangTua: '', butuhUangSaku: undefined });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.map((x) => x.field).sort()).toEqual(['butuhUangSaku', 'namaOrangTua']);
    expect((await api().get(`/api/v1/public/participant-form/${token}`)).status).toBe(200);
  });

  it('HRD mengunduh surat terisi dan mengunggah scan yang langsung terverifikasi; Divisi tidak boleh', async () => {
    const ctx = await setup();
    const id = ctx.participant.id;
    const divisi = await loginAs('divisi', { divisionId: ctx.division.id });
    const file = await api().get(`/api/v1/participants/${id}/surat-pernyataan`).set(auth(ctx.hrd.token)).buffer(true).parse(pdf);
    expect(file.status).toBe(200);
    expect(file.body.subarray(0, 5).toString()).toBe('%PDF-');
    expect((await api().get(`/api/v1/participants/${id}/surat-pernyataan`).set(auth(divisi.token))).status).toBe(403);

    const up = await api().post(`/api/v1/participants/${id}/documents/surat_pernyataan`).set(auth(ctx.hrd.token)).attach('file', png, 'scan.png');
    expect(up.status).toBe(200);
    expect(up.body.data.documents.find((x) => x.type === 'surat_pernyataan')).toMatchObject({ status: 'terverifikasi' });
    expect(await prisma.auditLog.count({ where: { entity: 'participant_documents', action: 'unggah_hrd' } })).toBe(1);
    expect((await api().post(`/api/v1/participants/${id}/documents/surat_pernyataan`).set(auth(ctx.hrd.token))).status).toBe(400);
    expect((await api().post(`/api/v1/participants/${id}/documents/surat_pernyataan`).set(auth(divisi.token)).attach('file', png, 'scan.png')).status).toBe(403);
  });

  it('peserta impor yang sheet-nya mencatat surat pernyataan sudah diserahkan tidak perlu unggah ulang', async () => {
    const ctx = await setup();
    const id = ctx.participant.id;
    await submit(await newLink(ctx.participant), validFields(), { kartu_pelajar: png, kk: png });
    const verify = (type) => api().post(`/api/v1/participants/${id}/documents/${type}/verify`).set(auth(ctx.hrd.token)).send({ status: 'terverifikasi' });
    const blocked = await verify('kartu_pelajar');
    expect(blocked.body.data.status).toBe('menunggu_data');
    expect(blocked.body.data.kekuranganData).toContain('Surat pernyataan bermaterai belum diunggah');
    await prisma.participant.update({ where: { id }, data: { suratPernyataan: true } });
    expect((await verify('kk')).body.data.status).toBe('data_lengkap');
  });
});

