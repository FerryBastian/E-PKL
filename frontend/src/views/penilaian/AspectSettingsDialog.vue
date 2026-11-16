<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { getAspectSettings, saveAspectSettings } from '../../api/evaluations';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import FilterCombobox from '../../components/FilterCombobox.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextInput from '../../components/TextInput.vue';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';
import AspectListEditor from './AspectListEditor.vue';
import { segmentedGroup, segmentedItem } from '../../components/button-classes';

// Kompetensi penilaian akhir per divisi dan per workshop (review klien butir 11). Akun Divisi mengatur divisinya sendiri;
// HRD dan admin memilih divisi. Disederhanakan 2026-11-10 atas permintaan klien: satu tab untuk divisi dan satu tab per
// workshop, daftar selalu terisi kompetensi yang berlaku (divisi tanpa daftar sendiri langsung memakai kompetensi umum),
// dan workshop cukup satu centang "Sama dengan divisi". Nilai yang sudah diisi tidak berubah, karena setiap nilai
// menyimpan kompetensinya sendiri. Sejak 2026-11-16 unsur kepribadian juga diatur di sini dengan aturan yang sama
// (daftar kompetensi klien: beberapa divisi memakai unsur lain, mis. Welding).
const props = defineProps({
  // Divisi yang langsung dibuka (mis. dari form nilai peserta).
  divisionId: { type: Number, default: null },
});
const emit = defineEmits(['saved']);
const open = defineModel('open', { type: Boolean, default: false });
const toast = useToastStore();
const auth = useAuthStore();
// PIC yang terikat workshop (aturan akses 2026-11-14) hanya mengatur kompetensi workshopnya: tab divisi tidak ada, dan
// kompetensi divisi yang dipakai bersama semua workshop hanya diubah PIC tingkat divisi atau HRD. Server menegakkannya.
const pinned = computed(() => auth.user?.workshop ?? null);
const page = ref({ state: 'idle', divisions: [], umum: [], kepribadian: [] });
const chosen = ref('');
const draft = ref(null);
const tab = ref('divisi');
const saving = ref(false);
const error = ref('');

let seq = 0;
const rows = (list) => list.map((nama) => ({ uid: `k-${(seq += 1)}`, nama }));
const names = (items) => items.map((item) => item.nama.trim()).filter(Boolean);
const sameList = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const options = computed(() => page.value.divisions.map((dv) => ({ value: String(dv.id), label: dv.name })));
const division = computed(() => page.value.divisions.find((dv) => String(dv.id) === chosen.value) ?? null);
const single = computed(() => page.value.divisions.length === 1);

async function load() {
  page.value = { ...page.value, state: 'loading' };
  try {
    const data = await getAspectSettings();
    page.value = { state: 'ready', divisions: data.divisions, umum: data.umum, kepribadian: data.kepribadian ?? [] };
    const wanted = props.divisionId && data.divisions.some((dv) => dv.id === props.divisionId) ? props.divisionId : null;
    // Divisi yang sedang dibuka diisi ulang lewat watch `division`, karena datanya objek baru.
    if (!division.value) chosen.value = String(wanted ?? data.divisions[0]?.id ?? '');
  } catch {
    page.value = { state: 'error', divisions: [], umum: [], kepribadian: [] };
  }
}
watch(open, (value) => {
  if (!value) return;
  error.value = '';
  if (props.divisionId) chosen.value = String(props.divisionId);
  load();
});

// Divisi tanpa daftar sendiri langsung tampil dengan kompetensi umum supaya bisa dibaca dan diubah tanpa langkah tambahan.
// Workshop "sama dengan divisi" bila belum punya daftar maupun judul sendiri.
function reset(dv) {
  error.value = '';
  // Workshop tanpa unsur kepribadian sendiri tampil dengan unsur yang berlaku di divisinya.
  const divisionPersonalityOf = (d) => (d.aspekKepribadian?.length ? d.aspekKepribadian : page.value.kepribadian);
  draft.value = dv && {
    followsUmum: !dv.aspekPenilaian.length,
    aspek: rows(dv.aspekPenilaian.length ? dv.aspekPenilaian : page.value.umum),
    followsUmumPribadi: !dv.aspekKepribadian?.length,
    pribadi: rows(dv.aspekKepribadian?.length ? dv.aspekKepribadian : page.value.kepribadian),
    skill: dv.kompetensiKeahlian ?? '',
    workshops: dv.workshops.map((w) => ({
      id: w.id,
      name: w.name,
      same: !w.aspekPenilaian.length && !w.aspekKepribadian?.length && !w.kompetensiKeahlian,
      aspek: rows(w.aspekPenilaian),
      pribadiIkut: !w.aspekKepribadian?.length,
      pribadi: rows(w.aspekKepribadian?.length ? w.aspekKepribadian : divisionPersonalityOf(dv)),
      skill: w.kompetensiKeahlian ?? '',
    })),
  };
  const own = pinned.value && dv?.workshops.find((w) => w.id === pinned.value.id);
  if (own) tab.value = `ws-${own.id}`;
  else if (tab.value !== 'divisi' && !dv?.workshops.some((w) => `ws-${w.id}` === tab.value)) tab.value = 'divisi';
}
watch(division, reset);

