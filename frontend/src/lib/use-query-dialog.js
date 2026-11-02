import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

// Membuka dialog formulir dari tautan (mis. /kebutuhan?baru=1 dari email pengingat), lalu kuncinya dibuang dari URL
// supaya muat ulang halaman tidak membuka formulir lagi. `extra` adalah query pendamping (mis. kuota) yang ikut dibaca.
export function useQueryDialog(key, extra = []) {
  const route = useRoute();
  const router = useRouter();
  const open = ref(route.query[key] === '1');
  const values = Object.fromEntries(extra.map((name) => [name, typeof route.query[name] === 'string' ? route.query[name] : '']));
  if ([key, ...extra].some((name) => name in route.query)) {
    const query = { ...route.query };
    for (const name of [key, ...extra]) delete query[name];
    router.replace({ query });
  }
  return { open, values };
}
