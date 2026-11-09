<script setup>
import { computed } from 'vue';
import { formatDate, formatPeriod } from '../lib/format';
import { closingSoon, dueLabel } from '../lib/public-quota';
import { useAuthStore } from '../stores/auth';
import BaseButton from './BaseButton.vue';
import { buttonClasses } from './button-classes';
import SeatMeter from './SeatMeter.vue';

// Satu lowongan di beranda publik. Hanya field aman dari GET /public/quotas.
const props = defineProps({
  quota: { type: Object, required: true },
  description: { type: String, default: null },
  // Tab Lowongan akun instansi memuat lowongan semua perusahaan, jadi kartunya menyebut perusahaannya.
  showCompany: { type: Boolean, default: false },
});
// Akun instansi yang sudah masuk mendaftar lewat dialog di halaman pemakai kartu ini.
defineEmits(['apply']);
const soon = computed(() => closingSoon(props.quota.batasPendaftaran));
// Hanya instansi yang mendaftar; pengunjung membuka detail lowongan yang berisi ajakan masuk sebagai instansi.
const auth = useAuthStore();
const isInstitution = computed(() => auth.hasRole('pemohon'));
const detailRoute = computed(() => (isInstitution.value
  ? { name: 'lowongan-siswa-detail', params: { id: props.quota.id } }
  : { name: 'lowongan-detail', params: { perusahaan: props.quota.company?.kode, id: props.quota.id } }));
</script>

<template>
  <article
    :id="`lowongan-${quota.id}`"
    :aria-labelledby="`judul-lowongan-${quota.id}`"
    class="flex flex-col rounded-lg border border-garis bg-permukaan"
  >
    <div class="flex flex-col gap-4 p-5 md:p-6">
      <p
        v-if="showCompany && quota.company"
        class="-mb-2 text-sm font-semibold text-teks-lembut"
      >
        {{ quota.company.namaSingkat }}
      </p>
      <h3
        :id="`judul-lowongan-${quota.id}`"
        class="text-xl font-semibold leading-snug"
      >
        <RouterLink
          :to="detailRoute"
          class="hover:text-tautan hover:underline hover:underline-offset-2"
        >
          {{ quota.division.name }}
        </RouterLink>
        <span class="block text-base font-normal text-teks-lembut">{{ quota.workshop?.name ?? 'Workshop ditentukan saat penempatan' }}</span>
      </h3>
      <p
        v-if="description"
        class="-mt-2 line-clamp-2 text-sm text-teks-lembut"
      >
        {{ description }}
      </p>
      <div class="flex flex-col gap-2">
        <p class="flex justify-between text-sm text-teks-lembut">
          <span>Kursi tersedia</span>
          <span class="tabular-nums"><b class="font-semibold text-teks">{{ quota.sisa }}</b> dari {{ quota.jumlah }}</span>
        </p>
        <SeatMeter
          :sisa="quota.sisa"
          :jumlah="quota.jumlah"
        />
      </div>
      <dl class="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1.5 text-sm">
        <dt class="text-teks-lembut">
          Jurusan
        </dt>
        <dd class="flex flex-wrap gap-1.5">
          <span
            v-for="m in quota.majors"
            :key="m.id"
            class="rounded-sm bg-permukaan-2 px-2 py-0.5 font-medium text-teks-lembut"
          >{{ m.name }}</span>
        </dd>
        <dt class="text-teks-lembut">
          Periode
        </dt>
        <dd class="tabular-nums">
          {{ formatPeriod(quota.periodeMulai, quota.periodeSelesai) }}
        </dd>
        <dt class="text-teks-lembut">
          Daftar sampai
        </dt>
        <dd class="flex flex-wrap items-center gap-2 tabular-nums">
          {{ formatDate(quota.batasPendaftaran) }}
          <span
            class="rounded-sm px-2 py-0.5 text-xs font-medium"
            :class="soon ? 'bg-warn-latar text-warn' : 'bg-info-latar text-info'"
          >{{ dueLabel(quota.batasPendaftaran) }}</span>
        </dd>
      </dl>
    </div>
    <div class="mt-auto flex flex-wrap gap-2 border-t border-garis px-5 py-4 md:px-6">
      <BaseButton
        v-if="isInstitution"
        class="max-md:flex-1"
        @click="$emit('apply', quota)"
      >
        Daftar
      </BaseButton>
      <RouterLink
        :to="detailRoute"
        :class="[buttonClasses(isInstitution ? 'secondary' : 'primary'), 'max-md:flex-1']"
      >
        Lihat detail
      </RouterLink>
    </div>
  </article>
</template>