const divisionNames = computed(() => (draft.value ? names(draft.value.aspek) : []));
const divisionPersonality = computed(() => (draft.value ? names(draft.value.pribadi) : []));
const activeWorkshop = computed(() => draft.value?.workshops.find((w) => `ws-${w.id}` === tab.value) ?? null);
const tabs = computed(() => (division.value && draft.value
  ? [...(pinned.value ? [] : [{ key: 'divisi', label: `Divisi ${division.value.name}` }]), ...draft.value.workshops.map((w) => ({ key: `ws-${w.id}`, label: w.name }))]
  : []));
// Akun terikat workshop yang workshopnya tidak aktif tidak punya apa pun untuk diatur.
const nothingToEdit = computed(() => Boolean(pinned.value && draft.value && !activeWorkshop.value));
const dialogTitle = computed(() => {
  if (pinned.value) return `Kompetensi penilaian ${pinned.value.name}`;
  return single.value && division.value ? `Kompetensi penilaian ${division.value.name}` : 'Kompetensi penilaian';
});

// Melepas centang "Sama dengan divisi" mengisi daftar workshop dengan daftar divisi sebagai titik awal.
function setSame(w, same) {
  w.same = same;
  if (!same && !names(w.aspek).length) w.aspek = rows(divisionNames.value);
  if (!same && !names(w.pribadi).length) w.pribadi = rows(divisionPersonality.value);
}

// Tab memakai pola WAI-ARIA: panah kiri/kanan, Home, dan End berpindah tab dan memindahkan fokus.
async function onTabKey(event) {
  const keys = tabs.value.map((t) => t.key);
  const i = keys.indexOf(tab.value);
  const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: keys.length - 1 }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  tab.value = keys[(next + keys.length) % keys.length];
  await nextTick();
  document.getElementById(`tab-${tab.value}`)?.focus();
}

function problem(label, items, noun = 'kompetensi') {
  const list = names(items);
  if (!list.length) return `Isi minimal satu ${noun} di ${label}.`;
  const lower = list.map((n) => n.toLowerCase());
  if (new Set(lower).size !== lower.length) return `Ada nama ${noun} yang sama di ${label}. Ubah atau hapus salah satunya.`;
  if (list.some((n) => n.length < 2)) return `Nama ${noun} di ${label} minimal 2 huruf.`;
  return '';
}
// Masalah pertama di kompetensi lalu unsur kepribadian satu daftar.
const problems = (label, aspek, pribadi) => problem(label, aspek) || problem(label, pribadi, 'unsur kepribadian');

