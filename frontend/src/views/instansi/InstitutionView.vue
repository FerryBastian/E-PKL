<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getInstitution, institutionDetail, saveInstitution, searchInstitutions } from '../../api/my';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ErrorSummary from '../../components/ErrorSummary.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import PageIntro from '../../components/PageIntro.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextInput from '../../components/TextInput.vue';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Identitas instansi akun pemohon (instruksi bagian 4). Hanya instansi yang mendaftarkan PKL, jadi setiap akun menautkan
// diri ke satu sekolah atau kampus. Data dicari dari sumber data sekolah/kampus lewat backend; isian manual selalu ada.
const auth = useAuthStore();
const toast = useToastStore();
const route = useRoute();
const router = useRouter();

const page = ref({ state: 'loading', school: null, locked: false, lookup: { sekolah: null, kampus: null } });
const editing = ref(false);

async function load() {
  page.value = { ...page.value, state: 'loading' };
  try {
    const data = await getInstitution();
    page.value = { state: 'ready', ...data };
    editing.value = !data.school;
  } catch {
    page.value = { ...page.value, state: 'error' };
  }
}
onMounted(load);

const typeOptions = [
  { value: 'smk', label: 'SMK' },
  { value: 'sma', label: 'SMA atau MA' },
  { value: 'universitas', label: 'Universitas' },
  { value: 'politeknik', label: 'Politeknik' },
  { value: 'lainnya', label: 'Lainnya (institut, sekolah tinggi, akademi)' },
];
const typeLabel = (value) => typeOptions.find((option) => option.value === value)?.label ?? value;

// Pencarian: jenis sekolah atau kampus, minimal 3 huruf, ditunda sebentar supaya tidak memanggil sumber data setiap ketukan.
const kind = ref('sekolah');
const query = ref('');
const results = ref({ state: 'idle', items: [], message: '' });
const source = computed(() => page.value.lookup[kind.value]);
let timer = null;
let latest = 0;
watch([kind, query], () => {
  clearTimeout(timer);
  const q = query.value.trim();
  if (!source.value || q.length < 3) {
    results.value = { state: 'idle', items: [], message: '' };
    return;
  }
  timer = setTimeout(async () => {
    const ticket = ++latest;
    results.value = { state: 'loading', items: [], message: '' };
    try {
      const { items } = await searchInstitutions(kind.value, q);
      if (ticket === latest) results.value = { state: 'ready', items, message: '' };
    } catch (error) {
      if (ticket === latest) results.value = { state: 'error', items: [], message: error.message || 'Pencarian sedang tidak tersedia. Isi identitas instansi secara manual.' };
    }
  }, 400);
});
onBeforeUnmount(() => clearTimeout(timer));

const blank = () => ({ npsn: '', kampusId: '', name: '', type: null, address: '', city: '', province: '' });
const form = reactive(blank());
const filled = ref(false);
const picking = ref(null);

async function pick(item) {
  picking.value = item.id;
  let chosen = item;
  try {
    // Hasil pencarian sekolah dari API Indonesia belum memuat alamat dan wilayah; ambil detailnya.
    if (!item.complete) chosen = await institutionDetail(item.kind, item.id);
  } catch {
    chosen = item;
  } finally {
    picking.value = null;
  }
  Object.assign(form, {
    npsn: chosen.npsn ?? '', kampusId: chosen.kampusId ?? '', name: chosen.name ?? '', type: chosen.type ?? null,
    address: chosen.address ?? '', city: chosen.city ?? '', province: chosen.province ?? '',
  });
  filled.value = true;
}
function fillManually() {
  Object.assign(form, blank(), { name: query.value.trim(), type: kind.value === 'kampus' ? null : form.type });
  filled.value = true;
}
const showForm = computed(() => filled.value || !source.value);

function startChange() {
  Object.assign(form, blank());
  filled.value = false;
  query.value = '';
  editing.value = true;
}

const ids = { name: 'i-nama', type: 'i-jenis', npsn: 'i-npsn', address: 'i-alamat', city: 'i-kota', province: 'i-provinsi', kampusId: 'i-nama' };
const errors = ref({});
const formError = ref('');
const saving = ref(false);
const summary = computed(() => Object.entries(errors.value).map(([field, message]) => ({ id: ids[field] ?? ids.name, message })));

const redirectTarget = () => {
  const target = route.query.redirect;
  return typeof target === 'string' && target.startsWith('/') && !target.startsWith('//') ? target : { name: 'pengajuan-saya' };
};

