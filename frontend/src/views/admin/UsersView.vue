<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { listDivisions, listWorkshops } from '../../api/references';
import { createUser, deleteUser, listUsers, resendPasswordLink, updateUser } from '../../api/users';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import PageIntro from '../../components/PageIntro.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDateTime } from '../../lib/format';
import { roleLabels } from '../../lib/status';
import { useUrlList } from '../../lib/use-url-list';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

const auth = useAuthStore();
const toast = useToastStore();
const roleOptions = Object.entries(roleLabels).map(([value, label]) => ({ value, label }));
// Akun instansi dan mahasiswa dibuat lewat login Google, jadi admin hanya membuat akun staf (instruksi bagian 4).
const staffRoleOptions = roleOptions.filter((option) => !['pemohon', 'mahasiswa'].includes(option.value));

const { filters, perPage, pageSizes, setPerPage, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  ({ role, search, page, limit, sort }) => listUsers({ role, search, page, limit, sort }),
  { params: { role: 'peran', search: 'cari' }, sort: 'name' },
);
const activeFilters = computed(() => (filters.value.role ? [{ key: 'role', label: roleLabels[filters.value.role] ?? filters.value.role }] : []));

const divisions = ref([]);
const workshops = ref([]);
onMounted(async () => {
  try {
    const [d, w] = await Promise.all([listDivisions(), listWorkshops()]);
    divisions.value = d.items.map((x) => ({ value: x.id, label: x.name }));
    workshops.value = w.items.map((x) => ({ value: x.id, label: x.name, divisionId: x.divisionId }));
  } catch {
    // Dropdown kosong; error simpan akan menjelaskan jika pilihan wajib tidak tersedia.
  }
});

const dialog = ref(false);
const editing = ref(null);
const form = reactive({ name: '', email: '', phone: '', role: 'hrd', divisionId: null, workshopId: null, isActive: true });
// Workshop tempat PIC bekerja mengisi otomatis form kebutuhan (kelak dari data karyawan DBIS). Pilihannya hanya
// workshop di divisi terpilih; mengganti divisi melepas workshop yang tidak lagi cocok.
const divisionWorkshops = computed(() => workshops.value.filter((w) => w.divisionId === form.divisionId));
watch(() => form.divisionId, () => {
  if (form.workshopId && !divisionWorkshops.value.some((w) => w.value === form.workshopId)) form.workshopId = null;
});
const errors = ref({});
const formError = ref('');
const saving = ref(false);
const isSelf = computed(() => editing.value?.id === auth.user.id);
const isApplicant = computed(() => ['pemohon', 'mahasiswa'].includes(editing.value?.role));

function openCreate() {
  editing.value = null;
  Object.assign(form, { name: '', email: '', phone: '', role: 'hrd', divisionId: null, workshopId: null, isActive: true });
  errors.value = {};
  formError.value = '';
  dialog.value = true;
}

function openEdit(user) {
  editing.value = user;
  Object.assign(form, { name: user.name, email: user.email, phone: user.phone ?? '', role: user.role, divisionId: user.divisionId, workshopId: user.workshopId, isActive: user.isActive });
  errors.value = {};
  formError.value = '';
  dialog.value = true;
}

async function save() {
  errors.value = {};
  formError.value = '';
  saving.value = true;
  const assignment = {
    divisionId: form.role === 'divisi' ? form.divisionId : null,
    workshopId: form.role === 'divisi' ? form.workshopId : null,
  };
  try {
    if (editing.value) {
      // Peran pemohon tidak dikirim karena tidak termasuk peran yang bisa diatur admin.
      const role = isApplicant.value ? {} : { role: form.role };
      await updateUser(editing.value.id, { name: form.name, phone: form.phone, ...role, ...assignment, isActive: form.isActive });
      toast.success(`Akun ${form.name} disimpan.`);
    } else {
      await createUser({ name: form.name, email: form.email, phone: form.phone, role: form.role, ...assignment });
      toast.success(`Akun dibuat. Tautan untuk membuat kata sandi dikirim ke ${form.email}.`);
    }
    dialog.value = false;
    await load();
  } catch (error) {
    if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else formError.value = error.message;
  } finally {
    saving.value = false;
  }
}

// Kembalikan peran karyawan DBIS ke Pemetaan jabatan (2026-11-13).
const following = ref(false);
async function followJabatan() {
  formError.value = '';
  following.value = true;
  try {
    await updateUser(editing.value.id, { ikutiJabatan: true });
    toast.success(`Peran ${editing.value.name} kembali mengikuti Pemetaan jabatan.`);
    dialog.value = false;
    await load();
  } catch (error) {
    formError.value = error.details?.[0]?.message ?? error.message;
  } finally {
    following.value = false;
  }
}

