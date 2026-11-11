<script setup>
import ChevronRight from '@carbon/icons/es/chevron--right/16';
import { formatPeriod } from '../lib/format';
import { closingSoon, dueLabel } from '../lib/public-quota';
import AppIcon from './AppIcon';
import CompanyTag from './CompanyTag.vue';
import SeatMeter from './SeatMeter.vue';

// Daftar lowongan di HP, pengganti slider di beranda publik: beberapa lowongan terlihat sekaligus sehingga bisa
// dibandingkan tanpa digeser. Seluruh baris adalah satu tautan ke detail. Hanya field aman dari GET /public/quotas.
defineProps({ items: { type: Array, required: true } });
</script>

<template>
  <ul class="divide-y divide-garis overflow-hidden rounded-lg border border-garis bg-permukaan">
    <!-- Aksen perusahaan per baris (data-aksen): meter kursi dan panah memakai warna merek pemilik lowongan. -->
    <li
      v-for="quota in items"
      :key="quota.id"
      :data-aksen="quota.company?.kode"
    >
      <RouterLink
        :to="{ name: 'lowongan-detail', params: { id: quota.id } }"
        class="flex items-center gap-2 py-3.5 pl-4 pr-3 transition-colors duration-150 active:bg-permukaan-2"
      >
        <span class="grid min-w-0 flex-1 gap-2">
          <span class="flex items-start justify-between gap-3">
            <span class="min-w-0">
              <CompanyTag
                :company="quota.company"
                class="mb-1"
              />
              <span class="block font-semibold leading-snug text-teks">{{ quota.division.name }}</span>
              <span class="block text-sm text-teks-lembut">{{ quota.workshop?.name ?? 'Workshop ditentukan saat penempatan' }}</span>
            </span>
            <span
              data-batas
              class="shrink-0 whitespace-nowrap rounded-sm px-2 py-0.5 text-xs font-medium"
              :class="closingSoon(quota.batasPendaftaran) ? 'bg-warn-latar text-warn' : 'bg-info-latar text-info'"
            >{{ dueLabel(quota.batasPendaftaran) }}</span>
          </span>
          <SeatMeter
            :sisa="quota.sisa"
            :jumlah="quota.jumlah"
          />
          <span class="grid gap-0.5 text-sm text-teks-lembut">
            <span class="tabular-nums"><b class="font-semibold text-teks">{{ quota.sisa }}</b> dari {{ quota.jumlah }} kursi tersedia</span>
            <span>{{ quota.majors.map((m) => m.name).join(', ') }}</span>
            <span class="tabular-nums">{{ formatPeriod(quota.periodeMulai, quota.periodeSelesai) }}</span>
          </span>
        </span>
        <AppIcon
          :icon="ChevronRight"
          class="shrink-0 text-tautan"
        />
      </RouterLink>
    </li>
  </ul>
</template>
