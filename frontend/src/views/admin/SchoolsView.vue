<script setup>
import { ref } from 'vue';
import { listSchools } from '../../api/schools';
import DetailOutlet from '../../components/DetailOutlet.vue';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import ListPager from '../../components/ListPager.vue';
import PageIntro from '../../components/PageIntro.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDate } from '../../lib/format';
import { schoolTypeLabels } from '../../lib/status';
import { useQueryDialog } from '../../lib/use-query-dialog';
import { useUrlList } from '../../lib/use-url-list';
import SchoolCreateDialog from './SchoolCreateDialog.vue';

const mouOptions = [
  { value: '', label: 'Semua status MOU' },
  { value: 'aktif', label: 'MOU aktif' },
  { value: 'akan_berakhir', label: 'MOU akan berakhir' },
  { value: 'tidak_aktif', label: 'Tanpa MOU aktif' },
];

const { filters, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  ({ mou, search, page, limit, sort }) => listSchools({ mou, search, page, limit, sort }),
  { params: { mou: 'mou', search: 'cari' }, sort: 'name' },
);
const searchText = ref(filters.value.search);
const { open: formOpen } = useQueryDialog('baru');

function mouNote(mou) {
  if (mou.state === 'belum_berlaku') return `Berlaku mulai ${formatDate(mou.tanggalMulai)}`;
  if (mou.tanggalBerakhir && mou.state !== 'tidak_ada') return `${mou.state === 'kedaluwarsa' ? 'Berakhir' : 'Sampai'} ${formatDate(mou.tanggalBerakhir)}`;
  return '';
}
const emptyMessage = () => {
  if (!hasFilter.value) return 'Belum ada sekolah. Tambahkan sekolah mitra lalu unggah MOU-nya, karena pendaftaran tanpa MOU aktif akan ditolak.';
  return 'Tidak ada sekolah yang cocok dengan filter ini.';
};
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro
      description="Sekolah dan kampus mitra beserta status MOU-nya. Pendaftaran hanya diterima dari sekolah dengan MOU aktif."
    >
      <BaseButton
        @click="formOpen = true"
      >
        Tambah sekolah
      </BaseButton>
    </PageIntro>

    <section
      aria-label="Daftar sekolah"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <form
        class="flex flex-col gap-4 border-b border-garis px-4 py-4 sm:flex-row sm:flex-wrap sm:items-end md:px-6"
        role="search"
        @submit.prevent="apply({ search: searchText.trim() })"
      >
        <BaseField
          v-slot="field"
          label="Status MOU"
        >
          <SelectInput
            :id="field.id"
            :model-value="filters.mou"
            :options="mouOptions"
            class="sm:w-52"
            @update:model-value="apply({ mou: $event })"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Cari nama sekolah"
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
        message="Memuat daftar sekolah…"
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
        :message="emptyMessage()"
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
            v-for="(school, i) in list.items"
            :key="school.id"
          >
            <RouterLink
              :to="{ name: 'sekolah-detail', params: { id: school.id } }"
              class="relative flex flex-col gap-1 pr-4 pl-12 py-3 transition-colors duration-150 hover:bg-permukaan-2 md:flex-row md:items-center md:gap-4 md:pr-6 md:pl-16"
            >
              <span
                class="absolute left-4 top-3 text-sm tabular-nums text-teks-samar md:left-6"
                aria-hidden="true"
              >{{ offset + i + 1 }}</span>
              <span class="flex-1">
                <span class="block font-medium text-primer">{{ school.name }}</span>
                <span class="block text-sm text-teks-lembut">{{ schoolTypeLabels[school.type] }}<template v-if="school.city">, {{ school.city }}</template><template v-if="school.contactName">, kontak {{ school.contactName }}</template><template v-if="school.selfRegistered">. Didaftarkan instansi</template></span>
              </span>
              <span class="flex flex-wrap items-center gap-2 md:w-72 md:justify-end">
                <StatusChip :value="school.mou.state" />
                <span class="text-sm tabular-nums text-teks-lembut">{{ mouNote(school.mou) }}</span>
              </span>
            </RouterLink>
          </li>
        </ul>
        <ListPager
          :page="filters.page"
          :page-count="pageCount"
          :total="list.total"
          noun="sekolah"
          @go="apply({ page: $event })"
        />
      </template>
    </section>
    <SchoolCreateDialog
      v-model:open="formOpen"
      @saved="load"
    />
    <DetailOutlet
      list="sekolah"
      @closed="load"
    />
  </div>
</template>
