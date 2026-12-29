<script setup>
import { useRouter } from 'vue-router';
import SeatMeter from '../../components/SeatMeter.vue';
import StatusChip from '../../components/StatusChip.vue';
import { buttonClasses } from '../../components/button-classes';
import { formatDate } from '../../lib/format';
import { openRow } from '../../lib/row-link';
import { requestTypeLabels } from '../../lib/status';
import { isOpened, nextAction, situation } from './request-stage';

// Baris Kebutuhan PKL untuk HRD (permintaan pengguna 2026-12-29, menggantikan kelompok per divisi 2026-11-16): tabel mulai
// 768px, kartu di HP. Klik di mana saja pada baris membuka laci detail; nama divisi jadi tautan untuk keyboard.
defineProps({ items: { type: Array, required: true } });
const router = useRouter();
const detail = (r) => ({ name: 'kebutuhan-detail', params: { id: r.id } });
const place = (r) => r.workshop?.name || 'Semua workshop';
const actionLabel = (r) => `${nextAction(r)}, ${r.division.name} ${r.nomor ?? ''}`.trim();
const head = 'border-b border-garis-kuat bg-permukaan-2 px-3 py-2 font-medium first:pl-6 last:pr-6';
const cell = 'border-b border-garis px-3 py-3 align-top first:pl-6 last:pr-6 group-last:border-b-0 group-hover:bg-permukaan-2';
</script>

<template>
  <ul class="divide-y divide-garis md:hidden">
    <li
      v-for="r in items"
      :key="r.id"
      data-kebutuhan
      class="flex cursor-pointer flex-col gap-2 px-4 py-4 hover:bg-permukaan-2"
      @click="openRow($event, () => router.push(detail(r)))"
    >
      <span class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <StatusChip :value="r.status" />
        <span
          class="text-sm"
          :class="situation(r).warn ? 'font-medium text-warn' : 'text-teks-lembut'"
        >{{ situation(r).text }}</span>
      </span>
      <span class="flex flex-col gap-0.5">
        <RouterLink
          :to="detail(r)"
          class="inline-flex min-h-11 items-center self-start text-base font-semibold text-tautan"
        >{{ r.division.name }}</RouterLink>
        <span class="text-sm text-teks-lembut">{{ place(r) }}, <span class="whitespace-nowrap font-mono">{{ r.nomor || 'belum bernomor' }}</span></span>
        <span class="text-sm tabular-nums text-teks">
          <template v-if="isOpened(r)">{{ r.terisi }} dari {{ r.jumlah }} terisi</template>
          <template v-else>{{ r.jumlah }} peserta, {{ requestTypeLabels[r.jenis] }}</template><template v-if="situation(r).more">, {{ situation(r).more }}</template>
        </span>
        <span class="text-sm tabular-nums text-teks-lembut">
          {{ r.periodeMulai && r.periodeSelesai ? `${formatDate(r.periodeMulai)} sampai ${formatDate(r.periodeSelesai)}` : 'Periode belum diisi' }}
        </span>
      </span>
      <RouterLink
        v-if="nextAction(r)"
        :to="detail(r)"
        :class="buttonClasses('secondary')"
        :aria-label="actionLabel(r)"
      >
        {{ nextAction(r) }}
      </RouterLink>
    </li>
  </ul>
  <table class="hidden w-full table-fixed border-separate border-spacing-0 text-left text-sm md:table">
    <thead class="text-teks-lembut">
      <tr>
        <th
          scope="col"
          :class="[head, 'w-[29%]']"
        >
          Divisi dan workshop
        </th>
        <th
          scope="col"
          :class="[head, 'w-[15%]']"
        >
          Kuota
        </th>
        <th
          scope="col"
          :class="[head, 'w-[17%]']"
        >
          Periode PKL
        </th>
        <th
          scope="col"
          :class="head"
        >
          Keadaan
        </th>
        <th
          scope="col"
          :class="[head, 'w-40']"
        >
          <span class="sr-only">Tindakan</span>
        </th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="r in items"
        :key="r.id"
        data-kebutuhan
        class="group cursor-pointer"
        @click="openRow($event, () => router.push(detail(r)))"
      >
        <td :class="cell">
          <RouterLink
            :to="detail(r)"
            class="font-semibold text-tautan hover:underline"
          >
            {{ r.division.name }}
          </RouterLink>
          <span class="block text-teks-lembut">{{ place(r) }}, <span class="whitespace-nowrap font-mono">{{ r.nomor || 'belum bernomor' }}</span></span>
        </td>
        <td :class="[cell, 'tabular-nums']">
          <template v-if="isOpened(r)">
            {{ r.terisi }} dari {{ r.jumlah }} terisi
            <SeatMeter
              class="mt-1.5 max-w-28"
              :jumlah="r.jumlah"
              :sisa="Math.max(0, r.jumlah - r.terisi)"
            />
          </template>
          <template v-else>
            {{ r.jumlah }} peserta
            <span class="block text-teks-lembut">{{ requestTypeLabels[r.jenis] }}</span>
          </template>
        </td>
        <td :class="[cell, 'tabular-nums']">
          <template v-if="r.periodeMulai">
            {{ formatDate(r.periodeMulai) }}
            <span
              v-if="r.periodeSelesai"
              class="block text-teks-lembut"
            >sampai {{ formatDate(r.periodeSelesai) }}</span>
          </template>
          <span
            v-else
            class="text-teks-lembut"
          >Belum diisi</span>
        </td>
        <td :class="cell">
          <StatusChip :value="r.status" />
          <span class="mt-1 block text-teks-lembut"><span :class="{ 'font-medium text-warn': situation(r).warn }">{{ situation(r).text }}</span><template v-if="situation(r).more">, {{ situation(r).more }}</template></span>
        </td>
        <td :class="[cell, 'text-right']">
          <RouterLink
            v-if="nextAction(r)"
            :to="detail(r)"
            :class="buttonClasses('secondary', { compact: true })"
            :aria-label="actionLabel(r)"
          >
            {{ nextAction(r) }}
          </RouterLink>
        </td>
      </tr>
    </tbody>
  </table>
</template>
