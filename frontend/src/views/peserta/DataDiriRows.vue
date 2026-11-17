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

// Satu tab Data Diri PKL (permintaan klien 2026-11-10): setiap kategori DIAWALI data diri dan tempat PKL seperti sheet
// klien (No, Nama, Asal sekolah, Mulai, Selesai, Area workshop, Divisi), lalu kolom kategorinya. Dua baris judul seperti
// sheet: kelompok "Identitas dan tempat PKL" dan nama kategori (judul kolomnya disorot warna merek tipis). Sel sebaris,
// teks panjang dipotong dengan tooltip supaya tinggi baris tetap. NIK dan rekening sudah tersamar dari server; nilai lengkapnya
// di detail peserta (Tampilkan) dan unduhan Excel. Kartu di HP, tabel mulai 768px dengan kolom nama tetap terlihat.
const props = defineProps({
  items: { type: Array, required: true },
  offset: { type: Number, default: 0 },
  sort: { type: String, default: 'tanggalMasuk' },
  kategori: { type: String, default: '' },
});
const emit = defineEmits(['sort']);
const router = useRouter();
// Detail dibuka langsung di bagian Data diri dan rekening, tempat HRD melengkapi isian yang kosong (Ubah data diri).
const detail = (p) => ({ name: 'peserta-data-diri-detail', params: { id: p.id }, query: { bagian: 'data-diri' } });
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
const headerClass = 'whitespace-nowrap border-b border-garis px-3 py-2 font-medium';
// Sel kepala yang berbatasan dengan isi tabel memakai garis-kuat (2026-11-17), supaya kepala terbaca terpisah di mode gelap.
const headerEdge = 'border-b-garis-kuat';
const cell = 'whitespace-nowrap border-b border-garis px-3 py-2 text-teks group-hover:bg-permukaan-2';
const clip = 'block truncate';
const columnClass = (c, p) => [cell, c.num && 'tabular-nums', c.cls?.(p)];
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
  <div class="relative hidden overflow-x-auto md:block">
    <table class="w-full border-separate border-spacing-0 text-left text-sm">
      <thead class="text-teks-lembut">
        <tr>
          <th
            scope="col"
            rowspan="2"
            :class="[headerClass, headerEdge, 'w-12 bg-permukaan-2 text-right align-bottom']"
          >
            No
          </th>
          <th
            scope="col"
            rowspan="2"
            :aria-sort="direction('nama')"
            :class="[headerClass, headerEdge, 'sticky left-0 z-10 border-r bg-permukaan-2 p-0 align-bottom']"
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
            :class="[headerClass, 'bg-permukaan-2 font-semibold text-teks']"
          >
            Identitas dan tempat PKL
          </th>
          <th
            scope="colgroup"
            :colspan="group.columns.length"
            :class="[headerClass, 'border-l bg-primer-lembut font-semibold text-tautan']"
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
              :class="[headerClass, headerEdge, 'bg-permukaan-2 p-0']"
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
              :class="[headerClass, headerEdge, 'bg-permukaan-2']"
            >
              {{ c.label }}
            </th>
          </template>
          <th
            v-for="(c, j) in group.columns"
            :key="c.label"
            scope="col"
            :class="[headerClass, headerEdge, 'bg-primer-lembut text-tautan', j === 0 && 'border-l']"
          >
            {{ c.label }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(p, i) in items"
          :key="p.id"
          class="group cursor-pointer"
          @click="openRow($event, () => router.push(detail(p)))"
        >
          <td :class="[cell, 'text-right tabular-nums text-teks-lembut']">
            {{ offset + i + 1 }}
          </td>
          <td class="sticky left-0 z-10 w-[15rem] max-w-[15rem] border-r border-b border-garis bg-permukaan px-3 py-2 group-hover:bg-permukaan-2">
            <RouterLink
              :to="detail(p)"
              :title="p.nama"
              class="block truncate font-medium text-tautan underline-offset-2 hover:underline"
            >
              {{ p.nama }}
            </RouterLink>
            <span class="block whitespace-nowrap font-mono text-xs text-teks-lembut">{{ p.kodePeserta }}</span>
          </td>
          <td :class="cell">
            <span
              :class="[clip, 'max-w-[14rem]']"
              :title="p.school.name"
            >{{ p.school.name }}</span>
          </td>
          <td :class="[cell, 'tabular-nums']">
            {{ formatDate(p.tanggalMasuk) }}
          </td>
          <td :class="[cell, 'tabular-nums']">
            {{ formatDate(p.tanggalSelesai) }}
          </td>
          <td :class="cell">
            <span
              :class="[clip, 'max-w-[11rem]']"
              :title="p.workshop?.name"
            >{{ p.workshop?.name ?? '–' }}</span>
          </td>
          <td :class="cell">
            <span
              :class="[clip, 'max-w-[12rem]']"
              :title="p.division.name"
            >{{ p.division.name }}</span>
          </td>
          <td
            v-for="(c, j) in group.columns"
            :key="c.label"
            :class="[columnClass(c, p), j === 0 && 'border-l']"
          >
            <span
              :class="[clip, c.wide ? 'max-w-[16rem]' : 'max-w-[12rem]']"
              :title="c.value(p)"
            >{{ c.value(p) }}</span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
