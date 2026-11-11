import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ParticipantRows from './ParticipantRows.vue';

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const row = (extra = {}) => ({
  id: 1, kodePeserta: 'PKL-2026-0034', nama: 'Ahmad Lukman Hakim', status: 'aktif', tanggalMasuk: '2026-10-31', tanggalSelesai: '2027-02-28',
  school: { name: 'SMK N 1 Windusari' }, division: { name: 'PRODUKSI' }, workshop: { name: 'WORKSHOP NOBOREJO' }, major: { name: 'Teknik Mesin' }, keterangan: 'Perbantuan ke elektro BMI', statusSertifikat: 'siap_diunduh', penanggungJawab: 'YUSUF', documents: [], ...extra,
});
const mountRows = (props) => mount(ParticipantRows, { props, global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });

describe('baris PKL Berjalan seperti sheet klien', () => {
  it('kolom dan urutan sama dengan tab PKL Berjalan di sheet, tanpa kolom Status', () => {
    const wrapper = mountRows({ items: [row(), row({ id: 2, penanggungJawab: null, workshop: null, keterangan: null, major: null, statusSertifikat: null })] });
    const headers = wrapper.findAll('thead th').map((th) => th.text().replace(', urutkan', '').trim());
    expect(headers).toEqual(['No', 'Nama', 'Asal sekolah', 'Mulai magang', 'Selesai magang', 'Area workshop', 'Divisi', 'Keterangan', 'Sertifikat', 'Jurusan', 'PIC']);
    const cells = wrapper.findAll('tbody tr')[0].findAll('td').map((td) => td.text());
    expect(cells.slice(2, 11)).toEqual(['SMK N 1 Windusari', '31 Okt 2026', '28 Feb 2027', 'WORKSHOP NOBOREJO', 'PRODUKSI', 'Perbantuan ke elektro BMI', 'Siap Diunduh', 'Teknik Mesin', 'YUSUF']);
    const empty = wrapper.findAll('tbody tr')[1].findAll('td').map((td) => td.text());
    expect([empty[5], empty[7], empty[8], empty[9], empty[10]]).toEqual(['–', '–', 'Belum Dinilai', '–', '–']);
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
    expect(wrapper.find('tbody').text()).toContain('1 dokumen menunggu');
  });
});
