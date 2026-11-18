<script setup>
import { computed, ref, useId, watch } from 'vue';
import Search from '@carbon/icons/es/search/20';
import { generateLetter } from '../../api/letters';
import { listRequests } from '../../api/requests';
import { listSchools } from '../../api/schools';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import FilterCombobox from '../../components/FilterCombobox.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import { statusLabel } from '../../lib/status';
import { formatNumber, formatPeriod } from '../../lib/format';

// Surat permohonan peserta PKL ke sekolah (permintaan pengguna 2026-11-16): satu surat bisa untuk beberapa kuota sekaligus,
// karena permohonan sering untuk beberapa divisi (mis. Assembly, CNC, dan Anodize). Kiri: sekolah dan ceklis kuota
// Disetujui atau Dibuka; kanan: pratinjau tabel kebutuhan dan periode yang akan tercetak di surat.
const open = defineModel('open', { type: Boolean, default: false });
const emit = defineEmits(['created']);

const dialog = ref(null);
const formId = useId();
const searchId = useId();
const form = ref({ schoolId: null });
const selected = ref([]);
const search = ref('');
const choices = ref({ state: 'loading', schools: [], quotas: [] });
const formError = ref('');
const saving = ref(false);

const placement = (q) => [q.division.name, q.workshop?.name].filter(Boolean).join(', ');
const majorsOf = (q) => q.majors.map((m) => m.name).join(', ');

async function load() {
  choices.value = { state: 'loading', schools: [], quotas: [] };
  try {
    const [schools, quotas] = await Promise.all([listSchools({ limit: 100, sort: 'name' }), listRequests({ limit: 100, sort: '-updatedAt' })]);
    choices.value = {
      state: 'ready',
      schools: schools.items.map((x) => ({ value: x.id, label: x.name })),
      // Urut menurut divisi lalu workshop, supaya divisi yang sama berdekatan dan urutannya sama dengan tabel di surat.
      quotas: quotas.items.filter((q) => ['disetujui', 'dibuka'].includes(q.status))
        .sort((a, b) => placement(a).localeCompare(placement(b), 'id') || a.nomor.localeCompare(b.nomor)),
    };
  } catch (error) {
    choices.value = { state: 'error', schools: [], quotas: [], message: error.message };
  }
}
watch(open, (value) => {
  if (!value) return;
  form.value = { schoolId: null };
  selected.value = [];
  search.value = '';
  formError.value = '';
  load();
}, { immediate: true });

const shown = computed(() => {
  const text = search.value.trim().toLowerCase();
  if (!text) return choices.value.quotas;
  return choices.value.quotas.filter((q) => `${placement(q)} ${q.nomor} ${majorsOf(q)}`.toLowerCase().includes(text));
});
// Yang dicentang, selalu dalam urutan daftar (bukan urutan klik), sama dengan urutan baris di surat.
const chosen = computed(() => choices.value.quotas.filter((q) => selected.value.includes(q.id)));
const totalPeserta = computed(() => chosen.value.reduce((sum, q) => sum + q.jumlah, 0));
// Template surat klien hanya punya satu kalimat periode, jadi periodenya dari mulai paling awal sampai selesai paling akhir.
const periode = computed(() => {
  if (!chosen.value.length) return null;
  const starts = chosen.value.map((q) => q.periodeMulai).sort();
  const ends = chosen.value.map((q) => q.periodeSelesai).sort();
  const distinct = new Set(chosen.value.map((q) => `${q.periodeMulai}:${q.periodeSelesai}`)).size > 1;
  return { text: formatPeriod(starts[0], ends.at(-1)), distinct };
});
const countText = computed(() => {
  const base = `${formatNumber(chosen.value.length)} dari ${formatNumber(choices.value.quotas.length)} kebutuhan dipilih`;
  return search.value.trim() ? `${base}, ${formatNumber(shown.value.length)} cocok dengan pencarian.` : `${base}.`;
});
// Kuota dikelompokkan per divisi (koreksi pengguna 2026-11-16: kartu per kuota mengulang nama divisi dan sulit dipilih per
// divisi). Kepala kelompok punya kotak centang untuk semua kuota divisi itu.
const groups = computed(() => {
  const map = new Map();
  for (const q of shown.value) map.set(q.division.name, [...(map.get(q.division.name) ?? []), q]);
  return [...map.entries()].map(([name, quotas]) => {
    const count = quotas.filter((q) => selected.value.includes(q.id)).length;
    return { name, quotas, all: count === quotas.length, some: count > 0 && count < quotas.length };
  });
});
function toggleGroup(group) {
  const ids = group.quotas.map((q) => q.id);
  selected.value = group.all ? selected.value.filter((id) => !ids.includes(id)) : [...new Set([...selected.value, ...ids])];
}
const allShownChosen = computed(() => shown.value.length > 0 && shown.value.every((q) => selected.value.includes(q.id)));
function toggleShown() {
  const ids = shown.value.map((q) => q.id);
  selected.value = allShownChosen.value ? selected.value.filter((id) => !ids.includes(id)) : [...new Set([...selected.value, ...ids])];
}

