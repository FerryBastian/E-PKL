import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { listRequestGroups, listRequests } from '../../api/requests';
import { useAuthStore } from '../../stores/auth';
import RequestsView from './RequestsView.vue';

const route = reactive({ name: 'kebutuhan', query: {}, params: {}, matched: [{ name: 'kebutuhan' }] });
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('../../api/requests');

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
  const groups = [
    {
      division: { id: 5, name: 'PRODUKSI' },
      total: 2,
      statusCounts: { diajukan: 1, dibuka: 1, ditolak: 1 },
      workshops: [
        { workshop: { id: 17, name: 'WORKSHOP BENER' }, total: 1, statusCounts: { diajukan: 1, ditolak: 1 } },
        { workshop: null, total: 1, statusCounts: { dibuka: 1 } },
      ],
    },
    { division: { id: 6, name: 'OP CNC' }, total: 1, statusCounts: { disetujui: 1 }, workshops: [{ workshop: { id: 20, name: 'WORKSHOP NOBOREJO' }, total: 1, statusCounts: { disetujui: 1 } }] },
  ];

  it('bawaannya per divisi: kepala menyebut menunggu review, jumlah kuota, dan status; kelompok pertama terbuka', async () => {
    listRequestGroups.mockResolvedValue({ items: groups, meta: { total: 2, statusCounts: {} } });
    const wrapper = await open(hrd);
    expect(listRequestGroups).toHaveBeenCalledWith(expect.objectContaining({ page: 1 }));
    const heads = wrapper.findAll('[data-grup] h3');
    expect(heads.map((h) => h.find('[data-divisi]').text())).toEqual(['PRODUKSI', 'OP CNC']);
    expect(heads[0].text()).toContain('1 menunggu review');
    expect(heads[0].text()).toContain('2 kebutuhan di 2 workshop');
    // Ringkasan workshop di kepala hanya saat tertutup; saat dibuka workshop sudah tampil di kolom pertama tabel.
    expect(heads[0].find('[data-workshop-ringkas]').exists()).toBe(false);
    expect(heads[1].find('[data-workshop-ringkas]').text()).toBe('WORKSHOP NOBOREJO 1');
    await heads[0].find('button').trigger('click');
    expect(heads[0].find('[data-workshop-ringkas]').text()).toBe('WORKSHOP BENER 1, Semua workshop 1');
    expect(heads[0].text()).toContain('1 Dibuka, 1 Ditolak');
    expect(heads[1].text()).not.toContain('menunggu review');
    expect(listRequests).toHaveBeenCalledTimes(1);
    expect(listRequests).toHaveBeenCalledWith(expect.objectContaining({ divisionId: 5, sort: 'prioritas' }));
    // Nama divisi tidak diulang; workshop menjadi kolom pertama.
    expect(wrapper.findAll('[data-grup]')[0].find('table thead th').text()).toBe('Workshop');
  });

  it('satu tabel per divisi: workshop kolom gabungan dengan jumlah kuota dan status; nomor baris berlanjut', async () => {
    listRequestGroups.mockResolvedValue({ items: groups, meta: { total: 2, statusCounts: {} } });
    const wrapper = await open(hrd);
    const tables = wrapper.findAll('[data-grup]')[0].findAll('table');
    expect(tables).toHaveLength(1);
    const parts = tables[0].findAll('tbody');
    expect(parts).toHaveLength(2);
    const cell = (part) => part.find('th[data-workshop]');
    expect(cell(parts[0]).text().replace(/\s+/g, ' ')).toBe('WORKSHOP BENER 1 kebutuhan: 1 Diajukan, 1 Ditolak');
    expect(cell(parts[0]).attributes()).toMatchObject({ scope: 'rowgroup', rowspan: '1' });
    expect(parts[0].text()).toContain('REQ-2026-0022');
    expect(cell(parts[1]).text().replace(/\s+/g, ' ')).toBe('Semua workshop 1 kebutuhan: 1 Dibuka');
    expect(parts[1].text()).toContain('REQ-2026-0018');
    // Kolom nomor baris: sel pertama setelah sel workshop.
    expect(tables[0].findAll('tr[data-kuota]').map((tr) => tr.find('td').text())).toEqual(['1', '2']);
    // Di HP workshop menjadi judul di atas daftarnya, dan baris kuota tidak mengulang namanya.
    const hp = wrapper.findAll('[data-grup]')[0].findAll('.md\\:hidden h4[data-workshop]');
    expect(hp.map((h) => h.text().replace(/\s+/g, ' '))).toEqual(['WORKSHOP BENER 1 kebutuhan: 1 Diajukan, 1 Ditolak', 'Semua workshop 1 kebutuhan: 1 Dibuka']);
    expect(wrapper.find('.md\\:hidden li[data-kuota]').text()).not.toContain('WORKSHOP BENER');
  });

  it('Semua kuota: tabel dengan kolom Divisi dan workshop serta Jenis', async () => {
    route.query = { tampilan: 'semua' };
    const wrapper = await open(hrd);
    expect(listRequestGroups).not.toHaveBeenCalled();
    expect(wrapper.find('table').text()).toContain('Divisi dan workshop');
    expect(wrapper.find('table tbody').text()).toContain('PRODUKSI, WORKSHOP BENER');
    expect(wrapper.find('table tbody').text()).toContain('Tambahan');
  });

  it('klik baris membuka deskripsi kuota di panel samping; klik lagi menutupnya; nomor tetap tautan ke detail', async () => {
    route.query = { tampilan: 'semua' };
    const wrapper = await open(hrd);
    const row = wrapper.find('table tbody tr[data-kuota]');
    expect(wrapper.find('[data-panel-kuota]').exists()).toBe(false);
    await row.trigger('click');
    const panel = wrapper.find('[data-panel-kuota]');
    expect(panel.find('h2').text()).toBe('REQ-2026-0022');
    expect(panel.text()).toContain('PRODUKSI, WORKSHOP BENER');
    expect(panel.text()).toContain('2 peserta, Rutin');
    // Tugas lama tidak ditampilkan lagi (2026-11-17); daftar di panel tinggal persyaratan.
    expect(panel.findAll('li').map((li) => li.text())).toEqual(['Siswa kelas XI', 'Sehat jasmani']);
    expect(panel.text()).not.toContain('Merakit panel');
    expect(panel.text()).toContain('Teknik Elektro');
    expect(panel.text()).toContain('SMK/SMA sederajat');
    expect(panel.text()).toContain('Proyek baru');
    expect(row.classes()).toContain('bg-primer-lembut');
    const button = row.find('button');
    expect(button.attributes()).toMatchObject({ 'aria-expanded': 'true', 'aria-controls': 'deskripsi-kuota' });
    expect(panel.attributes('id')).toBe('deskripsi-kuota');
    expect(panel.findComponent(RouterLinkStub).props('to')).toEqual({ name: 'kebutuhan-detail', params: { id: 22 } });
    expect(row.findComponent(RouterLinkStub).props('to')).toEqual({ name: 'kebutuhan-detail', params: { id: 22 } });
    // Baris lain mengganti isi panel, baris yang sama menutupnya.
    await wrapper.findAll('table tbody tr[data-kuota]')[1].trigger('click');
    expect(wrapper.find('[data-panel-kuota] h2').text()).toBe('REQ-2026-0018');
    await wrapper.findAll('table tbody tr[data-kuota]')[1].find('button').trigger('click');
    expect(wrapper.find('[data-panel-kuota]').exists()).toBe(false);
  });

  it('di layar lebar panel menempel di samping daftar; di bawahnya panel berupa dialog', async () => {
    route.query = { tampilan: 'semua' };
    let wrapper = await open(hrd);
    await wrapper.find('table tbody tr[data-kuota]').trigger('click');
    expect(wrapper.find('[data-panel-kuota]').element.tagName).toBe('DIALOG');
    window.matchMedia = vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    try {
      wrapper = await open(hrd);
      await wrapper.find('table tbody tr[data-kuota]').trigger('click');
      const panel = wrapper.find('[data-panel-kuota]');
      expect(panel.element.tagName).toBe('ASIDE');
      await panel.find('button[aria-label="Tutup deskripsi"]').trigger('click');
      expect(wrapper.find('[data-panel-kuota]').exists()).toBe(false);
    } finally {
      delete window.matchMedia;
    }
  });

  it('di HP baris kuota adalah tombol yang membuka panel', async () => {
    route.query = { tampilan: 'semua' };
    const wrapper = await open(hrd);
    const button = wrapper.find('.md\\:hidden li[data-kuota] > button');
    expect(button.attributes()).toMatchObject({ 'aria-expanded': 'false', 'aria-haspopup': 'dialog' });
    await button.trigger('click');
    expect(button.attributes('aria-expanded')).toBe('true');
    expect(wrapper.find('[data-panel-kuota]').text()).toContain('Sehat jasmani');
  });
});

describe('urutan daftar Kebutuhan PKL', () => {
  it('meminta urutan prioritas: yang masih berjalan di atas, yang selesai atau ditolak di bawah (HRD dan Divisi)', async () => {
    route.query = { tampilan: 'semua' };
    await open(hrd);
    expect(listRequests).toHaveBeenLastCalledWith(expect.objectContaining({ sort: 'prioritas' }));
    route.query = {};
    await open(divisi);
    expect(listRequests).toHaveBeenLastCalledWith(expect.objectContaining({ sort: 'prioritas' }));
  });
});
