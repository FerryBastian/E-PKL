<script setup>
import { computed, ref, watch } from 'vue';
import { listDivisions, updateDivision, updateWorkshop } from '../../api/references';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import FilterCombobox from '../../components/FilterCombobox.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { useToastStore } from '../../stores/toast';

// Aspek (kompetensi) penilaian akhir per divisi dan per workshop (review klien butir 11), diatur HRD. Urutan yang
// berlaku: aspek workshop, lalu aspek divisi, lalu aspek umum di Pengaturan. Nilai yang sudah diisi tidak berubah,
// karena setiap nilai menyimpan aspeknya sendiri.
const open = defineModel('open', { type: Boolean, default: false });
const toast = useToastStore();
const page = ref({ state: 'idle', divisions: [] });
const divisionId = ref('');
// Aspek (satu per baris) dan kompetensi keahlian (judul di daftar nilai sertifikat, mis. CNC Operator) per divisi dan
// per workshop.
const draft = ref({ division: '', skill: '', workshops: {}, workshopSkills: {} });
const saving = ref(false);
const error = ref('');

const toLines = (list) => (Array.isArray(list) ? list.join('\n') : '');
const fromLines = (text) => text.split('\n').map((line) => line.trim()).filter(Boolean);
const options = computed(() => page.value.divisions.map((dv) => ({
  value: String(dv.id), label: dv.name, hint: Array.isArray(dv.aspekPenilaian) && dv.aspekPenilaian.length ? `${dv.aspekPenilaian.length} aspek` : undefined,
})));
const division = computed(() => page.value.divisions.find((dv) => String(dv.id) === divisionId.value) ?? null);

async function load() {
  page.value = { state: 'loading', divisions: [] };
  try {
    const { items } = await listDivisions();
    page.value = { state: 'ready', divisions: items.sort((a, b) => a.name.localeCompare(b.name, 'id')) };
    if (!division.value) divisionId.value = page.value.divisions[0] ? String(page.value.divisions[0].id) : '';
  } catch {
    page.value = { state: 'error', divisions: [] };
  }
}
watch(open, (value) => { if (value) { error.value = ''; load(); } });
watch(division, (dv) => {
  draft.value = {
    division: toLines(dv?.aspekPenilaian),
    skill: dv?.kompetensiKeahlian ?? '',
    workshops: Object.fromEntries((dv?.workshops ?? []).map((w) => [w.id, toLines(w.aspekPenilaian)])),
    workshopSkills: Object.fromEntries((dv?.workshops ?? []).map((w) => [w.id, w.kompetensiKeahlian ?? ''])),
  };
});
const workshopSummary = (w) => {
  const lines = fromLines(draft.value.workshops[w.id] ?? '');
  const skill = (draft.value.workshopSkills[w.id] ?? '').trim();
  return [skill, lines.length ? `${lines.length} aspek khusus` : 'Ikut aspek divisi'].filter(Boolean).join(', ');
};
const divisionHint = computed(() => (fromLines(draft.value.division).length
  ? 'Satu kompetensi per baris, paling banyak 12. Berlaku untuk semua peserta divisi ini, kecuali workshop yang punya kompetensi sendiri.'
  : 'Satu kompetensi per baris. Kosong berarti divisi ini memakai kompetensi umum di Pengaturan.'));

