<script setup>
import { useErrorReset } from '../../lib/use-error-reset';
import { computed, onMounted, reactive, ref } from 'vue';
import { authOptions } from '../../api/auth';
import { createJobMapping, deleteJobMapping, listJobMappings, updateJobMapping } from '../../api/job-mappings';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import PageIntro from '../../components/PageIntro.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDateTime } from '../../lib/format';
import { useToastStore } from '../../stores/toast';

// Pemetaan jabatan DBIS ke role E-PKL (2026-11-13). Karyawan masuk dengan username DBIS; role E-PKL-nya diambil dari
// jabatan di sini, kecuali superadmin mengatur role akunnya sendiri di menu Pengguna. "Belum diberi akses" disimpan
// sebagai role kosong; SelectInput butuh nilai string, jadi dipakai 'none'.
const toast = useToastStore();
const NONE = 'none';
const roleOptions = [
  { value: NONE, label: 'Belum diberi akses' },
  { value: 'hrd', label: 'HRD' },
  { value: 'divisi', label: 'PIC Divisi (divisi dari DBIS)' },
];
const toRole = (value) => (value === NONE ? null : value);

const page = ref({ state: 'loading', items: [] });
const dbisLogin = ref(true);
async function load() {
  try {
    page.value = { state: 'ready', items: await listJobMappings() };
  } catch {
    page.value = { state: 'error', items: [] };
  }
}
onMounted(async () => {
  load();
  try {
    dbisLogin.value = (await authOptions()).dbis;
  } catch {
    dbisLogin.value = true;
  }
});
const unmapped = computed(() => page.value.items.filter((m) => !m.role).length);

const actionError = ref('');
const busy = ref(null);
async function act(key, fn) {
  actionError.value = '';
  busy.value = key;
  try {
    const { data, message } = await fn();
    page.value = { state: 'ready', items: data };
    toast.success(message);
  } catch (error) {
    actionError.value = error.message;
  } finally {
    busy.value = null;
  }
}
const changeRole = (row, value) => act(row.id, () => updateJobMapping(row.id, toRole(value)));
const remove = (row) => act(`hapus-${row.id}`, () => deleteJobMapping(row.id));

const form = reactive({ jabatan: '', role: 'divisi' });
const errors = ref({});
useErrorReset(errors, () => form);
async function add() {
  errors.value = {};
  actionError.value = '';
  busy.value = 'tambah';
  try {
    const { data, message } = await createJobMapping({ jabatan: form.jabatan, role: toRole(form.role) });
    page.value = { state: 'ready', items: data };
    toast.success(message);
    form.jabatan = '';
  } catch (error) {
    if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else actionError.value = error.message;
  } finally {
    busy.value = null;
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro description="Karyawan DTECH dan BMI masuk dengan username dan kata sandi DBIS. Role DIIP mereka diambil dari jabatan di DBIS; divisi dan workshop PIC Divisi ikut dari DBIS." />

    <InlineAlert
      v-if="!dbisLogin"
      tone="warn"
      title="Login karyawan belum aktif"
    >
      DBIS belum tersambung, jadi karyawan belum bisa masuk dengan username DBIS. Pemetaan di sini tetap bisa disiapkan lebih dulu.
    </InlineAlert>
    <InlineAlert
      v-if="actionError"
      tone="bahaya"
    >
      {{ actionError }}
    </InlineAlert>

    <form
      class="flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:flex-row md:items-start md:p-6"
      novalidate
      @submit.prevent="add"
    >
      <BaseField
        v-slot="field"
        label="Jabatan di DBIS"
        hint="Tulis persis seperti di DBIS. Huruf besar kecil tidak dibedakan."
        :error="errors.jabatan"
        class="md:flex-1"
      >
        <TextInput
          :id="field.id"
          v-model="form.jabatan"
          autocomplete="off"
          :invalid="field.invalid"
          :described-by="field.describedBy"
        />
      </BaseField>
      <BaseField
        v-slot="field"
        label="Role di DIIP"
        class="md:w-64"
      >
        <SelectInput
          :id="field.id"
          v-model="form.role"
          :options="roleOptions"
        />
      </BaseField>
      <BaseButton
        type="submit"
        class="md:mt-7"
        :loading="busy === 'tambah'"
        loading-text="Menyimpan…"
      >
        Tambah jabatan
      </BaseButton>
    </form>

    <section
      aria-labelledby="judul-pemetaan"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <div class="flex flex-col gap-1 border-b border-garis px-4 py-3 md:px-6">
        <h2
          id="judul-pemetaan"
          class="text-lg font-semibold"
        >
          Jabatan
        </h2>
        <p class="max-w-prose text-sm text-teks-lembut">
          Jabatan yang belum dikenal muncul di sini otomatis saat karyawannya mencoba masuk. Perubahan role langsung berlaku; karyawannya diminta masuk lagi. Akun yang rolenya diatur manual di menu Pengguna tidak ikut berubah.
        </p>
        <p
          v-if="unmapped"
          class="text-sm font-medium text-teks"
        >
          {{ unmapped }} jabatan belum diberi akses.
        </p>
      </div>
      <StateMessage
        v-if="page.state === 'loading'"
        kind="loading"
        message="Memuat pemetaan jabatan…"
      />
      <StateMessage
        v-else-if="page.state === 'error'"
        kind="error"
        message="Pemetaan jabatan tidak dapat dimuat. Periksa koneksi lalu coba lagi."
      >
        <BaseButton
          variant="secondary"
          @click="load"
        >
          Coba lagi
        </BaseButton>
      </StateMessage>
      <StateMessage
        v-else-if="!page.items.length"
        kind="empty"
        message="Belum ada jabatan. Tambahkan jabatan di atas, atau tunggu karyawan pertama mencoba masuk."
      />
      <ul
        v-else
        class="divide-y divide-garis"
      >
        <li
          v-for="row in page.items"
          :key="row.id"
          class="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6"
        >
          <div class="flex min-w-0 flex-col gap-0.5">
            <span class="flex flex-wrap items-center gap-2">
              <span class="font-medium text-teks">{{ row.jabatan }}</span>
              <StatusChip
                v-if="!row.role"
                value="belum_diberi_akses"
              />
            </span>
            <span class="text-sm text-teks-lembut">
              {{ row.jumlahAkun }} akun karyawan<template v-if="row.lastSeenAt">, terakhir mencoba masuk {{ formatDateTime(row.lastSeenAt) }}</template>
            </span>
          </div>
          <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label
              :for="`role-${row.id}`"
              class="sr-only"
            >Role untuk jabatan {{ row.jabatan }}</label>
            <SelectInput
              :id="`role-${row.id}`"
              :model-value="row.role ?? NONE"
              :options="roleOptions"
              :disabled="busy === row.id"
              class="sm:w-64"
              @update:model-value="changeRole(row, $event)"
            />
            <BaseButton
              v-if="!row.jumlahAkun"
              variant="danger-soft"
              :loading="busy === `hapus-${row.id}`"
              loading-text="Menghapus…"
              :aria-label="`Hapus jabatan ${row.jabatan}`"
              @click="remove(row)"
            >
              Hapus
            </BaseButton>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>
