import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
const tiles = (wrapper) => wrapper.findAll('section a').map((a) => ({ text: a.text(), to: JSON.parse(a.attributes('data-to')) }));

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
    dashboardSummary.mockResolvedValue({
      tanggal: '2026-11-05', kuota: { sisa: 5, pengajuan: 2 }, pelamar: [], peserta: [], akanSelesai: { total: 0, hari: 30 }, dokumen: { menungguVerifikasi: 0, ditolak: 0 },
    });
    const wrapper = await open({ id: 1, name: 'Bu HRD', role: 'hrd' });
    expect(tiles(wrapper)).toHaveLength(4);
    expect(participantStages).not.toHaveBeenCalled();
  });
});
