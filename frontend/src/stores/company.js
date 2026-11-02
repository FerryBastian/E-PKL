import { defineStore } from 'pinia';
import { ref } from 'vue';
import { getCompany } from '../api/public';

// Identitas perusahaan dari settings.company_profile (GET /public/company), dimuat sekali per sesi.
// Nilai awal dipakai selama memuat atau bila API tidak terjangkau, supaya kepala halaman tidak kosong.
export const useCompanyStore = defineStore('company', () => {
  const profile = ref({ name: 'PT DTech Inovasi Indonesia', address: null, city: null, mapsUrl: null });
  let loading = null;

  function load() {
    loading ??= getCompany()
      .then((data) => { profile.value = data; })
      .catch(() => { loading = null; });
    return loading;
  }

  return { profile, load };
});
