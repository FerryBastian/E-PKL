import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listSettings } from '../../api/settings';
import { useAuthStore } from '../../stores/auth';
import SettingsView from './SettingsView.vue';

vi.mock('../../api/settings');
vi.mock('../../api/companies', () => ({ getActiveCompany: vi.fn(() => new Promise(() => {})) }));

const setting = (key, value, perPerusahaan = true) => ({ key, value, description: `Keterangan ${key}`, perPerusahaan, updatedAt: null });

async function render() {
  listSettings.mockResolvedValue([
    setting('cutoff_start_day', 26),
    setting('upload_max_size_mb', 5, false),
    setting('hrd_contact', { email: 'hrd@dtech.test', phone: null }),
  ]);
  const wrapper = mount(SettingsView, { global: { stubs: { CompanyProfileSection: true } } });
  await flushPromises();
  return wrapper;
}

describe('SettingsView: aturan per perusahaan (2026-11-16)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const auth = useAuthStore();
    auth.user = { id: 1, role: 'admin', companies: [{ kode: 'dtech', nama: 'PT DTech Inovasi Indonesia', namaSingkat: 'DTECH' }] };
  });

  it('menyebut perusahaan yang sedang diatur, dan hanya aturan global yang ditandai berlaku untuk semua perusahaan', async () => {
    const wrapper = await render();
    expect(wrapper.text()).toContain('Parameter PT DTech Inovasi Indonesia');
    const rowOf = (key) => wrapper.find(`#label-${key}`).element.closest('li');
    expect(rowOf('upload_max_size_mb').textContent).toContain('Berlaku untuk semua perusahaan');
    expect(rowOf('cutoff_start_day').textContent).not.toContain('Berlaku untuk semua perusahaan');
    expect(rowOf('hrd_contact').textContent).not.toContain('Berlaku untuk semua perusahaan');
  });
});
