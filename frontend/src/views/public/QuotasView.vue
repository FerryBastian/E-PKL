<script setup>
import { onMounted, ref } from 'vue';
import { listQuotas, quotaFilters } from '../../api/public';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ListPager from '../../components/ListPager.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDateLong, formatNumber, formatPeriod } from '../../lib/format';
import { useUrlList } from '../../lib/use-url-list';
import { buttonClasses } from '../../components/button-classes';
import { useAuthStore } from '../../stores/auth';

const { filters, hasFilter, list, pageCount, load, apply, clear } = useUrlList(
  ({ majorId, divisionId, search, page, limit }) => listQuotas({ majorId, divisionId, search, page, limit }),
  { params: { majorId: 'jurusan', divisionId: 'divisi', search: 'cari' }, limit: 10 },
);
const searchText = ref(filters.value.search);
const auth = useAuthStore();
const isSchool = auth.hasRole('sekolah');

const options = ref({ divisions: [], majors: [] });
onMounted(async () => {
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
      Daftar penempatan PKL yang sedang menerima pendaftaran. Hanya siswa dari sekolah atau kampus yang memiliki MOU aktif dengan perusahaan yang bisa mendaftar.
    </p>
    <p
      v-if="!isSchool"
      class="max-w-prose text-base text-teks-lembut"
    >
      Mendaftarkan beberapa siswa sekaligus dari sekolah?
      <RouterLink
        :to="{ name: auth.isAuthenticated ? 'beranda' : 'masuk' }"
        class="inline-flex min-h-11 items-center text-primer underline underline-offset-2"
      >
        Masuk dengan akun sekolah
      </RouterLink>
    </p>

    <form
      class="flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
      role="search"
      @submit.prevent="apply({ search: searchText.trim() })"
    >
      <div class="grid gap-4 md:grid-cols-2">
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
      </div>
      <BaseField
        v-slot="field"
        label="Cari divisi, workshop, atau jurusan"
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
        <ul class="flex flex-col gap-4">
          <li
            v-for="quota in list.items"
            :key="quota.id"
          >
            <article class="flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6">
              <header class="flex flex-col gap-1 md:flex-row md:items-start md:justify-between md:gap-6">
                <div>
                  <h2 class="text-lg font-semibold text-teks">
                    {{ quota.division.name }}
                  </h2>
                  <p class="text-base text-teks-lembut">
                    {{ quota.workshop ? quota.workshop.name : 'Workshop ditentukan saat penempatan' }}
                  </p>
                </div>
                <p class="shrink-0 text-base tabular-nums text-teks md:text-right">
                  <span class="text-2xl font-semibold">{{ quota.sisa }}</span>
                  <span class="text-teks-lembut"> dari {{ quota.jumlah }} kuota tersisa</span>
                </p>
              </header>
              <dl class="grid gap-x-6 gap-y-2 border-t border-garis pt-4 text-base sm:grid-cols-[10rem_1fr]">
                <dt class="text-sm text-teks-lembut sm:pt-0.5">
                  Jurusan
                </dt>
                <dd class="text-teks">
                  {{ quota.majors.map((m) => m.name).join(', ') }}
                </dd>
                <dt class="text-sm text-teks-lembut sm:pt-0.5">
                  Periode PKL
                </dt>
                <dd class="tabular-nums text-teks">
                  {{ formatPeriod(quota.periodeMulai, quota.periodeSelesai) }}
                </dd>
                <dt class="text-sm text-teks-lembut sm:pt-0.5">
                  Daftar sampai
                </dt>
                <dd class="font-medium tabular-nums text-teks">
                  {{ formatDateLong(quota.batasPendaftaran) }}
                </dd>
              </dl>
              <details
                v-if="quota.persyaratan"
                class="group border-t border-garis pt-2"
              >
                <summary class="flex min-h-11 cursor-pointer items-center text-base font-medium text-primer">
                  Persyaratan peserta
                </summary>
                <p class="max-w-prose whitespace-pre-line pb-2 text-base text-teks">
                  {{ quota.persyaratan }}
                </p>
              </details>
              <div class="border-t border-garis pt-4">
                <RouterLink
                  :to="isSchool ? { name: 'pendaftaran', query: { baru: '1', kuota: quota.id } } : { name: 'daftar-mandiri', params: { id: quota.id } }"
                  :class="[buttonClasses('primary'), 'max-sm:w-full']"
                >
                  {{ isSchool ? 'Daftarkan siswa' : 'Daftar sebagai siswa' }}
                </RouterLink>
              </div>
            </article>
          </li>
        </ul>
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
  </div>
</template>
