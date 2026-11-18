<script setup>
import { computed, watch } from 'vue';
import ChevronRight from '@carbon/icons/es/chevron--right/20';
import AppIcon from '../../components/AppIcon';
import StatusChip from '../../components/StatusChip.vue';
import { formatDate, formatPeriod } from '../../lib/format';
import { openRow } from '../../lib/row-link';
import { requestTypeLabels } from '../../lib/status';

// Baris kuota Kebutuhan PKL untuk HRD/admin, di dalam kelompok divisi atau di tampilan Semua kuota. Klik baris (atau
// tombol chevron di ujungnya) memilih kuota dan deskripsinya tampil di panel samping (`RequestPanel`, pilihan pengguna
// 2026-11-16); klik lagi menutupnya. Nomor kuota tetap tautan ke modal Detail, jadi Sebelumnya/Berikutnya di modal tetap
// berjalan.
// Kelompok divisi mengirim `sections` (satu per workshop): satu tabel per divisi dengan workshop sebagai kolom pertama
// yang digabung untuk semua kuotanya, seperti spreadsheet (pilihan pengguna 2026-11-16 setelah kartu per workshop terasa
// berat). Setiap workshop satu `tbody` dengan `th scope="rowgroup"`. Di HP workshop menjadi judul di atas daftarnya.
const props = defineProps({
  items: { type: Array, default: () => [] },
  sections: { type: Array, default: null },
  offset: { type: Number, default: 0 },
  showDivision: { type: Boolean, default: true },
  selectedId: { type: Number, default: null },
});
const emit = defineEmits(['select', 'sync']);
const grouped = computed(() => Array.isArray(props.sections));
const blocks = computed(() => {
  let start = props.offset;
  return (props.sections ?? [{ key: 'semua', items: props.items }]).map((b) => {
    const block = { ...b, start };
    start += b.items.length;
    return block;
  });
});
const isSelected = (r) => r.id === props.selectedId;
const place = (r) => [props.showDivision ? r.division.name : null, r.workshop?.name].filter(Boolean).join(', ') || 'Semua workshop';
const select = (r) => emit('select', r);

// Setelah daftar dimuat ulang (mis. kuota disetujui di modal Detail), panel ikut memakai data terbaru.
watch(() => props.items.concat(...(props.sections ?? []).map((s) => s.items)), (rows) => {
  const fresh = rows.find((r) => r.id === props.selectedId);
  if (fresh) emit('sync', fresh);
});
</script>