async function submit() {
  errors.value = {};
  formError.value = '';
  saving.value = true;
  const firstTime = !page.value.school;
  try {
    const { data } = await saveInstitution({ ...form });
    await auth.reloadProfile();
    page.value = { state: 'ready', ...data };
    editing.value = false;
    toast.success(`Akun Anda tertaut ke ${data.school.name}.`);
    if (firstTime) router.replace(redirectTarget());
  } catch (error) {
    if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else formError.value = error.message;
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="flex max-w-3xl flex-col gap-4 lg:gap-6">
    <PageIntro description="Pendaftaran PKL dilakukan oleh sekolah atau kampus. Tautkan akun ini ke instansi yang Anda wakili; beberapa guru atau staf dari instansi yang sama bisa memakai akun masing-masing dan melihat pengajuan yang sama." />

    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat identitas instansi…"
    />
    <StateMessage
      v-else-if="page.state === 'error'"
      kind="error"
      message="Identitas instansi tidak dapat dimuat. Periksa koneksi lalu coba lagi."
    >
      <BaseButton
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>

    <template v-else>
      <section
        v-if="page.school && !editing"
        class="flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
        aria-labelledby="judul-instansi"
      >
        <div class="flex flex-col gap-1">
          <h2
            id="judul-instansi"
            class="text-xl font-semibold"
          >
            {{ page.school.name }}
          </h2>
          <p class="text-base text-teks-lembut">
            {{ [typeLabel(page.school.type), page.school.npsn && `NPSN ${page.school.npsn}`].filter(Boolean).join(', ') }}
          </p>
        </div>
        <dl class="grid gap-x-6 gap-y-2 text-base sm:grid-cols-[9rem_1fr]">
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Alamat
          </dt>
          <dd>{{ page.school.address || '-' }}</dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Kab/Kota
          </dt>
          <dd>{{ page.school.city || '-' }}</dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Provinsi
          </dt>
          <dd>{{ page.school.province || '-' }}</dd>
        </dl>
        <InlineAlert
          :tone="page.school.mouAktif ? 'sukses' : 'info'"
          :title="page.school.mouAktif ? 'MOU aktif' : 'Belum ada MOU aktif'"
        >
          {{ page.school.mouAktif
            ? 'Instansi ini memiliki MOU aktif dengan perusahaan.'
            : 'Anda tetap bisa mendaftarkan siswa. HRD menyelesaikan MOU dengan instansi ini sebelum menerima peserta.' }}
        </InlineAlert>
        <div class="flex flex-col items-start gap-2">
          <BaseButton
            variant="secondary"
            :disabled="page.locked"
            @click="startChange"
          >
            Ganti instansi
          </BaseButton>
          <p
            v-if="page.locked"
            class="text-sm text-teks-lembut"
          >
            Instansi tidak bisa diganti karena akun ini sudah mengirim pengajuan. Hubungi HRD bila perlu dikoreksi.
          </p>
        </div>
      </section>

      <form
        v-else
        class="flex flex-col gap-6 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
        novalidate
        @submit.prevent="submit"
      >
        <ErrorSummary :errors="summary" />
        <InlineAlert
          v-if="formError"
          tone="bahaya"
        >
          {{ formError }}
        </InlineAlert>

        <fieldset class="flex flex-col gap-2">
          <legend class="mb-1 text-sm font-medium text-teks">
            Jenis instansi
          </legend>
          <div class="grid grid-cols-2 gap-2 sm:max-w-sm">
            <label
              v-for="option in [{ value: 'sekolah', label: 'Sekolah' }, { value: 'kampus', label: 'Kampus' }]"
              :key="option.value"
              class="flex h-11 cursor-pointer items-center justify-center rounded-md border text-sm font-medium has-[:checked]:border-primer has-[:checked]:bg-primer-lembut has-[:checked]:text-primer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primer"
              :class="kind === option.value ? '' : 'border-garis-kuat text-teks'"
            >
              <input
                v-model="kind"
                type="radio"
                name="jenis-instansi"
                :value="option.value"
                class="sr-only"
                @change="filled = false"
              >
              {{ option.label }}
            </label>
          </div>
        </fieldset>

        <section
          v-if="source && !filled"
          class="flex flex-col gap-3"
        >
          <BaseField
            v-slot="field"
            :label="kind === 'sekolah' ? 'Cari nama sekolah atau NPSN' : 'Cari nama atau singkatan kampus'"
            hint="Ketik minimal 3 huruf, lalu pilih instansi Anda dari hasilnya."
          >
            <TextInput
              :id="field.id"
              v-model="query"
              type="search"
              autocomplete="off"
              :described-by="field.describedBy"
            />
          </BaseField>
          <p
            v-if="results.state === 'loading'"
            class="text-sm text-teks-lembut"
            role="status"
          >
            Mencari…
          </p>
          <InlineAlert
            v-else-if="results.state === 'error'"
            tone="info"
          >
            {{ results.message }}
          </InlineAlert>
          <p
            v-else-if="results.state === 'ready' && !results.items.length"
            class="text-sm text-teks-lembut"
            role="status"
          >
            Tidak ada {{ kind === 'sekolah' ? 'sekolah' : 'kampus' }} yang cocok.
          </p>
          <ul
            v-if="results.items.length"
            class="flex flex-col divide-y divide-garis overflow-hidden rounded-md border border-garis"
            aria-label="Hasil pencarian instansi"
          >
            <li
              v-for="item in results.items"
              :key="item.id"
            >
              <button
                type="button"
                class="flex w-full flex-col items-start gap-0.5 px-4 py-3 text-left hover:bg-permukaan-2 disabled:opacity-60"
                :disabled="picking !== null"
                @click="pick(item)"
              >
                <span class="font-medium text-teks">{{ item.name }}</span>
                <span class="text-sm text-teks-lembut">
                  {{ [item.jenis, item.status, item.city, item.province, item.npsn && `NPSN ${item.npsn}`].filter(Boolean).join(', ') }}
                </span>
                <span
                  v-if="picking === item.id"
                  class="text-sm text-teks-lembut"
                >Mengambil alamat…</span>
              </button>
            </li>
          </ul>
          <BaseButton
            variant="text"
            class="self-start"
            @click="fillManually"
          >
            Instansi tidak ada di daftar? Isi manual
          </BaseButton>
        </section>

        <p
          v-if="!source"
          class="text-sm text-teks-lembut"
        >
          Pencarian {{ kind === 'sekolah' ? 'sekolah' : 'kampus' }} belum tersedia. Isi identitas instansi di bawah.
        </p>

        <section
          v-if="showForm"
          class="flex flex-col gap-4"
        >
          <BaseField
            :id="ids.name"
            v-slot="field"
            label="Nama instansi"
            :error="errors.name"
          >
            <TextInput
              :id="field.id"
              v-model="form.name"
              autocomplete="organization"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <div class="grid gap-4 md:grid-cols-2">
            <BaseField
              :id="ids.type"
              v-slot="field"
              label="Jenis"
              :error="errors.type"
            >
              <SelectInput
                :id="field.id"
                v-model="form.type"
                :options="typeOptions"
                placeholder="Pilih jenis"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
            <BaseField
              v-if="kind === 'sekolah'"
              :id="ids.npsn"
              v-slot="field"
              label="NPSN (jika ada)"
              :error="errors.npsn"
            >
              <TextInput
                :id="field.id"
                v-model="form.npsn"
                inputmode="numeric"
                autocomplete="off"
                class="font-mono"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
          </div>
          <BaseField
            :id="ids.address"
            v-slot="field"
            label="Alamat"
            :error="errors.address"
          >
            <TextInput
              :id="field.id"
              v-model="form.address"
              autocomplete="street-address"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <div class="grid gap-4 md:grid-cols-2">
            <BaseField
              :id="ids.city"
              v-slot="field"
              label="Kabupaten atau kota"
              :error="errors.city"
            >
              <TextInput
                :id="field.id"
                v-model="form.city"
                autocomplete="address-level2"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
            <BaseField
              :id="ids.province"
              v-slot="field"
              label="Provinsi"
              :error="errors.province"
            >
              <TextInput
                :id="field.id"
                v-model="form.province"
                autocomplete="address-level1"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
          </div>
        </section>

        <div
          v-if="showForm || page.school"
          class="flex flex-col-reverse gap-3 border-t border-garis pt-4 md:flex-row md:justify-end"
        >
          <BaseButton
            v-if="page.school"
            variant="text"
            @click="editing = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            v-if="filled && source"
            variant="text"
            @click="filled = false"
          >
            Cari ulang
          </BaseButton>
          <BaseButton
            v-if="showForm"
            type="submit"
            :loading="saving"
            loading-text="Menyimpan…"
            class="max-md:w-full"
          >
            Simpan identitas instansi
          </BaseButton>
        </div>
      </form>
    </template>
  </div>
</template>
