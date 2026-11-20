<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import StatusChip from '../../components/StatusChip.vue';
import { formatDate } from '../../lib/format';
import { openRow } from '../../lib/row-link';

// Baris Penilaian: kartu di HP, tabel mulai 768px. Dipakai daftar biasa dan isi kelompok divisi. Dengan `selectable`
// (fungsi baris → boolean) muncul kotak centang untuk verifikasi massal; pilihan dipegang induk lewat v-model:selected.
const props = defineProps({
  items: { type: Array, required: true },
  offset: { type: Number, default: 0 },
  selectable: { type: Function, default: null },
});
const selected = defineModel('selected', { type: Array, default: () => [] });
const router = useRouter();
const selectableRows = computed(() => (props.selectable ? props.items.filter(props.selectable) : []));
const allChecked = computed(() => selectableRows.value.length > 0 && selected.value.length === selectableRows.value.length);
function toggleAll(checked) {
  selected.value = checked ? selectableRows.value.map((p) => p.id) : [];
}
const unitName = (u) => [u.division.name, u.workshop?.name].filter(Boolean).join(', ');
// Kolom ini menyebut divisi penilai. Peserta rolling dinilai divisi yang paling lama ia ikuti (2026-11-20); bila itu
// bukan penempatannya sekarang, penempatan sekarang disebut di bawahnya.
const place = (p) => unitName(p);
const nowAt = (p) => (p.penempatanSekarang ? `Rolling, sekarang di ${unitName(p.penempatanSekarang)}` : '');
</script>

<template>
  <ul class="divide-y divide-garis md:hidden">
    <li
      v-for="(p, i) in items"
      :key="p.id"
      class="flex"
    >
      <label
        v-if="selectable && selectable(p)"
        class="flex w-12 shrink-0 cursor-pointer justify-center pt-4"
      >
        <input
          v-model="selected"
          type="checkbox"
          :value="p.id"
          class="size-5 rounded-sm accent-tautan"
          :aria-label="`Pilih ${p.nama}`"
        >
      </label>
      <span
        v-else-if="selectable"
        class="w-12 shrink-0"
      />
      <RouterLink
        :to="{ name: 'penilaian-detail', params: { participantId: p.id } }"
        class="relative flex min-w-0 flex-1 flex-col gap-1 py-4 pr-4 hover:bg-permukaan-2"
        :class="selectable ? 'pl-8' : 'pl-12'"
      >
        <span
          class="absolute top-4 text-sm tabular-nums text-teks-samar"
          :class="selectable ? 'left-0' : 'left-4'"
          aria-hidden="true"
        >{{ offset + i + 1 }}</span>
        <span class="flex items-center justify-between gap-3">
          <StatusChip :value="p.statusPenilaian" />
          <span class="text-sm tabular-nums text-teks-lembut">{{ p.evaluation ? `Nilai ${p.evaluation.nilaiAkhir}` : '' }}</span>
        </span>
        <span class="font-medium text-tautan">{{ p.nama }}</span>
        <span class="text-sm text-teks-lembut">{{ p.school.name }}</span>
        <span class="text-sm text-teks-lembut">{{ place(p) }}, selesai {{ formatDate(p.tanggalSelesai) }}</span>
        <span
          v-if="nowAt(p)"
          class="text-sm text-teks-lembut"
        >{{ nowAt(p) }}</span>
      </RouterLink>
    </li>
  </ul>
  <div class="hidden overflow-x-auto md:block">
    <table class="w-full text-left text-sm">
      <thead class="bg-permukaan-2 text-teks-lembut">
        <tr>
          <th
            v-if="selectable"
            scope="col"
            class="w-12 px-3 py-2"
          >
            <input
              v-if="selectableRows.length"
              type="checkbox"
              class="size-4 rounded-sm accent-tautan"
              :checked="allChecked"
              :indeterminate="selected.length > 0 && !allChecked"
              aria-label="Pilih semua nilai yang siap diverifikasi di halaman ini"
              @change="toggleAll($event.target.checked)"
            >
            <span
              v-else
              class="sr-only"
            >Pilih</span>
          </th>
          <th
            scope="col"
            class="w-12 px-3 py-2 text-right font-medium"
          >
            No
          </th>
          <th
            scope="col"
            class="px-3 py-2 font-medium"
          >
            Peserta
          </th>
          <th
            scope="col"
            class="px-3 py-2 font-medium"
          >
            Asal sekolah
          </th>
          <th
            scope="col"
            class="px-3 py-2 font-medium"
          >
            Divisi penilai
          </th>
          <th
            scope="col"
            class="px-3 py-2 font-medium"
          >
            Selesai
          </th>
          <th
            scope="col"
            class="px-3 py-2 font-medium"
          >
            Status
          </th>
          <th
            scope="col"
            class="px-3 py-2 text-right font-medium"
          >
            Nilai akhir
          </th>
        </tr>
      </thead>
      <tbody class="divide-y divide-garis">
        <tr
          v-for="(p, i) in items"
          :key="p.id"
          class="cursor-pointer align-top"
          :class="selected.includes(p.id) ? 'bg-primer-lembut' : 'hover:bg-permukaan-2'"
          @click="openRow($event, () => router.push({ name: 'penilaian-detail', params: { participantId: p.id } }))"
        >
          <td
            v-if="selectable"
            class="px-3 py-2"
          >
            <input
              v-if="selectable(p)"
              v-model="selected"
              type="checkbox"
              :value="p.id"
              class="size-4 rounded-sm accent-tautan"
              :aria-label="`Pilih ${p.nama}`"
            >
          </td>
          <td class="px-3 py-2 text-right tabular-nums text-teks-lembut">
            {{ offset + i + 1 }}
          </td>
          <td class="px-3 py-2">
            <RouterLink
              :to="{ name: 'penilaian-detail', params: { participantId: p.id } }"
              class="font-medium text-tautan underline-offset-2 hover:underline"
            >
              {{ p.nama }}
            </RouterLink>
            <span class="block font-mono text-teks-lembut whitespace-nowrap">{{ p.kodePeserta }}</span>
          </td>
          <td class="px-3 py-2 text-teks">
            {{ p.school.name }}
          </td>
          <td class="px-3 py-2 text-teks">
            {{ place(p) }}
            <span
              v-if="nowAt(p)"
              class="block text-teks-lembut"
            >{{ nowAt(p) }}</span>
          </td>
          <td class="whitespace-nowrap px-3 py-2 tabular-nums text-teks">
            {{ formatDate(p.tanggalSelesai) }}
          </td>
          <td class="px-3 py-2">
            <StatusChip :value="p.statusPenilaian" />
          </td>
          <td class="px-3 py-2 text-right font-semibold tabular-nums text-teks">
            {{ p.evaluation?.nilaiAkhir ?? '–' }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
