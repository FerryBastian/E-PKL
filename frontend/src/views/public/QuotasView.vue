<script setup>
import { onMounted, ref } from 'vue';
import { listPublicDivisions, listQuotas, quotaFilters } from '../../api/public';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ListPager from '../../components/ListPager.vue';
import QuotaCard from '../../components/QuotaCard.vue';
import SchoolApplicationDialog from '../../components/SchoolApplicationDialog.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextInput from '../../components/TextInput.vue';
import { formatNumber } from '../../lib/format';
import { useUrlList } from '../../lib/use-url-list';
import { useAuthStore } from '../../stores/auth';

const { filters, hasFilter, list, pageCount, load, apply, clear } = useUrlList(
  ({ majorId, divisionId, search, page, limit }) => listQuotas({ majorId, divisionId, search, page, limit }),
  { params: { majorId: 'jurusan', divisionId: 'divisi', search: 'cari' }, limit: 12 },
);
const searchText = ref(filters.value.search);
const auth = useAuthStore();

const options = ref({ divisions: [], majors: [] });
const descriptions = ref([]);
const applying = ref({ open: false, quota: null });
const divisionDescription = (name) => descriptions.value.find((d) => d.name === name)?.deskripsi ?? null;
onMounted(async () => {
  listPublicDivisions().then((items) => { descriptions.value = items; }).catch(() => {});
  try {
    const data = await quotaFilters();
    options.value = {
      divisions: data.divisions.map((d) => ({ value: String(d.id), label: d.name })),
      majors: data.majors.map((m) => ({ value: String(m.id), label: m.name })),
    };
  } catch {
    // Tanpa pilihan filter, daftar dan pencarian tetap bisa dipakai.
  }
});
</script>

<template>
  <div class="flex flex-col gap-6">
    <p class="max-w-prose text-base text-teks-lembut">
      Daftar penempatan PKL yang sedang menerima pendaftaran. Sekolah atau kampus mendaftarkan siswanya; instansi yang belum memiliki MOU tetap bisa mendaftar, dan MOU diselesaikan bersama HRD sebelum peserta diterima.
    </p>
    <p
      v-if="!auth.isAuthenticated"
      class="max-w-prose text-base text-teks-lembut"
    >
      Pendaftaran dilakukan oleh sekolah atau kampus.
      <RouterLink
        :to="{ name: 'masuk' }"
        class="inline-flex min-h-11 items-center text-primer underline underline-offset-2"
      >
        Masuk dengan Google
      </RouterLink> sebagai perwakilan instansi untuk mendaftarkan siswa.
    </p>

    <form
      class="flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
      role="search"
      @submit.prevent="apply({ search: searchText.trim() })"
    >
      <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-[1fr_1fr_1.5fr]">
        <BaseField
          v-slot="field"
          label="Jurusan"
        >
          <SelectInput
            :id="field.id"
            :model-value="filters.majorId"
            :options="[{ value: '', label: 'Semua jurusan' }, ...options.majors]"
            @update:model-value="apply({ majorId: $event })"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Divisi"
        >
          <SelectInput
            :id="field.id"
            :model-value="filters.divisionId"
            :options="[{ value: '', label: 'Semua divisi' }, ...options.divisions]"
            @update:model-value="apply({ divisionId: $event })"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Cari divisi, workshop, atau jurusan"
          class="md:col-span-2 lg:col-span-1"
        >
          <div class="flex gap-2">
            <TextInput
              :id="field.id"
              v-model="searchText"
              type="search"
            />
            <BaseButton
              type="submit"
              variant="secondary"
            >
              Cari
            </BaseButton>
          </div>
        </BaseField>
      </div>
    </form>

    <section aria-label="Kuota PKL yang dibuka">
      <StateMessage
        v-if="list.state === 'loading'"
        kind="loading"
        message="Memuat kuota yang dibuka…"
      />
      <StateMessage
        v-else-if="list.state === 'error'"
        kind="error"
        message="Daftar kuota tidak dapat dimuat. Periksa koneksi lalu coba lagi."
      >
        <BaseButton
          variant="secondary"
          @click="load"
        >
          Coba lagi
        </BaseButton>
      </StateMessage>
      <div
        v-else-if="!list.items.length"
        class="rounded-lg border border-garis bg-permukaan"
      >
        <StateMessage
          kind="empty"
          :message="hasFilter ? 'Tidak ada kuota yang cocok dengan filter ini.' : 'Belum ada kuota PKL yang dibuka saat ini. Halaman ini diperbarui saat HRD membuka kuota baru.'"
        >
          <BaseButton
            v-if="hasFilter"
            variant="secondary"
            @click="clear"
          >
            Hapus filter
          </BaseButton>
        </StateMessage>
      </div>
      <template v-else>
        <p class="mb-3 text-sm text-teks-lembut">
          {{ formatNumber(list.total) }} kuota dibuka
        </p>
        <div class="grid gap-4 md:grid-cols-2 lg:gap-6 xl:grid-cols-3">
          <QuotaCard
            v-for="quota in list.items"
            :key="quota.id"
            :quota="quota"
            :description="divisionDescription(quota.division.name)"
            @apply="applying = { open: true, quota: $event }"
          />
        </div>
        <div class="mt-4 overflow-hidden rounded-lg border border-garis bg-permukaan empty:hidden">
          <ListPager
            :page="filters.page"
            :page-count="pageCount"
            :total="list.total"
            noun="kuota"
            @go="apply({ page: $event })"
          />
        </div>
      </template>
    </section>
    <SchoolApplicationDialog
      v-model:open="applying.open"
      :preset-quota="applying.quota?.id ?? null"
    />
  </div>
</template>
