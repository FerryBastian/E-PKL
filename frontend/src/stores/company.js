import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { getCompany, listPublicCompanies } from '../api/public';

// Perusahaan di halaman publik (docs/multi-perusahaan.md). Portal lowongan melayani semua perusahaan (daftar `companies`
// untuk penyaring, bagian Perusahaan, dan kaki halaman); halaman tautan siswa (status, data diri) memilih perusahaan
// pengajuannya supaya namanya tampil di kepala halaman. Tanpa perusahaan nama perusahaan tidak ditampilkan.
const EMPTY = { name: '', address: null, city: null, mapsUrl: null, namaSingkat: '' };

export const useCompanyStore = defineStore('company', () => {
  const kode = ref(null);
  const profiles = ref({});
  const companies = ref({ state: 'idle', items: [] });
  const profile = computed(() => (kode.value && profiles.value[kode.value]) || EMPTY);
  const loading = {};

  function load(target = kode.value) {
    if (!target || profiles.value[target]) return Promise.resolve();
    loading[target] ??= getCompany(target)
      .then((data) => { profiles.value = { ...profiles.value, [target]: data }; })
      .catch(() => {})
      .finally(() => { delete loading[target]; });
    return loading[target];
  }

  // Dipanggil saat rute berganti dan oleh halaman tautan siswa setelah pengajuannya dimuat.
  function use(target) {
    kode.value = target ?? null;
    return load();
  }

  async function loadCompanies() {
    if (companies.value.state === 'ready') return;
    companies.value = { state: 'loading', items: [] };
    try {
      companies.value = { state: 'ready', items: await listPublicCompanies() };
    } catch {
      companies.value = { state: 'error', items: [] };
    }
  }

  return { kode, profile, use, load, companies, loadCompanies };
});
