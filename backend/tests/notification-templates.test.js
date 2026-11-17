import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { render, toWhatsappText } from '../src/modules/notifications/notifications.templates.js';

// Pemeriksaan menyeluruh semua template pesan (permintaan pengguna 2026-11-11: "cek semua pesan"). Setiap template
// dirender dengan isian contoh, lalu diperiksa dari hal yang pernah lolos ke penerima: isian kosong yang menyisakan baris
// kosong, aturan MOU lama, kata ganda, pesan ke pihak luar tanpa nama perusahaan, dan ajakan membalas di WhatsApp.
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/modules/notifications/templates');
const names = readdirSync(dir).filter((f) => f.endsWith('.txt')).map((f) => f.replace(/\.txt$/, ''));
const company = { nama: 'PT DTech Inovasi Indonesia', namaSingkat: 'DTECH' };
const INTERNAL = [
  'instansi-baru', 'akun-instansi-perlu-persetujuan', 'laporan-nurturing', 'mou-akan-berakhir', 'mou-diunggah', 'nilai-perlu-perbaikan', 'pengingat-kebutuhan',
  'pengingat-penilaian', 'perpanjangan-menunggu', 'rolling-perbantuan', 'status-kebutuhan', 'akun-baru', 'atur-ulang-kata-sandi',
  'uji-coba', 'uji-coba-whatsapp',
];
// Setiap isian diberi teks contoh "<nama isian>"; isian opsional dicoba juga dalam keadaan kosong.
const OPTIONAL = ['catatanMou', 'catatan', 'perubahan', 'keterangan', 'dokumenOpsional', 'untuk', 'tentang', 'kurang', 'guru'];
const sample = (empty) => new Proxy({}, {
  get: (_, key) => (typeof key !== 'string' ? undefined : empty && OPTIONAL.includes(key) ? '' : `<${key}>`),
});
const rendered = (name, empty = false) => render(name, sample(empty), { company });

describe('semua template pesan', () => {
  it('ada lebih dari 30 template dan semuanya bisa dirender', () => {
    expect(names.length).toBeGreaterThan(30);
    for (const name of names) expect(() => rendered(name)).not.toThrow();
  });

  it('isian opsional kosong tidak menyisakan baris kosong berlebih atau spasi di ujung baris', () => {
    for (const name of names) {
      for (const empty of [false, true]) {
        const { text } = rendered(name, empty);
        expect(text, name).not.toMatch(/\n{3,}/);
        expect(text, name).not.toMatch(/[ \t]\n/);
        expect(text, name).not.toMatch(/\{\{|\}\}|undefined|null/);
      }
    }
  });

  it('pesan ke siswa, mahasiswa, dan instansi ditutup nama HRD perusahaannya; pesan untuk staf tidak', () => {
    for (const name of names) {
      const { text, html } = rendered(name);
      expect(html, name).toContain('>PT DTech Inovasi Indonesia</p>');
      if (INTERNAL.includes(name)) expect(text, name).not.toContain('Salam,');
      else expect(text.endsWith('Salam,\nHRD PT DTech Inovasi Indonesia'), name).toBe(true);
    }
    // Tanpa konteks perusahaan (mis. akun instansi menyetujui rekannya) tidak ada HRD yang mengirim, jadi tidak ada penutup
    // HRD; DIIP nama program, bukan perusahaan. Kepala email tetap memakai nama aplikasi.
    const shared = render('akun-instansi-disetujui', sample(false));
    expect(shared.text).not.toContain('Salam,');
    expect(shared.text).not.toContain('HRD DIIP');
    expect(shared.html).toContain('>DIIP</p>');
  });

  it('tidak ada aturan MOU lama, kata ganda, atau "diterima" yang bisa terbaca lolos seleksi pada bukti pendaftaran', () => {
    for (const name of names) {
      const { subject, text } = rendered(name);
      const all = `${subject}\n${text}`;
      expect(all, name).not.toMatch(/setelah MOU aktif|tanpa MOU aktif tidak bisa|bisa langsung diterima|MOU sekolah/i);
      expect(all, name).not.toMatch(/\b(\w+) \1\b/i);
    }
    expect(rendered('bukti-pendaftaran').subject).not.toMatch(/diterima/);
    expect(rendered('bukti-lamaran').subject).not.toMatch(/diterima/);
  });

  it('versi WhatsApp tidak mengajak membalas atau menyebut "email ini" sebagai pesannya', () => {
    for (const name of names) {
      const { subject, text } = rendered(name);
      const wa = toWhatsappText(subject, text);
      expect(wa, name).not.toMatch(/balas email|Bersama email ini|terlampir di email ini|Simpan email ini|abaikan email ini/);
    }
  });
});
