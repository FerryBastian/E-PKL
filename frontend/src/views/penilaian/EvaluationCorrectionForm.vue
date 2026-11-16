<script setup>
import { computed, nextTick, reactive, ref } from 'vue';
import Add from '@carbon/icons/es/add/16';
import ArrowDown from '@carbon/icons/es/arrow--down/16';
import ArrowUp from '@carbon/icons/es/arrow--up/16';
import TrashCan from '@carbon/icons/es/trash-can/16';
import { correctEvaluation } from '../../api/evaluations';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import TextInput from '../../components/TextInput.vue';
import { useToastStore } from '../../stores/toast';

// Koreksi HRD saat finalisasi, sebelum sertifikat terbit (permintaan pengguna 2026-11-10). Kompetensi bisa diganti nama,
// diurutkan, ditambah, dihapus, dan diubah nilainya; unsur kepribadian hanya nilainya (namanya sama untuk semua divisi).
// Kompetensi keahlian adalah judul daftar nilai di sertifikat. Nilai akhir dihitung ulang langsung seperti form Divisi.
const props = defineProps({
  participantId: { type: Number, required: true },
  evaluation: { type: Object, required: true },
  fallbackSkill: { type: String, default: '' },
});
const emit = defineEmits(['saved', 'cancel']);
const toast = useToastStore();
const MAX = 12;

let seq = 0;
const uid = () => `koreksi-${(seq += 1)}`;
const groupOf = (a) => a.kelompok ?? 'kompetensi';
const form = reactive({
  skill: props.evaluation.kompetensiKeahlian || props.fallbackSkill,
  kompetensi: props.evaluation.aspek.filter((a) => groupOf(a) === 'kompetensi').map((a) => ({ uid: uid(), nama: a.nama, nilai: String(a.nilai) })),
  kepribadian: props.evaluation.aspek.filter((a) => groupOf(a) === 'kepribadian').map((a) => ({ nama: a.nama, nilai: String(a.nilai) })),
});
const error = ref('');
const saving = ref(false);

const focus = async (id) => {
  await nextTick();
  document.getElementById(id)?.focus();
};
function add() {
  form.kompetensi.push({ uid: uid(), nama: '', nilai: '' });
  focus(`koreksi-nama-${form.kompetensi.length - 1}`);
}
function remove(i) {
  form.kompetensi.splice(i, 1);
  focus(form.kompetensi.length ? `koreksi-nama-${Math.min(i, form.kompetensi.length - 1)}` : 'koreksi-tambah');
}
function move(i, delta) {
  const [row] = form.kompetensi.splice(i, 1);
  form.kompetensi.splice(i + delta, 0, row);
  focus(`koreksi-${delta < 0 ? 'naik' : 'turun'}-${i + delta}`);
}

const validScore = (v) => /^\d{1,3}$/.test(String(v).trim()) && Number(v) <= 100;
// Galat per baris: nama kosong atau kembar, nilai di luar 0–100.
const rowErrors = computed(() => form.kompetensi.map((row, i) => {
  const name = row.nama.trim().toLowerCase();
  if (name.length < 2) return 'Isi nama kompetensi, minimal 2 huruf.';
  const first = form.kompetensi.findIndex((other) => other.nama.trim().toLowerCase() === name);
  if (first < i) return `Sama dengan nomor ${first + 1}.`;
  if (!validScore(row.nilai)) return 'Nilai 0 sampai 100.';
  return '';
}));
const personalityErrors = computed(() => form.kepribadian.map((row) => (validScore(row.nilai) ? '' : 'Nilai 0 sampai 100.')));
const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
const average = computed(() => {
  const groups = [form.kompetensi, form.kepribadian].filter((g) => g.length);
  if (!groups.length || groups.some((g) => g.some((row) => !validScore(row.nilai)))) return null;
  return Math.round(mean(groups.map((g) => mean(g.map((row) => Number(row.nilai))))));
});

const showErrors = ref(false);
async function save() {
  error.value = '';
  showErrors.value = true;
  if (!form.kompetensi.length) {
    error.value = 'Sisakan minimal satu kompetensi.';
    return;
  }
  if (rowErrors.value.some(Boolean) || personalityErrors.value.some(Boolean)) {
    error.value = 'Periksa baris yang ditandai.';
    return;
  }
  saving.value = true;
  try {
    await correctEvaluation(props.participantId, {
      aspek: [
        ...form.kompetensi.map((row) => ({ nama: row.nama.trim(), kelompok: 'kompetensi', nilai: Number(row.nilai) })),
        ...form.kepribadian.map((row) => ({ nama: row.nama, kelompok: 'kepribadian', nilai: Number(row.nilai) })),
      ],
      kompetensiKeahlian: form.skill,
    });
    toast.success('Koreksi nilai disimpan. Sertifikat memakai nilai ini saat diterbitkan.');
    emit('saved');
  } catch (err) {
    error.value = err.details?.[0]?.message ?? err.message;
  } finally {
    saving.value = false;
  }
}
const iconButton = 'inline-flex size-11 shrink-0 items-center justify-center rounded-md text-teks-lembut hover:bg-permukaan-2 hover:text-teks disabled:cursor-not-allowed disabled:opacity-40 lg:size-9';
const scoreInput = 'text-right tabular-nums';
</script>

