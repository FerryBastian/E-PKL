<script setup>
import { computed } from 'vue';
import ChevronLeft from '@carbon/icons/es/chevron--left/20';
import ChevronRight from '@carbon/icons/es/chevron--right/20';
import AppIcon from '../../components/AppIcon';
import SelectInput from '../../components/SelectInput.vue';
import { formatMonth, formatPeriod } from '../../lib/format';
import { today } from '../../lib/today';

// Periode PKL di panel Filter Master Data, pengganti halaman Data PKL (permintaan pengguna 2026-11-10). Nilainya satu query:
// kosong = semua waktu, "2026" = PKL Berjalan tahun itu, "2026-10" = PKL Kunci periode cut-off Oktober 2026. Nama
// Berjalan dan Kunci tetap dipakai karena itu nama laporan di sheet klien. Rentang tanggalnya dari server (`meta.periode`),
// karena hari awal dan akhir cut-off diatur di Pengaturan sistem.
const props = defineProps({
  range: { type: Object, default: null },
});
const model = defineModel({ type: String, default: '' });

const thisYear = Number(today().slice(0, 4));
// Periode cut-off yang sedang berjalan menurut cut-off bawaan (26 bulan ini ke atas sudah masuk periode bulan depan).
const currentCutoff = (() => {
  const [y, m, d] = today().split('-').map(Number);
  const next = d >= 26 ? (m === 12 ? [y + 1, 1] : [y, m + 1]) : [y, m];
  return `${next[0]}-${String(next[1]).padStart(2, '0')}`;
})();
const shiftMonth = (periode, n) => {
  const date = new Date(`${periode}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + n);
  return date.toISOString().slice(0, 7);
};

const kind = computed(() => (!model.value ? 'semua' : model.value.length === 4 ? 'tahun' : 'cutoff'));
const KINDS = [
  { value: 'semua', label: 'Semua', hint: 'Semua waktu' },
  { value: 'tahun', label: 'Tahunan', hint: 'PKL Berjalan' },
  { value: 'cutoff', label: 'Cut-off', hint: 'PKL Kunci' },
];
function chooseKind(value) {
  if (value === kind.value) return;
  model.value = { semua: '', tahun: String(thisYear), cutoff: currentCutoff }[value];
}

// Pilihan di sekitar nilai yang terpilih, supaya tombol sebelum dan sesudah tidak pernah keluar dari daftar.
const options = computed(() => {
  if (kind.value === 'tahun') {
    const year = Number(model.value);
    return Array.from({ length: 8 }, (_, i) => String(Math.max(year, thisYear) + 1 - i)).map((y) => ({ value: y, label: y }));
  }
  const top = model.value > currentCutoff ? model.value : currentCutoff;
  return Array.from({ length: 14 }, (_, i) => shiftMonth(top, 1 - i)).map((p) => ({ value: p, label: `Cut-off ${formatMonth(p)}` }));
});
const step = (n) => {
  model.value = kind.value === 'tahun' ? String(Number(model.value) + n) : shiftMonth(model.value, n);
};
const stepLabel = computed(() => (kind.value === 'tahun' ? 'tahun' : 'periode cut-off'));
const rangeText = computed(() => (props.range ? formatPeriod(props.range.start, props.range.end) : ''));
</script>

<template>
  <fieldset class="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-4">
    <legend class="mb-1.5 text-sm font-medium text-teks-lembut">
      Periode PKL
    </legend>
    <div class="flex flex-col gap-3 lg:flex-row lg:items-start">
      <div
        role="group"
        aria-label="Jenis periode"
        class="grid grid-cols-3 gap-1 rounded-xl border border-garis bg-permukaan-2 p-1 lg:w-[26rem] lg:shrink-0"
      >
        <button
          v-for="k in KINDS"
          :key="k.value"
          type="button"
          class="flex min-h-11 flex-col items-center justify-center rounded-lg px-2 py-1 text-sm font-semibold leading-tight transition-colors duration-150"
          :class="kind === k.value ? 'bg-primer text-di-primer shadow-sm ring-1 ring-inset ring-tautan' : 'text-teks-lembut hover:bg-permukaan hover:text-teks'"
          :aria-pressed="kind === k.value ? 'true' : 'false'"
          @click="chooseKind(k.value)"
        >
          {{ k.label }}
          <span
            class="text-xs font-normal"
            :class="kind === k.value ? 'text-di-primer' : 'text-teks-samar'"
          >{{ k.hint }}</span>
        </button>
      </div>
      <div
        v-if="kind !== 'semua'"
        class="flex min-w-0 flex-col gap-1.5"
      >
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-garis-kuat bg-permukaan text-teks hover:bg-permukaan-2"
            :aria-label="`${stepLabel} sebelumnya`"
            @click="step(-1)"
          >
            <AppIcon :icon="ChevronLeft" />
          </button>
          <SelectInput
            id="filter-periode"
            :model-value="model"
            :options="options"
            :aria-label="kind === 'tahun' ? 'Tahun PKL Berjalan' : 'Periode cut-off PKL Kunci'"
            class="min-w-0 flex-1 sm:w-60 sm:flex-none"
            @update:model-value="model = $event"
          />
          <button
            type="button"
            class="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-garis-kuat bg-permukaan text-teks hover:bg-permukaan-2"
            :aria-label="`${stepLabel} berikutnya`"
            @click="step(1)"
          >
            <AppIcon :icon="ChevronRight" />
          </button>
        </div>
        <p
          class="text-sm text-teks-lembut"
          aria-live="polite"
        >
          <span
            v-if="rangeText"
            class="font-medium tabular-nums text-teks"
          >{{ rangeText }}.</span>
          Termasuk peserta yang masuk sebelum atau selesai sesudah rentang ini.
        </p>
      </div>
    </div>
  </fieldset>
</template>
