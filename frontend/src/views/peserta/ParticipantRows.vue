<script setup>
import ArrowDown from '@carbon/icons/es/arrow--down/16';
import ArrowUp from '@carbon/icons/es/arrow--up/16';
import ArrowsVertical from '@carbon/icons/es/arrows--vertical/16';
import { useRouter } from 'vue-router';
import AppIcon from '../../components/AppIcon';
import { formatDate } from '../../lib/format';
import { openRow } from '../../lib/row-link';

// PKL Berjalan hanya memuat info inti (permintaan pengguna 2026-12-29, menggantikan 11 kolom sheet klien): No, Nama,
// Asal sekolah, Divisi (area workshop di bawahnya), Mulai, dan Selesai. Keterangan,
// sertifikat, jurusan, dan PIC dibaca di laci detail; Excel tetap membawa semua kolom sheet. Kartu di HP, tabel mulai
// 768px. Nama, Selesai, dan Mulai bisa diurutkan; `sort` memakai nama field API, minus untuk urutan turun.
const props = defineProps({
  items: { type: Array, required: true },
  offset: { type: Number, default: 0 },
  sort: { type: String, default: 'tanggalMasuk' },
});
const emit = defineEmits(['sort']);
const router = useRouter();

const waiting = (p) => p.documents.filter((x) => x.status === 'diunggah').length;
const direction = (field) => (props.sort === field ? 'ascending' : props.sort === `-${field}` ? 'descending' : 'none');
const toggle = (field) => emit('sort', props.sort === field ? `-${field}` : field);
const icon = (field) => ({ ascending: ArrowUp, descending: ArrowDown, none: ArrowsVertical })[direction(field)];
const sortHeaderClass = 'border-b border-garis border-b-garis-kuat bg-permukaan-2 p-0 font-medium whitespace-nowrap';
const headerClass = 'border-b border-garis border-b-garis-kuat bg-permukaan-2 px-3 py-2 font-medium';
const sortClass = 'inline-flex min-h-10 items-center gap-1.5 px-3 py-2 text-left font-medium hover:text-teks';
const cell = 'border-b border-garis px-3 py-2 align-top group-hover:bg-permukaan-2';
</script>

<template>
  <ul class="divide-y divide-garis md:hidden">
    <li
      v-for="(p, i) in items"
      :key="p.id"
    >
      <RouterLink
        :to="{ name: 'peserta-detail', params: { id: p.id } }"
        class="relative flex flex-col gap-1 py-4 pr-4 pl-12 hover:bg-permukaan-2"
      >
        <span
          class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar"
          aria-hidden="true"
        >{{ offset + i + 1 }}</span>
        <span class="font-medium text-tautan">{{ p.nama }}</span>
        <span class="font-mono text-sm text-teks-lembut whitespace-nowrap">{{ p.kodePeserta }}</span>
        <span class="text-sm text-teks">{{ p.school.name }}</span>
        <span class="text-sm text-teks-lembut">{{ [p.division.name, p.workshop?.name].filter(Boolean).join(', ') }}</span>
        <span class="text-sm tabular-nums text-teks-lembut">{{ formatDate(p.tanggalMasuk) }} sampai {{ formatDate(p.tanggalSelesai) }}</span>
        <span
          v-if="waiting(p)"
          class="text-sm font-medium text-warn"
        >{{ waiting(p) }} dokumen menunggu verifikasi</span>
      </RouterLink>
    </li>
  </ul>
  <div class="relative hidden md:block">
    <table class="w-full table-fixed border-separate border-spacing-0 text-left text-sm">
      <thead class="text-teks-lembut">
        <tr>
          <th
            scope="col"
            :class="[headerClass, 'w-14 text-right']"
          >
            No
          </th>
          <th
            scope="col"
            :aria-sort="direction('nama')"
            :class="[sortHeaderClass, 'w-[24%] lg:w-[28%]']"
          >
            <button
              type="button"
              :class="sortClass"
              @click="toggle('nama')"
            >
              Nama
              <AppIcon
                :icon="icon('nama')"
                :class="direction('nama') === 'none' ? 'text-teks-samar' : 'text-tautan'"
              />
              <span class="sr-only">, urutkan</span>
            </button>
          </th>
          <th
            scope="col"
            :class="headerClass"
          >
            Asal sekolah
          </th>
          <th
            scope="col"
            :class="headerClass"
          >
            Divisi
          </th>
          <th
            scope="col"
            :aria-sort="direction('tanggalMasuk')"
            :class="[sortHeaderClass, 'w-32 lg:w-36']"
          >
            <button
              type="button"
              :class="sortClass"
              @click="toggle('tanggalMasuk')"
            >
              Mulai
              <AppIcon
                :icon="icon('tanggalMasuk')"
                :class="direction('tanggalMasuk') === 'none' ? 'text-teks-samar' : 'text-tautan'"
              />
              <span class="sr-only">, urutkan</span>
            </button>
          </th>
          <th
            scope="col"
            :aria-sort="direction('tanggalSelesai')"
            :class="[sortHeaderClass, 'w-32 lg:w-36']"
          >
            <button
              type="button"
              :class="sortClass"
              @click="toggle('tanggalSelesai')"
            >
              Selesai
              <AppIcon
                :icon="icon('tanggalSelesai')"
                :class="direction('tanggalSelesai') === 'none' ? 'text-teks-samar' : 'text-tautan'"
              />
              <span class="sr-only">, urutkan</span>
            </button>
          </th>
        </tr>
      </thead>
      <!-- Mulai 1024px teks panjang dipotong dengan tooltip; di tablet kolomnya sempit, jadi teksnya dibiarkan turun baris. -->
      <tbody>
        <tr
          v-for="(p, i) in items"
          :key="p.id"
          class="group cursor-pointer"
          @click="openRow($event, () => router.push({ name: 'peserta-detail', params: { id: p.id } }))"
        >
          <td :class="[cell, 'text-right tabular-nums text-teks-lembut']">
            {{ offset + i + 1 }}
          </td>
          <td :class="cell">
            <RouterLink
              :to="{ name: 'peserta-detail', params: { id: p.id } }"
              :title="p.nama"
              class="block truncate font-medium text-tautan underline-offset-2 hover:underline"
            >
              {{ p.nama }}
            </RouterLink>
            <span class="flex items-center gap-2 text-xs">
              <span class="font-mono whitespace-nowrap text-teks-lembut">{{ p.kodePeserta }}</span>
              <span
                v-if="waiting(p)"
                class="truncate font-medium text-warn"
              >{{ waiting(p) }} dokumen menunggu</span>
            </span>
          </td>
          <td :class="cell">
            <span
              class="block text-teks lg:truncate"
              :title="p.school.name"
            >{{ p.school.name }}</span>
          </td>
          <td :class="cell">
            <span
              class="block text-teks lg:truncate"
              :title="p.division.name"
            >{{ p.division.name }}</span>
            <span
              class="block text-xs text-teks-lembut lg:truncate"
              :title="p.workshop?.name"
            >{{ p.workshop?.name ?? 'Semua workshop' }}</span>
          </td>
          <td :class="[cell, 'whitespace-nowrap tabular-nums text-teks']">
            {{ formatDate(p.tanggalMasuk) }}
          </td>
          <td :class="[cell, 'whitespace-nowrap tabular-nums text-teks']">
            {{ formatDate(p.tanggalSelesai) }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
