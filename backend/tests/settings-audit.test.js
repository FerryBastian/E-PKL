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

  // Kalimat dan judul kolom disamakan kata per kata dengan dokumen "SURAT PKL" klien (2026-11-12).
  const text = (body) => body.map((p) => (typeof p === 'string' ? p : p.runs ? p.runs.map(([t]) => t).join('') : '')).join(' ');

  it('surat balasan mengikuti template: tabel NO, Nama, Jurusan dan periode "mulai A - B"', () => {
    const body = letterTemplates.balasan.body({ ...d, peserta: [{ nama: 'Andi', jurusan: 'Teknik Mesin' }] });
    expect(body[0]).toBe('Dengan hormat,');
    const { columns, rows } = body.find((p) => p.table).table;
    expect({ columns, rows }).toEqual({ columns: ['NO', 'Nama', 'Jurusan'], rows: [['1', 'Andi', 'Teknik Mesin']] });
    expect(text(body)).toContain('di PT DTech Inovasi Indonesia dengan periode mulai 1 Desember 2026 - 31 Maret 2027');
  });

  it('surat permohonan memakai istilah Magang Kerja dan periode tebal, tanpa kalimat tambahan', () => {
    const body = letterTemplates.permohonan.body({ ...d, kebutuhan: [{ divisi: 'Produksi', jumlah: '2 orang', jurusan: 'Teknik Mesin' }] });
    expect(letterTemplates.permohonan.perihal).toBe('Surat Permohonan Magang Kerja');
    expect(body.find((p) => p.table).table.columns).toEqual(['NO', 'DIVISI', 'JUMLAH', 'JURUSAN']);
    expect(text(body)).toContain('permohonan untuk siswa SMK Contoh agar dapat melaksanakan Magang Kerja di PT DTech Inovasi Indonesia.');
    expect(body.find((p) => p.runs).runs.at(-1)).toEqual(['1 Desember 2026 - 31 Maret 2027', true]);
    expect(text(body)).not.toContain('portal');
  });

  it('pengembalian pelanggaran hanya memuat nama dan divisi; pemberhentian menuliskan kategori pelanggaran', () => {
    const peserta = [{ nama: 'Andi', divisi: 'Produksi', pelanggaran: 'Tidak hadir dua minggu tanpa keterangan.' }];
    const tableOf = (type) => letterTemplates[type].body({ ...d, peserta }).find((p) => p.table).table;
    expect(tableOf('pengembalian').columns).toEqual(['NO', 'NAMA', 'DIVISI']);
    expect(tableOf('pengembalian_pelanggaran').columns).toEqual(['NO', 'NAMA', 'DIVISI']);
    expect(text(letterTemplates.pengembalian_pelanggaran.body({ ...d, peserta }))).toContain('mengenai pelanggaran absensi yang dilakukan oleh siswa');
    expect(tableOf('pemberhentian')).toMatchObject({ columns: ['NO', 'Nama', 'Kategori Pelanggaran'], rows: [['1', 'Andi', 'Tidak hadir dua minggu tanpa keterangan.']] });
    // Kategori pelanggaran (2026-11-12): kata di kalimat pengembalian dan paragraf absensi pemberhentian mengikuti kategori.
    const kalimat = (kategori) => text(letterTemplates.pengembalian_pelanggaran.body({ ...d, peserta, kategori }));
    expect(kalimat('kedisiplinan')).toContain('mengenai pelanggaran kedisiplinan yang dilakukan oleh siswa');
    expect(kalimat('sikap_etika')).toContain('mengenai pelanggaran sikap dan etika yang dilakukan');
    expect(kalimat('lainnya')).toContain('mengenai pelanggaran yang dilakukan oleh siswa');
    expect(kalimat('absensi')).toContain('mengenai pelanggaran absensi yang dilakukan');
    const henti = (kategori) => text(letterTemplates.pemberhentian.body({ ...d, peserta, kategori }));
    expect(henti('absensi')).toContain('Berdasarkan catatan absensi yang ada');
    expect(henti(undefined)).toContain('Berdasarkan catatan absensi yang ada');
    expect(henti('k3')).not.toContain('catatan absensi');
    expect(henti('k3')).toContain('kepatuhan siswa selama menjalani kegiatan PKL.');
    const ditarik = text(letterTemplates.pengembalian.body({ ...d, peserta }));
    expect(ditarik).toContain('mengenai Dilakukan penarikan oleh SMK Contoh dalam kegiatan Praktik Kerja Lapangan di PT DTECH INOVASI INDONESIA, atas nama: :');
    expect(ditarik).toContain('Praktek Kerja Lapangan di PT DTECH INOVASI INDONESIA terhitung sejak tanggal 9 November 2026.');
  });

  it('surat keterangan seperti template: tanpa nomor dan judul, istilah Kerja Praktek, kompetensi 1-5 kosong tanpa penilaian', () => {
    const tpl = letterTemplates.keterangan_pkl;
    expect(tpl).toMatchObject({ kepada: false, nomor: false });
    expect(tpl.title).toBeUndefined();
    const body = tpl.body({ ...d, nama: 'Andi', divisi: 'Produksi', kompetensi: ['Finishing'], predikat: 'Baik' });
    expect(body.find((p) => p.fields && p.fields[0][0] === 'Periode Magang Kerja').fields[0][1]).toBe('1 Desember 2026 - 31 Maret 2027');
    expect(text(body)).toContain('Telah melaksanakan Kerja Praktek di PT DTECH INOVASI INDONESIA pada:');
    expect(text(body)).toContain('Predikat Umum: BAIK');
    const kosong = tpl.body({ ...d, nama: 'Andi', divisi: 'Produksi' });
    expect(kosong.find((p) => p.list).list).toEqual(['', '', '', '', '']);
    expect(text(kosong)).toContain('Kompetensi Keahlian yang Dipelajari:');
  });

  it('tujuan surat: Kepala Sekolah untuk sekolah, Kaprodi untuk kampus; surat keterangan tanpa tujuan', () => {
    expect(kepadaFor({ name: 'SMK Contoh', type: 'smk' }, 'Teknik Mesin')).toEqual(['Kepala Sekolah', 'SMK Contoh']);
    expect(kepadaFor({ name: 'Universitas Contoh', type: 'universitas' }, 'Teknik Listrik Industri')).toEqual(['Kaprodi Teknik Listrik Industri', 'Universitas Contoh']);
    expect(kepadaFor({ name: 'Politeknik Contoh', type: 'politeknik' })).toEqual(['Ketua Program Studi', 'Politeknik Contoh']);
    expect(letterTemplates.keterangan_pkl.kepada).toBe(false);
  });
});
