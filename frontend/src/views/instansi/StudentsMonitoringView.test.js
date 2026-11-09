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
const button = (wrapper, text) => wrapper.findAll('button').find((b) => b.text() === text);

beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = vi.fn(function show() { this.open = true; });
  HTMLDialogElement.prototype.close = vi.fn(function hide() { this.open = false; });
  listMyStudents.mockResolvedValue({ items: [], meta: { total: 0, statusCounts: { aktif: 0, selesai: 0 }, periodeBerjalan: '2026-01' } });
});

describe('unduh rekap absensi di Monitoring siswa', () => {
  it('pilihan periode dimulai dari periode berjalan menurut server, lalu lima periode sebelumnya', async () => {
    const wrapper = await open();
    await button(wrapper, 'Unduh rekap absensi').trigger('click');
    const options = wrapper.findAll('dialog option').map((o) => o.text());
    expect(options).toHaveLength(6);
    expect(options[0]).toBe('Januari 2026 (berjalan)');
    expect(options[1]).toBe('Desember 2025');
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
