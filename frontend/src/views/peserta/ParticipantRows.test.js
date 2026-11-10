import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ParticipantRows from './ParticipantRows.vue';

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const row = (extra = {}) => ({
  id: 1, kodePeserta: 'PKL-2026-0034', nama: 'Ahmad Lukman Hakim', status: 'aktif', tanggalMasuk: '2026-10-31', tanggalSelesai: '2027-02-28',
  school: { name: 'SMK N 1 Windusari' }, division: { name: 'PRODUKSI' }, workshop: { name: 'WORKSHOP NOBOREJO' }, penanggungJawab: 'YUSUF', documents: [], ...extra,
});
const mountRows = (props) => mount(ParticipantRows, { props, global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });

describe('baris Master Data seperti spreadsheet klien', () => {
  it('kolom sheet ditambah status: nama, sekolah, mulai, selesai, workshop, divisi, penanggung jawab', () => {
    const wrapper = mountRows({ items: [row(), row({ id: 2, penanggungJawab: null, workshop: null })] });
    const headers = wrapper.findAll('thead th').map((th) => th.text().replace(', urutkan', '').trim());
    expect(headers).toEqual(['No', 'Nama', 'Status', 'Asal sekolah', 'Mulai', 'Selesai', 'Area workshop', 'Divisi', 'Penanggung jawab']);
    const cells = wrapper.findAll('tbody tr')[0].findAll('td').map((td) => td.text());
    expect(cells.slice(3, 9)).toEqual(['SMK N 1 Windusari', '31 Okt 2026', '28 Feb 2027', 'WORKSHOP NOBOREJO', 'PRODUKSI', 'YUSUF']);
    const empty = wrapper.findAll('tbody tr')[1].findAll('td').map((td) => td.text());
    expect([empty[6], empty[8]]).toEqual(['–', '–']);
  });

  it('kepala kolom mengurutkan naik lalu turun, dan aria-sort menandai kolom aktif', async () => {
    const wrapper = mountRows({ items: [row()], sort: 'tanggalMasuk' });
    const header = (label) => wrapper.findAll('thead th').find((th) => th.text().startsWith(label));
    expect(header('Mulai').attributes('aria-sort')).toBe('ascending');
    expect(header('Nama').attributes('aria-sort')).toBe('none');
    await header('Mulai').find('button').trigger('click');
    await header('Nama').find('button').trigger('click');
    expect(wrapper.emitted('sort')).toEqual([['-tanggalMasuk'], ['nama']]);
  });

  it('dokumen yang menunggu verifikasi ditandai di bawah nama', () => {
    const wrapper = mountRows({ items: [row({ documents: [{ type: 'kk', status: 'diunggah' }, { type: 'ktp', status: 'terverifikasi' }] })] });
    expect(wrapper.find('tbody').text()).toContain('1 dokumen menunggu verifikasi');
  });
});
