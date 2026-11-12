import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { listNurturings, nurturingCandidates, reportNurturing } from '../../api/nurturings';
import { useAuthStore } from '../../stores/auth';
import NurturingsView from './NurturingsView.vue';

const route = reactive({ name: 'nurturing', query: {}, matched: [{ name: 'nurturing' }] });
const push = vi.fn();
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push, replace: vi.fn() }) }));
vi.mock('../../api/nurturings');

const candidate = (id, nama, kodePeserta, division) => ({ id, nama, kodePeserta, school: { name: 'SMK Contoh' }, division: { id: 1, name: division } });
const all = [candidate(4, 'Ferry Siagian', 'PKL-2026-0159', 'OP CNC'), candidate(5, 'Mega Oktaviani', 'PKL-2026-0010', 'Produksi')];

async function openDialog() {
  setActivePinia(createPinia());
  useAuthStore().user = { id: 1, name: 'HRD', role: 'hrd' };
  const wrapper = mount(NurturingsView, {
    attachTo: document.body,
    global: { stubs: { RouterLink: { props: ['to'], template: '<a><slot /></a>' }, DetailOutlet: true } },
  });
  await flushPromises();
  await wrapper.findAll('button').find((b) => b.text() === 'Laporkan pelanggaran').trigger('click');
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = vi.fn(function show() { this.open = true; });
  HTMLDialogElement.prototype.close = vi.fn(function hide() { this.open = false; });
  listNurturings.mockResolvedValue({ items: [], meta: { total: 0, statusCounts: {} } });
  nurturingCandidates.mockImplementation((search) => Promise.resolve(search ? all.filter((c) => c.nama.toLowerCase().includes(search)) : all));
});

// Satu isian Peserta yang bisa diketik (permintaan pengguna 2026-11-11), menggantikan isian Cari peserta dan pilihan terpisah.
describe('laporkan pelanggaran', () => {
  it('satu isian Peserta: ketikan mencari di server dan pilihan masuk ke laporan', async () => {
    const wrapper = await openDialog();
    expect(wrapper.text()).not.toContain('Cari peserta');
    const input = wrapper.find('#n-peserta');
    expect(input.attributes('role')).toBe('combobox');

    await input.trigger('focus');
    expect(input.attributes('aria-expanded')).toBe('false');
    await input.setValue('mega');
    await new Promise((resolve) => { setTimeout(resolve, 350); });
    await flushPromises();
    expect(nurturingCandidates).toHaveBeenLastCalledWith('mega');
    const options = wrapper.findAll('[role="option"]');
    expect(options.map((o) => o.text())).toEqual(['Mega Oktaviani (PKL-2026-0010)Produksi']);
    await options[0].trigger('mousedown');

    await wrapper.find('#n-kategori').setValue('absensi');
    await wrapper.find('#n-kronologi').setValue('Tidak hadir tiga hari.');
    reportNurturing.mockResolvedValue({ id: 12 });
    await wrapper.findAll('form').find((f) => f.find('#n-peserta').exists()).trigger('submit');
    await flushPromises();
    expect(reportNurturing).toHaveBeenCalledWith(expect.objectContaining({ participantId: 5, kategori: 'absensi', kronologi: 'Tidak hadir tiga hari.' }));
    wrapper.unmount();
  });
});
