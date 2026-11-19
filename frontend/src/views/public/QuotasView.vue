<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { listPublicCompanies, listPublicDivisions, listQuotas, quotaFilters } from '../../api/public';
import ApplicationTabs from '../../components/ApplicationTabs.vue';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import CompanyFilter from '../../components/CompanyFilter.vue';
import QuotaList from '../../components/QuotaList.vue';
import QuotaCard from '../../components/QuotaCard.vue';
import SchoolApplicationDialog from '../../components/SchoolApplicationDialog.vue';
import StudentApplicationDialog from '../../components/StudentApplicationDialog.vue';
import SelectInput from '../../components/SelectInput.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import StateMessage from '../../components/StateMessage.vue';
import { formatNumber } from '../../lib/format';
import { pendingLockText } from '../../lib/student-lock';
import { useUrlList } from '../../lib/use-url-list';
import { useAuthStore } from '../../stores/auth';

// Semua lowongan yang dibuka. Pengunjung melihatnya tanpa login di kerangka situs publik; instansi yang sudah masuk melihat
// isi yang sama sebagai tab Pengajuan PKL di dalam aplikasi (/cari-lowongan), dan pengajuan barunya langsung terlihat di tab
// sebelahnya setelah terkirim.
const route = useRoute();
const router = useRouter();
const inApp = computed(() => route.meta.layout === 'app');
const auth = useAuthStore();
// Pendaftar mandiri hanya melihat lowongan yang terbuka untuknya: mahasiswa (2026-11-11), siswa SMK/SMA (2026-11-17).
const isStudent = computed(() => auth.hasRole('mahasiswa'));
const pending = computed(() => (isStudent.value ? auth.user?.lamaranAktif ?? null : null));
const { filters, perPage, hasFilter, list, pageCount, load, apply, clear } = useUrlList(
  ({ perusahaan, majorId, divisionId, search, page, limit }) => listQuotas({
    perusahaan, majorId, divisionId, search, page, limit,
    sasaran: isStudent.value ? (auth.user?.kategoriPelamar === 'siswa' ? 'sekolah' : 'mahasiswa') : undefined,
  }),
  { params: { perusahaan: 'perusahaan', majorId: 'jurusan', divisionId: 'divisi', search: 'cari' }, limit: 12 },
);
// Lowongan semua perusahaan tampil bersama dan bisa disaring per perusahaan (docs/multi-perusahaan.md), baik di portal
// publik maupun di tab Lowongan akun instansi. Tautan "Lihat lowongan" di bagian Perusahaan beranda membuka halaman ini
// dengan ?perusahaan=.
const companies = ref([]);
const chosenCompany = computed(() => companies.value.find((c) => c.kode === filters.value.perusahaan) ?? null);
const companyTotal = computed(() => companies.value.reduce((sum, c) => sum + c.count, 0));

const options = ref({ divisions: [], majors: [] });
const descriptions = ref([]);
const applying = ref({ open: false, quota: null });
const divisionDescription = (name) => descriptions.value.find((d) => d.name === name)?.deskripsi ?? null;
onMounted(async () => {
  listPublicCompanies(isStudent.value ? (auth.user?.kategoriPelamar === 'siswa' ? 'sekolah' : 'mahasiswa') : undefined).then((items) => { companies.value = items.map((c) => ({ kode: c.kode, nama: c.nama ?? c.namaSingkat, count: c.lowonganDibuka })); }).catch(() => {});
  listPublicDivisions().then((items) => { descriptions.value = items; }).catch(() => {});
  try {
    const data = await quotaFilters();
    options.value = {
      // Nama divisi bisa sama di dua perusahaan, jadi perusahaannya ikut disebut.
      divisions: data.divisions.map((d) => ({ value: String(d.id), name: d.name, company: d.company, companyKode: d.companyKode })),
      majors: data.majors.map((m) => ({ value: String(m.id), label: m.name })),
    };
  } catch {
    // Tanpa pilihan filter, daftar dan pencarian tetap bisa dipakai.
  }
});
// Pilihan divisi mengikuti perusahaan terpilih; tanpa pilihan perusahaan, nama divisi yang bisa sama di dua perusahaan
// disertai nama perusahaannya.
const divisionOptions = computed(() => options.value.divisions
  .filter((d) => !chosenCompany.value || d.companyKode === chosenCompany.value.kode)
  .map((d) => ({ value: d.value, label: chosenCompany.value || !d.company ? d.name : `${d.name} (${d.company})` })));
const labelIn = (items, value, fallback) => items.find((o) => o.value === value)?.label ?? fallback;
const activeFilters = computed(() => [
  filters.value.majorId && { key: 'majorId', label: labelIn(options.value.majors, filters.value.majorId, 'Jurusan terpilih') },
  filters.value.divisionId && { key: 'divisionId', label: labelIn(divisionOptions.value, filters.value.divisionId, 'Divisi terpilih') },
].filter(Boolean));
</script>

