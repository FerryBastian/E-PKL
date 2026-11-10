<script setup>
import { computed, ref, watch } from 'vue';
import { getAspectSettings, saveAspectSettings } from '../../api/evaluations';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import FilterCombobox from '../../components/FilterCombobox.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextInput from '../../components/TextInput.vue';
import { useToastStore } from '../../stores/toast';
import AspectListEditor from './AspectListEditor.vue';

// Kompetensi penilaian akhir per divisi dan per workshop (review klien butir 11). Sejak 2026-11-10 akun Divisi mengatur
// kompetensi divisinya sendiri; HRD dan admin memilih divisi. Urutan yang berlaku: workshop, lalu divisi, lalu kompetensi
// umum di Pengaturan. Nilai yang sudah diisi tidak berubah, karena setiap nilai menyimpan kompetensinya sendiri.
const props = defineProps({
  // Divisi yang langsung dibuka (mis. dari form nilai peserta).
  divisionId: { type: Number, default: null },
});
const emit = defineEmits(['saved']);
const open = defineModel('open', { type: Boolean, default: false });
const toast = useToastStore();
const page = ref({ state: 'idle', divisions: [], umum: [] });
const chosen = ref('');
const draft = ref(null);
const saving = ref(false);
const error = ref('');

let seq = 0;
const rows = (list) => list.map((nama) => ({ uid: `k-${(seq += 1)}`, nama }));
const names = (items) => items.map((item) => item.nama.trim()).filter(Boolean);
const options = computed(() => page.value.divisions.map((dv) => ({
  value: String(dv.id), label: dv.name, hint: dv.aspekPenilaian.length ? `${dv.aspekPenilaian.length} kompetensi` : undefined,
})));
const division = computed(() => page.value.divisions.find((dv) => String(dv.id) === chosen.value) ?? null);
const single = computed(() => page.value.divisions.length === 1);

async function load() {
  page.value = { ...page.value, state: 'loading' };
  try {
    const data = await getAspectSettings();
    page.value = { state: 'ready', divisions: data.divisions, umum: data.umum };
    const wanted = props.divisionId && data.divisions.some((dv) => dv.id === props.divisionId) ? props.divisionId : null;
    // Divisi yang sedang dibuka diisi ulang lewat watch `division`, karena datanya objek baru.
    if (!division.value) chosen.value = String(wanted ?? data.divisions[0]?.id ?? '');
  } catch {
    page.value = { state: 'error', divisions: [], umum: [] };
  }
}
watch(open, (value) => {
  if (!value) return;
  error.value = '';
  if (props.divisionId) chosen.value = String(props.divisionId);
  load();
});
function reset(dv) {
  draft.value = dv && {
    aspek: rows(dv.aspekPenilaian),
    skill: dv.kompetensiKeahlian ?? '',
    workshops: dv.workshops.map((w) => ({ id: w.id, name: w.name, aspek: rows(w.aspekPenilaian), skill: w.kompetensiKeahlian ?? '' })),
  };
}
watch(division, reset);

const divisionNames = computed(() => (draft.value ? names(draft.value.aspek) : []));
const workshopSummary = (w) => {
  const count = names(w.aspek).length;
  return [w.skill.trim(), count ? `${count} kompetensi khusus` : 'Ikut kompetensi divisi'].filter(Boolean).join(', ');
};
const hasDuplicate = (items) => {
  const list = names(items).map((n) => n.toLowerCase());
  return new Set(list).size !== list.length;
};