<template>
  <form
    class="flex flex-col gap-5 px-4 py-4 md:px-6"
    novalidate
    aria-labelledby="judul-koreksi"
    @submit.prevent="save"
  >
    <div class="flex flex-col gap-1">
      <h4
        id="judul-koreksi"
        class="text-base font-semibold text-teks"
      >
        Koreksi nilai sebelum terbit
      </h4>
      <p class="text-sm text-teks-lembut">
        Perubahan langsung dipakai sertifikat tanpa dikembalikan ke Divisi, dan tercatat atas nama Anda.
      </p>
    </div>
    <InlineAlert
      v-if="error"
      tone="bahaya"
    >
      {{ error }}
    </InlineAlert>
    <BaseField
      v-slot="field"
      label="Kompetensi keahlian"
      optional
      :hint="`Judul di daftar nilai sertifikat. Kosong berarti memakai pengaturan divisi (${fallbackSkill}).`"
    >
      <TextInput
        :id="field.id"
        v-model="form.skill"
        maxlength="80"
        :described-by="field.describedBy"
      />
    </BaseField>

    <fieldset class="flex min-w-0 flex-col gap-2">
      <legend class="mb-1 flex w-full items-baseline justify-between gap-3 text-sm font-semibold text-teks">
        Kompetensi/sub kompetensi
        <span class="font-normal text-teks-lembut">Nilai 0–100</span>
      </legend>
      <ol class="flex flex-col gap-2">
        <li
          v-for="(row, i) in form.kompetensi"
          :key="row.uid"
          class="grid grid-cols-[1.5rem_minmax(0,1fr)_5.5rem] items-center gap-x-2 gap-y-1 sm:grid-cols-[1.5rem_minmax(0,1fr)_6rem_auto]"
        >
          <span
            class="text-right text-sm tabular-nums text-teks-samar"
            aria-hidden="true"
          >{{ i + 1 }}</span>
          <TextInput
            :id="`koreksi-nama-${i}`"
            v-model="row.nama"
            maxlength="100"
            :aria-label="`Nama kompetensi nomor ${i + 1}`"
            :invalid="showErrors && Boolean(rowErrors[i]) && !rowErrors[i].startsWith('Nilai')"
            :described-by="showErrors && rowErrors[i] ? `koreksi-galat-${i}` : undefined"
            class="min-w-0"
          />
          <TextInput
            :id="`koreksi-nilai-${i}`"
            v-model="row.nilai"
            inputmode="numeric"
            maxlength="3"
            :aria-label="`Nilai ${row.nama || `kompetensi nomor ${i + 1}`}`"
            :invalid="showErrors && rowErrors[i] === 'Nilai 0 sampai 100.'"
            :described-by="showErrors && rowErrors[i] ? `koreksi-galat-${i}` : undefined"
            :class="scoreInput"
          />
          <div class="col-span-full flex justify-end sm:col-span-1">
            <button
              :id="`koreksi-naik-${i}`"
              type="button"
              :class="iconButton"
              :disabled="i === 0"
              :aria-label="`Naikkan ${row.nama || `nomor ${i + 1}`}`"
              @click="move(i, -1)"
            >
              <AppIcon :icon="ArrowUp" />
            </button>
            <button
              :id="`koreksi-turun-${i}`"
              type="button"
              :class="iconButton"
              :disabled="i === form.kompetensi.length - 1"
              :aria-label="`Turunkan ${row.nama || `nomor ${i + 1}`}`"
              @click="move(i, 1)"
            >
              <AppIcon :icon="ArrowDown" />
            </button>
            <button
              type="button"
              :class="[iconButton, 'hover:text-bahaya']"
              :aria-label="`Hapus ${row.nama || `nomor ${i + 1}`}`"
              @click="remove(i)"
            >
              <AppIcon :icon="TrashCan" />
            </button>
          </div>
          <p
            v-if="showErrors && rowErrors[i]"
            :id="`koreksi-galat-${i}`"
            class="col-start-2 col-end-[-1] text-sm text-bahaya"
          >
            {{ rowErrors[i] }}
          </p>
        </li>
      </ol>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <BaseButton
          id="koreksi-tambah"
          variant="text"
          :disabled="form.kompetensi.length >= MAX"
          @click="add"
        >
          <AppIcon :icon="Add" />
          Tambah kompetensi
        </BaseButton>
        <span class="text-sm tabular-nums text-teks-lembut">{{ form.kompetensi.length }} dari {{ MAX }}</span>
      </div>
    </fieldset>

    <fieldset
      v-if="form.kepribadian.length"
      class="flex min-w-0 flex-col gap-2"
    >
      <legend class="mb-1 text-sm font-semibold text-teks">
        Unsur kepribadian
      </legend>
      <div
        v-for="(row, i) in form.kepribadian"
        :key="row.nama"
        class="grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,1fr)_6rem]"
      >
        <label
          :for="`koreksi-pribadi-${i}`"
          class="text-base text-teks"
        >{{ row.nama }}</label>
        <TextInput
          :id="`koreksi-pribadi-${i}`"
          v-model="row.nilai"
          inputmode="numeric"
          maxlength="3"
          :invalid="showErrors && Boolean(personalityErrors[i])"
          :described-by="showErrors && personalityErrors[i] ? `koreksi-pribadi-galat-${i}` : undefined"
          :class="scoreInput"
        />
        <p
          v-if="showErrors && personalityErrors[i]"
          :id="`koreksi-pribadi-galat-${i}`"
          class="col-span-full text-right text-sm text-bahaya"
        >
          {{ personalityErrors[i] }}
        </p>
      </div>
    </fieldset>

    <div class="flex items-baseline justify-between gap-3 rounded-md bg-permukaan-2 px-4 py-3">
      <span class="text-sm text-teks-lembut">Nilai akhir setelah koreksi</span>
      <span class="text-2xl font-semibold tabular-nums">{{ average ?? '–' }}</span>
    </div>
    <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
      <BaseButton
        variant="text"
        @click="emit('cancel')"
      >
        Batal
      </BaseButton>
      <BaseButton
        type="submit"
        :loading="saving"
        loading-text="Menyimpan…"
      >
        Simpan koreksi
      </BaseButton>
    </div>
  </form>
</template>
