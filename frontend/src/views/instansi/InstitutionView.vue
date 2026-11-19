<script setup>
import { useErrorReset } from '../../lib/use-error-reset';
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { decideInstitutionAccount, getInstitution, listInstitutionAccounts, saveInstitution, searchInstitutions } from '../../api/my';
import { listPublicCompanies } from '../../api/public';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ErrorSummary from '../../components/ErrorSummary.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import InstitutionAccountsSection from '../../components/InstitutionAccountsSection.vue';
import InstitutionMouSection from '../../components/InstitutionMouSection.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { provinces } from '../../lib/provinces';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Identitas instansi akun pemohon (instruksi bagian 4). Hanya instansi yang mendaftarkan PKL, jadi setiap akun menautkan
// diri ke satu sekolah atau kampus. Jenis instansi dipilih sekali dan sekaligus menentukan sumber saran nama.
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
    // Persetujuan bergabung bisa terjadi saat akun ini sedang masuk; profil dimuat ulang supaya menu ikut terbuka.
    if (Boolean(data.menunggu) !== Boolean(auth.user?.institutionPending)) auth.reloadProfile().catch(() => {});
  } catch {
    page.value = { ...page.value, state: 'error' };
  }
}
onMounted(load);
// Perusahaan pemakai E-PKL: satu bagian MOU per perusahaan (docs/multi-perusahaan.md).
const companies = ref([]);
onMounted(async () => {
  try {
    companies.value = await listPublicCompanies();
  } catch {
    companies.value = [];
  }
});

// Dua jenis instansi yang ditanyakan ke pengguna; sekaligus menentukan sumber saran nama (data sekolah atau kampus).
// Jenis rinci yang disimpan (smk/sma/universitas/politeknik/lainnya, dipakai HRD) disimpulkan dari saran atau nama.
const groups = [
  { value: 'sekolah', label: 'SMK sederajat' },
  { value: 'kampus', label: 'Perguruan tinggi' },
];
const typeLabel = (type) => (['smk', 'sma'].includes(type) ? 'SMK sederajat' : 'Perguruan tinggi');
function detailedType() {
  const name = form.name.trim();
  if (form.group === 'sekolah') return /^(sma|man?|madrasah aliyah)\b/i.test(name) ? 'sma' : 'smk';
  if (form.group !== 'kampus') return '';
  if (picked.value?.type) return picked.value.type;
  if (/\buniversitas\b/i.test(name)) return 'universitas';
  return /\bpoliteknik\b/i.test(name) ? 'politeknik' : 'lainnya';
}

const blank = () => ({ npsn: '', name: '', group: null, address: '', city: '', province: null });
const form = reactive(blank());
const kind = computed(() => form.group);
const nameLabel = computed(() => ({ sekolah: 'Nama sekolah', kampus: 'Nama kampus' })[kind.value] ?? 'Nama instansi');

// Saran nama: setelah 3 huruf muncul daftar nama saja dari sumber data. Memilih saran hanya mengisi nama; nama di luar
// daftar tetap bisa dipakai. Pencarian ditunda sebentar supaya sumber data (berbayar) tidak dipanggil setiap ketukan.
const source = computed(() => (kind.value ? page.value.lookup[kind.value] : null));
const suggestions = ref({ state: 'idle', items: [] });
const listOpen = ref(false);
const active = ref(-1);
// Saran yang terakhir dipilih; id kampusnya hanya dikirim selama nama tidak diubah sesudahnya.
const picked = ref(null);
let timer = null;
let latest = 0;

function searchNames() {
  clearTimeout(timer);
  const q = form.name.trim();
  if (!source.value || q.length < 3 || q === picked.value?.name) {
    suggestions.value = { state: 'idle', items: [] };
    return;
  }
  timer = setTimeout(async () => {
    const ticket = ++latest;
    suggestions.value = { state: 'loading', items: [] };
    try {
      const { items } = await searchInstitutions(kind.value, q);
      if (ticket === latest) suggestions.value = { state: 'ready', items };
    } catch {
      if (ticket === latest) suggestions.value = { state: 'error', items: [] };
    }
    active.value = -1;
  }, 350);
}
watch(() => form.name, () => {
  if (picked.value && form.name !== picked.value.name) picked.value = null;
  listOpen.value = true;
  searchNames();
});
watch(kind, () => {
  picked.value = null;
  suggestions.value = { state: 'idle', items: [] };
});
onBeforeUnmount(() => clearTimeout(timer));

