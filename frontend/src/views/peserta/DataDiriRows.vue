<script setup>
import { computed } from 'vue';
import ArrowDown from '@carbon/icons/es/arrow--down/16';
import ArrowUp from '@carbon/icons/es/arrow--up/16';
import ArrowsVertical from '@carbon/icons/es/arrows--vertical/16';
import { useRouter } from 'vue-router';
import AppIcon from '../../components/AppIcon';
import { formatDate } from '../../lib/format';
import { openRow } from '../../lib/row-link';
import { kategoriOf } from './data-diri-kategori';

// Satu tab Data Diri PKL (permintaan klien 2026-11-10): kolom dasar Identitas dan tempat PKL (Asal sekolah, Mulai, Selesai,
// Area workshop, Divisi), lalu kolom kategori yang dipilih. NIK dan rekening sudah tersamar dari server; nilai lengkapnya
// di detail peserta (Tampilkan) dan unduhan Excel. Kartu di HP, tabel mulai 768px dengan kolom nama tetap terlihat.
const props = defineProps({
  items: { type: Array, required: true },
  offset: { type: Number, default: 0 },
  sort: { type: String, default: 'tanggalMasuk' },
  kategori: { type: String, default: '' },
});
const emit = defineEmits(['sort']);
const router = useRouter();
const detail = (p) => ({ name: 'peserta-data-diri-detail', params: { id: p.id } });
const group = computed(() => kategoriOf(props.kategori));

const direction = (field) => (props.sort === field ? 'ascending' : props.sort === `-${field}` ? 'descending' : 'none');
const toggle = (field) => emit('sort', props.sort === field ? `-${field}` : field);
const icon = (field) => ({ ascending: ArrowUp, descending: ArrowDown, none: ArrowsVertical })[direction(field)];

const base = [
  { key: 'sekolah', label: 'Asal sekolah' },
  { key: 'tanggalMasuk', label: 'Mulai', sortable: true },
  { key: 'tanggalSelesai', label: 'Selesai', sortable: true },
  { key: 'area', label: 'Area workshop' },
  { key: 'divisi', label: 'Divisi' },
];
const headerClass = 'bg-permukaan-2 px-3 py-2 font-medium';
const cell = 'border-b border-garis px-3 py-2 text-teks group-hover:bg-permukaan-2';
const columnClass = (c, p) => [cell, c.nowrap && 'whitespace-nowrap', c.num && 'tabular-nums', c.wide && 'min-w-[12rem]', c.cls?.(p)];
</script>

<template>
  <ul class="divide-y divide-garis md:hidden">
    <li
      v-for="(p, i) in items"
      :key="p.id"
    >
      <RouterLink
        :to="detail(p)"
        class="relative flex flex-col gap-1 py-4 pr-4 pl-12 hover:bg-permukaan-2"
      >
        <span
          class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar"
          aria-hidden="true"
        >{{ offset + i + 1 }}</span>
        <span class="font-medium text-tautan">{{ p.nama }}</span>
        <span class="text-sm text-teks">{{ p.school.name }}</span>
        <span class="text-sm tabular-nums text-teks-lembut">{{ formatDate(p.tanggalMasuk) }} sampai {{ formatDate(p.tanggalSelesai) }}</span>
        <span class="text-sm text-teks-lembut">{{ [p.workshop?.name, p.division.name].filter(Boolean).join(', ') }}</span>
        <dl class="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
          <template
            v-for="c in group.columns"
            :key="c.label"
          >
            <dt class="text-teks-lembut">
              {{ c.label }}
            </dt>
            <dd
              class="min-w-0 break-words"
              :class="[c.num && 'tabular-nums', c.cls?.(p) ?? 'text-teks']"
            >
              {{ c.value(p) }}
            </dd>
          </template>
        </dl>
      </RouterLink>
    </li>
  </ul>
  <div class="hidden overflow-x-auto md:block">
    <table class="w-full min-w-[72rem] border-separate border-spacing-0 text-left text-sm">
      <thead class="text-teks-lembut">
        <tr>
          <th
            scope="col"
            rowspan="2"
            :class="[headerClass, 'w-12 border-b border-garis text-right align-bottom']"
          >
            No
          </th>
          <th
            scope="col"
            rowspan="2"
            :aria-sort="direction('nama')"
            :class="[headerClass, 'sticky left-0 z-10 border-r border-b border-garis p-0 align-bottom']"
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
            scope="colgroup"
            :colspan="base.length"
            :class="[headerClass, 'border-b border-garis font-semibold text-teks']"
          >
            Identitas dan tempat PKL
          </th>
          <th
            scope="colgroup"
            :colspan="group.columns.length"
            :class="[headerClass, 'border-b border-l border-garis font-semibold text-teks']"
          >
            {{ group.label }}
          </th>
        </tr>
        <tr>
          <template
            v-for="c in base"
            :key="c.key"
          >
            <th
              v-if="c.sortable"
              scope="col"
              :aria-sort="direction(c.key)"
              :class="[headerClass, 'border-b border-garis p-0']"
            >
              <button
                type="button"
                class="inline-flex min-h-10 w-full items-center gap-1.5 px-3 py-2 text-left font-medium hover:text-teks"
                @click="toggle(c.key)"
              >
                {{ c.label }}
                <AppIcon
                  :icon="icon(c.key)"
                  :class="direction(c.key) === 'none' ? 'text-teks-samar' : 'text-tautan'"
                />
                <span class="sr-only">, urutkan</span>
              </button>
            </th>
            <th
              v-else
              scope="col"
              :class="[headerClass, 'border-b border-garis']"
            >
              {{ c.label }}
            </th>
          </template>
          <th
            v-for="(c, j) in group.columns"
            :key="c.label"
            scope="col"
            :class="[headerClass, 'border-b border-garis', j === 0 && 'border-l']"
          >
            {{ c.label }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(p, i) in items"
          :key="p.id"
          class="group cursor-pointer align-top"
          @click="openRow($event, () => router.push(detail(p)))"
        >
          <td :class="[cell, 'text-right tabular-nums text-teks-lembut']">
            {{ offset + i + 1 }}
          </td>
          <td class="sticky left-0 z-10 min-w-[13rem] border-r border-b border-garis bg-permukaan px-3 py-2 group-hover:bg-permukaan-2">
            <RouterLink
              :to="detail(p)"
              class="font-medium text-tautan underline-offset-2 hover:underline"
            >
              {{ p.nama }}
            </RouterLink>
            <span class="block font-mono text-xs text-teks-lembut">{{ p.kodePeserta }}</span>
          </td>
          <td :class="[cell, 'min-w-[12rem]']">
            {{ p.school.name }}
          </td>
          <td :class="[cell, 'whitespace-nowrap tabular-nums']">
            {{ formatDate(p.tanggalMasuk) }}
          </td>
          <td :class="[cell, 'whitespace-nowrap tabular-nums']">
            {{ formatDate(p.tanggalSelesai) }}
          </td>
          <td :class="cell">
            {{ p.workshop?.name ?? '–' }}
          </td>
          <td :class="cell">
            {{ p.division.name }}
          </td>
          <td
            v-for="(c, j) in group.columns"
            :key="c.label"
            :class="[columnClass(c, p), j === 0 && 'border-l']"
          >
            {{ c.value(p) }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
