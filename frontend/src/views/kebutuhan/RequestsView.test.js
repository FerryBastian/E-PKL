import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { listDivisions } from '../../api/references';
import { listRequests } from '../../api/requests';
import { useAuthStore } from '../../stores/auth';
import RequestsView from './RequestsView.vue';

const push = vi.hoisted(() => vi.fn());
const route = reactive({ name: 'kebutuhan', query: {}, params: {}, matched: [{ name: 'kebutuhan' }] });
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push, replace: vi.fn() }) }));
vi.mock('../../api/requests');
vi.mock('../../api/references');

const divisi = { id: 2, name: 'PIC Produksi', role: 'divisi', division: { id: 5, name: 'PRODUKSI' }, workshop: null };
const hrd = { id: 1, name: 'Bu HRD', role: 'hrd' };
const items = [
  { id: 22, nomor: 'REQ-2026-0022', status: 'diajukan', jenis: 'rutin', jumlah: 2, tugas: 'Merakit panel\nMengecek kabel', kompetensi: '', persyaratan: 'Siswa kelas XI\nSehat jasmani', majors: [{ id: 1, name: 'Teknik Elektro' }], sasaran: 'sekolah', pic: { name: 'PIC Produksi' }, alasan: 'Proyek baru', periodeMulai: '2026-12-24', periodeSelesai: '2027-06-22', updatedAt: '2026-11-11T03:00:00Z', division: { id: 5, name: 'PRODUKSI' }, workshop: { id: 17, name: 'WORKSHOP BENER' } },
  { id: 18, nomor: 'REQ-2026-0018', status: 'dibuka', jenis: 'tambahan', jumlah: 3, periodeMulai: '2026-12-09', periodeSelesai: '2027-04-08', updatedAt: '2026-11-11T03:00:00Z', pendaftaranDitutup: true, division: { id: 5, name: 'PRODUKSI' }, workshop: null },
];

async function open(user) {
  setActivePinia(createPinia());
  useAuthStore().user = user;
  const wrapper = mount(RequestsView, {
    global: { stubs: { RouterLink: RouterLinkStub, RequestFormDialog: true, DetailOutlet: true, ListToolbar: true, ListPager: true } },
  });
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  vi.resetAllMocks();
  route.query = {};
  listRequests.mockResolvedValue({ items, meta: { total: 2, statusCounts: {}, tahap: { jumlah: { aksi: 2, dibuka: 5, divisi: 0, selesai: 7 }, cocok: null } } });
  listDivisions.mockResolvedValue({ items: [{ id: 5, name: 'PRODUKSI', workshops: [{ name: 'WORKSHOP BENER' }] }, { id: 6, name: 'OP CNC', workshops: [{ name: 'WORKSHOP NOBOREJO' }] }] });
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
  const lastQuery = () => push.mock.lastCall[0].query;
  const tab = (wrapper, label) => wrapper.findAll('[aria-label="Tahap kebutuhan"] button').find((b) => b.text().startsWith(label));

  it('empat tab dengan jumlah dari server, terbuka di Perlu tindakan', async () => {
    const wrapper = await open(hrd);
    expect(listRequests).toHaveBeenCalledWith(expect.objectContaining({ tahap: 'aksi', status: '', sort: 'tahap', page: 1, limit: 20 }));
    const tabs = wrapper.findAll('[aria-label="Tahap kebutuhan"] button');
    expect(tabs.map((b) => b.text().replace(/\s+/g, ' '))).toEqual(['Perlu tindakan 2', 'Program dibuka 5', 'Masih di Divisi 0', 'Selesai 7']);
    expect(tabs[0].attributes('aria-pressed')).toBe('true');
  });

  it('tautan lama ?status= membuka tab yang memuat status itu', async () => {
    route.query = { status: 'dibuka' };
    const wrapper = await open(hrd);
    expect(tab(wrapper, 'Program dibuka').attributes('aria-pressed')).toBe('true');
    expect(listRequests).toHaveBeenLastCalledWith(expect.objectContaining({ tahap: 'dibuka', status: '' }));
    route.query = { status: 'disetujui' };
    await open(hrd);
    expect(listRequests).toHaveBeenLastCalledWith(expect.objectContaining({ tahap: 'aksi', status: 'disetujui' }));
  });

  it('setiap tab mengingat pencarian, filter, dan halamannya sendiri', async () => {
    route.query = { cari: 'bener', divisi: '5', halaman: '2' };
    const wrapper = await open(hrd);
    await tab(wrapper, 'Selesai').trigger('click');
    expect(lastQuery()).toEqual({ tahap: 'selesai' });
    route.query = lastQuery();
    await flushPromises();
    await tab(wrapper, 'Perlu tindakan').trigger('click');
    expect(lastQuery()).toEqual({ cari: 'bener', divisi: '5', halaman: 2 });
  });

  it('memilih workshop yang tidak ada di divisi terpilih melepas divisinya', async () => {
    route.query = { divisi: '5' };
    const wrapper = await open(hrd);
    wrapper.findComponent({ name: 'RequestStageList' }).vm.$.setupState.chooseArea('WORKSHOP NOBOREJO');
    expect(lastQuery()).toEqual({ area: 'WORKSHOP NOBOREJO' });
  });

  it('pencarian menunjukkan hasil di tab lain dan membawanya ke sana', async () => {
    route.query = { cari: 'cnc' };
    listRequests.mockResolvedValue({ items: [], meta: { total: 0, tahap: { jumlah: { aksi: 2, dibuka: 5, divisi: 0, selesai: 7 }, cocok: { aksi: 0, dibuka: 0, divisi: 0, selesai: 2 } } } });
    const wrapper = await open(hrd);
    expect(wrapper.text()).toContain('Tidak ada kebutuhan yang cocok di tab ini.');
    const other = wrapper.findAll('button').find((b) => b.text() === 'Selesai (2)');
    await other.trigger('click');
    expect(lastQuery()).toEqual({ tahap: 'selesai', cari: 'cnc' });
  });

  it('baris: kuota terisi, keadaan, dan tombol sesuai status; klik baris membuka detail', async () => {
    listRequests.mockResolvedValue({
      items: [
        { ...items[0], terisi: 0, pelamarMenunggu: 0, submittedAt: '2026-11-14T03:00:00Z' },
        { ...items[1], terisi: 1, pelamarMenunggu: 2, batasPendaftaran: '2020-01-01' },
      ],
      meta: { total: 2, tahap: null },
    });
    const wrapper = await open(hrd);
    const rows = wrapper.findAll('tbody tr');
    expect(rows[0].text()).toContain('WORKSHOP BENER');
    expect(rows[0].text()).toContain('2 peserta');
    expect(rows[0].text()).toContain('Masuk 14 Nov 2026');
    expect(rows[0].text()).toContain('Tinjau');
    expect(rows[1].text()).toContain('1 dari 3 terisi');
    expect(rows[1].text()).toMatch(/Batas daftar lewat \d+ hari, 2 calon peserta diproses/);
    expect(rows[1].findAllComponents(RouterLinkStub)).toHaveLength(1);
    await rows[1].findAll('td')[2].trigger('click');
    expect(push).toHaveBeenCalledWith({ name: 'kebutuhan-detail', params: { id: 18 } });
  });
});
