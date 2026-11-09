import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setCompanyHeader } from '../api/client';
import CompanySwitcher from '../components/CompanySwitcher.vue';
import { applyCompanyTheme } from '../lib/active-company';
import { useAuthStore } from './auth';

vi.mock('../api/client', () => ({ setAccessToken: vi.fn(), setCompanyHeader: vi.fn() }));

const companies = [{ id: 1, kode: 'dtech', nama: 'PT DTech Inovasi Indonesia', namaSingkat: 'DTECH', tema: 'biru' }, { id: 2, kode: 'bmi', nama: 'PT BMI', namaSingkat: 'BMI', tema: 'merah' }];
const admin = { id: 1, name: 'Superadmin', role: 'admin', company: null, companies };

describe('perusahaan aktif (docs/multi-perusahaan.md)', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.perusahaan;
    vi.clearAllMocks();
    setActivePinia(createPinia());
  });
  afterEach(() => vi.restoreAllMocks());

  it('superadmin memakai perusahaan pertama, lalu pilihan yang tersimpan; header mengikutinya', () => {
    const auth = useAuthStore();
    auth.user = admin;
    expect(auth.activeCompany.kode).toBe('dtech');
    expect(setCompanyHeader).toHaveBeenLastCalledWith('dtech');

    localStorage.setItem('epkl-perusahaan', 'bmi');
    setActivePinia(createPinia());
    const again = useAuthStore();
    again.user = admin;
    expect(again.activeCompany.kode).toBe('bmi');
    expect(setCompanyHeader).toHaveBeenLastCalledWith('bmi');
  });

  it('HRD memakai perusahaan akunnya tanpa header X-Company', () => {
    const auth = useAuthStore();
    auth.user = { id: 5, name: 'HRD BMI', role: 'hrd', company: companies[1] };
    expect(auth.activeCompany.kode).toBe('bmi');
    expect(setCompanyHeader).toHaveBeenLastCalledWith(null);
  });

  it('tema dipasang lewat data-perusahaan dan dilepas tanpa perusahaan', () => {
    applyCompanyTheme({ kode: 'bmi' });
    expect(document.documentElement.dataset.perusahaan).toBe('bmi');
    applyCompanyTheme(null);
    expect(document.documentElement.dataset.perusahaan).toBeUndefined();
  });

  it('pemilih hanya tampil untuk superadmin, dan memilih perusahaan lain menyimpannya lalu memuat ulang halaman', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    const auth = useAuthStore();
    auth.user = { id: 5, name: 'HRD', role: 'hrd', company: companies[0] };
    expect(mount(CompanySwitcher).find('select').exists()).toBe(false);

    auth.user = admin;
    const wrapper = mount(CompanySwitcher);
    expect(wrapper.findAll('option').map((o) => o.text())).toEqual(['DTECH', 'BMI']);
    await wrapper.find('select').setValue('bmi');
    expect(localStorage.getItem('epkl-perusahaan')).toBe('bmi');
    expect(reload).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
