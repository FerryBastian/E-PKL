import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma.js';
import { api, loginAs, resetDb } from './helpers.js';

// PNG 1x1 piksel yang valid.
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

const upload = (token, buffer, filename, category = 'lainnya') => api()
  .post('/api/v1/files')
  .set('Authorization', `Bearer ${token}`)
  .field('category', category)
  .attach('file', buffer, filename);

beforeEach(resetDb);

describe('POST /files', () => {
  it('menyimpan file dengan nama acak dan tipe dari isi file', async () => {
    const { user, token } = await loginAs('divisi');
    const res = await upload(token, png, 'foto saya.png');
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ originalName: 'foto saya.png', mime: 'image/png', size: png.length });
    const row = await prisma.file.findUnique({ where: { id: res.body.data.id } });
    expect(row.uploadedBy).toBe(user.id);
    expect(row.storedPath).toMatch(/^\d{4}\/\d{2}\/[0-9a-f]{32}\.png$/);
    expect(row.sha256).toHaveLength(64);
  });

  it('menolak file yang isinya bukan PDF/JPG/PNG meski namanya .pdf', async () => {
    const { token } = await loginAs('divisi');
    const res = await upload(token, Buffer.from('ini sebenarnya teks biasa'), 'surat.pdf');
    expect(res.status).toBe(415);
    expect(res.body.message).toBe('Jenis file tidak diterima. Unggah file PDF, JPG, PNG.');
  });

  it('menolak file melebihi batas ukuran dari settings', async () => {
    await prisma.setting.create({ data: { key: 'upload_max_size_mb', value: 1 } });
    const { token } = await loginAs('divisi');
    const big = Buffer.concat([png, Buffer.alloc(1024 * 1024)]);
    const res = await upload(token, big, 'besar.png');
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
  });

  // Batas gambar 1 MB (permintaan pengguna 2026-11-16); PDF tetap memakai batas umum 5 MB.
  it('gambar lebih dari 1 MB ditolak dengan pesan khusus gambar, PDF 2 MB tetap diterima', async () => {
    const { token } = await loginAs('divisi');
    const image = Buffer.concat([png, Buffer.alloc(1024 * 1024)]);
    const res = await upload(token, image, 'foto.png');
    expect(res.status).toBe(413);
    expect(res.body).toMatchObject({ message: 'Ukuran gambar melebihi batas 1 MB. Kecilkan gambar lalu unggah lagi.', error: { code: 'FILE_TOO_LARGE' } });
    expect(await prisma.file.count()).toBe(0);
    const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(2 * 1024 * 1024)]);
    expect((await upload(token, pdf, 'surat.pdf')).status).toBe(201);
    await prisma.setting.create({ data: { key: 'upload_max_image_size_mb', value: 2 } });
    expect((await upload(token, image, 'foto.png')).status).toBe(201);
  });

  it('menolak tanpa login dan tanpa file', async () => {
    expect((await api().post('/api/v1/files').attach('file', png, 'a.png')).status).toBe(401);
    const { token } = await loginAs('divisi');
    const res = await api().post('/api/v1/files').set('Authorization', `Bearer ${token}`).field('category', 'lainnya');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('FILE_REQUIRED');
  });
});

describe('GET /files/:id', () => {
  it('hanya pengunggah, HRD, dan admin yang bisa mengunduh', async () => {
    const owner = await loginAs('divisi');
    const { body } = await upload(owner.token, png, 'kk.png', 'dokumen_peserta');
    const fileId = body.data.id;

    const own = await api().get(`/api/v1/files/${fileId}`).set('Authorization', `Bearer ${owner.token}`);
    expect(own.status).toBe(200);
    expect(own.headers['content-type']).toBe('image/png');
    expect(own.headers['content-disposition']).toContain("filename*=UTF-8''kk.png");
    expect(own.headers['cache-control']).toBe('private, no-store');
    expect(Buffer.compare(own.body, png)).toBe(0);

    // Berkas yang belum tertaut ke data perusahaan mana pun: superadmin bisa membuka, HRD tidak (docs/multi-perusahaan.md).
    const admin = await loginAs('admin');
    expect((await api().get(`/api/v1/files/${fileId}`).set('Authorization', `Bearer ${admin.token}`)).status).toBe(200);
    const hrd = await loginAs('hrd');
    expect((await api().get(`/api/v1/files/${fileId}`).set('Authorization', `Bearer ${hrd.token}`)).status).toBe(404);
    // Setelah tertaut ke MOU perusahaan HRD itu, HRD bisa membukanya.
    const school = await prisma.school.create({ data: { name: 'SMK Berkas', type: 'smk' } });
    await prisma.mou.create({ data: { schoolId: school.id, status: 'draft', fileId } });
    expect((await api().get(`/api/v1/files/${fileId}`).set('Authorization', `Bearer ${hrd.token}`)).status).toBe(200);
    for (const role of ['divisi', 'pemohon']) {
      const { token } = await loginAs(role);
      expect((await api().get(`/api/v1/files/${fileId}`).set('Authorization', `Bearer ${token}`)).status).toBe(403);
    }
    expect((await api().get(`/api/v1/files/${fileId}`)).status).toBe(401);
  });

  it('mengembalikan 404 untuk file yang tidak ada atau sudah dihapus', async () => {
    const { token } = await loginAs('hrd');
    expect((await api().get('/api/v1/files/999').set('Authorization', `Bearer ${token}`)).status).toBe(404);
    const { body } = await upload(token, png, 'a.png');
    await prisma.file.update({ where: { id: body.data.id }, data: { deletedAt: new Date() } });
    expect((await api().get(`/api/v1/files/${body.data.id}`).set('Authorization', `Bearer ${token}`)).status).toBe(404);
  });
});
