import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { listRequests } from '../../api/requests';
import { useAuthStore } from '../../stores/auth';
import RequestsView from './RequestsView.vue';

const route = reactive({ name: 'kebutuhan', query: {}, params: {}, matched: [{ name: 'kebutuhan' }] });
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('../../api/requests');

const divisi = { id: 2, name: 'PIC Produksi', role: 'divisi', division: { id: 5, name: 'PRODUKSI' }, workshop: null };
const hrd = { id: 1, name: 'Bu HRD', role: 'hrd' };
const items = [
  { id: 22, nomor: 'REQ-2026-0022', status: 'diajukan', jenis: 'rutin', jumlah: 2, periodeMulai: '2026-12-24', periodeSelesai: '2027-06-22', updatedAt: '2026-11-11T03:00:00Z', division: { id: 5, name: 'PRODUKSI' }, workshop: { id: 17, name: 'WORKSHOP BENER' } },
  { id: 18, nomor: 'REQ-2026-0018', status: 'dibuka', jenis: 'tambahan', jumlah: 3, periodeMulai: '2026-12-09', periodeSelesai: '2027-04-08', updatedAt: '2026-11-11T03:00:00Z', pendaftaranDitutup: true, division: { id: 5, name: 'PRODUKSI' }, workshop: null },
];

async function open(user) {
  setActivePinia(createPinia());
  useAuthStore().user = user;
  const wrapper = mount(RequestsView, {
    global: { stubs: { RouterLink: RouterLinkStub, RequestFormDialog: true, DetailOutlet: true, ListToolbar: true, StatusTabs: true, ListPager: true } },
  });
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  vi.resetAllMocks();
  route.query = {};
  listRequests.mockResolvedValue({ items, meta: { total: 2, statusCounts: {} } });
});

describe('daftar Kebutuhan PKL untuk Divisi', () => {
  it('baris dua tingkat: workshop sebagai judul, nomor, jumlah, jenis, dan periode di bawahnya', async () => {
    const wrapper = await open(divisi);
    // Satu daftar untuk semua lebar layar, bukan kartu di HP dan tabel di layar lebar.
    expect(wrapper.find('ul').classes()).not.toContain('md:hidden');
    const rows = wrapper.findAll('ul > li');
    expect(rows).toHaveLength(2);
    expect(rows[0].text()).toContain('WORKSHOP BENER');
    expect(rows[0].text()).toContain('REQ-2026-0022');
    expect(rows[0].text()).toContain('2 peserta');
    expect(rows[0].text()).toContain('Rutin');
    expect(rows[0].text()).toContain('Diajukan');
    expect(rows[0].findComponent(RouterLinkStub).props('to')).toEqual({ name: 'kebutuhan-detail', params: { id: 22 } });
  });

  it('tanpa tabel; kebutuhan tanpa workshop ditulis Semua workshop; pendaftaran ditutup tampil', async () => {
    const wrapper = await open(divisi);
    expect(wrapper.find('table').exists()).toBe(false);
    const row = wrapper.findAll('ul > li')[1];
    expect(row.text()).toContain('Semua workshop');
    expect(row.text()).toContain('Pendaftaran ditutup');
  });

  it('nomor baris berlanjut dan tidak dibacakan pembaca layar', async () => {
    const wrapper = await open(divisi);
    const numbers = wrapper.findAll('ul > li').map((li) => li.find('[aria-hidden="true"]').text());
    expect(numbers).toEqual(['1', '2']);
  });
});

describe('daftar Kebutuhan PKL untuk HRD', () => {
  it('tetap tabel dengan kolom Divisi dan workshop', async () => {
    const wrapper = await open(hrd);
    expect(wrapper.find('table').exists()).toBe(true);
    expect(wrapper.find('table').text()).toContain('Divisi dan workshop');
    expect(wrapper.find('table tbody').text()).toContain('PRODUKSI, WORKSHOP BENER');
  });
});

describe('urutan daftar Kebutuhan PKL', () => {
  it('meminta urutan prioritas: yang masih berjalan di atas, yang selesai atau ditolak di bawah (HRD dan Divisi)', async () => {
    await open(hrd);
    expect(listRequests).toHaveBeenLastCalledWith(expect.objectContaining({ sort: 'prioritas' }));
    await open(divisi);
    expect(listRequests).toHaveBeenLastCalledWith(expect.objectContaining({ sort: 'prioritas' }));
  });
});
