<script setup>
import { ref } from 'vue';
import { listApplications } from '../../api/applications';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ListPager from '../../components/ListPager.vue';
import PageIntro from '../../components/PageIntro.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDate } from '../../lib/format';
import { useQueryDialog } from '../../lib/use-query-dialog';
import { useUrlList } from '../../lib/use-url-list';
import ApplicationFormDialog from './ApplicationFormDialog.vue';

const { filters, hasFilter, list, pageCount, load, apply, clear } = useUrlList(
  ({ search, page, limit, sort }) => listApplications({ search, page, limit, sort }),
  { params: { search: 'cari' }, sort: '-submittedAt' },
);
const searchText = ref(filters.value.search);
const { open: formOpen, values: fromLink } = useQueryDialog('baru', ['kuota']);
const presetQuota = Number(fromLink.kuota) || null;

// Ringkasan status siswa dalam satu pengajuan, mis. "2 Pengajuan Masuk, 1 Interview".
function statusCounts(students) {
  const counts = new Map();
  for (const s of students) counts.set(s.status, (counts.get(s.status) ?? 0) + 1);
  return [...counts.entries()];
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro
      description="Pengajuan PKL dari sekolah Anda. Status setiap siswa diperbarui di sini dan dikirim ke email siswa."
    >
      <BaseButton
        @click="formOpen = true"
      >
        Daftarkan siswa
      </BaseButton>
    </PageIntro>

    <section
      aria-label="Daftar pengajuan PKL"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <form
        class="flex flex-col gap-4 border-b border-garis px-4 py-4 sm:flex-row sm:flex-wrap sm:items-end md:px-6"
        role="search"
        @submit.prevent="apply({ search: searchText.trim() })"
      >
        <BaseField
          v-slot="field"
          label="Cari nomor atau nama siswa"
        >
          <div class="flex gap-2">
            <TextInput
              :id="field.id"
              v-model="searchText"
              type="search"
              class="sm:w-72"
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
        message="Memuat pengajuan…"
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
        :message="hasFilter ? 'Tidak ada pengajuan yang cocok dengan pencarian ini.' : 'Belum ada pengajuan PKL dari sekolah Anda. Pilih kuota yang dibuka lalu daftarkan siswa.'"
      >
        <BaseButton
          v-if="hasFilter"
          variant="secondary"
          @click="clear"
        >
          Hapus pencarian
        </BaseButton>
        <BaseButton
          v-else
          @click="formOpen = true"
        >
          Daftarkan siswa
        </BaseButton>
      </StateMessage>
      <template v-else>
        <ul class="divide-y divide-garis">
          <li
            v-for="app in list.items"
            :key="app.id"
          >
            <RouterLink
              :to="{ name: 'pendaftaran-detail', params: { id: app.id } }"
              class="flex flex-col gap-2 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:gap-4 md:px-6"
            >
              <span class="flex-1">
                <span class="block font-mono text-sm text-primer">{{ app.noRegistrasi }}</span>
                <span class="block font-medium text-teks">{{ app.request.division.name }}<template v-if="app.request.workshop">, {{ app.request.workshop.name }}</template></span>
                <span class="block text-sm tabular-nums text-teks-lembut">{{ app.students.length }} siswa, diajukan {{ formatDate(app.submittedAt) }}</span>
              </span>
              <span class="flex flex-wrap gap-2 md:justify-end">
                <span
                  v-for="[status, count] in statusCounts(app.students)"
                  :key="status"
                  class="inline-flex items-center gap-1 text-sm tabular-nums text-teks-lembut"
                >
                  {{ count }} <StatusChip :value="status" />
                </span>
              </span>
            </RouterLink>
          </li>
        </ul>
        <ListPager
          :page="filters.page"
          :page-count="pageCount"
          :total="list.total"
          noun="pengajuan"
          @go="apply({ page: $event })"
        />
      </template>
    </section>
    <ApplicationFormDialog
      v-model:open="formOpen"
      :preset-quota="presetQuota"
      @saved="load"
    />
  </div>
</template>