<template>
  <div class="md:hidden">
    <section
      v-for="b in blocks"
      :key="b.key"
      :aria-label="grouped ? b.title : undefined"
    >
      <h4
        v-if="grouped"
        class="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-y border-garis bg-permukaan-2 px-4 py-2 text-sm font-normal"
        data-workshop
      >
        <span class="font-semibold text-teks">{{ b.title }}</span>{{ ' ' }}
        <span
          v-if="b.total != null"
          class="tabular-nums text-teks-lembut"
        >{{ b.total }} kebutuhan<template v-if="b.summary">: {{ b.summary }}</template></span>
      </h4>
      <ul class="divide-y divide-garis">
        <li
          v-for="(r, i) in b.items"
          :key="r.id"
          data-kuota
        >
          <button
            type="button"
            class="relative flex w-full flex-col gap-1 py-3.5 pr-12 pl-12 text-left font-normal"
            :class="isSelected(r) ? 'bg-primer-lembut' : 'hover:bg-permukaan-2'"
            :aria-expanded="isSelected(r) ? 'true' : 'false'"
            aria-haspopup="dialog"
            @click="select(r)"
          >
            <span
              class="absolute left-4 top-3.5 text-sm tabular-nums text-teks-samar"
              aria-hidden="true"
            >{{ b.start + i + 1 }}</span>
            <AppIcon
              :icon="ChevronRight"
              class="absolute right-4 top-1/2 -translate-y-1/2 text-teks-lembut"
            />
            <span class="flex flex-wrap items-center gap-x-3 gap-y-1">
              <StatusChip :value="r.status" />
              <span
                class="text-sm text-teks-lembut"
                :class="{ 'font-mono': r.nomor }"
              >{{ r.nomor || 'Belum bernomor' }}</span>
            </span>
            <span
              v-if="!grouped"
              class="font-medium text-teks"
            >{{ place(r) }}</span>
            <span class="text-sm text-teks-lembut">{{ r.jumlah }} peserta, {{ requestTypeLabels[r.jenis] }}<template v-if="r.periodeMulai">, {{ formatPeriod(r.periodeMulai, r.periodeSelesai) }}</template></span>
            <span
              v-if="r.pendaftaranDitutup"
              class="text-sm text-teks-lembut"
            >Pendaftaran ditutup</span>
          </button>
        </li>
      </ul>
    </section>
  </div>

  <div class="hidden overflow-x-auto md:block">
    <table class="w-full text-left text-sm">
      <thead class="bg-permukaan-2 text-teks-lembut">
        <tr>
          <th
            v-if="grouped"
            scope="col"
            class="w-48 py-2 pr-3 pl-4 font-medium md:pl-6"
          >
            Workshop
          </th>
          <th
            scope="col"
            class="w-12 py-2 pr-3 text-right font-medium"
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
            class="px-3 py-2 font-medium"
          >
            Nomor
          </th>
          <th
            v-if="!grouped"
            scope="col"
            class="px-3 py-2 font-medium"
          >
            Divisi dan workshop
          </th>
          <th
            scope="col"
            class="px-3 py-2 font-medium"
          >
            Jenis
          </th>
          <th
            scope="col"
            class="px-3 py-2 text-right font-medium"
          >
            Jumlah
          </th>
          <th
            scope="col"
            class="hidden px-3 py-2 font-medium lg:table-cell"
          >
            Periode
          </th>
          <th
            scope="col"
            class="hidden px-3 py-2 font-medium 2xl:table-cell"
          >
            Diperbarui
          </th>
          <th
            scope="col"
            class="w-12 px-1 py-2"
          >
            <span class="sr-only">Deskripsi</span>
          </th>
        </tr>
      </thead>
      <tbody
        v-for="b in blocks"
        :key="b.key"
        class="divide-y divide-garis border-t border-garis first-of-type:border-t-0"
      >
        <tr
          v-for="(r, i) in b.items"
          :key="r.id"
          data-kuota
          class="cursor-pointer align-top"
          :class="isSelected(r) ? 'bg-primer-lembut' : 'hover:bg-permukaan-2'"
          @click="openRow($event, () => select(r))"
        >
          <!-- Sel workshop digabung untuk semua kuotanya; latarnya tetap `permukaan` supaya tidak ikut tersorot saat
               baris pertama disentuh atau dipilih. -->
          <th
            v-if="grouped && i === 0"
            scope="rowgroup"
            :rowspan="b.items.length"
            class="cursor-default border-r border-garis bg-permukaan py-3 pr-3 pl-4 text-left font-normal md:pl-6"
            data-workshop
            @click.stop
          >
            <span class="block font-semibold text-teks">{{ b.title }}</span>{{ ' ' }}
            <template v-if="b.total != null">
              <span class="mt-0.5 block tabular-nums text-teks-lembut">{{ b.total }} kebutuhan<span
                v-if="b.summary"
                class="sr-only"
              >: </span></span>
              <span
                v-if="b.summary"
                class="mt-0.5 block tabular-nums text-teks-lembut"
              >{{ b.summary }}</span>
            </template>
          </th>
          <td class="py-3 pr-3 text-right tabular-nums text-teks-lembut">
            {{ b.start + i + 1 }}
          </td>
          <td class="px-3 py-2.5">
            <StatusChip :value="r.status" />
            <span
              v-if="r.pendaftaranDitutup"
              class="mt-1 block text-teks-lembut"
            >Pendaftaran ditutup</span>
          </td>
          <td class="whitespace-nowrap px-3 py-3">
            <RouterLink
              :to="{ name: 'kebutuhan-detail', params: { id: r.id } }"
              class="text-tautan underline-offset-2 hover:underline"
              :class="{ 'font-mono': r.nomor }"
            >
              {{ r.nomor || 'Belum bernomor' }}
            </RouterLink>
          </td>
          <td
            v-if="!grouped"
            class="px-3 py-3 text-teks"
          >
            {{ place(r) }}
          </td>
          <td class="px-3 py-3 text-teks">
            {{ requestTypeLabels[r.jenis] }}
          </td>
          <td class="px-3 py-3 text-right tabular-nums text-teks">
            {{ r.jumlah }}
          </td>
          <!-- Periode satu baris mulai 1280px; di bawahnya boleh turun baris supaya tabel tidak perlu digeser ke samping.
               Diperbarui baru tampil mulai 1536px agar ruangnya cukup. -->
          <td class="hidden px-3 py-3 tabular-nums text-teks lg:table-cell xl:whitespace-nowrap">
            {{ formatPeriod(r.periodeMulai, r.periodeSelesai) || 'Belum diisi' }}
          </td>
          <td class="hidden whitespace-nowrap px-3 py-3 tabular-nums text-teks 2xl:table-cell">
            {{ formatDate(r.updatedAt) }}
          </td>
          <td class="px-1 py-1 text-right">
            <button
              type="button"
              class="inline-flex size-11 items-center justify-center rounded-md text-teks-lembut hover:bg-permukaan hover:text-teks lg:size-9"
              :aria-expanded="isSelected(r) ? 'true' : 'false'"
              :aria-controls="isSelected(r) ? 'deskripsi-kuota' : undefined"
              :aria-label="`Deskripsi ${r.nomor || place(r)}`"
              @click="select(r)"
            >
              <AppIcon :icon="ChevronRight" />
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
