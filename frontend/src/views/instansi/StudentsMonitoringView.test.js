import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { downloadMyRecap, listMyStudents } from '../../api/my';
import StudentsMonitoringView from './StudentsMonitoringView.vue';

const route = reactive({ name: 'monitoring-siswa', query: {}, matched: [{ name: 'monitoring-siswa' }] });
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('../../api/my');

const open = async () => {
  const wrapper = mount(StudentsMonitoringView, { attachTo: document.body, global: { stubs: { RouterLink: true, DetailOutlet: true } } });
  await flushPromises();
  return wrapper;
};
// Aksi halaman dipindah PageIntro ke toolbar daftar lewat Teleport, jadi dicari di seluruh dokumen, bukan di dalam wrapper.
const button = (_wrapper, text) => {
  // Yang terakhir: test sebelumnya bisa meninggalkan tombol lama di dokumen.
  const el = [...document.body.querySelectorAll('button')].filter((b) => b.textContent.trim() === text).at(-1);
  return { trigger: async () => { el.click(); await flushPromises(); } };
};

beforeEach(() => {
  setActivePinia(createPinia());
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = vi.fn(function show() { this.open = true; });
  HTMLDialogElement.prototype.close = vi.fn(function hide() { this.open = false; });
  listMyStudents.mockResolvedValue({ items: [], meta: { total: 0, statusCounts: { aktif: 0, selesai: 0 }, periodeBerjalan: '2026-01', periodePertama: '2025-03' } });
});

describe('unduh rekap absensi di Monitoring siswa', () => {
  it('pilihan: semua periode (bawaan), lalu setiap bulan dari periode berjalan sampai bulan pertama siswa PKL', async () => {
    const wrapper = await open();
    await button(wrapper, 'Unduh rekap absensi').trigger('click');
    const options = wrapper.findAll('dialog option').map((o) => o.text());
    expect(options).toHaveLength(1 + 11);
    expect(options[0]).toBe('Semua periode (11 bulan)');
    expect(options[1]).toBe('Januari 2026 (berjalan)');
    expect(options.at(-1)).toBe('Maret 2025');
    expect(wrapper.find('dialog select').element.value).toBe('semua');
    expect(wrapper.find('dialog').text()).toContain('Maret 2025 sampai Januari 2026. Satu berkas berisi sheet Ringkasan');
  });

  it('mengunduh semua periode tanpa mengganti pilihan', async () => {
    const wrapper = await open();
    await button(wrapper, 'Unduh rekap absensi').trigger('click');
    await wrapper.find('dialog form').trigger('submit');
    await flushPromises();
    expect(downloadMyRecap).toHaveBeenCalledWith('semua');
  });

  it('mengunduh periode yang dipilih, dan pesan galat dari server tampil di dialog', async () => {
    downloadMyRecap.mockRejectedValueOnce(new Error('Tidak ada siswa yang PKL pada periode ini.'));
    const wrapper = await open();
    await button(wrapper, 'Unduh rekap absensi').trigger('click');
    await wrapper.find('dialog select').setValue('2025-12');
    await wrapper.find('dialog form').trigger('submit');
    await flushPromises();
    expect(downloadMyRecap).toHaveBeenCalledWith('2025-12');
    expect(wrapper.find('dialog').text()).toContain('Tidak ada siswa yang PKL pada periode ini.');
  });
});

// Riwayat siswa yang berhenti lebih awal (2026-11-12): tab Berhenti dan Semua, kartu menyebut cara dan tanggal berhenti.
describe('riwayat siswa di Monitoring siswa', () => {
  const student = (patch) => ({
    id: 1, kodePeserta: 'PKL-2026-0001', nama: 'Budi', status: 'aktif', tanggalMasuk: '2026-10-01', tanggalSelesai: '2026-12-31',
    division: { name: 'Produksi' }, workshop: null, berakhir: null, ...patch,
  });
  const mountCards = async () => {
    const wrapper = mount(StudentsMonitoringView, { attachTo: document.body, global: { stubs: { RouterLink: { template: '<a><slot /></a>' }, DetailOutlet: true } } });
    await flushPromises();
    return wrapper;
  };

  it('tab Sedang PKL, Selesai, Berhenti, Semua; kartu siswa yang berhenti menyebut caranya', async () => {
    listMyStudents.mockResolvedValue({
      items: [
        student({ id: 2, nama: 'Cici', status: 'dikembalikan', berakhir: { tanggal: '2026-11-12', jenis: 'pelanggaran', kategori: 'kedisiplinan' } }),
        student({ id: 3, nama: 'Dodi', status: 'dikembalikan', berakhir: { tanggal: '2026-11-10', jenis: 'dikeluarkan', kategori: 'absensi' } }),
        student({ id: 4, nama: 'Eka', status: 'mengundurkan_diri', berakhir: { tanggal: '2026-11-05', jenis: null, kategori: null } }),
        student({ id: 5, nama: 'Fani', status: 'dikembalikan', berakhir: { tanggal: '2026-11-04', jenis: 'ditarik_instansi', kategori: null } }),
      ],
      meta: { total: 4, statusCounts: { aktif: 1, selesai: 0, berhenti: 4, semua: 5 }, periodeBerjalan: '2026-11', periodePertama: '2026-10' },
    });
    const wrapper = await mountCards();
    const tabs = wrapper.findAll('[role="group"] button[aria-pressed]').map((t) => t.text().replace(/\s+/g, ' '));
    expect(tabs).toEqual(['Sedang PKL 1', 'Selesai 0', 'Berhenti 4', 'Semua 5']);
    const text = wrapper.text();
    expect(text).toContain('Dikembalikan karena pelanggaran kedisiplinan, 12 Nov 2026');
    expect(text).toContain('Dikeluarkan dari PKL karena pelanggaran absensi, 10 Nov 2026');
    expect(text).toContain('Berhenti 5 Nov 2026');
    expect(text).toContain('Dikembalikan, ditarik instansi, 4 Nov 2026');
    wrapper.unmount();
  });
});
