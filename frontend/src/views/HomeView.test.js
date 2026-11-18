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
const tiles = (wrapper) => links(wrapper, 'section[aria-labelledby="judul-ringkasan"] ul a');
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
    expect(sedang.to).toEqual({ name: 'peserta-divisi' });
  });

  it('Sedang PKL menjadi tile yang disorot', async () => {
    const wrapper = await open(divisi);
    expect(wrapper.find('section[aria-labelledby="judul-ringkasan"] a').classes()).toContain('bg-nav-aktif');
  });

  it('Selesai dalam 30 hari menaut ke kelompok segera selesai di Peserta divisi', async () => {
    const selesai = tiles(await open(divisi))[2];
    expect(selesai.text).toContain('Selesai dalam 30 hari');
    expect(selesai.text).toContain('1');
    expect(selesai.to).toEqual({ name: 'peserta-divisi', query: { tahap: 'segera_selesai' } });
  });

  it('Akan masuk menaut ke kelompok akan masuk di Peserta divisi', async () => {
    const akan = tiles(await open(divisi))[1];
    expect(akan.text).toContain('Akan masuk');
    expect(akan.text).toContain('4');
    expect(akan.to).toEqual({ name: 'peserta-divisi', query: { tahap: 'akan_masuk' } });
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
    expect(pelamar.text).toContain('Calon peserta PKL perlu diproses');
    expect(pelamar.text).toContain('3');
    expect(pelamar.text).toContain('1 pengajuan masuk, 2 interview');
    expect(pelamar.to).toEqual({ name: 'seleksi', query: { status: 'pengajuan_masuk' } });
    expect(wrapper.find('section[aria-labelledby="judul-ringkasan"] ul a').classes()).toContain('bg-nav-aktif');
  });

  it('tile kedua menyebut kuota tersisa dari program PKL yang dibuka, tanpa kata kursi', async () => {
    dashboardSummary.mockResolvedValue(summary());
    const wrapper = await open(hrd);
    const sisa = tiles(wrapper)[1];
    expect(sisa.text).toContain('Kuota tersisa');
    expect(sisa.text).toContain('5');
    expect(sisa.text).toContain('dari 2 program PKL yang dibuka');
    expect(sisa.text).not.toMatch(/kursi/i);
    expect(sisa.to).toEqual({ name: 'kebutuhan', query: { status: 'dibuka' } });
  });
});

describe('tautan ke Monitoring', () => {
  it('HRD melihat tautan ke Monitoring di pita atas; Divisi tidak, karena Monitoring hanya untuk HRD dan admin', async () => {
    dashboardSummary.mockResolvedValue(summary());
    const staff = links(await open(hrd), 'section[aria-labelledby="judul-ringkasan"] a[data-monitoring]');
    expect(staff).toHaveLength(1);
    expect(staff[0].to).toEqual({ name: 'monitoring' });
    expect(staff[0].text).toContain('Monitoring');
    expect(links(await open(divisi), 'section[aria-labelledby="judul-ringkasan"] a[data-monitoring]')).toHaveLength(0);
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

  it('beranda Divisi menampilkan alur kebutuhan, bukan alur pelamar dan peserta', async () => {
    participantStages.mockResolvedValue({ segera_selesai: 1, berjalan: 2, akan_masuk: 4, selesai: 7 });
    listRequests.mockResolvedValue({ items: [], meta: { statusCounts: { draft: 1, diajukan: 2, perlu_revisi: 3, disetujui: 1, dibuka: 3, terpenuhi: 9, ditolak: 5 } } });
    const wrapper = await open(divisi);
    expect(wrapper.find('section[aria-labelledby="judul-alur"]').text()).toContain('kebutuhan PKL divisi Anda');
    const steps = flow(wrapper);
    expect(steps).toHaveLength(5);
    expect(steps.map((s) => s.to.query.status)).toEqual(['draft', 'diajukan', 'disetujui', 'dibuka', 'terpenuhi']);
    expect(steps.every((s) => s.to.name === 'kebutuhan')).toBe(true);
    expect(steps[1].text).toContain('2');
    expect(steps[1].text).toContain('3 perlu revisi');
    expect(steps[4].text).toContain('9');
  });

  it('beranda Divisi tanpa kebutuhan perlu revisi tidak menulis keterangan revisi', async () => {
    const wrapper = await open(divisi);
    expect(flow(wrapper)[1].text).not.toContain('perlu revisi');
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

describe('antrean beranda Divisi', () => {
  const TOTALS = { 'Perpanjangan menunggu persetujuan Anda': 2 };
  const CountedQueue = {
    props: ['title'],
    emits: ['loaded'],
    template: '<div :data-title="title" />',
    mounted() { this.$emit('loaded', TOTALS[this.title] ?? 0); },
  };

  it('tujuh antrean dalam tiga kelompok, dan judul kelompok hanya tampil bila ada isinya', async () => {
    setActivePinia(createPinia());
    useAuthStore().user = divisi;
    const wrapper = mount(HomeView, { global: { stubs: { QueueCard: CountedQueue, RouterLink } } });
    await flushPromises();
    expect(wrapper.findAll('[data-title]')).toHaveLength(7);
    const display = (id) => wrapper.find(`#judul-${id}`).element.closest('section').style.display;
    expect(wrapper.find('#judul-keputusan').text()).toBe('Perlu persetujuan Anda');
    expect(display('keputusan')).toBe('');
    expect(display('tenggat')).toBe('none');
    expect(display('perbaikan')).toBe('none');
    expect(wrapper.text()).toContain('Ada 2 hal yang perlu Anda tangani di 1 antrean di bawah.');
  });
});

describe('beranda Divisi yang terikat workshop', () => {
  const picWorkshop = { id: 3, name: 'PIC Noborejo', role: 'divisi', division: { id: 1, name: 'Integrator Electrical' }, workshop: { id: 7, name: 'WORKSHOP NOBOREJO' } };

  it('menyebut divisi dan workshop di sapaan, dan teks memakai kata workshop', async () => {
    const wrapper = await open(picWorkshop);
    expect(wrapper.text()).toContain('Divisi Integrator Electrical, WORKSHOP NOBOREJO');
    expect(wrapper.text()).toContain('Peserta yang sedang bekerja di workshop Anda');
    expect(wrapper.find('section[aria-labelledby="judul-alur"]').text()).toContain('kebutuhan PKL workshop Anda');
  });

  it('PIC tanpa workshop tetap memakai kata divisi', async () => {
    const wrapper = await open(divisi);
    expect(wrapper.text()).toContain('Peserta yang sedang bekerja di divisi Anda');
    expect(wrapper.find('section[aria-labelledby="judul-alur"]').text()).toContain('kebutuhan PKL divisi Anda');
    expect(wrapper.text()).not.toContain(', WORKSHOP');
  });
});
