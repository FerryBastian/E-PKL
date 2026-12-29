import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ParticipantRows from './ParticipantRows.vue';

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const row = (extra = {}) => ({
  id: 1, kodePeserta: 'PKL-2026-0034', nama: 'Ahmad Lukman Hakim', status: 'aktif', tanggalMasuk: '2026-10-31', tanggalSelesai: '2027-02-28',
  school: { name: 'SMK N 1 Windusari' }, division: { name: 'PRODUKSI' }, workshop: { name: 'WORKSHOP NOBOREJO' }, major: { name: 'Teknik Mesin' }, documents: [], ...extra,
});
const mountRows = (props) => mount(ParticipantRows, { props, global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });

describe('baris PKL Berjalan ringkas', () => {
  it('hanya kolom inti; area di bawah divisi, Mulai dan Selesai kolom sendiri', () => {
    const wrapper = mountRows({ items: [row(), row({ id: 2, workshop: null })] });
    const headers = wrapper.findAll('thead th').map((th) => th.text().replaceAll(', urutkan', '').replace(/\s+/g, ' ').trim());
    expect(headers).toEqual(['No', 'Nama', 'Asal sekolah', 'Divisi', 'Mulai', 'Selesai']);
    const cells = wrapper.findAll('tbody tr')[0].findAll('td').map((td) => td.text());
    expect(cells).toHaveLength(6);
    expect(cells[2]).toBe('SMK N 1 Windusari');
    expect(cells[3]).toContain('PRODUKSI');
    expect(cells[3]).toContain('WORKSHOP NOBOREJO');
    expect(cells.slice(4)).toEqual(['31 Okt 2026', '28 Feb 2027']);
    expect(wrapper.findAll('tbody tr')[1].findAll('td')[3].text()).toContain('Semua workshop');
  });

  it('kepala kolom mengurutkan naik lalu turun, dan aria-sort menandai kolom aktif', async () => {
    const wrapper = mountRows({ items: [row()], sort: 'tanggalMasuk' });
    const header = (label) => wrapper.findAll('thead th').find((th) => th.text().includes(label));
    const button = (label) => wrapper.findAll('thead button').find((b) => b.text().startsWith(label));
    expect(header('Mulai').attributes('aria-sort')).toBe('ascending');
    expect(header('Nama').attributes('aria-sort')).toBe('none');
    await button('Mulai').trigger('click');
    await button('Nama').trigger('click');
    expect(wrapper.emitted('sort')).toEqual([['-tanggalMasuk'], ['nama']]);
  });

  it('dokumen yang menunggu verifikasi ditandai di bawah nama', () => {
    const wrapper = mountRows({ items: [row({ documents: [{ type: 'kk', status: 'diunggah' }, { type: 'ktp', status: 'terverifikasi' }] })] });
    expect(wrapper.find('tbody').text()).toContain('1 dokumen menunggu');
  });
});
