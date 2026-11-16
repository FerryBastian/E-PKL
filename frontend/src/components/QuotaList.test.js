import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import QuotaList from './QuotaList.vue';

const RouterLink = { props: ['to'], template: '<a :data-to="to.name" :data-id="to.params.id"><slot /></a>' };
const quota = (id, overrides = {}) => ({
  id, jumlah: 3, sisa: 2, majors: [{ id: 1, name: 'Teknik Mesin' }, { id: 2, name: 'Teknik Listrik' }], division: { name: 'Produksi' }, workshop: { name: 'WS Perakitan' },
  periodeMulai: '2027-01-04', periodeSelesai: '2027-06-30', batasPendaftaran: '2099-12-01', ...overrides,
});
const render = (items) => mount(QuotaList, { props: { items }, global: { stubs: { RouterLink } } });

describe('QuotaList', () => {
  it('seluruh baris adalah satu tautan ke detail lowongan', () => {
    const links = render([quota(4), quota(9)]).findAll('a');
    expect(links.map((a) => a.attributes('data-id'))).toEqual(['4', '9']);
    expect(links[0].attributes('data-to')).toBe('lowongan-detail');
  });

  it('memuat yang menentukan keputusan: tempat, kursi, jurusan, periode', () => {
    const text = render([quota(1)]).text();
    for (const part of ['Produksi', 'WS Perakitan', '2 dari 3 kuota tersedia', 'Teknik Mesin, Teknik Listrik']) expect(text).toContain(part);
    expect(text).toContain('2027');
  });

  it('lowongan tanpa workshop tetap menjelaskan penempatannya', () => {
    expect(render([quota(1, { workshop: null })]).text()).toContain('Workshop ditentukan saat penempatan');
  });

  it('batas dekat memakai warna menunggu, batas jauh memakai warna berjalan', () => {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
    const chips = render([quota(1, { batasPendaftaran: today }), quota(2)]).findAll('[data-batas]');
    expect(chips[0].text()).toBe('Ditutup hari ini');
    expect(chips[0].classes()).toContain('bg-warn-latar');
    expect(chips[1].classes()).toContain('bg-info-latar');
  });
});