const showList = computed(() => listOpen.value && suggestions.value.state !== 'idle');
function choose(item) {
  picked.value = item;
  form.name = item.name;
  listOpen.value = false;
}
function onNameKey(event) {
  const items = suggestions.value.items;
  if (event.key === 'ArrowDown' && items.length) {
    event.preventDefault();
    listOpen.value = true;
    active.value = (active.value + 1) % items.length;
  } else if (event.key === 'ArrowUp' && items.length) {
    event.preventDefault();
    active.value = active.value <= 0 ? items.length - 1 : active.value - 1;
  } else if (event.key === 'Enter' && showList.value && active.value >= 0) {
    event.preventDefault();
    choose(items[active.value]);
  } else if (event.key === 'Escape' && showList.value) {
    event.preventDefault();
    listOpen.value = false;
  }
}
// Daftar ditutup sedikit terlambat supaya klik pada saran sempat tercatat sebelum input kehilangan fokus.
const closeLater = () => setTimeout(() => { listOpen.value = false; }, 150);

function startChange() {
  Object.assign(form, blank());
  picked.value = null;
  editing.value = true;
}

const ids = { type: 'i-jenis', group: 'i-jenis', name: 'i-nama', npsn: 'i-npsn', address: 'i-alamat', city: 'i-kota', province: 'i-provinsi', kampusId: 'i-nama' };
const errors = ref({});
useErrorReset(errors, () => form);
const formError = ref('');
const saving = ref(false);
// Ringkasan galat menyebut isiannya, karena pesan seperti "Wajib diisi." sama untuk beberapa isian.
const fieldLabels = { type: 'Jenis instansi', group: 'Jenis instansi', name: 'Nama', npsn: 'NPSN', address: 'Alamat lengkap', city: 'Kabupaten/kota', province: 'Provinsi', kampusId: 'Nama' };
const fieldOrder = Object.keys(fieldLabels);
const summary = computed(() => Object.entries(errors.value)
  .sort(([a], [b]) => fieldOrder.indexOf(a) - fieldOrder.indexOf(b))
  .map(([field, message]) => ({
  id: ids[field] ?? ids.name,
  message: fieldLabels[field] ? `${fieldLabels[field]}: ${message}` : message,
})));

