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
});
// Siswa yang sudah masuk mendaftar lewat dialog di halaman pemakai kartu ini, tanpa pindah halaman.
defineEmits(['apply']);
const soon = computed(() => closingSoon(props.quota.batasPendaftaran));
// Sekolah mendaftarkan siswa lewat akunnya; pengunjung tanpa akun memakai halaman daftar mandiri.
const auth = useAuthStore();
const isSiswa = computed(() => auth.hasRole('siswa'));
const apply = computed(() => (auth.hasRole('sekolah')
  ? { to: { name: 'pendaftaran', query: { baru: '1', kuota: props.quota.id } }, label: 'Daftarkan siswa' }
  : { to: { name: 'daftar-mandiri', params: { id: props.quota.id } }, label: 'Daftar mandiri' }));
</script>

<template>
  <article
    :id="`lowongan-${quota.id}`"
    :aria-labelledby="`judul-lowongan-${quota.id}`"
    class="flex flex-col rounded-lg border border-garis bg-permukaan"
  >
    <div class="flex flex-col gap-4 p-5 md:p-6">
      <h3
        :id="`judul-lowongan-${quota.id}`"
        class="text-xl font-semibold leading-snug"
      >
        <RouterLink
          :to="{ name: 'lowongan-detail', params: { id: quota.id } }"
          class="hover:text-primer hover:underline hover:underline-offset-2"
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
      <RouterLink
        :to="{ name: 'lowongan-detail', params: { id: quota.id } }"
        :class="buttonClasses('primary')"
      >
        Lihat detail dan daftar
      </RouterLink>
      <BaseButton
        v-if="isSiswa"
        variant="secondary"
        @click="$emit('apply', quota)"
      >
        Daftar
      </BaseButton>
      <RouterLink
        v-else
        :to="apply.to"
        :class="buttonClasses('secondary')"
      >
        {{ apply.label }}
      </RouterLink>
    </div>
  </article>
</template>
