<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { participantStages } from '../../api/participants';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import DetailOutlet from '../../components/DetailOutlet.vue';
import PageIntro from '../../components/PageIntro.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextInput from '../../components/TextInput.vue';
import DivisionStage from './DivisionStage.vue';

// Peserta divisi (akun Divisi, workflow bagian C: "melihat peserta di divisinya"). Dikelompokkan menurut tahap kerja,
// bukan status database: yang hampir selesai paling atas karena di situ Divisi mengisi nilai atau mengajukan perpanjangan.
const route = useRoute();
const router = useRouter();
const ORDER = ['segera_selesai', 'berjalan', 'akan_masuk', 'selesai'];
const OPEN_BY_DEFAULT = ['segera_selesai', 'berjalan'];

// Pencarian dibekukan selama modal detail terbuka, seperti useUrlList, supaya daftar di belakang modal tidak berubah.
const lastSearch = ref(typeof route.query.cari === 'string' ? route.query.cari : '');
const search = computed(() => (route.name === 'peserta-divisi' && typeof route.query.cari === 'string' ? route.query.cari : lastSearch.value));
watch(() => route.query.cari, (value) => { if (route.name === 'peserta-divisi') lastSearch.value = typeof value === 'string' ? value : ''; });
const searchText = ref(search.value);

const counts = ref({ state: 'loading', data: null });
async function load({ quiet = false } = {}) {
  if (!quiet) counts.value = { state: 'loading', data: counts.value.data };
  try {
    counts.value = { state: 'ready', data: await participantStages({ search: search.value || undefined }) };
  } catch {
    counts.value = { state: 'error', data: null };
  }
}
watch(search, () => load(), { immediate: true });
const stages = computed(() => ORDER.filter((s) => counts.value.data?.[s]));

const refreshKey = ref(0);
function refresh() {
  refreshKey.value += 1;
  load({ quiet: true });
}
function submitSearch() {
  const cari = searchText.value.trim();
  router.push({ query: cari ? { cari } : {} });
}
function clearSearch() {
  searchText.value = '';
  router.push({ query: {} });
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro description="Peserta PKL di divisi Anda, dikelompokkan menurut tahap. Buka nama peserta untuk melihat absensi dan nilai, mengajukan perpanjangan, atau mengusulkan rolling." />

    <section
      aria-label="Peserta divisi"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <form
        class="flex flex-col gap-4 border-b border-garis px-4 py-4 sm:flex-row sm:items-end md:px-6"
        role="search"
        @submit.prevent="submitSearch"
      >
        <BaseField
          v-slot="field"
          label="Cari nama atau kode peserta"
        >
          <div class="flex gap-2">
            <TextInput
              :id="field.id"
              v-model="searchText"
              type="search"
              class="sm:w-72"
            />
            <BaseButton
              type="submit"
              variant="secondary"
            >
              Cari
            </BaseButton>
          </div>
        </BaseField>
      </form>
      <StateMessage
        v-if="counts.state === 'loading'"
        kind="loading"
        message="Memuat peserta divisi…"
      />
      <StateMessage
        v-else-if="counts.state === 'error'"
        kind="error"
        message="Peserta divisi tidak dapat dimuat. Periksa koneksi lalu coba lagi."
      >
        <BaseButton
          variant="secondary"
          @click="load"
        >
          Coba lagi
        </BaseButton>
      </StateMessage>
      <StateMessage
        v-else-if="!stages.length"
        kind="empty"
        :message="search ? `Tidak ada peserta yang cocok dengan “${search}”.` : 'Belum ada peserta di divisi Anda. Peserta muncul di sini setelah diterima HRD dari kebutuhan PKL yang Anda ajukan.'"
      >
        <BaseButton
          v-if="search"
          variant="secondary"
          @click="clearSearch"
        >
          Hapus pencarian
        </BaseButton>
      </StateMessage>
      <ul
        v-else
        class="divide-y divide-garis"
      >
        <li
          v-for="stage in stages"
          :key="`${stage}-${search}`"
        >
          <DivisionStage
            :stage="stage"
            :count="counts.data[stage]"
            :search="search"
            :default-open="OPEN_BY_DEFAULT.includes(stage)"
            :refresh-key="refreshKey"
          />
        </li>
      </ul>
    </section>
    <DetailOutlet
      list="peserta-divisi"
      @closed="refresh"
    />
  </div>
</template>
