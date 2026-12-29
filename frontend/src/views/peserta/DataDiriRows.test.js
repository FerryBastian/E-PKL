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
const headers = (wrapper) => wrapper.findAll('thead th').map((th) => th.text().replace(', urutkan', '').trim());
const cells = (wrapper) => wrapper.find('tbody tr').findAll('td').map((td) => td.text());

describe('tab Data Diri PKL per kategori', () => {
  it('setiap kategori: No, Nama, Asal sekolah, lalu kolom kategori yang terbaca penuh', () => {
    for (const [kategori, columns] of [
      ['uang-saku', ['No rekening', 'Bank', 'A.n']],
      ['bpjs', ['NIK', 'Nama (sesuai KTP/KK)', 'Tanggal lahir', 'Nomor HP']],
      ['sertifikat', ['NISN', 'Tanggal lahir']],
      ['dokumen', ['Kartu pelajar', 'Kartu keluarga (KK)', 'KTP', 'BPJS Ketenagakerjaan']],
    ]) {
      const wrapper = mountRows({ items: [row()], kategori });
      expect(headers(wrapper)).toEqual(['No', 'Nama', 'Asal sekolah', ...columns]);
      expect(cells(wrapper)).toHaveLength(3 + columns.length);
      expect(cells(wrapper)[2]).toContain('SMK Penerbangan AAG Adisutjipto');
      expect(cells(wrapper)[2]).toContain('Integrator Electrical');
      expect(wrapper.find('tbody .truncate').exists()).toBe(false);
    }
  });

  it('isi kategori: rekening dan NIK tersamar dari server, status dokumen, kosong bertanda strip', () => {
    expect(cells(mountRows({ items: [row()], kategori: 'uang-saku' })).slice(3)).toEqual(['•••• 4502', 'BRI', 'AKMALUL HULUQ']);
    expect(cells(mountRows({ items: [row()], kategori: 'bpjs' })).slice(3)).toEqual(['•••• 0001', 'Akmalul Khuluq', '5 Jul 2009', '085280414174']);
    expect(cells(mountRows({ items: [row()], kategori: 'dokumen' })).slice(3)).toEqual(['Belum', 'Menunggu', 'Terverifikasi', 'Ditolak']);
    expect(cells(mountRows({ items: [row({ nisnNim: null })], kategori: 'sertifikat' })).slice(3)).toEqual(['–', '5 Jul 2009']);
  });

  it('Nama mengurutkan naik, turun, lalu kembali ke urutan bawaan', async () => {
    for (const [sort, next] of [['tanggalMasuk', 'nama'], ['nama', '-nama'], ['-nama', 'tanggalMasuk']]) {
      const wrapper = mountRows({ items: [row()], sort });
      await wrapper.find('thead button').trigger('click');
      expect(wrapper.emitted('sort')).toEqual([[next]]);
    }
  });

  it('kategori tidak dikenal memakai Uang saku; kartu HP memuat kolom kategori', () => {
    const wrapper = mountRows({ items: [row()], kategori: 'lain' });
    expect(headers(wrapper)[3]).toBe('No rekening');
    expect(wrapper.find('ul').text()).toContain('No rekening');
    expect(wrapper.find('ul').text()).toContain('•••• 4502');
  });
});
