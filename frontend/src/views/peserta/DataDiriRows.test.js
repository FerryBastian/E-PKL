import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import DataDiriRows from './DataDiriRows.vue';

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const row = (extra = {}) => ({
  id: 1, kodePeserta: 'PKL-2026-0034', nama: 'Akmalul Khuluq', status: 'aktif', tanggalMasuk: '2026-01-05', tanggalSelesai: '2026-12-30',
  school: { name: 'SMK Penerbangan AAG Adisutjipto' }, division: { name: 'Integrator Electrical' }, workshop: { name: 'WORKSHOP NOBOREJO' },
  noRekening: '•••• 4502', bankName: 'BRI', namaPemilikRekening: 'AKMALUL HULUQ', hubunganPemilik: 'orang_tua', butuhUangSaku: true,
  nik: '•••• 0001', namaKtp: 'Akmalul Khuluq', tanggalLahir: '2009-07-05', phone: '085280414174', email: 'akmal@uji.test', statusBpjs: 'DTECH',
  nisnNim: '0091234567', major: { name: 'Teknik Elektronika' }, tempatLahir: 'Salatiga',
  documents: [{ type: 'ktp', status: 'terverifikasi' }, { type: 'kk', status: 'diunggah' }, { type: 'bpjs_tk', status: 'ditolak' }],
  alamat: 'Jl. Merbabu 1', phoneWali: '081200000002', ...extra,
});
const mountRows = (props) => mount(DataDiriRows, { props, global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
const headers = (wrapper) => wrapper.findAll('thead tr').map((tr) => tr.findAll('th').map((th) => th.text().replace(', urutkan', '').trim()));
const cells = (wrapper) => wrapper.find('tbody tr').findAll('td').map((td) => td.text());
const BASE = ['Asal sekolah', 'Mulai', 'Selesai', 'Area workshop', 'Divisi'];

describe('tab Data Diri PKL per kategori', () => {
  it('setiap kategori diawali identitas dan tempat PKL', () => {
    for (const [kategori, label, columns] of [
      ['uang-saku', 'Uang saku', ['No rekening', 'Bank', 'A.n', 'Pemilik rekening', 'Pilihan uang saku']],
      ['bpjs', 'BPJS', ['NIK', 'Nama sesuai KTP/KK', 'Tanggal lahir', 'Nomor HP', 'Email', 'BPJS']],
      ['sertifikat', 'Identitas sertifikat', ['NISN', 'Jurusan', 'Tempat lahir', 'Tanggal lahir']],
      ['dokumen', 'Dokumen dan kontak', ['Kartu pelajar', 'KK', 'KTP', 'BPJS TK', 'Alamat', 'Nomor HP orang tua']],
    ]) {
      const wrapper = mountRows({ items: [row()], kategori });
      expect(headers(wrapper)).toEqual([['No', 'Nama', 'Identitas dan tempat PKL', label], [...BASE, ...columns]]);
      expect(cells(wrapper).slice(2, 7)).toEqual(['SMK Penerbangan AAG Adisutjipto', '5 Jan 2026', '30 Des 2026', 'WORKSHOP NOBOREJO', 'Integrator Electrical']);
      expect(cells(wrapper)).toHaveLength(2 + BASE.length + columns.length);
    }
  });

  it('isi kategori: rekening dan NIK tersamar dari server, status dokumen, kosong bertanda strip', () => {
    expect(cells(mountRows({ items: [row()], kategori: 'uang-saku' })).slice(7)).toEqual(['•••• 4502', 'BRI', 'AKMALUL HULUQ', 'Orang tua', 'Membutuhkan']);
    expect(cells(mountRows({ items: [row()], kategori: 'bpjs' })).slice(7)).toEqual(['•••• 0001', 'Akmalul Khuluq', '5 Jul 2009', '085280414174', 'akmal@uji.test', 'DTECH']);
    expect(cells(mountRows({ items: [row()], kategori: 'dokumen' })).slice(7)).toEqual(['Belum', 'Menunggu', 'Terverifikasi', 'Ditolak', 'Jl. Merbabu 1', '081200000002']);
    expect(cells(mountRows({ items: [row({ nisnNim: null, major: null })], kategori: 'sertifikat' })).slice(7)).toEqual(['–', '–', 'Salatiga', '5 Jul 2009']);
  });

  it('kategori tidak dikenal memakai Uang saku; kartu HP memuat kolom kategori', () => {
    const wrapper = mountRows({ items: [row()], kategori: 'lain' });
    expect(headers(wrapper)[0][3]).toBe('Uang saku');
    expect(wrapper.find('ul').text()).toContain('No rekening');
    expect(wrapper.find('ul').text()).toContain('•••• 4502');
  });
});
