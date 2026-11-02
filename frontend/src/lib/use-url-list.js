import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

// Daftar dengan filter di query URL (tautan bisa dibagikan, tombol kembali tetap berfungsi).
// `params` memetakan nama filter ke nama query, mis. { search: 'cari', status: 'status' }.
export function useUrlList(fetcher, { params, limit = 20, sort }) {
  const route = useRoute();
  const router = useRouter();

  const filters = computed(() => {
    const out = { page: Math.max(1, Number(route.query.halaman) || 1) };
    for (const [key, queryKey] of Object.entries(params)) {
      out[key] = typeof route.query[queryKey] === 'string' ? route.query[queryKey] : '';
    }
    return out;
  });
  const hasFilter = computed(() => Object.keys(params).some((key) => filters.value[key]));

  const list = ref({ state: 'loading', items: [], total: 0 });
  const pageCount = computed(() => Math.max(1, Math.ceil(list.value.total / limit)));

  async function load() {
    list.value = { ...list.value, state: 'loading' };
    try {
      const { items, meta } = await fetcher({ ...filters.value, limit, sort });
      list.value = { state: 'ready', items, total: meta.total, meta };
    } catch {
      list.value = { state: 'error', items: [], total: 0 };
    }
  }
  // Hanya bereaksi pada perubahan filter halaman ini; query lain (mis. `baru` pembuka formulir) dan perpindahan halaman diabaikan.
  const routeName = route.name;
  watch(() => JSON.stringify(filters.value), () => { if (route.name === routeName) load(); }, { immediate: true });

  function apply(next) {
    const merged = { ...filters.value, page: 1, ...next };
    const query = {};
    for (const [key, queryKey] of Object.entries(params)) if (merged[key]) query[queryKey] = merged[key];
    if (merged.page > 1) query.halaman = merged.page;
    router.push({ query });
  }
  const clear = () => router.push({ query: {} });

  return { filters, hasFilter, list, pageCount, load, apply, clear };
}
