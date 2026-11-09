import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { getCompany, listPublicCompanies, setPublicCompany } from '../api/public';

// Perusahaan portal publik (docs/multi-perusahaan.md): dari alamat (/dtech, /bmi), atau dari pengajuan pada halaman tautan
// siswa (status, data diri). Identitasnya dimuat sekali per perusahaan. Tanpa perusahaan (beranda pilih perusahaan,
// halaman masuk) nama perusahaan tidak ditampilkan.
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
    setPublicCompany(kode.value);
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
