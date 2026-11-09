<script setup>
import { useRouter } from 'vue-router';
import StatusChip from '../../components/StatusChip.vue';
import { formatDate, formatPeriod } from '../../lib/format';
import { openRow } from '../../lib/row-link';

// Baris Master Data: kartu di HP, tabel mulai 768px. Dipakai daftar biasa dan isi kelompok angkatan; di kelompok
// (`cohort`) tanggal masuk sudah ada di kepala kelompok, jadi kolom periode hanya menyebut tanggal selesai.
defineProps({
  items: { type: Array, required: true },
  offset: { type: Number, default: 0 },
  cohort: { type: Boolean, default: false },
});
const router = useRouter();

const place = (p) => [p.division.name, p.workshop?.name].filter(Boolean).join(', ');
const docProgress = (p) => {
  const verified = p.documents.filter((x) => x.status === 'terverifikasi').length;
  const waiting = p.documents.filter((x) => x.status === 'diunggah').length;
  if (!p.documents.length) return 'Belum mengunggah dokumen';
  return `${verified} terverifikasi${waiting ? `, ${waiting} menunggu verifikasi` : ''}`;
};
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
        <span class="text-sm text-teks-lembut">{{ p.school.name }}</span>
        <span class="text-sm text-teks-lembut">{{ place(p) }}<template v-if="!cohort">, {{ formatPeriod(p.tanggalMasuk, p.tanggalSelesai) }}</template></span>
        <span class="text-sm text-teks">{{ docProgress(p) }}</span>
      </RouterLink>
    </li>
  </ul>
  <div class="hidden overflow-x-auto md:block">
    <table class="w-full min-w-[56rem] text-left text-sm">
      <thead class="bg-permukaan-2 text-teks-lembut">
        <tr>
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
            Status
          </th>
          <th
            scope="col"
            class="sticky left-0 bg-permukaan-2 px-3 py-2 font-medium"
          >
            Nama
          </th>
          <th
            scope="col"
            class="px-3 py-2 font-medium"
          >
            Sekolah
          </th>
          <th
            scope="col"
            class="px-3 py-2 font-medium"
          >
            {{ cohort ? 'Penempatan' : 'Penempatan dan periode' }}
          </th>
          <th
            scope="col"
            class="px-3 py-2 font-medium"
          >
            Dokumen
          </th>
        </tr>
      </thead>
      <tbody class="divide-y divide-garis">
        <tr
          v-for="(p, i) in items"
          :key="p.id"
          class="cursor-pointer align-top hover:bg-permukaan-2"
          @click="openRow($event, () => router.push({ name: 'peserta-detail', params: { id: p.id } }))"
        >
          <td class="px-3 py-2 text-right tabular-nums text-teks-lembut">
            {{ offset + i + 1 }}
          </td>
          <td class="px-3 py-2">
            <StatusChip :value="p.status" />
          </td>
          <td class="sticky left-0 bg-permukaan px-3 py-2">
            <RouterLink
              :to="{ name: 'peserta-detail', params: { id: p.id } }"
              class="font-medium text-tautan underline-offset-2 hover:underline"
            >
              {{ p.nama }}
            </RouterLink>
            <span class="block font-mono text-xs text-teks-lembut">{{ p.kodePeserta }}</span>
          </td>
          <td class="px-3 py-2 text-teks">
            {{ p.school.name }}
            <span class="block text-teks-lembut">{{ p.major?.name ?? 'Jurusan belum diisi' }}</span>
          </td>
          <td class="px-3 py-2 text-teks">
            {{ place(p) }}
            <span class="block tabular-nums text-teks-lembut">{{ cohort ? `Selesai ${formatDate(p.tanggalSelesai)}` : formatPeriod(p.tanggalMasuk, p.tanggalSelesai) }}</span>
          </td>
          <td class="px-3 py-2 text-teks">
            {{ docProgress(p) }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