async function save() {
  const dv = division.value;
  if (!dv || !draft.value) return;
  error.value = '';
  const lists = [{ label: dv.name, items: draft.value.aspek }, ...draft.value.workshops.map((w) => ({ label: w.name, items: w.aspek }))];
  const clash = lists.find((l) => hasDuplicate(l.items));
  if (clash) {
    error.value = `Ada nama kompetensi yang sama di ${clash.label}. Ubah atau hapus salah satunya.`;
    return;
  }
  const short = lists.find((l) => names(l.items).some((n) => n.length < 2));
  if (short) {
    error.value = `Nama kompetensi di ${short.label} minimal 2 huruf.`;
    return;
  }
  saving.value = true;
  try {
    await saveAspectSettings(dv.id, {
      aspekPenilaian: names(draft.value.aspek),
      kompetensiKeahlian: draft.value.skill,
      workshops: draft.value.workshops.map((w) => ({ id: w.id, aspekPenilaian: names(w.aspek), kompetensiKeahlian: w.skill })),
    });
    toast.success(`Kompetensi penilaian ${dv.name} disimpan. Berlaku untuk penilaian berikutnya.`);
    emit('saved');
    await load();
  } catch (err) {
    error.value = err.details?.[0]?.message ?? err.message;
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseDialog
    v-model:open="open"
    :title="single && division ? `Kompetensi penilaian ${division.name}` : 'Kompetensi penilaian per divisi'"
    size="lg"
  >
    <StateMessage
      v-if="page.state === 'loading' || page.state === 'idle'"
      kind="loading"
      message="Memuat kompetensi…"
    />
    <StateMessage
      v-else-if="page.state === 'error'"
      kind="error"
      message="Kompetensi penilaian tidak dapat dimuat. Periksa koneksi lalu coba lagi."
    >
      <BaseButton
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>
    <StateMessage
      v-else-if="!page.divisions.length"
      kind="empty"
      message="Akun ini belum terhubung ke divisi aktif. Minta admin menghubungkannya."
    />
    <form
      v-else
      id="form-aspek"
      class="flex flex-col gap-5"
      novalidate
      @submit.prevent="save"
    >
      <p class="max-w-prose text-base text-teks">
        Kompetensi di sini menjadi isian nilai dan tabel Kompetensi/sub kompetensi di daftar nilai sertifikat, sesuai urutannya. Unsur kepribadian sama untuk semua divisi. Nilai yang sudah dikirim tidak berubah.
      </p>
      <InlineAlert
        v-if="error"
        tone="bahaya"
      >
        {{ error }}
      </InlineAlert>
      <div
        v-if="division && draft"
        class="grid items-start gap-6 lg:grid-cols-2 lg:gap-x-8"
      >
        <div class="flex min-w-0 flex-col gap-5">
          <BaseField
            v-if="!single"
            v-slot="field"
            label="Divisi"
          >
            <FilterCombobox
              :id="field.id"
              v-model="chosen"
              :options="options"
              noun="divisi"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Kompetensi keahlian"
            optional
            :hint="`Judul di daftar nilai sertifikat, mis. CNC Operator. Kosong berarti memakai nama divisi (${division.name}).`"
          >
            <TextInput
              :id="field.id"
              v-model="draft.skill"
              maxlength="80"
              :described-by="field.describedBy"
            />
          </BaseField>
          <AspectListEditor
            v-model="draft.aspek"
            id-prefix="kompetensi-divisi"
            :label="`Kompetensi divisi ${division.name}`"
            :fallback="page.umum"
            fallback-label="kompetensi umum"
          />
        </div>
        <section
          v-if="draft.workshops.length"
          aria-labelledby="judul-aspek-workshop"
          class="flex min-w-0 flex-col gap-2"
        >
          <h3
            id="judul-aspek-workshop"
            class="text-sm font-medium text-teks-lembut"
          >
            Kompetensi khusus workshop (opsional)
          </h3>
          <p class="text-sm text-teks-lembut">
            Isi hanya bila peserta workshop itu dinilai dengan kompetensi berbeda dari divisinya.
          </p>
          <details
            v-for="w in draft.workshops"
            :key="w.id"
            class="rounded-md border border-garis"
          >
            <summary class="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 text-base text-teks">
              <span class="font-medium">{{ w.name }}</span>
              <span class="text-right text-sm text-teks-lembut">{{ workshopSummary(w) }}</span>
            </summary>
            <div class="flex flex-col gap-4 border-t border-garis px-3 py-3">
              <BaseField
                v-slot="field"
                :label="`Kompetensi keahlian workshop ${w.name}`"
                optional
                hint="Kosong berarti ikut kompetensi keahlian divisi."
              >
                <TextInput
                  :id="field.id"
                  v-model="w.skill"
                  maxlength="80"
                  :described-by="field.describedBy"
                />
              </BaseField>
              <AspectListEditor
                v-model="w.aspek"
                :id-prefix="`kompetensi-ws-${w.id}`"
                :label="`Kompetensi workshop ${w.name}`"
                :fallback="divisionNames.length ? divisionNames : page.umum"
                :fallback-label="divisionNames.length ? 'kompetensi divisi' : 'kompetensi umum'"
              />
            </div>
          </details>
        </section>
      </div>
    </form>
    <template #footer>
      <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
        <BaseButton
          variant="text"
          @click="open = false"
        >
          Tutup
        </BaseButton>
        <BaseButton
          type="submit"
          form="form-aspek"
          :disabled="!division"
          :loading="saving"
          loading-text="Menyimpan…"
        >
          Simpan kompetensi
        </BaseButton>
      </div>
    </template>
  </BaseDialog>
</template>