async function submit() {
  formError.value = '';
  if (!form.value.schoolId || !chosen.value.length) {
    formError.value = 'Pilih sekolah tujuan dan minimal satu kebutuhan PKL.';
    return;
  }
  saving.value = true;
  try {
    const { message } = await generateLetter({ type: 'permohonan', schoolId: form.value.schoolId, requestIds: chosen.value.map((q) => q.id) });
    emit('created', message);
    open.value = false;
  } catch (error) {
    formError.value = error.message;
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseDialog
    ref="dialog"
    v-model:open="open"
    size="lg"
    title="Buat surat permohonan peserta PKL"
    :dirty="Boolean(form.schoolId || selected.length)"
  >
    <!-- Mulai 1024px dua panel setinggi modal, masing-masing digulir sendiri, supaya daftar kuota memakai seluruh tinggi
         yang ada dan pratinjau tidak mendorong modal ikut digulir (koreksi pengguna 2026-11-16). -->
    <form
      :id="formId"
      class="grid gap-6 lg:h-[min(42rem,calc(100dvh-14rem))] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-0"
      novalidate
      @submit.prevent="submit"
    >
      <div class="flex min-h-0 min-w-0 flex-col gap-4 lg:pr-6">
        <InlineAlert
          v-if="formError"
          tone="bahaya"
        >
          {{ formError }}
        </InlineAlert>
        <BaseField
          v-slot="field"
          label="Sekolah tujuan"
        >
          <FilterCombobox
            :id="field.id"
            v-model="form.schoolId"
            :options="choices.schools"
            noun="sekolah"
            :all-option="false"
            placeholder="Ketik atau pilih sekolah"
            :loading="choices.state === 'loading'"
          />
        </BaseField>

        <fieldset class="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
          <legend class="mb-1 text-base font-medium text-teks">
            Kebutuhan PKL
          </legend>
          <p class="text-sm text-teks-lembut">
            Centang kebutuhan berstatus Disetujui atau Dibuka, atau centang nama divisi untuk semua kebutuhannya. Setiap kebutuhan menjadi satu baris di surat.
          </p>
          <InlineAlert
            v-if="choices.state === 'error'"
            tone="bahaya"
          >
            Daftar kebutuhan tidak dapat dimuat. {{ choices.message }}
            <BaseButton
              variant="text"
              class="ml-2"
              @click="load"
            >
              Coba lagi
            </BaseButton>
          </InlineAlert>
          <p
            v-else-if="choices.state === 'loading'"
            class="rounded-lg border border-dashed border-garis px-4 py-6 text-center text-sm text-teks-lembut"
          >
            Memuat kebutuhan…
          </p>
          <p
            v-else-if="!choices.quotas.length"
            class="rounded-lg border border-dashed border-garis px-4 py-6 text-center text-sm text-teks-lembut"
          >
            Belum ada kebutuhan berstatus Disetujui atau Dibuka. Setujui kebutuhan PKL di menu Kebutuhan PKL lebih dulu.
          </p>
          <template v-else>
            <div class="flex flex-wrap items-center gap-2">
              <div class="relative min-w-0 flex-1 basis-56">
                <label
                  :for="searchId"
                  class="sr-only"
                >Cari kebutuhan</label>
                <AppIcon
                  :icon="Search"
                  class="pointer-events-none absolute left-3 top-3 text-teks-samar"
                />
                <input
                  :id="searchId"
                  v-model="search"
                  type="search"
                  autocomplete="off"
                  placeholder="Cari divisi, workshop, jurusan, atau nomor"
                  class="h-11 w-full rounded-full border border-garis-kuat bg-permukaan pl-10 pr-4 text-sm text-teks placeholder:text-teks-samar"
                >
              </div>
              <BaseButton
                variant="text"
                :disabled="!shown.length"
                @click="toggleShown"
              >
                {{ allShownChosen ? 'Kosongkan pilihan' : 'Pilih semua' }}
              </BaseButton>
            </div>
            <p
              class="text-sm tabular-nums text-teks-lembut"
              aria-live="polite"
            >
              {{ countText }}
            </p>
            <div class="min-h-0 overflow-y-auto rounded-lg border border-garis max-lg:max-h-[28rem] lg:flex-1">
              <p
                v-if="!shown.length"
                class="px-4 py-6 text-center text-sm text-teks-lembut"
              >
                Tidak ada kebutuhan yang cocok dengan pencarian ini.
              </p>
              <section
                v-for="group in groups"
                :key="group.name"
                data-grup
                class="border-b border-garis last:border-b-0"
              >
                <label class="sticky top-0 z-10 flex cursor-pointer items-center gap-3 bg-permukaan-2 px-4 py-2.5">
                  <input
                    type="checkbox"
                    class="size-[1.125rem] shrink-0 accent-tautan"
                    :checked="group.all"
                    :indeterminate="group.some"
                    @change="toggleGroup(group)"
                  >
                  <span
                    data-divisi
                    class="min-w-0 flex-1 truncate text-sm font-semibold text-teks"
                  >{{ group.name }}</span>
                  <span class="shrink-0 text-xs tabular-nums text-teks-lembut">{{ group.quotas.length }} kebutuhan</span>
                </label>
                <ul class="divide-y divide-garis">
                  <li
                    v-for="q in group.quotas"
                    :key="q.id"
                    data-kuota
                  >
                    <label
                      class="flex cursor-pointer items-start gap-3 py-2.5 pl-4 pr-4 transition-colors duration-150"
                      :class="selected.includes(q.id) ? 'bg-primer-lembut' : 'hover:bg-permukaan-2'"
                    >
                      <input
                        v-model="selected"
                        type="checkbox"
                        :value="q.id"
                        class="mt-0.5 size-[1.125rem] shrink-0 accent-tautan"
                      >
                      <span class="grid min-w-0 flex-1 gap-0.5">
                        <span class="flex items-baseline justify-between gap-3">
                          <span class="truncate text-sm font-medium text-teks">{{ q.workshop?.name ?? 'Tanpa workshop' }}</span>
                          <span class="shrink-0 text-sm font-semibold tabular-nums text-teks">{{ q.jumlah }} orang</span>
                        </span>
                        <!-- Status ditulis sebagai teks, bukan chip: chip turun ke baris sendiri di kolom sempit dan latarnya
                             menyatu dengan latar baris yang tercentang. -->
                        <span class="text-xs tabular-nums text-teks-lembut">
                          {{ q.nomor }} · {{ formatPeriod(q.periodeMulai, q.periodeSelesai) }} · {{ statusLabel(q.status) }}
                        </span>
                        <span
                          v-if="q.majors.length"
                          class="truncate text-xs text-teks-lembut"
                          :title="majorsOf(q)"
                        >{{ majorsOf(q) }}</span>
                      </span>
                    </label>
                  </li>
                </ul>
              </section>
            </div>
          </template>
        </fieldset>
      </div>

      <!-- Pratinjau: isi tabel dan periode seperti yang akan tercetak, supaya HRD tahu hasilnya sebelum membuat. Total dan
           periode di atas, tetap terlihat saat tabelnya digulir. -->
      <section
        data-pratinjau
        aria-labelledby="judul-pratinjau-permohonan"
        class="flex min-h-0 min-w-0 flex-col gap-3 border-garis max-lg:border-t max-lg:pt-6 lg:border-l lg:pl-6"
      >
        <h3
          id="judul-pratinjau-permohonan"
          class="text-base font-semibold text-teks"
        >
          Pratinjau isi surat
        </h3>
        <p
          v-if="!chosen.length"
          class="grid flex-1 place-items-center rounded-lg border border-dashed border-garis px-6 py-10 text-center text-sm text-teks-lembut"
        >
          Belum ada kebutuhan dipilih. Kebutuhan yang dicentang tampil di sini sebagai baris tabel surat.
        </p>
        <template v-else>
          <dl class="grid grid-cols-2 gap-3">
            <div class="rounded-lg bg-permukaan-2 px-4 py-3">
              <dt class="text-xs text-teks-lembut">
                Total peserta
              </dt>
              <dd class="text-xl font-bold tabular-nums text-teks">
                {{ formatNumber(totalPeserta) }} orang
              </dd>
            </div>
            <div class="rounded-lg bg-permukaan-2 px-4 py-3">
              <dt class="text-xs text-teks-lembut">
                Periode di surat
              </dt>
              <dd class="text-sm font-semibold tabular-nums text-teks">
                {{ periode.text }}
              </dd>
            </div>
          </dl>
          <p
            v-if="periode.distinct"
            class="text-xs text-teks-lembut"
          >
            Periode kebutuhan berbeda, jadi surat memakai satu periode dari tanggal mulai paling awal sampai tanggal selesai paling akhir.
          </p>
          <div class="min-h-0 flex-1 overflow-y-auto rounded-lg border border-garis">
            <table class="w-full table-fixed text-left text-sm">
              <colgroup>
                <col class="w-10">
                <col>
                <col class="w-20">
                <col class="w-[38%]">
              </colgroup>
              <thead class="sticky top-0 bg-permukaan-2 text-xs font-semibold text-teks-lembut">
                <tr>
                  <th
                    scope="col"
                    class="px-3 py-2"
                  >
                    No
                  </th>
                  <th
                    scope="col"
                    class="px-3 py-2"
                  >
                    Divisi
                  </th>
                  <th
                    scope="col"
                    class="px-3 py-2"
                  >
                    Jumlah
                  </th>
                  <th
                    scope="col"
                    class="px-3 py-2"
                  >
                    Jurusan
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-garis align-top">
                <tr
                  v-for="(q, i) in chosen"
                  :key="q.id"
                >
                  <td class="px-3 py-2 tabular-nums text-teks-lembut">
                    {{ i + 1 }}
                  </td>
                  <td class="px-3 py-2">
                    <span class="block font-medium text-teks">{{ q.division.name }}</span>
                    <span
                      v-if="q.workshop"
                      class="block text-xs text-teks-lembut"
                    >{{ q.workshop.name }}</span>
                  </td>
                  <td class="whitespace-nowrap px-3 py-2 tabular-nums">
                    {{ q.jumlah }} orang
                  </td>
                  <td class="px-3 py-2 text-xs text-teks-lembut">
                    {{ majorsOf(q) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </section>
    </form>

    <template #footer>
      <div class="flex items-center justify-end gap-3">
        <span class="mr-auto text-sm tabular-nums text-teks-lembut">{{ formatNumber(chosen.length) }} kebutuhan, {{ formatNumber(totalPeserta) }} peserta</span>
        <BaseButton
          variant="text"
          class="max-md:hidden"
          @click="dialog.requestClose()"
        >
          Batal
        </BaseButton>
        <BaseButton
          type="submit"
          :form="formId"
          :loading="saving"
          loading-text="Membuat…"
        >
          Buat draft surat
        </BaseButton>
      </div>
    </template>
  </BaseDialog>
</template>
