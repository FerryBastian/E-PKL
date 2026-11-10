<script setup>
import ArrowDown from '@carbon/icons/es/arrow--down/16';
import ArrowUp from '@carbon/icons/es/arrow--up/16';
import ArrowsVertical from '@carbon/icons/es/arrows--vertical/16';
import { useRouter } from 'vue-router';
import AppIcon from '../../components/AppIcon';
import StatusChip from '../../components/StatusChip.vue';
import { formatDate } from '../../lib/format';
import { openRow } from '../../lib/row-link';

// PKL Berjalan seperti tab PKL Berjalan di sheet klien (permintaan klien 2026-11-10): No, Nama, Asal sekolah, Mulai,
// Selesai, Area workshop, Divisi, Keterangan, Jurusan, PIC. Kartu di HP, tabel mulai 768px dengan kolom nama tetap
// terlihat saat digulir ke samping.
// Status tepat setelah nama supaya tetap terlihat di laptop tanpa menggulir ke samping.
// Nama, Mulai, dan Selesai bisa diurutkan; `sort` memakai nama field API, minus untuk urutan turun.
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
const headerClass = 'bg-permukaan-2 px-3 py-2 font-medium';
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
        <span class="flex items-center justify-between gap-3">
          <StatusChip :value="p.status" />
          <span class="font-mono text-sm text-teks-lembut">{{ p.kodePeserta }}</span>
        </span>
        <span class="font-medium text-tautan">{{ p.nama }}</span>
        <span class="text-sm text-teks">{{ p.school.name }}</span>
        <span class="text-sm tabular-nums text-teks-lembut">{{ formatDate(p.tanggalMasuk) }} sampai {{ formatDate(p.tanggalSelesai) }}</span>
        <span class="text-sm text-teks-lembut">{{ [p.workshop?.name, p.division.name].filter(Boolean).join(', ') }}</span>
        <span class="text-sm text-teks-lembut">{{ [p.major?.name, p.penanggungJawab && `PIC ${p.penanggungJawab}`].filter(Boolean).join(', ') }}</span>
        <span
          v-if="p.keterangan"
          class="text-sm text-teks"
        >{{ p.keterangan }}</span>
        <span
          v-if="waiting(p)"
          class="text-sm font-medium text-warn"
        >{{ waiting(p) }} dokumen menunggu verifikasi</span>
      </RouterLink>
    </li>
  </ul>
  <div class="hidden overflow-x-auto md:block">
    <table class="w-full min-w-[80rem] border-separate border-spacing-0 text-left text-sm">
      <thead class="text-teks-lembut">
        <tr>
          <th
            scope="col"
            :class="[headerClass, 'w-12 border-b border-garis text-right']"
          >
            No
          </th>
          <th
            scope="col"
            :aria-sort="direction('nama')"
            :class="[headerClass, 'border-b border-garis p-0 sticky left-0 z-10 border-r']"
          >
            <button
              type="button"
              class="inline-flex min-h-10 w-full items-center gap-1.5 px-3 py-2 text-left font-medium hover:text-teks"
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
            :class="[headerClass, 'border-b border-garis']"
          >
            Status
          </th>
          <th
            scope="col"
            :class="[headerClass, 'border-b border-garis']"
          >
            Asal sekolah
          </th>
          <th
            scope="col"
            :aria-sort="direction('tanggalMasuk')"
            :class="[headerClass, 'border-b border-garis p-0']"
          >
            <button
              type="button"
              class="inline-flex min-h-10 w-full items-center gap-1.5 px-3 py-2 text-left font-medium hover:text-teks"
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
            :class="[headerClass, 'border-b border-garis p-0']"
          >
            <button
              type="button"
              class="inline-flex min-h-10 w-full items-center gap-1.5 px-3 py-2 text-left font-medium hover:text-teks"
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
          <th
            scope="col"
            :class="[headerClass, 'border-b border-garis']"
          >
            Area workshop
          </th>
          <th
            scope="col"
            :class="[headerClass, 'border-b border-garis']"
          >
            Divisi
          </th>
          <th
            scope="col"
            :class="[headerClass, 'border-b border-garis']"
          >
            Keterangan
          </th>
          <th
            scope="col"
            :class="[headerClass, 'border-b border-garis']"
          >
            Jurusan
          </th>
          <th
            scope="col"
            :class="[headerClass, 'border-b border-garis']"
          >
            PIC
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(p, i) in items"
          :key="p.id"
          class="group cursor-pointer align-top"
          @click="openRow($event, () => router.push({ name: 'peserta-detail', params: { id: p.id } }))"
        >
          <td class="border-b border-garis px-3 py-2 text-right tabular-nums text-teks-lembut group-hover:bg-permukaan-2">
            {{ offset + i + 1 }}
          </td>
          <td class="sticky left-0 z-10 min-w-[13rem] border-r border-b border-garis bg-permukaan px-3 py-2 group-hover:bg-permukaan-2">
            <RouterLink
              :to="{ name: 'peserta-detail', params: { id: p.id } }"
              class="font-medium text-tautan underline-offset-2 hover:underline"
            >
              {{ p.nama }}
            </RouterLink>
            <span class="block font-mono text-xs text-teks-lembut">{{ p.kodePeserta }}</span>
            <span
              v-if="waiting(p)"
              class="block text-xs font-medium text-warn"
            >{{ waiting(p) }} dokumen menunggu verifikasi</span>
          </td>
          <td class="border-b border-garis px-3 py-2 group-hover:bg-permukaan-2">
            <StatusChip :value="p.status" />
          </td>
          <td class="min-w-[12rem] border-b border-garis px-3 py-2 text-teks group-hover:bg-permukaan-2">
            {{ p.school.name }}
          </td>
          <td class="whitespace-nowrap border-b border-garis px-3 py-2 tabular-nums text-teks group-hover:bg-permukaan-2">
            {{ formatDate(p.tanggalMasuk) }}
          </td>
          <td class="whitespace-nowrap border-b border-garis px-3 py-2 tabular-nums text-teks group-hover:bg-permukaan-2">
            {{ formatDate(p.tanggalSelesai) }}
          </td>
          <td class="border-b border-garis px-3 py-2 text-teks group-hover:bg-permukaan-2">
            {{ p.workshop?.name ?? '–' }}
          </td>
          <td class="border-b border-garis px-3 py-2 text-teks group-hover:bg-permukaan-2">
            {{ p.division.name }}
          </td>
          <td class="min-w-[14rem] max-w-[20rem] border-b border-garis px-3 py-2 text-teks group-hover:bg-permukaan-2">
            {{ p.keterangan ?? '–' }}
          </td>
          <td class="min-w-[10rem] border-b border-garis px-3 py-2 text-teks group-hover:bg-permukaan-2">
            {{ p.major?.name ?? '–' }}
          </td>
          <td class="border-b border-garis px-3 py-2 text-teks group-hover:bg-permukaan-2">
            {{ p.penanggungJawab ?? '–' }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