async function save() {
  const dv = division.value;
  if (!dv || !draft.value) return;
  error.value = '';
  const checks = [
    // Kompetensi divisi tidak diubah PIC workshop, jadi tidak diperiksa.
    ...(pinned.value ? [] : [{ key: 'divisi', message: problems(`divisi ${dv.name}`, draft.value.aspek, draft.value.pribadi) }]),
    ...draft.value.workshops.filter((w) => !w.same).map((w) => ({ key: `ws-${w.id}`, message: problems(w.name, w.aspek, w.pribadi) })),
  ];
  const failed = checks.find((c) => c.message);
  if (failed) {
    error.value = failed.message;
    tab.value = failed.key;
    return;
  }
  // Daftar umum yang tidak diubah tetap disimpan kosong, supaya divisi itu terus ikut bila kompetensi umum diganti.
  const aspek = names(draft.value.aspek);
  const pribadi = names(draft.value.pribadi);
  saving.value = true;
  try {
    await saveAspectSettings(dv.id, {
      aspekPenilaian: draft.value.followsUmum && sameList(aspek, page.value.umum) ? [] : aspek,
      aspekKepribadian: draft.value.followsUmumPribadi && sameList(pribadi, page.value.kepribadian) ? [] : pribadi,
      kompetensiKeahlian: draft.value.skill,
      workshops: draft.value.workshops.map((w) => ({
        id: w.id,
        aspekPenilaian: w.same ? [] : names(w.aspek),
        // Unsur yang tidak diubah tetap disimpan kosong, supaya workshop terus ikut divisinya.
        aspekKepribadian: w.same || (w.pribadiIkut && sameList(names(w.pribadi), pribadi)) ? [] : names(w.pribadi),
        kompetensiKeahlian: w.same ? '' : w.skill,
      })),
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
  <!-- Lebar `lg` sejak 2026-11-16: nama kompetensi klien sampai 72 huruf, dan di dialog sempit terpotong di kotak isian. -->
  <BaseDialog
    v-model:open="open"
    :title="dialogTitle"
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
      <p class="text-sm text-teks-lembut">
        Urutan kompetensi dan unsur kepribadian di sini sama dengan urutan di form nilai dan sertifikat. Nilai yang sudah dikirim tidak berubah.
      </p>
      <p
        v-if="pinned"
        class="text-sm text-teks-lembut"
      >
        Anda mengatur kompetensi {{ pinned.name }}. Kompetensi divisi dan workshop lain diatur PIC divisi atau HRD.
      </p>
      <InlineAlert
        v-if="nothingToEdit"
        tone="warn"
      >
        Workshop {{ pinned.name }} tidak aktif, jadi tidak ada kompetensi yang bisa diatur. Hubungi admin.
      </InlineAlert>
      <InlineAlert
        v-if="error"
        tone="bahaya"
      >
        {{ error }}
      </InlineAlert>

      <template v-if="division && draft">
        <div
          v-if="tabs.length > 1"
          role="tablist"
          aria-label="Divisi dan workshop"
          :class="segmentedGroup"
        >
          <button
            v-for="t in tabs"
            :id="`tab-${t.key}`"
            :key="t.key"
            type="button"
            role="tab"
            :aria-selected="tab === t.key ? 'true' : 'false'"
            aria-controls="panel-kompetensi"
            :tabindex="tab === t.key ? 0 : -1"
            :class="segmentedItem(tab === t.key)"
            @click="tab = t.key"
            @keydown="onTabKey"
          >
            {{ t.label }}
          </button>
        </div>

        <div
          id="panel-kompetensi"
          :role="tabs.length > 1 ? 'tabpanel' : undefined"
          :aria-labelledby="tabs.length > 1 ? `tab-${tab}` : undefined"
          class="flex flex-col gap-5"
        >
          <template v-if="!activeWorkshop && !pinned">
            <BaseField
              v-slot="field"
              label="Judul di sertifikat"
              optional
              :hint="`Judul daftar nilai di sertifikat. Kosongkan untuk memakai nama divisi (${division.name}).`"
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
              label="Kompetensi yang dinilai"
            />
            <AspectListEditor
              v-model="draft.pribadi"
              id-prefix="kepribadian-divisi"
              label="Unsur kepribadian"
              noun="unsur kepribadian"
            />
          </template>

          <template v-else-if="activeWorkshop">
            <label class="flex min-h-11 cursor-pointer items-center gap-3 text-base text-teks">
              <input
                type="checkbox"
                class="size-5 accent-tautan"
                :checked="activeWorkshop.same"
                @change="setSame(activeWorkshop, $event.target.checked)"
              >
              Sama dengan divisi {{ division.name }}
            </label>
            <div
              v-if="activeWorkshop.same"
              class="rounded-md bg-permukaan-2 px-4 py-3"
            >
              <p class="text-sm text-teks-lembut">
                Peserta {{ activeWorkshop.name }} dinilai dengan kompetensi divisi:
              </p>
              <ol class="mt-2 flex list-decimal flex-col gap-1 pl-6 text-base text-teks">
                <li
                  v-for="nama in divisionNames"
                  :key="nama"
                >
                  {{ nama }}
                </li>
              </ol>
              <p class="mt-3 text-sm text-teks-lembut">
                Unsur kepribadian:
              </p>
              <p
                class="mt-1 text-base text-teks"
                data-kepribadian-divisi
              >
                {{ divisionPersonality.join(', ') }}
              </p>
            </div>
            <template v-else>
              <BaseField
                v-slot="field"
                label="Judul di sertifikat"
                optional
                :hint="`Kosongkan untuk memakai judul divisi (${draft.skill.trim() || division.name}).`"
              >
                <TextInput
                  :id="field.id"
                  v-model="activeWorkshop.skill"
                  maxlength="80"
                  :described-by="field.describedBy"
                />
              </BaseField>
              <AspectListEditor
                v-model="activeWorkshop.aspek"
                :id-prefix="`kompetensi-ws-${activeWorkshop.id}`"
                :label="`Kompetensi yang dinilai di ${activeWorkshop.name}`"
              />
              <AspectListEditor
                v-model="activeWorkshop.pribadi"
                :id-prefix="`kepribadian-ws-${activeWorkshop.id}`"
                :label="`Unsur kepribadian di ${activeWorkshop.name}`"
                noun="unsur kepribadian"
              />
            </template>
          </template>
        </div>
      </template>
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
          :disabled="!division || nothingToEdit"
          :loading="saving"
          loading-text="Menyimpan…"
        >
          Simpan kompetensi
        </BaseButton>
      </div>
    </template>
  </BaseDialog>
</template>