<template>
  <div
    class="flex flex-col gap-4 lg:gap-6"
    :class="inApp ? '' : 'mx-auto w-full max-w-6xl px-4 py-8 max-md:pt-3 md:px-6 lg:px-8 lg:py-12'"
  >
    <ApplicationTabs
      v-if="inApp && !isStudent"
      current="lowongan-siswa"
    />
    <header
      v-if="!inApp"
      class="flex flex-col gap-3 max-md:gap-1.5"
    >
      <RouterLink
        :to="{ name: 'beranda-publik' }"
        class="inline-flex min-h-11 items-center self-start text-sm text-tautan underline-offset-2 hover:underline"
      >
        Beranda
      </RouterLink>
      <h1 class="text-3xl font-bold leading-tight max-md:text-2xl lg:text-5xl">
        Program PKL {{ chosenCompany?.nama }}
      </h1>
      <p
        v-if="!auth.isAuthenticated"
        class="max-w-prose text-base text-teks-lembut lg:text-lg"
      >
        Siswa SMK/SMA didaftarkan oleh sekolahnya, mahasiswa aktif bisa mendaftar sendiri.
        <RouterLink
          :to="{ name: 'masuk' }"
          class="inline-flex min-h-11 items-center text-tautan underline underline-offset-2"
        >
          Masuk dengan akun Google
        </RouterLink>
        untuk mendaftar.
      </p>
    </header>

    <InlineAlert
      v-if="pending"
      tone="info"
      title="Program PKL lain terkunci"
    >
      <p>{{ pendingLockText(pending) }}</p>
      <RouterLink
        :to="{ name: 'lamaran-saya' }"
        class="inline-flex min-h-11 items-center font-medium text-tautan underline underline-offset-2 md:min-h-0"
      >
        Lihat lamaran saya
      </RouterLink>
    </InlineAlert>
    <CompanyFilter
      v-if="companies.length > 1"
      :model-value="filters.perusahaan ?? ''"
      :companies="companies"
      :total="companyTotal"
      @update:model-value="apply({ perusahaan: $event, divisionId: '' })"
    />
    <div class="rounded-lg border border-garis bg-permukaan">
      <ListToolbar
        class="!border-b-0"
        :search="filters.search"
        search-label="Cari divisi, workshop, atau jurusan"
        :total="list.state === 'ready' ? list.total : null"
        noun="program PKL"
        :active="activeFilters"
        :inline-keys="['majorId', 'divisionId']"
        @update:search="apply({ search: $event })"
        @remove="apply({ [$event]: '' })"
        @clear="apply({ majorId: '', divisionId: '' })"
      >
        <template #inline>
          <BaseField
            v-slot="field"
            label="Jurusan"
            hide-label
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
            hide-label
          >
            <SelectInput
              :id="field.id"
              :model-value="filters.divisionId"
              :options="[{ value: '', label: 'Semua divisi' }, ...divisionOptions]"
              @update:model-value="apply({ divisionId: $event })"
            />
          </BaseField>
        </template>
      </ListToolbar>
    </div>

    <section aria-label="Daftar program PKL">
      <StateMessage
        v-if="list.state === 'loading'"
        kind="loading"
        message="Memuat program PKL yang dibuka…"
      />
      <StateMessage
        v-else-if="list.state === 'error'"
        kind="error"
        message="Daftar program PKL tidak dapat dimuat. Periksa koneksi lalu coba lagi."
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
          :message="hasFilter ? 'Tidak ada program PKL yang cocok dengan filter ini.' : 'Belum ada program PKL yang dibuka saat ini. Program PKL baru tampil di sini begitu HRD membukanya.'"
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
        <!-- Di HP jumlah hasil cukup sekali, di bilah pencarian. -->
        <p class="mb-3 text-sm text-teks-lembut max-md:hidden">
          {{ formatNumber(list.total) }} program PKL dibuka
        </p>
        <!-- Halaman publik di HP (2026-11-12): daftar ringkas satu baris per lowongan seperti di beranda, bukan kartu
             besar. Di dalam aplikasi kartu tetap dipakai karena membawa tombol Daftar atau Lamar. -->
        <QuotaList
          v-if="!inApp"
          class="md:hidden"
          :items="list.items"
        />
        <div
          class="grid gap-4 md:grid-cols-2 lg:gap-6 xl:grid-cols-3"
          :class="inApp ? '' : 'max-md:hidden'"
        >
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
            :per-page="perPage"
            :total="list.total"
            noun="program PKL"
            @go="apply({ page: $event })"
          />
        </div>
      </template>
    </section>
    <StudentApplicationDialog
      v-if="isStudent && applying.quota"
      v-model:open="applying.open"
      :quota="applying.quota"
      @saved="router.push({ name: 'lamaran-saya' })"
    />
    <SchoolApplicationDialog
      v-else-if="!isStudent"
      v-model:open="applying.open"
      :preset-quota="applying.quota?.id ?? null"
      @saved="router.push({ name: 'pengajuan-saya' })"
    />
  </div>
</template>
