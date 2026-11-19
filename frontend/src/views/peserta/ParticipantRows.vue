<script setup>
import ArrowDown from '@carbon/icons/es/arrow--down/16';
import ArrowUp from '@carbon/icons/es/arrow--up/16';
import ArrowsVertical from '@carbon/icons/es/arrows--vertical/16';
import { useRouter } from 'vue-router';
import AppIcon from '../../components/AppIcon';
import { formatDate } from '../../lib/format';
import { statusLabel } from '../../lib/status';
import { openRow } from '../../lib/row-link';

// PKL Berjalan dengan kolom dan urutan tab "PKL Berjalan 2026 (new)" di sheet klien (koreksi klien 2026-11-11): No, Nama,
// Asal sekolah, Mulai magang, Selesai magang, Area workshop, Divisi, Keterangan, Sertifikat, Jurusan, PIC. Tanpa kolom
// Status karena sheet tidak memilikinya; status tetap bisa disaring lewat tab di atas tabel. Sertifikat = status penilaian
// akhir. Kartu di HP, tabel mulai 768px dengan kolom nama tetap terlihat saat digulir ke samping.
// Nama, Mulai, dan Selesai bisa diurutkan; `sort` memakai nama field API, minus untuk urutan turun.
const props = defineProps({
  items: { type: Array, required: true },
  offset: { type: Number, default: 0 },
  sort: { type: String, default: 'tanggalMasuk' },
});
const emit = defineEmits(['sort']);
const router = useRouter();

const sertifikat = (p) => statusLabel(p.statusSertifikat ?? 'belum_dinilai');
const waiting = (p) => p.documents.filter((x) => x.status === 'diunggah').length;
const direction = (field) => (props.sort === field ? 'ascending' : props.sort === `-${field}` ? 'descending' : 'none');
const toggle = (field) => emit('sort', props.sort === field ? `-${field}` : field);
const icon = (field) => ({ ascending: ArrowUp, descending: ArrowDown, none: ArrowsVertical })[direction(field)];
const headerClass = 'bg-permukaan-2 px-3 py-2 font-medium whitespace-nowrap';
const cell = 'whitespace-nowrap border-b border-garis px-3 py-2 text-teks group-hover:bg-permukaan-2';
const clip = 'block truncate';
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
        <span class="text-sm tabular-nums text-teks-lembut">{{ formatDate(p.tanggalMasuk) }} sampai {{ formatDate(p.tanggalSelesai) }}</span>
        <span class="text-sm text-teks-lembut">{{ [p.workshop?.name, p.division.name].filter(Boolean).join(', ') }}</span>
        <span
          v-if="p.keterangan"
          class="text-sm text-teks"
        >{{ p.keterangan }}</span>
        <span class="text-sm text-teks-lembut">Sertifikat: {{ sertifikat(p) }}</span>
        <span class="text-sm text-teks-lembut">{{ [p.major?.name, p.penanggungJawab && `PIC ${p.penanggungJawab}`].filter(Boolean).join(', ') }}</span>
        <span
          v-if="waiting(p)"
          class="text-sm font-medium text-warn"
        >{{ waiting(p) }} dokumen menunggu verifikasi</span>
      </RouterLink>
    </li>
  </ul>
  <div class="relative hidden overflow-x-auto md:block">
    <table class="w-full border-separate border-spacing-0 text-left text-sm">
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
            :class="[headerClass, 'border-b border-garis border-b-garis-kuat p-0 sticky left-0 z-10 border-r']"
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
            :class="[headerClass, 'border-b border-garis border-b-garis-kuat']"
          >
            Asal sekolah
          </th>
          <th
            scope="col"
            :aria-sort="direction('tanggalMasuk')"
            :class="[headerClass, 'border-b border-garis border-b-garis-kuat p-0']"
          >
            <button
              type="button"
              class="inline-flex min-h-10 w-full items-center gap-1.5 px-3 py-2 text-left font-medium hover:text-teks"
              @click="toggle('tanggalMasuk')"
            >
              Mulai magang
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
            :class="[headerClass, 'border-b border-garis border-b-garis-kuat p-0']"
          >
            <button
              type="button"
              class="inline-flex min-h-10 w-full items-center gap-1.5 px-3 py-2 text-left font-medium hover:text-teks"
              @click="toggle('tanggalSelesai')"
            >
              Selesai magang
              <AppIcon
                :icon="icon('tanggalSelesai')"
                :class="direction('tanggalSelesai') === 'none' ? 'text-teks-samar' : 'text-tautan'"
              />
              <span class="sr-only">, urutkan</span>
            </button>
          </th>
          <th
            scope="col"
            :class="[headerClass, 'border-b border-garis border-b-garis-kuat']"
          >
            Area workshop
          </th>
          <th
            scope="col"
            :class="[headerClass, 'border-b border-garis border-b-garis-kuat']"
          >
            Divisi
          </th>
          <th
            scope="col"
            :class="[headerClass, 'border-b border-garis border-b-garis-kuat']"
          >
            Keterangan
          </th>
          <th
            scope="col"
            :class="[headerClass, 'border-b border-garis border-b-garis-kuat']"
          >
            Sertifikat
          </th>
          <th
            scope="col"
            :class="[headerClass, 'border-b border-garis border-b-garis-kuat']"
          >
            Jurusan
          </th>
          <th
            scope="col"
            :class="[headerClass, 'border-b border-garis border-b-garis-kuat']"
          >
            PIC
          </th>
        </tr>
      </thead>
      <!-- Satu baris per peserta: semua sel sebaris dan teks panjang dipotong dengan tooltip berisi teks lengkap, supaya
           satu nama sekolah atau area yang panjang tidak menaikkan tinggi baris (panduan tabel data, 2026-11-10). -->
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
          <td class="sticky left-0 z-10 w-[15rem] max-w-[15rem] border-r border-b border-garis bg-permukaan px-3 py-2 group-hover:bg-permukaan-2">
            <RouterLink
              :to="{ name: 'peserta-detail', params: { id: p.id } }"
              :title="p.nama"
              class="block truncate font-medium text-tautan underline-offset-2 hover:underline"
            >
              {{ p.nama }}
            </RouterLink>
            <span class="flex items-center gap-2 whitespace-nowrap text-xs">
              <span class="font-mono text-teks-lembut whitespace-nowrap">{{ p.kodePeserta }}</span>
              <span
                v-if="waiting(p)"
                class="truncate font-medium text-warn"
              >{{ waiting(p) }} dokumen menunggu</span>
            </span>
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
          <td :class="cell">
            <span
              :class="[clip, 'max-w-[16rem]']"
              :title="p.keterangan ?? undefined"
            >{{ p.keterangan ?? '–' }}</span>
          </td>
          <td :class="cell">
            <span :class="p.statusSertifikat ? undefined : 'text-teks-lembut'">{{ sertifikat(p) }}</span>
          </td>
          <td :class="cell">
            <span
              :class="[clip, 'max-w-[12rem]']"
              :title="p.major?.name"
            >{{ p.major?.name ?? '–' }}</span>
          </td>
          <td :class="cell">
            <span
              :class="[clip, 'max-w-[10rem]']"
              :title="p.penanggungJawab ?? undefined"
            >{{ p.penanggungJawab ?? '–' }}</span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