// Galat sebuah isian hilang begitu isian itu diubah, supaya pesan lama tidak tertinggal setelah diperbaiki.
let lastValues = { ...form };
watch(form, () => {
  // Jenis instansi dikirim sebagai `type`, jadi perubahan `group` menghapus galat `type`.
  const changed = Object.keys(form).filter((key) => form[key] !== lastValues[key]).flatMap((key) => (key === 'group' ? ['group', 'type'] : [key]));
  lastValues = { ...form };
  if (changed.some((key) => errors.value[key])) {
    errors.value = Object.fromEntries(Object.entries(errors.value).filter(([key]) => !changed.includes(key)));
  }
});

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
    const { group, ...fields } = form;
    const { data } = await saveInstitution({
      ...fields,
      type: group ? detailedType() : '',
      province: form.province ?? '',
      npsn: kind.value === 'sekolah' ? form.npsn : '',
      kampusId: kind.value === 'kampus' && picked.value?.kampusId ? picked.value.kampusId : '',
    });
    await auth.reloadProfile();
    page.value = { state: 'ready', ...data };
    editing.value = false;
    toast.success(data.menunggu
      ? `Permintaan bergabung dengan ${data.school.name} dikirim. Sambil menunggu, Anda tetap bisa mendaftarkan siswa.`
      : `Akun Anda tertaut ke ${data.school.name}.`);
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
  <div class="mx-auto flex w-full max-w-2xl flex-col gap-4 lg:gap-6">
    <p class="max-w-prose text-base text-teks-lembut">
      Pendaftaran PKL dilakukan oleh sekolah atau kampus. Isi identitas instansi yang Anda wakili; rekan dari instansi yang sama bisa memakai akun masing-masing dan melihat pengajuan yang sama.
    </p>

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
        class="flex flex-col gap-5 rounded-lg border border-garis bg-permukaan p-5 md:p-8"
        aria-labelledby="judul-instansi"
      >
        <div class="flex flex-col gap-1">
          <p class="text-sm text-teks-lembut">
            {{ [typeLabel(page.school.type), page.school.npsn && `NPSN ${page.school.npsn}`].filter(Boolean).join(', ') }}
          </p>
          <h2
            id="judul-instansi"
            class="text-2xl font-semibold"
          >
            {{ page.school.name }}
          </h2>
        </div>
        <dl class="grid gap-x-6 gap-y-2 text-base sm:grid-cols-[9rem_1fr]">
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Alamat
          </dt>
          <dd>{{ page.school.address || '-' }}</dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Kabupaten/kota
          </dt>
          <dd>{{ page.school.city || '-' }}</dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Provinsi
          </dt>
          <dd>{{ page.school.province || '-' }}</dd>
        </dl>
        <div class="flex flex-col items-start gap-2 border-t border-garis pt-5">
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
      <!-- Akun yang menunggu persetujuan bergabung (2026-11-13): data bersama instansi belum terbuka. -->
      <InlineAlert
        v-if="page.school && !editing && page.menunggu"
        tone="warn"
        title="Menunggu persetujuan"
      >
        {{ page.penyetuju === 'hrd'
          ? `${page.school.name} sudah punya data di DIIP, jadi HRD memeriksa dulu bahwa akun ini milik perwakilan instansi.`
          : `Akun Anda menunggu persetujuan rekan yang sudah memakai akun ${page.school.name}. Minta mereka menyetujuinya di halaman Identitas instansi.` }}
        Sambil menunggu, Anda bisa mendaftarkan siswa dan melihat pengajuan kiriman Anda sendiri. Pengajuan rekan, Monitoring siswa, MOU, dan Chat HRD terbuka setelah disetujui.
      </InlineAlert>
      <!-- Status, unggah, dan riwayat MOU instansi per perusahaan, lalu akun instansi; tampil setelah instansi tersimpan
           dan akun ini disetujui. -->
      <template v-if="page.school && !editing && !page.menunggu">
        <InstitutionMouSection
          v-for="c in companies"
          :key="c.kode"
          :company="c"
        />
        <InstitutionAccountsSection
          :load="listInstitutionAccounts"
          :decide="decideInstitutionAccount"
        />
      </template>

      <form
        v-if="!page.school || editing"
        class="flex flex-col rounded-lg border border-garis bg-permukaan"
        novalidate
        @submit.prevent="submit"
      >
        <div class="flex flex-col gap-5 p-5 md:p-8">
          <ErrorSummary :errors="summary" />
          <InlineAlert
            v-if="formError"
            tone="bahaya"
          >
            {{ formError }}
          </InlineAlert>

          <h2 class="text-lg font-semibold">
            Instansi
          </h2>
          <fieldset
            :id="ids.type"
            tabindex="-1"
            class="flex flex-col gap-2"
            :aria-describedby="errors.type ? 'galat-jenis' : undefined"
          >
            <legend class="mb-2 text-sm font-medium text-teks">
              Jenis instansi
            </legend>
            <div class="grid grid-cols-2 gap-2">
              <label
                v-for="option in groups"
                :key="option.value"
                class="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-base has-[:checked]:border-tautan has-[:checked]:bg-primer-lembut has-[:checked]:font-medium has-[:checked]:text-tautan has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-tautan"
                :class="form.group === option.value ? '' : 'border-garis-kuat text-teks'"
              >
                <input
                  v-model="form.group"
                  type="radio"
                  name="jenis-instansi"
                  :value="option.value"
                  class="size-4 shrink-0 accent-tautan"
                >
                {{ option.label }}
              </label>
            </div>
            <p
              v-if="errors.type"
              id="galat-jenis"
              class="text-sm text-bahaya"
            >
              {{ errors.type }}
            </p>
          </fieldset>

          <BaseField
            :id="ids.name"
            v-slot="field"
            :label="nameLabel"
            :hint="source ? 'Ketik minimal 3 huruf untuk melihat saran. Nama yang tidak ada di saran tetap bisa dipakai.' : kind ? 'Ketik nama lengkap instansi.' : 'Pilih jenis instansi dulu untuk melihat saran nama.'"
            :error="errors.name"
          >
            <div class="relative">
              <TextInput
                :id="field.id"
                v-model="form.name"
                autocomplete="off"
                role="combobox"
                aria-autocomplete="list"
                :aria-expanded="showList ? 'true' : 'false'"
                aria-controls="saran-instansi"
                :aria-activedescendant="showList && active >= 0 ? `saran-${active}` : undefined"
                :invalid="field.invalid"
                :described-by="field.describedBy"
                @keydown="onNameKey"
                @focus="listOpen = true"
                @blur="closeLater"
              />
              <ul
                v-show="showList"
                id="saran-instansi"
                role="listbox"
                aria-label="Saran nama instansi"
                class="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-garis bg-permukaan py-1 shadow-lg"
              >
                <li
                  v-if="suggestions.state === 'loading'"
                  class="px-3 py-2 text-sm text-teks-lembut"
                  role="presentation"
                >
                  Mencari…
                </li>
                <li
                  v-else-if="suggestions.state === 'error' || !suggestions.items.length"
                  class="px-3 py-2 text-sm text-teks-lembut"
                  role="presentation"
                >
                  {{ suggestions.state === 'error' ? 'Saran sedang tidak tersedia. Lanjutkan mengetik nama lengkapnya.' : 'Tidak ada di daftar. Lanjutkan mengetik nama lengkapnya.' }}
                </li>
                <li
                  v-for="(item, i) in suggestions.items"
                  :id="`saran-${i}`"
                  :key="item.id"
                  role="option"
                  :aria-selected="i === active ? 'true' : 'false'"
                  class="cursor-pointer px-3 py-2.5 text-base text-teks"
                  :class="i === active ? 'bg-primer-lembut' : 'hover:bg-permukaan-2'"
                  @mousedown.prevent="choose(item)"
                >
                  {{ item.name }}
                </li>
              </ul>
            </div>
          </BaseField>

          <BaseField
            v-if="kind === 'sekolah'"
            :id="ids.npsn"
            v-slot="field"
            label="NPSN"
            hint="Opsional. 8 angka."
            :error="errors.npsn"
          >
            <TextInput
              :id="field.id"
              v-model="form.npsn"
              inputmode="numeric"
              autocomplete="off"
              maxlength="8"
              class="font-mono sm:max-w-48"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>

        <div class="flex flex-col gap-5 border-t border-garis p-5 md:p-8">
          <h2 class="text-lg font-semibold">
            Alamat instansi
          </h2>
          <BaseField
            :id="ids.address"
            v-slot="field"
            label="Alamat lengkap"
            hint="Nama jalan, nomor, kelurahan, dan kecamatan."
            :error="errors.address"
          >
            <TextArea
              :id="field.id"
              v-model="form.address"
              :rows="2"
              autocomplete="street-address"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <div class="grid gap-5 md:grid-cols-2">
            <BaseField
              :id="ids.city"
              v-slot="field"
              label="Kabupaten/kota"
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
              <SelectInput
                :id="field.id"
                v-model="form.province"
                :options="provinces"
                placeholder="Pilih provinsi"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
          </div>
        </div>

        <div class="flex flex-col-reverse gap-3 border-t border-garis px-5 py-4 md:flex-row md:justify-end md:px-8">
          <BaseButton
            v-if="page.school"
            variant="text"
            @click="editing = false"
          >
            Batal
          </BaseButton>
          <BaseButton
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
