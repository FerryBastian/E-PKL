<script setup>
import { useRouter } from 'vue-router';
import { listApplications } from '../../api/applications';
import ApplicationTabs from '../../components/ApplicationTabs.vue';
import DetailOutlet from '../../components/DetailOutlet.vue';
import BaseButton from '../../components/BaseButton.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import PageIntro from '../../components/PageIntro.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import { buttonClasses } from '../../components/button-classes';
import { formatDate } from '../../lib/format';
import { openRow } from '../../lib/row-link';
import { useUrlList } from '../../lib/use-url-list';

// Pengajuan PKL milik instansi akun ini (instruksi bagian 4). Semua akun dari instansi yang sama melihat daftar yang
// sama. Pengajuan baru dibuat dari tab Lowongan dibuka (tombol Daftar), bukan dari daftar ini. Lamaran mahasiswa yang
// melamar sendiri ikut tampil setelah diterima (2026-11-11), ditandai Melamar sendiri.
const router = useRouter();
const { filters, perPage, pageSizes, setPerPage, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  ({ search, page, limit, sort }) => listApplications({ search, page, limit, sort }),
  { params: { search: 'cari' }, sort: '-submittedAt' },
);

const place = (app) => [app.request.division.name, app.request.workshop?.name].filter(Boolean).join(', ');

// Ringkasan status siswa dalam satu pengajuan, mis. "2 Pengajuan Masuk, 1 Interview".
function statusCounts(students) {
  const counts = new Map();
  for (const s of students) counts.set(s.status, (counts.get(s.status) ?? 0) + 1);
  return [...counts.entries()];
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <ApplicationTabs current="pengajuan-saya" />
    <PageIntro description="Status setiap siswa diperbarui di sini dan dikirim ke email siswa. Mahasiswa yang mendaftar sendiri juga tampil di sini setelah diterima. Untuk mendaftarkan siswa, pilih program PKL di tab Program PKL dibuka." />

    <section
      aria-label="Daftar pengajuan PKL"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <ListToolbar
        :search="filters.search"
        search-label="Cari nomor atau nama siswa"
        :total="list.state === 'ready' ? list.total : null"
        noun="pengajuan"
        @update:search="apply({ search: $event })"
      />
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
        :message="hasFilter ? 'Tidak ada pengajuan yang cocok dengan pencarian ini.' : 'Belum ada pengajuan PKL dari instansi Anda. Pilih program PKL yang dibuka lalu tekan Daftar.'"
      >
        <BaseButton
          v-if="hasFilter"
          variant="secondary"
          @click="clear"
        >
          Hapus pencarian
        </BaseButton>
        <RouterLink
          v-else
          :to="{ name: 'lowongan-siswa' }"
          :class="buttonClasses('primary')"
        >
          Lihat program PKL dibuka
        </RouterLink>
      </StateMessage>
      <template v-else>
        <ul class="divide-y divide-garis md:hidden">
          <li
            v-for="(app, i) in list.items"
            :key="app.id"
          >
            <RouterLink
              :to="{ name: 'pendaftaran-detail', params: { id: app.id } }"
              class="relative flex flex-col gap-2 py-4 pr-4 pl-12 hover:bg-permukaan-2"
            >
              <span
                class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar"
                aria-hidden="true"
              >{{ offset + i + 1 }}</span>
              <span>
                <span class="block font-mono text-sm text-tautan whitespace-nowrap">{{ app.noRegistrasi }}</span>
                <span
                  v-if="app.source === 'siswa'"
                  class="block text-sm text-teks-lembut"
                >Mendaftar sendiri</span>
                <span class="block font-medium text-teks">{{ place(app) }}</span>
                <span class="block text-sm tabular-nums text-teks-lembut">{{ app.students.length }} siswa, diajukan {{ formatDate(app.submittedAt) }} oleh {{ app.contactName }}</span>
              </span>
              <span class="flex flex-wrap gap-2">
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

        <div class="hidden overflow-x-auto md:block">
          <table class="w-full text-left text-base">
            <thead class="bg-permukaan-2 text-sm text-teks-lembut">
              <tr>
                <th
                  scope="col"
                  class="w-16 py-3 pl-6 pr-4 text-right font-medium"
                >
                  No
                </th>
                <th
                  scope="col"
                  class="px-4 py-3 font-medium"
                >
                  Nomor
                </th>
                <th
                  scope="col"
                  class="px-4 py-3 font-medium"
                >
                  Penempatan
                </th>
                <th
                  scope="col"
                  class="px-4 py-3 text-right font-medium"
                >
                  Siswa
                </th>
                <th
                  scope="col"
                  class="px-4 py-3 font-medium"
                >
                  Status siswa
                </th>
                <th
                  scope="col"
                  class="py-3 pl-4 pr-6 font-medium"
                >
                  Diajukan
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-garis">
              <tr
                v-for="(app, i) in list.items"
                :key="app.id"
                class="cursor-pointer align-top hover:bg-permukaan-2"
                @click="openRow($event, () => router.push({ name: 'pendaftaran-detail', params: { id: app.id } }))"
              >
                <td class="py-4 pl-6 pr-4 text-right tabular-nums text-teks-lembut">
                  {{ offset + i + 1 }}
                </td>
                <td class="whitespace-nowrap px-4 py-4">
                  <RouterLink
                    :to="{ name: 'pendaftaran-detail', params: { id: app.id } }"
                    class="font-mono text-tautan underline-offset-2 hover:underline"
                  >
                    {{ app.noRegistrasi }}
                  </RouterLink>
                  <span
                    v-if="app.source === 'siswa'"
                    class="block text-sm text-teks-lembut"
                  >Mendaftar sendiri</span>
                </td>
                <td class="px-4 py-4 text-teks">
                  {{ place(app) }}
                </td>
                <td class="px-4 py-4 text-right tabular-nums text-teks">
                  {{ app.students.length }}
                </td>
                <td class="px-4 py-4">
                  <span class="flex flex-wrap gap-2">
                    <span
                      v-for="[status, count] in statusCounts(app.students)"
                      :key="status"
                      class="inline-flex items-center gap-1 tabular-nums text-teks-lembut"
                    >
                      {{ count }} <StatusChip :value="status" />
                    </span>
                  </span>
                </td>
                <td class="py-4 pl-4 pr-6">
                  <span class="block whitespace-nowrap tabular-nums text-teks">{{ formatDate(app.submittedAt) }}</span>
                  <span class="block text-sm text-teks-lembut">{{ app.contactName }}</span>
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
          noun="pengajuan"
          @go="apply({ page: $event })"
          @size="setPerPage"
        />
      </template>
    </section>
    <DetailOutlet
      list="pengajuan-saya"
      @closed="load"
    />
  </div>
</template>