const same = (a, b) => JSON.stringify(a ?? []) === JSON.stringify(b ?? []);
async function save() {
  const dv = division.value;
  if (!dv) return;
  saving.value = true;
  error.value = '';
  try {
    // Hanya isian yang berubah yang dikirim.
    const changes = (aspek, current, skill) => ({
      ...(same(aspek, current.aspekPenilaian) ? {} : { aspekPenilaian: aspek }),
      ...(skill.trim() === (current.kompetensiKeahlian ?? '') ? {} : { kompetensiKeahlian: skill.trim() }),
    });
    const divisionChanges = changes(fromLines(draft.value.division), dv, draft.value.skill);
    if (Object.keys(divisionChanges).length) await updateDivision(dv.id, divisionChanges);
    for (const w of dv.workshops ?? []) {
      const workshopChanges = changes(fromLines(draft.value.workshops[w.id] ?? ''), w, draft.value.workshopSkills[w.id] ?? '');
      if (Object.keys(workshopChanges).length) await updateWorkshop(w.id, workshopChanges);
    }
    toast.success(`Aspek penilaian ${dv.name} disimpan. Berlaku untuk penilaian berikutnya.`);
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
    title="Aspek penilaian per divisi"
    size="lg"
  >
    <StateMessage
      v-if="page.state === 'loading' || page.state === 'idle'"
      kind="loading"
      message="Memuat divisi…"
    />
    <StateMessage
      v-else-if="page.state === 'error'"
      kind="error"
      message="Daftar divisi tidak dapat dimuat. Periksa koneksi lalu coba lagi."
    >
      <BaseButton
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>
    <form
      v-else
      id="form-aspek"
      class="flex flex-col gap-5"
      novalidate
      @submit.prevent="save"
    >
      <p class="max-w-prose text-base text-teks">
        Kompetensi di sini menjadi tabel Kompetensi/sub kompetensi di daftar nilai sertifikat. Urutan yang berlaku: workshop, lalu divisi, lalu kompetensi umum di Pengaturan. Unsur kepribadian sama untuk semua divisi dan diatur di Pengaturan. Nilai yang sudah diisi tidak berubah.
      </p>
      <InlineAlert
        v-if="error"
        tone="bahaya"
      >
        {{ error }}
      </InlineAlert>
      <!-- Mulai 1024px isian berpasangan: divisi dengan judul kompetensinya, kompetensi divisi dengan kompetensi workshop. -->
      <div class="grid gap-5 lg:grid-cols-2 lg:gap-x-8">
        <BaseField
          v-slot="field"
          label="Divisi"
        >
          <FilterCombobox
            :id="field.id"
            v-model="divisionId"
            :options="options"
            noun="divisi"
          />
        </BaseField>
        <BaseField
          v-if="division"
          v-slot="field"
          label="Kompetensi keahlian"
          optional
          :hint="`Judul di daftar nilai sertifikat, mis. CNC Operator. Kosong berarti memakai nama divisi (${division.name}).`"
        >
          <TextInput
            :id="field.id"
            v-model="draft.skill"
            :described-by="field.describedBy"
          />
        </BaseField>
      </div>
      <div
        v-if="division"
        class="grid items-start gap-5 lg:grid-cols-2 lg:gap-x-8"
      >
        <BaseField
          v-slot="field"
          :label="`Kompetensi divisi ${division.name}`"
          :hint="divisionHint"
        >
          <TextArea
            :id="field.id"
            v-model="draft.division"
            :rows="6"
            :described-by="field.describedBy"
          />
        </BaseField>
        <section
          v-if="division.workshops?.length"
          aria-labelledby="judul-aspek-workshop"
          class="flex flex-col gap-2"
        >
          <h3
            id="judul-aspek-workshop"
            class="text-sm font-medium text-teks-lembut"
          >
            Kompetensi khusus workshop (opsional)
          </h3>
          <details
            v-for="w in division.workshops"
            :key="w.id"
            class="rounded-md border border-garis"
          >
            <summary class="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 text-base text-teks">
              <span class="font-medium">{{ w.name }}</span>
              <span class="text-sm text-teks-lembut">{{ workshopSummary(w) }}</span>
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
                  v-model="draft.workshopSkills[w.id]"
                  :described-by="field.describedBy"
                />
              </BaseField>
              <BaseField
                v-slot="field"
                :label="`Kompetensi workshop ${w.name}`"
                hint="Satu kompetensi per baris. Kosong berarti workshop ini ikut kompetensi divisi."
              >
                <TextArea
                  :id="field.id"
                  v-model="draft.workshops[w.id]"
                  :rows="4"
                  :described-by="field.describedBy"
                />
              </BaseField>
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
          Simpan aspek
        </BaseButton>
      </div>
    </template>
  </BaseDialog>
</template>
