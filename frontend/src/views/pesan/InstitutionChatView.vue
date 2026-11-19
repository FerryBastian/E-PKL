<script setup>
import { useFillHeight } from '../../lib/use-fill-height';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { setMyChatCompany } from '../../api/messages';
import { listPublicCompanies } from '../../api/public';
import StatusTabs from '../../components/StatusTabs.vue';
import MessageThreadView from './MessageThreadView.vue';

// Tinggi panel mengikuti sisa layar di bawah judul dan pemberitahuan (audit 2026-11-19).
const panel = ref(null);
useFillHeight(panel);

// Chat HRD untuk akun instansi: satu percakapan berkelanjutan dengan HRD tiap perusahaan (docs/multi-perusahaan.md).
// Tab memilih HRD DTECH atau BMI; pilihannya disimpan di alamat (?perusahaan=) supaya bisa dibagikan dan bertahan saat
// dimuat ulang. Percakapan dibuat ulang saat tab berganti, karena isinya milik perusahaan lain.
const route = useRoute();
const router = useRouter();
const companies = ref([]);
onMounted(async () => {
  try {
    companies.value = await listPublicCompanies();
  } catch {
    companies.value = [];
  }
});
const options = computed(() => companies.value.map((c) => ({ value: c.kode, label: `HRD ${c.namaSingkat}` })));
const active = computed(() => route.query.perusahaan || companies.value[0]?.kode || null);
watch(active, (kode) => setMyChatCompany(kode), { immediate: true });
const choose = (kode) => router.replace({ query: { ...route.query, perusahaan: kode } });
</script>

<template>
  <!-- Tinggi layar dikurangi bilah atas (56px) dan jarak atas-bawah main (48px): hanya isi chat yang menggulir. -->
  <!-- Di HP chat selebar layar seperti aplikasi chat, dan menyusut mengikuti keyboard (dvh) serta bilah bawah. -->
  <div
    ref="panel"
    class="mx-auto flex h-[calc(100dvh-var(--isi-atas,5rem)-1.5rem)] min-h-[28rem] max-w-5xl flex-col overflow-hidden rounded-lg border border-garis bg-dasar max-md:-mx-4 max-md:-mb-6 max-md:h-[calc(100dvh-var(--isi-atas,3.5rem)-var(--bilah-bawah))] max-md:min-h-0 max-md:rounded-none max-md:border-0"
  >
    <StatusTabs
      v-if="options.length > 1"
      :model-value="active"
      :options="options"
      :include-all="false"
      label="Chat dengan HRD perusahaan"
      class="shrink-0 border-b border-garis bg-permukaan"
      @update:model-value="choose"
    />
    <div class="min-h-0 flex-1">
      <MessageThreadView
        v-if="active"
        :key="active"
      />
    </div>
  </div>
</template>
