<script setup>
import { computed } from 'vue';
import ArrowDown from '@carbon/icons/es/arrow--down/16';
import ArrowUp from '@carbon/icons/es/arrow--up/16';
import ArrowsVertical from '@carbon/icons/es/arrows--vertical/16';
import { useRouter } from 'vue-router';
import AppIcon from '../../components/AppIcon';
import { openRow } from '../../lib/row-link';
import { kategoriOf } from './data-diri-kategori';

// Satu tab Data Diri PKL (permintaan pengguna 2026-12-29, menggantikan tabel lebar dua baris judul): No, Nama, Asal
// sekolah (divisi di bawahnya), lalu kolom kategorinya. Tidak ada teks yang dipotong: yang panjang turun baris, dan data
// yang tidak muat (periode, area workshop, email, alamat, kontak wali) dibaca di laci detail. NIK dan rekening sudah
// tersamar dari server; nilai lengkapnya di laci dan unduhan Excel. Kartu di HP, tabel mulai 768px.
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
// Naik, turun, lalu kembali ke urutan bawaan (tanggal mulai), karena kolom tanggalnya tidak ada di tabel ini.
const toggleNama = () => emit('sort', { nama: '-nama', '-nama': 'tanggalMasuk' }[props.sort] ?? 'nama');
const icon = (field) => ({ ascending: ArrowUp, descending: ArrowDown, none: ArrowsVertical })[direction(field)];

const headerClass = 'border-b border-garis border-b-garis-kuat bg-permukaan-2 font-medium align-bottom';
const cell = 'border-b border-garis px-2 py-2 lg:px-3 align-top group-hover:bg-permukaan-2';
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
        <span class="text-sm text-teks-lembut">{{ p.division.name }}</span>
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
            :class="[headerClass, 'w-12 px-2 py-2.5 text-right lg:w-14 lg:px-3']"
          >
            No
          </th>
          <th
            scope="col"
            :aria-sort="direction('nama')"
            :class="headerClass"
          >
            <button
              type="button"
              class="inline-flex min-h-10 items-center gap-1.5 px-2 py-2 text-left font-medium hover:text-teks lg:px-3"
              @click="toggleNama"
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
            v-for="label in ['Asal sekolah', ...group.columns.map((c) => c.label)]"
            :key="label"
            scope="col"
            :class="[headerClass, 'px-2 py-2.5 lg:px-3']"
          >
            {{ label }}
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
          <td :class="cell">
            <RouterLink
              :to="detail(p)"
              class="block font-medium text-tautan underline-offset-2 hover:underline"
            >
              {{ p.nama }}
            </RouterLink>
            <span class="block whitespace-nowrap font-mono text-xs text-teks-lembut">{{ p.kodePeserta }}</span>
          </td>
          <td :class="cell">
            <span class="block text-teks">{{ p.school.name }}</span>
            <span class="block text-xs text-teks-lembut">{{ p.division.name }}</span>
          </td>
          <td
            v-for="c in group.columns"
            :key="c.label"
            :class="[cell, c.num && 'whitespace-nowrap tabular-nums', c.cls?.(p) ?? 'text-teks']"
          >
            {{ c.value(p) }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
