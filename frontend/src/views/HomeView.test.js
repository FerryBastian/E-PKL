import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listApplicants } from '../api/applicants';
import { dashboardSummary } from '../api/dashboard';
import { participantStages } from '../api/participants';
import { listRequests } from '../api/requests';
import { useAuthStore } from '../stores/auth';
import HomeView from './HomeView.vue';

vi.mock('../api/applicants');
vi.mock('../api/client');
vi.mock('../api/dashboard');
vi.mock('../api/evaluations');
vi.mock('../api/extensions');
vi.mock('../api/messages');
vi.mock('../api/nurturings');
vi.mock('../api/notifications');
vi.mock('../api/participants');
vi.mock('../api/placement-changes');
vi.mock('../api/requests');
vi.mock('../api/schools');

// Kartu antrean diuji sendiri; di sini tiap antrean langsung melapor kosong supaya keadaan "Semua beres" tercapai.
const EmptyQueue = { template: '<div />', emits: ['loaded'], mounted() { this.$emit('loaded', 0); } };
const RouterLink = { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' };

async function open(user) {
  setActivePinia(createPinia());
  useAuthStore().user = user;
  const wrapper = mount(HomeView, { global: { stubs: { QueueCard: EmptyQueue, RouterLink } } });
  await flushPromises();
  return wrapper;
}
const divisi = { id: 2, name: 'Bagus Wirawan', role: 'divisi', division: { id: 1, name: 'Maintenance' } };
const links = (wrapper, selector) => wrapper.findAll(selector).map((a) => ({ text: a.text(), to: JSON.parse(a.attributes('data-to')) }));
const tiles = (wrapper) => links(wrapper, 'section[aria-labelledby="judul-ringkasan"] a');
const flow = (wrapper) => links(wrapper, 'section[aria-labelledby="judul-alur"] a');
const hrd = { id: 1, name: 'Bu HRD', role: 'hrd' };
const summary = (extra = {}) => ({
  tanggal: '2026-11-05', kuota: { sisa: 5, pengajuan: 2 }, pelamar: [], peserta: [], akanSelesai: { total: 0, hari: 30 }, dokumen: { menungguVerifikasi: 0, ditolak: 0 }, ...extra,
});

beforeEach(() => {
  vi.resetAllMocks();
  participantStages.mockResolvedValue({ segera_selesai: 1, berjalan: 2, akan_masuk: 4, selesai: 7 });
  listRequests.mockResolvedValue({ items: [], meta: { statusCounts: { diajukan: 2, disetujui: 1, dibuka: 3, terpenuhi: 9, ditolak: 5 } } });
});

describe('panel ringkasan beranda Divisi', () => {
  it('Sedang PKL menggabungkan yang berjalan dan yang segera selesai', async () => {
    const [sedang] = tiles(await open(divisi));
    expect(sedang.text).toContain('Sedang PKL');
    expect(sedang.text).toContain('3');
    expect(sedang.text).toContain('1 selesai dalam 30 hari');
    expect(sedang.to).toEqual({ name: 'peserta-divisi' });
  });

  it('Akan masuk menaut ke kelompok akan masuk di Peserta divisi', async () => {
    const akan = tiles(await open(divisi))[1];
    expect(akan.text).toContain('Akan masuk');
    expect(akan.text).toContain('4');
    expect(akan.to).toEqual({ name: 'peserta-divisi', query: { tahap: 'akan_masuk' } });
  });

  it('Kebutuhan berjalan tidak menghitung yang sudah terpenuhi atau ditolak', async () => {
    const kebutuhan = tiles(await open(divisi))[2];
    expect(kebutuhan.text).toContain('Kebutuhan berjalan');
    expect(kebutuhan.text).toContain('6');
    expect(kebutuhan.text).toContain('3 dibuka, 3 diproses HRD');
    expect(kebutuhan.to).toEqual({ name: 'kebutuhan' });
  });

  it('tetap tampil bersama Semua beres saat tidak ada antrean', async () => {
    const wrapper = await open(divisi);
    expect(wrapper.text()).toContain('Semua beres');
    expect(wrapper.text()).toContain('Halo, Bagus Wirawan');
    expect(tiles(wrapper)).toHaveLength(3);
  });

  it('gagal dimuat tidak menghalangi antrean', async () => {
    participantStages.mockRejectedValue(new Error('gagal'));
    const wrapper = await open(divisi);
    expect(wrapper.text()).toContain('Ringkasan angka tidak dapat dimuat');
    expect(wrapper.text()).toContain('Semua beres');
  });
});

describe('panel ringkasan beranda HRD', () => {
  it('tetap memakai ringkasan monitoring, bukan data per divisi', async () => {
    dashboardSummary.mockResolvedValue(summary());
    const wrapper = await open(hrd);
    expect(tiles(wrapper)).toHaveLength(3);
    expect(participantStages).not.toHaveBeenCalled();
  });

  it('tile pertama menjumlahkan pelamar yang perlu diproses dan menjadi tile yang disorot', async () => {
    dashboardSummary.mockResolvedValue(summary({ pelamar: [{ status: 'pengajuan_masuk', total: 1 }, { status: 'interview', total: 2 }] }));
    const wrapper = await open(hrd);
    const [pelamar] = tiles(wrapper);
    expect(pelamar.text).toContain('Pelamar perlu diproses');
    expect(pelamar.text).toContain('3');
    expect(pelamar.text).toContain('1 pengajuan masuk, 2 interview');
    expect(pelamar.to).toEqual({ name: 'seleksi', query: { status: 'pengajuan_masuk' } });
    expect(wrapper.find('section[aria-labelledby="judul-ringkasan"] a').classes()).toContain('bg-nav-aktif');
  });
});

describe('Jejak Tahap di beranda HRD', () => {
  it('menampilkan jumlah per tahap dari ringkasan dan menaut ke daftarnya', async () => {
    dashboardSummary.mockResolvedValue(summary({
      pelamar: [{ status: 'pengajuan_masuk', total: 1 }, { status: 'interview', total: 2 }],
      peserta: [{ status: 'menunggu_data', total: 4 }, { status: 'siap_mulai', total: 6 }, { status: 'aktif', total: 66 }],
      akanSelesai: { total: 17, hari: 30 },
    }));
    const steps = flow(await open(hrd));
    expect(steps).toHaveLength(6);
    expect(steps.map((s) => s.text.replace(/\s+/g, ' '))).toEqual([
      expect.stringContaining('1'), expect.stringContaining('2'), expect.stringContaining('4'), expect.stringContaining('0'), expect.stringContaining('6'), expect.stringContaining('66'),
    ]);
    expect(steps[0].to).toEqual({ name: 'seleksi', query: { status: 'pengajuan_masuk' } });
    expect(steps[2].to).toEqual({ name: 'peserta-data-diri', query: { status: 'menunggu_data' } });
    expect(steps[4].to).toEqual({ name: 'peserta', query: { status: 'siap_mulai' } });
    expect(steps[5].to).toEqual({ name: 'peserta', query: { status: 'aktif' } });
    expect(steps[5].text).toContain('17 selesai dalam 30 hari');
  });

  it('tahap tanpa orang tetap tampil dengan angka 0', async () => {
    dashboardSummary.mockResolvedValue(summary());
    const steps = flow(await open(hrd));
    expect(steps).toHaveLength(6);
    expect(steps.every((s) => s.text.includes('0'))).toBe(true);
  });

  it('gagal dimuat tidak menampilkan bagian ini, pita atas yang menjelaskan', async () => {
    dashboardSummary.mockRejectedValue(new Error('gagal'));
    const wrapper = await open(hrd);
    expect(wrapper.find('section[aria-labelledby="judul-alur"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('Ringkasan angka tidak dapat dimuat');
  });

  it('tidak tampil di beranda Divisi', async () => {
    const wrapper = await open(divisi);
    expect(wrapper.find('section[aria-labelledby="judul-alur"]').exists()).toBe(false);
  });
});

describe('antrean beranda HRD', () => {
  // Kartu tiruan yang melapor jumlah menurut judulnya, supaya pengelompokan bisa diuji tanpa memuat data.
  const TOTALS = { 'Tahap interview': 2, 'MOU berakhir dalam 90 hari': 0 };
  const CountedQueue = {
    props: ['title'],
    emits: ['loaded'],
    template: '<div :data-title="title" />',
    mounted() { this.$emit('loaded', TOTALS[this.title] ?? 0); },
  };
  const openCounted = async () => {
    setActivePinia(createPinia());
    useAuthStore().user = hrd;
    dashboardSummary.mockResolvedValue(summary());
    const wrapper = mount(HomeView, { global: { stubs: { QueueCard: CountedQueue, RouterLink } } });
    await flushPromises();
    return wrapper;
  };

  it('semua 15 antrean dipasang, dan judul kelompok hanya tampil bila ada isinya', async () => {
    const wrapper = await openCounted();
    expect(wrapper.findAll('[data-title]')).toHaveLength(15);
    expect(wrapper.find('#judul-keputusan').element.closest('section').style.display).toBe('');
    expect(wrapper.find('#judul-tenggat').element.closest('section').style.display).toBe('none');
    expect(wrapper.find('#judul-tindak').element.closest('section').style.display).toBe('none');
    expect(wrapper.text()).toContain('2 hal');
    expect(wrapper.text()).toContain('Ada 2 hal yang perlu Anda tangani di 1 antrean di bawah.');
  });

  it('baris antrean berbentuk sama: nama, keterangan, dan tautan ke detailnya', async () => {
    dashboardSummary.mockResolvedValue(summary());
    listApplicants.mockImplementation(async ({ status }) => (status === 'interview'
      ? { items: [{ id: 7, nama: 'Dewi Safitri', application: { school: { name: 'SMK Negeri 2' } }, interviews: [] }], meta: { total: 1 } }
      : { items: [], meta: { total: 0 } }));
    setActivePinia(createPinia());
    useAuthStore().user = hrd;
    const wrapper = mount(HomeView, { global: { stubs: { RouterLink } } });
    await flushPromises();
    const row = wrapper.find('a[data-to*="seleksi-detail"]');
    expect(row.text()).toContain('Dewi Safitri');
    expect(row.text()).toContain('SMK Negeri 2, menunggu keputusan');
    expect(JSON.parse(row.attributes('data-to'))).toEqual({ name: 'seleksi-detail', params: { id: 7 } });
  });
});
