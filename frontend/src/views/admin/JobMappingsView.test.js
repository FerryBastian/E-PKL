import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authOptions } from '../../api/auth';
import { createJobMapping, listJobMappings, updateJobMapping } from '../../api/job-mappings';
import JobMappingsView from './JobMappingsView.vue';

vi.mock('../../api/auth');
vi.mock('../../api/job-mappings');

// Pemetaan jabatan DBIS ke role E-PKL (2026-11-13).
const rows = [
  { id: 1, jabatan: 'Operator Produksi', role: null, jumlahAkun: 0, lastSeenAt: '2026-11-13T03:00:00.000Z' },
  { id: 2, jabatan: 'Staff HRD', role: 'hrd', jumlahAkun: 2, lastSeenAt: null },
];
async function open(dbis = true) {
  setActivePinia(createPinia());
  authOptions.mockResolvedValue({ google: false, dbis });
  listJobMappings.mockResolvedValue(rows);
  const wrapper = mount(JobMappingsView, { global: { stubs: { PageIntro: true } } });
  await flushPromises();
  return wrapper;
}

beforeEach(() => vi.clearAllMocks());

describe('pemetaan jabatan', () => {
  it('jabatan belum diberi akses ditandai dan bisa dihapus bila belum punya akun; yang punya akun tidak', async () => {
    const wrapper = await open();
    expect(wrapper.text()).toContain('1 jabatan belum diberi akses.');
    const items = wrapper.findAll('li');
    expect(items[0].text()).toContain('Belum diberi akses');
    expect(items[0].find('button[aria-label="Hapus jabatan Operator Produksi"]').exists()).toBe(true);
    expect(items[1].find('button').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('Login karyawan belum aktif');
  });

  it('mengganti role mengirim role kosong untuk Belum diberi akses', async () => {
    updateJobMapping.mockResolvedValue({ data: rows, message: 'Pemetaan jabatan disimpan.' });
    const wrapper = await open();
    await wrapper.find('#role-1').setValue('divisi');
    await wrapper.find('#role-2').setValue('none');
    await flushPromises();
    expect(updateJobMapping.mock.calls).toEqual([[1, 'divisi'], [2, null]]);
  });

  it('menambah jabatan dan memberi tahu bila login karyawan belum aktif', async () => {
    createJobMapping.mockResolvedValue({ data: rows, message: 'Jabatan ditambahkan.' });
    const wrapper = await open(false);
    expect(wrapper.text()).toContain('Login karyawan belum aktif');
    await wrapper.find('form input').setValue('Kepala Divisi');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(createJobMapping).toHaveBeenCalledWith({ jabatan: 'Kepala Divisi', role: 'divisi' });
  });
});
