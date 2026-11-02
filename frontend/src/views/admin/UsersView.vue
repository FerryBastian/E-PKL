<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { listDivisions } from '../../api/references';
import { listSchools } from '../../api/schools';
import { createUser, listUsers, resendPasswordLink, updateUser } from '../../api/users';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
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

const { filters, hasFilter, list, pageCount, load, apply, clear } = useUrlList(
  ({ role, search, page, limit, sort }) => listUsers({ role, search, page, limit, sort }),
  { params: { role: 'peran', search: 'cari' }, sort: 'name' },
);
const searchText = ref(filters.value.search);

const divisions = ref([]);
const schools = ref([]);
onMounted(async () => {
  try {
    divisions.value = (await listDivisions()).items.map((d) => ({ value: d.id, label: d.name }));
    schools.value = (await listSchools({ limit: 100, sort: 'name' })).items.map((s) => ({ value: s.id, label: s.name }));
  } catch {
    // Dropdown kosong; error simpan akan menjelaskan jika pilihan wajib tidak tersedia.
  }
});

const dialog = ref(false);
const editing = ref(null);
const form = reactive({ name: '', email: '', role: 'hrd', divisionId: null, schoolId: null, isActive: true });
const errors = ref({});
const formError = ref('');
const saving = ref(false);
const isSelf = computed(() => editing.value?.id === auth.user.id);

function openCreate() {
  editing.value = null;
  Object.assign(form, { name: '', email: '', role: 'hrd', divisionId: null, schoolId: null, isActive: true });
  errors.value = {};
  formError.value = '';
  dialog.value = true;
}

function openEdit(user) {
  editing.value = user;
  Object.assign(form, { name: user.name, email: user.email, role: user.role, divisionId: user.divisionId, schoolId: user.schoolId, isActive: user.isActive });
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
    schoolId: form.role === 'sekolah' ? form.schoolId : null,
  };
  try {
    if (editing.value) {
      await updateUser(editing.value.id, { name: form.name, role: form.role, ...assignment, isActive: form.isActive });
      toast.success(`Akun ${form.name} disimpan.`);
    } else {
      await createUser({ name: form.name, email: form.email, role: form.role, ...assignment });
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

const placement = (user) => user.division?.name ?? user.school?.name ?? '';
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <InlineAlert
      v-if="actionError"
      tone="bahaya"
    >
      {{ actionError }}
    </InlineAlert>

    <PageIntro
      description="Akun HRD, Divisi, Admin, dan Sekolah. Akun baru menerima tautan untuk membuat kata sandi sendiri."
    >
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
      <form
        class="flex flex-col gap-4 border-b border-garis px-4 py-4 sm:flex-row sm:flex-wrap sm:items-end md:px-6"
        role="search"
        @submit.prevent="apply({ search: searchText.trim() })"
      >
        <BaseField
          v-slot="field"
          label="Peran"
        >
          <SelectInput
            :id="field.id"
            :model-value="filters.role"
            :options="[{ value: '', label: 'Semua peran' }, ...roleOptions]"
            class="sm:w-44"
            @update:model-value="apply({ role: $event })"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Cari nama atau email"
        >
          <div class="flex gap-2">
            <TextInput
              :id="field.id"
              v-model="searchText"
              type="search"
              class="sm:w-64"
            />
            <BaseButton
              type="submit"
              variant="secondary"
            >
              Cari
            </BaseButton>
          </div>
        </BaseField>
      </form>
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
            v-for="user in list.items"
            :key="user.id"
            class="flex flex-col gap-1 p-4"
          >
            <div class="flex items-start justify-between gap-3">
              <span class="font-medium text-teks">{{ user.name }}</span>
              <StatusChip
                v-if="!user.isActive"
                value="nonaktif"
              />
            </div>
            <span class="break-all text-sm text-teks-lembut">{{ user.email }}</span>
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
                v-for="user in list.items"
                :key="user.id"
                class="align-top hover:bg-permukaan-2"
              >
                <td class="px-3 py-2">
                  <span class="font-medium text-teks">{{ user.name }}</span>
                  <StatusChip
                    v-if="!user.isActive"
                    value="nonaktif"
                    class="ml-2"
                  />
                  <span class="block break-all text-teks-lembut">{{ user.email }}</span>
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
          :total="list.total"
          noun="pengguna"
          @go="apply({ page: $event })"
        />
      </template>
    </section>

    <BaseDialog
      v-model:open="dialog"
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
          label="Peran"
          :hint="isSelf ? 'Peran akun Anda sendiri tidak bisa diubah.' : ''"
          :error="errors.role"
        >
          <SelectInput
            :id="field.id"
            v-model="form.role"
            :options="roleOptions"
            :disabled="isSelf"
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
          v-if="form.role === 'sekolah'"
          v-slot="field"
          label="Sekolah"
          :error="errors.schoolId"
        >
          <SelectInput
            :id="field.id"
            v-model="form.schoolId"
            :options="schools"
            placeholder="Pilih sekolah"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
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
              class="size-4 accent-primer"
            >
            Aktif
          </label>
          <label class="flex h-11 items-center gap-3 text-base text-teks">
            <input
              v-model="form.isActive"
              type="radio"
              :value="false"
              class="size-4 accent-primer"
            >
            Nonaktif, pengguna langsung keluar dari semua perangkat
          </label>
        </fieldset>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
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
  </div>
</template>
