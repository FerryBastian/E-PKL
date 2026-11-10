import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

// Daftar dengan filter di query URL (tautan bisa dibagikan, tombol kembali tetap berfungsi).
// `params` memetakan nama filter ke nama query, mis. { search: 'cari', status: 'status' }.
// Detail data dibuka sebagai modal di rute anak (DetailOutlet); selama modal terbuka, filter daftar di belakangnya dibekukan
// pada query terakhir halaman daftar, jadi daftar tidak berubah atau dimuat ulang karena query milik detail.
// Pilihan baris per halaman di kaki daftar (permintaan klien 2026-11-10), disimpan di query `per`; `limit` jadi bawaannya.
// Otomatis tersedia bila `limit` salah satu pilihan ini. Daftar dengan ukuran lain (grid lowongan 12, kartu siswa 24,
// kotak pesan 30) tidak mendapat pilihan, karena ukurannya mengikuti susunan grid atau percakapan.
export const PAGE_SIZES = [20, 50, 100];

export function useUrlList(fetcher, { params, limit = 20, sort }) {
  const pageSizes = PAGE_SIZES.includes(limit) ? PAGE_SIZES : null;
  const route = useRoute();
  const router = useRouter();
  const listName = route.matched[0]?.name;
  const onList = () => route.name === listName;
  const listQuery = ref(onList() ? route.query : {});
  watch(() => route.query, (query) => { if (onList()) listQuery.value = query; });

  const filters = computed(() => {
    const query = listQuery.value;
    const out = { page: Math.max(1, Number(query.halaman) || 1) };
    for (const [key, queryKey] of Object.entries(params)) {
      out[key] = typeof query[queryKey] === 'string' ? query[queryKey] : '';
    }
    if (pageSizes) out.perPage = pageSizes.includes(Number(query.per)) ? Number(query.per) : limit;
    return out;
  });
  const perPage = computed(() => filters.value.perPage ?? limit);
  // Nomor baris berlanjut antarhalaman: baris pertama halaman 2 bernomor limit + 1.
  const offset = computed(() => (filters.value.page - 1) * perPage.value);
  const hasFilter = computed(() => Object.keys(params).some((key) => filters.value[key]));

  const list = ref({ state: 'loading', items: [], total: 0 });
  const pageCount = computed(() => Math.max(1, Math.ceil(list.value.total / perPage.value)));

  // `quiet` memuat ulang tanpa melewati keadaan memuat, supaya isi daftar (mis. kelompok yang sedang dibuka) tetap terpasang.
  async function load({ quiet = false } = {}) {
    if (!quiet) list.value = { ...list.value, state: 'loading' };
    try {
      const current = { ...filters.value };
      delete current.perPage;
      const { items, meta } = await fetcher({ ...current, limit: perPage.value, sort });
      list.value = { state: 'ready', items, total: meta.total, meta };
    } catch {
      list.value = { state: 'error', items: [], total: 0 };
    }
  }
  // Hanya bereaksi pada perubahan filter daftar ini; query lain (mis. `baru` pembuka formulir) diabaikan.
  watch(() => JSON.stringify(filters.value), load, { immediate: true });

  function apply(next) {
    const merged = { ...filters.value, page: 1, ...next };
    const query = {};
    for (const [key, queryKey] of Object.entries(params)) if (merged[key]) query[queryKey] = merged[key];
    if (merged.page > 1) query.halaman = merged.page;
    if (pageSizes && merged.perPage !== limit) query.per = merged.perPage;
    router.push({ query });
  }
  // Ganti ukuran halaman tanpa kehilangan posisi: halaman baru adalah halaman yang memuat baris teratas sekarang.
  const setPerPage = (size) => apply({ ...filters.value, perPage: size, page: Math.floor(offset.value / size) + 1 });
  // Ukuran halaman pilihan pengguna bukan saringan, jadi tetap dipertahankan saat saringan dikosongkan.
  const clear = () => router.push({ query: pageSizes && perPage.value !== limit ? { per: perPage.value } : {} });

  return { filters, hasFilter, list, pageCount, perPage, pageSizes: pageSizes ?? [], offset, load, apply, setPerPage, clear };
}
