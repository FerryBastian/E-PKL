import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { downloadAllowance, getRecap } from '../../api/attendance';
import { listDivisions } from '../../api/references';
import { useAuthStore } from '../../stores/auth';
import AttendanceRecapView from './AttendanceRecapView.vue';

const route = reactive({ name: 'absensi', query: {}, matched: [{ name: 'absensi' }] });
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('../../api/attendance');
vi.mock('../../api/references');

const dates = ['2026-09-26', '2026-09-27'];
const row = (extra = {}) => ({
  id: 1, nama: 'Andi', kodePeserta: 'PKL-2026-0001', tanggalMasuk: '2026-01-05', tanggalSelesai: '2026-12-05',
  school: { name: 'SMK Rekap' }, division: { name: 'Produksi' }, workshop: null,
  days: { '2026-09-26': 'hadir', '2026-09-27': 'libur' }, worktimeMenit: 9000, lostTimeMenit: 60, totalMenit: 8940, ...extra,
});
const recap = (extra = {}) => ({
  periode: '2026-10', dari: '2026-09-26', sampai: '2026-10-25', dates, available: true, bisaDivalidasi: true,
  validation: { validatedAt: '2026-10-27T03:00:00Z', validator: { id: 2, name: 'HRD Uji' } }, meta: { total: 1, page: 1, limit: 20 }, ...extra,
});

async function open(role, data) {
  setActivePinia(createPinia());
  useAuthStore().user = { id: 1, role, companies: [] };
  getRecap.mockResolvedValue(data);
  const wrapper = mount(AttendanceRecapView, { global: { stubs: { RouterLink: true, DetailOutlet: true } } });
  await flushPromises();
  return wrapper;
}
const headers = (wrapper) => wrapper.findAll('thead th').map((th) => th.text());
const button = (wrapper, text) => wrapper.findAll('button').find((b) => b.text() === text);

beforeEach(() => {
  vi.clearAllMocks();
  listDivisions.mockResolvedValue({ items: [] });
});

describe('uang saku di Rekap absensi (review klien butir 16)', () => {
  it('HRD melihat kolom uang saku sampai sen, rumusnya, dan mengunduh Excel periode yang sudah divalidasi', async () => {
    const data = recap({ uangSaku: { maksimal: 600000, worktimePeriodeMenit: 9000 }, items: [row({ uangSaku: 596000 }), row({ id: 2, nama: 'Citra', uangSaku: 487333.33, butuhUangSaku: false })] });
    const wrapper = await open('hrd', data);
    expect(headers(wrapper)).toContain('Uang saku (Rp)');
    const cells = wrapper.findAll('tbody tr').map((tr) => tr.findAll('td').at(-1).text());
    expect(cells).toEqual(['596.000,00', '487.333,33 Memilih tidak membutuhkan']);
    expect(wrapper.text()).toContain('Uang saku = total ÷ 150,0 jam worktime periode × Rp600.000,00');
    await button(wrapper, 'Unduh uang saku (Excel)').trigger('click');
    await flushPromises();
    expect(downloadAllowance).toHaveBeenCalledWith('2026-10');
  });

  it('periode berjalan: uang saku belum ditampilkan karena worktime-nya belum lengkap', async () => {
    const data = recap({ bisaDivalidasi: false, validation: null, uangSaku: { maksimal: 600000, worktimePeriodeMenit: 9000 }, items: [row({ uangSaku: 596000 })] });
    const wrapper = await open('hrd', data);
    expect(wrapper.find('tbody tr').findAll('td').at(-1).text()).toBe('–');
    expect(wrapper.text()).toContain('tampil setelah periode berakhir');
    expect(button(wrapper, 'Unduh uang saku (Excel)')).toBeUndefined();
  });

  it('Divisi tidak melihat kolom maupun tombol uang saku', async () => {
    const wrapper = await open('divisi', recap({ items: [row()] }));
    expect(headers(wrapper)).not.toContain('Uang saku (Rp)');
    expect(button(wrapper, 'Unduh uang saku (Excel)')).toBeUndefined();
    expect(wrapper.text()).not.toContain('Uang saku =');
  });
});