// Hapus permanen (2026-11-11): hanya untuk akun tanpa jejak kerja, mis. akun Google yang salah memilih jenis akun. Akun
// berdata ditolak server dengan alasannya; untuk akun seperti itu pakai Nonaktif di atas.
const removeDialog = ref(false);
const removing = ref(false);
const removeError = ref('');
function openRemove() {
  removeError.value = '';
  removeDialog.value = true;
}
async function confirmRemove() {
  removing.value = true;
  removeError.value = '';
  try {
    await deleteUser(editing.value.id);
    toast.success(`Akun ${editing.value.email} dihapus permanen.`);
    removeDialog.value = false;
    dialog.value = false;
    await load();
  } catch (error) {
    removeError.value = error.message;
  } finally {
    removing.value = false;
  }
}

const actionError = ref('');
const resending = ref(null);
async function resend(user) {
  actionError.value = '';
  resending.value = user.id;
  try {
    await resendPasswordLink(user.id);
    toast.success(`Tautan baru dikirim ke ${user.email}.`);
  } catch (error) {
    actionError.value = error.message;
  } finally {
    resending.value = null;
  }
}

const placement = (user) => (user.division ? [user.division.name, user.workshop?.name].filter(Boolean).join(', ') : user.school?.name ?? '');
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <InlineAlert
      v-if="actionError"
      tone="bahaya"
    >
      {{ actionError }}
    </InlineAlert>

    <PageIntro :description="auth.activeCompany ? `Akun HRD dan Divisi di daftar ini milik ${auth.activeCompany.namaSingkat}. Akun admin dan instansi dipakai bersama semua perusahaan.` : ''">
      <BaseButton
        @click="openCreate"
      >
        Tambah pengguna
      </BaseButton>
    </PageIntro>

    <section
      aria-label="Daftar pengguna"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <ListToolbar
        :search="filters.search"
        search-label="Cari nama atau email"
        :total="list.state === 'ready' ? list.total : null"
        noun="pengguna"
        :active="activeFilters"
        :inline-keys="['role']"
        @update:search="apply({ search: $event })"
        @remove="apply({ [$event]: '' })"
        @clear="apply({ role: '' })"
      >
        <template #inline>
          <BaseField
            v-slot="field"
            label="Peran"
            hide-label
          >
            <SelectInput
              :id="field.id"
              :model-value="filters.role"
              :options="[{ value: '', label: 'Semua peran' }, ...roleOptions]"
              @update:model-value="apply({ role: $event })"
            />
          </BaseField>
        </template>
      </ListToolbar>
      <StateMessage
        v-if="list.state === 'loading'"
        kind="loading"
        message="Memuat daftar pengguna…"
      />
      <StateMessage
        v-else-if="list.state === 'error'"
        kind="error"
        message="Daftar tidak dapat dimuat. Periksa koneksi lalu coba lagi."
      >
        <BaseButton
          variant="secondary"
          @click="load"
        >
          Coba lagi
        </BaseButton>
      </StateMessage>
      <StateMessage
        v-else-if="!list.items.length"
        kind="empty"
        :message="hasFilter ? 'Tidak ada pengguna yang cocok dengan filter ini.' : 'Belum ada pengguna selain akun awal.'"
      >
        <BaseButton
          v-if="hasFilter"
          variant="secondary"
          @click="clear"
        >
          Hapus filter
        </BaseButton>
      </StateMessage>

      <template v-else>
        <ul class="divide-y divide-garis md:hidden">
          <li
            v-for="(user, i) in list.items"
            :key="user.id"
            class="relative flex flex-col gap-1 py-4 pr-4 pl-12"
          >
            <span
              class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar"
              aria-hidden="true"
            >{{ offset + i + 1 }}</span>
            <div class="flex items-start justify-between gap-3">
              <span class="font-medium text-teks">{{ user.name }}</span>
              <StatusChip
                v-if="!user.isActive"
                value="nonaktif"
              />
            </div>
            <span class="break-all text-sm text-teks-lembut">{{ user.email }}</span>
            <span
              v-if="user.dbisId"
              class="text-sm text-teks-lembut"
            >Karyawan DBIS, {{ user.jabatan }}</span>
            <span class="text-sm text-teks-lembut">{{ roleLabels[user.role] }}<template v-if="placement(user)">, {{ placement(user) }}</template></span>
            <div class="mt-2 flex flex-col gap-2">
              <BaseButton
                variant="secondary"
                block
                @click="openEdit(user)"
              >
                Ubah akun
              </BaseButton>
              <BaseButton
                v-if="user.isActive && !user.lastLoginAt"
                variant="text"
                block
                :loading="resending === user.id"
                loading-text="Mengirim…"
                @click="resend(user)"
              >
                Kirim ulang tautan
              </BaseButton>
            </div>
          </li>
        </ul>

        <div class="hidden overflow-x-auto md:block">
          <table class="w-full text-left text-sm">
            <thead class="bg-permukaan-2 text-teks-lembut">
              <tr>
                <th
                  scope="col"
                  class="w-12 px-3 py-2 text-right font-medium"
                >
                  No
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Nama
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Peran
                </th>
                <th
                  scope="col"
                  class="hidden px-3 py-2 font-medium lg:table-cell"
                >
                  Terakhir masuk
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  <span class="sr-only">Aksi</span>
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-garis">
              <tr
                v-for="(user, i) in list.items"
                :key="user.id"
                class="align-top hover:bg-permukaan-2"
              >
                <td class="px-3 py-2 text-right tabular-nums text-teks-lembut">
                  {{ offset + i + 1 }}
                </td>
                <td class="px-3 py-2">
                  <span class="font-medium text-teks">{{ user.name }}</span>
                  <StatusChip
                    v-if="!user.isActive"
                    value="nonaktif"
                    class="ml-2"
                  />
                  <span class="block break-all text-teks-lembut">{{ user.email }}</span>
                  <span
                    v-if="user.dbisId"
                    class="block text-teks-lembut"
                  >Karyawan DBIS, {{ user.jabatan }}</span>
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ roleLabels[user.role] }}
                  <span
                    v-if="placement(user)"
                    class="block text-teks-lembut"
                  >{{ placement(user) }}</span>
                </td>
                <td class="hidden whitespace-nowrap px-3 py-2 tabular-nums text-teks lg:table-cell">
                  {{ user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Belum pernah' }}
                </td>
                <td class="px-3 py-1.5">
                  <div class="flex flex-wrap justify-end gap-2">
                    <BaseButton
                      v-if="user.isActive && !user.lastLoginAt"
                      variant="text"
                      compact
                      :loading="resending === user.id"
                      loading-text="Mengirim…"
                      @click="resend(user)"
                    >
                      Kirim ulang tautan
                    </BaseButton>
                    <BaseButton
                      variant="secondary"
                      compact
                      @click="openEdit(user)"
                    >
                      Ubah
                    </BaseButton>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <ListPager
          :page="filters.page"
          :page-count="pageCount"
          :per-page="perPage"
          :page-sizes="pageSizes"
          :total="list.total"
          noun="pengguna"
          @go="apply({ page: $event })"
          @size="setPerPage"
        />
      </template>
    </section>

    <BaseDialog
      v-model:open="dialog"
      size="lg"
      :title="editing ? `Ubah akun ${editing.name}` : 'Tambah pengguna'"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="save"
      >
        <InlineAlert
          v-if="formError"
          tone="bahaya"
        >
          {{ formError }}
        </InlineAlert>
        <!-- Karyawan dari DBIS (2026-11-13): nama dan divisi diperbarui dari DBIS setiap masuk; role dari Pemetaan jabatan
             kecuali diubah di sini. -->
        <InlineAlert
          v-if="editing?.dbisId"
          tone="info"
          :title="`Karyawan DBIS, ${editing.jabatan}`"
        >
          <p>
            Nama, divisi, dan workshop akun ini diperbarui dari DBIS setiap kali masuk.
            {{ editing.roleManual
              ? 'Perannya diatur manual di sini, jadi tidak mengikuti Pemetaan jabatan.'
              : 'Perannya mengikuti Pemetaan jabatan; mengubah peran di sini membuatnya diatur manual.' }}
          </p>
          <BaseButton
            v-if="editing.roleManual"
            variant="secondary"
            compact
            class="mt-2"
            :loading="following"
            loading-text="Menyimpan…"
            @click="followJabatan"
          >
            Ikuti Pemetaan jabatan
          </BaseButton>
        </InlineAlert>
        <div class="grid items-start gap-4 md:grid-cols-2">
          <BaseField
            v-slot="field"
            label="Nama"
            :error="errors.name"
          >
            <TextInput
              :id="field.id"
              v-model="form.name"
              autocomplete="off"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Email"
            :hint="editing ? 'Email tidak bisa diubah.' : 'Tautan untuk membuat kata sandi dikirim ke email ini.'"
            :error="errors.email"
          >
            <TextInput
              :id="field.id"
              v-model="form.email"
              type="email"
              autocomplete="off"
              :disabled="Boolean(editing)"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Nomor HP"
            optional
            hint="Pemberitahuan WhatsApp dikirim ke nomor ini, mendampingi email."
            :error="errors.phone"
          >
            <TextInput
              :id="field.id"
              v-model="form.phone"
              type="tel"
              inputmode="tel"
              autocomplete="off"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Peran"
            :hint="isSelf ? 'Peran akun Anda sendiri tidak bisa diubah.' : isApplicant ? 'Peran akun instansi atau mahasiswa tidak bisa diubah karena pengajuannya tertaut ke akun ini.' : ['hrd', 'divisi'].includes(form.role) && !editing ? `Akun ${form.role === 'hrd' ? 'HRD' : 'Divisi'} dibuat untuk ${auth.activeCompany?.namaSingkat ?? 'perusahaan aktif'}.` : ''"
            :error="errors.role"
          >
            <SelectInput
              :id="field.id"
              v-model="form.role"
              :options="isApplicant ? roleOptions : staffRoleOptions"
              :disabled="isSelf || isApplicant"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-if="form.role === 'divisi'"
            v-slot="field"
            label="Divisi"
            :error="errors.divisionId"
          >
            <SelectInput
              :id="field.id"
              v-model="form.divisionId"
              :options="divisions"
              placeholder="Pilih divisi"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-if="form.role === 'divisi' && form.divisionId"
            v-slot="field"
            label="Workshop"
            optional
            hint="Workshop tempat PIC bekerja. Satu divisi dan workshop hanya punya satu PIC aktif; PIC yang terikat workshop hanya melihat dan mengurus workshopnya. Tanpa workshop, PIC mengurus seluruh divisi (satu per divisi)."
            :error="errors.workshopId"
          >
            <SelectInput
              :id="field.id"
              v-model="form.workshopId"
              :options="[{ value: null, label: 'Tidak terikat workshop (PIC tingkat divisi)' }, ...divisionWorkshops]"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
        <fieldset
          v-if="editing && !isSelf"
          class="flex flex-col gap-1"
        >
          <legend class="mb-1 text-sm font-medium text-teks-lembut">
            Status akun
          </legend>
          <label class="flex h-11 items-center gap-3 text-base text-teks">
            <input
              v-model="form.isActive"
              type="radio"
              :value="true"
              class="size-4 accent-tautan"
            >
            Aktif
          </label>
          <label class="flex h-11 items-center gap-3 text-base text-teks">
            <input
              v-model="form.isActive"
              type="radio"
              :value="false"
              class="size-4 accent-tautan"
            >
            Nonaktif, pengguna langsung keluar dari semua perangkat
          </label>
        </fieldset>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            v-if="editing && !isSelf"
            variant="danger-soft"
            class="md:mr-auto"
            @click="openRemove"
          >
            Hapus akun
          </BaseButton>
          <BaseButton
            variant="text"
            @click="dialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="saving"
            loading-text="Menyimpan…"
          >
            {{ editing ? 'Simpan akun' : 'Buat akun' }}
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
    <BaseDialog
      v-model:open="removeDialog"
      title="Hapus akun permanen"
    >
      <div class="flex flex-col gap-4">
        <p class="text-base text-teks">
          Akun <span class="font-semibold">{{ editing?.email }}</span> dan data pribadinya dihapus dari database dan tidak bisa dikembalikan. Bila orang ini masuk lagi dengan Google, ia mulai dari awal sebagai akun baru.
        </p>
        <p class="text-sm text-teks-lembut">
          Akun yang sudah punya data PKL (pengajuan, kebutuhan, penilaian, chat, dan sebagainya) tidak bisa dihapus. Untuk akun seperti itu pilih Nonaktif.
        </p>
        <InlineAlert
          v-if="removeError"
          tone="bahaya"
        >
          {{ removeError }}
        </InlineAlert>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="removeDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            variant="danger"
            :loading="removing"
            loading-text="Menghapus…"
            @click="confirmRemove"
          >
            Hapus permanen
          </BaseButton>
        </div>
      </div>
    </BaseDialog>
  </div>
</template>
