<script setup>
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { createProposal, listProposals, listSchools } from '../../api/schools';
import DetailOutlet from '../../components/DetailOutlet.vue';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import FileField from '../../components/FileField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import PageIntro from '../../components/PageIntro.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDate } from '../../lib/format';
import { proposalSteps } from '../../lib/status';
import { useUrlList } from '../../lib/use-url-list';

const route = useRoute();
const router = useRouter();
const statusOptions = proposalSteps.map((s) => ({ value: s.key, label: s.label }));

const { filters, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  ({ status, search, page, limit, sort }) => listProposals({ status, search, page, limit, sort }),
  { params: { status: 'status', search: 'cari' }, sort: '-updatedAt' },
);
const searchText = ref(filters.value.search);

const schools = ref([]);
const dialog = ref(false);
const form = reactive({ schoolId: null, judul: '', fileId: null, catatan: '' });
const errors = ref({});
const formError = ref('');
const saving = ref(false);

async function openCreate(schoolId = null) {
  Object.assign(form, { schoolId, judul: '', fileId: null, catatan: '' });
  errors.value = {};
  formError.value = '';
  dialog.value = true;
  if (!schools.value.length) {
    try {
      schools.value = (await listSchools({ limit: 100, sort: 'name' })).items.map((s) => ({ value: s.id, label: s.name }));
    } catch (error) {
      formError.value = `Daftar sekolah tidak dapat dimuat. ${error.message}`;
    }
  }
}

// Dari halaman sekolah: /proposal-mou?buat=<id sekolah> langsung membuka dialog dengan sekolah terpilih.
onMounted(() => {
  if (route.query.buat) {
    openCreate(Number(route.query.buat));
    router.replace({ query: { ...route.query, buat: undefined } });
  }
});

async function save() {
  errors.value = {};
  formError.value = '';
  saving.value = true;
  try {
    const proposal = await createProposal({ ...form, catatan: form.catatan || null });
    dialog.value = false;
    router.push({ name: 'proposal-mou-detail', params: { id: proposal.id } });
  } catch (error) {
    if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else formError.value = error.message;
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro
      description="Proposal kerja sama baru dengan sekolah, dari draf sampai MOU ditandatangani."
    >
      <BaseButton
        @click="openCreate()"
      >
        Buat proposal
      </BaseButton>
    </PageIntro>

    <section
      aria-label="Daftar proposal MOU"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StatusTabs
        :model-value="filters.status"
        :options="statusOptions"
        :counts="list.meta?.statusCounts"
        label="Saring menurut status"
        class="border-b border-garis"
        @update:model-value="apply({ status: $event })"
      />
      <form
        class="flex flex-col gap-4 border-b border-garis px-4 py-4 sm:flex-row sm:flex-wrap sm:items-end md:px-6"
        role="search"
        @submit.prevent="apply({ search: searchText.trim() })"
      >
        <BaseField
          v-slot="field"
          label="Cari judul atau sekolah"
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
        message="Memuat daftar proposal…"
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
        :message="hasFilter ? 'Tidak ada proposal yang cocok dengan filter ini.' : 'Belum ada proposal MOU. Buat proposal saat perusahaan ingin menjalin MOU baru dengan sekolah.'"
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
        <ul class="divide-y divide-garis">
          <li
            v-for="(proposal, i) in list.items"
            :key="proposal.id"
          >
            <RouterLink
              :to="{ name: 'proposal-mou-detail', params: { id: proposal.id } }"
              class="relative flex flex-col gap-1 pr-4 pl-12 py-3 transition-colors duration-150 hover:bg-permukaan-2 md:flex-row md:items-center md:gap-4 md:pr-6 md:pl-16"
            >
              <span
                class="absolute left-4 top-3 text-sm tabular-nums text-teks-samar md:left-6"
                aria-hidden="true"
              >{{ offset + i + 1 }}</span>
              <span class="flex-1">
                <span class="block font-medium text-primer">{{ proposal.judul }}</span>
                <span class="block text-sm text-teks-lembut">{{ proposal.school.name }}</span>
              </span>
              <span class="flex flex-wrap items-center gap-2 md:justify-end">
                <StatusChip :value="proposal.status" />
                <span class="text-sm tabular-nums text-teks-lembut">Diperbarui {{ formatDate(proposal.updatedAt) }}</span>
              </span>
            </RouterLink>
          </li>
        </ul>
        <ListPager
          :page="filters.page"
          :page-count="pageCount"
          :total="list.total"
          noun="proposal"
          @go="apply({ page: $event })"
        />
      </template>
    </section>

    <BaseDialog
      v-model:open="dialog"
      title="Buat proposal MOU"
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
        <BaseField
          v-slot="field"
          label="Judul proposal"
          hint="Contoh: MOU PKL 2027 sampai 2029."
          :error="errors.judul"
        >
          <TextInput
            :id="field.id"
            v-model="form.judul"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <FileField
          v-model="form.fileId"
          label="File proposal"
          category="proposal_mou"
          optional
          :error="errors.fileId"
        />
        <BaseField
          v-slot="field"
          label="Catatan"
          optional
          :error="errors.catatan"
        >
          <TextArea
            :id="field.id"
            v-model="form.catatan"
            :rows="3"
            :described-by="field.describedBy"
          />
        </BaseField>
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
            Buat proposal
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
    <DetailOutlet
      list="proposal-mou"
      @closed="load"
    />
  </div>
</template>
