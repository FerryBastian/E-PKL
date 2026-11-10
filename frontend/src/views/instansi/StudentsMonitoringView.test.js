import { flushPromises, mount } from '@vue/test-utils';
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
