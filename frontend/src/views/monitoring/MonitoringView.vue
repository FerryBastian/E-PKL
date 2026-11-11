<script setup>
import { computed, onMounted, ref } from 'vue';
import { dashboardSummary } from '../../api/dashboard';
import BaseButton from '../../components/BaseButton.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import { formatDate, formatDateLong, formatDateTime, formatNumber } from '../../lib/format';
import { buttonClasses } from '../../components/button-classes';

// Ringkasan monitoring HRD (instruksi Fase 8). Beranda tetap antrean pekerjaan; halaman ini untuk melihat keadaan
// keseluruhan. Setiap angka menaut ke daftar yang sudah terfilter.
const page = ref({ state: 'loading', data: null });
async function load() {
  page.value = { ...page.value, state: 'loading' };
  try {
    page.value = { state: 'ready', data: await dashboardSummary() };
  } catch {
    page.value = { state: 'error', data: null };
  }
}
onMounted(load);

const s = computed(() => page.value.data);
const statusGroups = computed(() => [
  { title: 'Kebutuhan PKL', rows: s.value.kebutuhan, to: (status) => ({ name: 'kebutuhan', query: { status } }) },
  { title: 'Pelamar', rows: s.value.pelamar, to: (status) => ({ name: 'seleksi', query: { status } }) },
  { title: 'Peserta', rows: s.value.peserta, to: (status) => ({ name: 'peserta', query: { status } }) },
]);
// Penilaian tertunda dan sertifikat (workflow bagian F); setiap baris menaut ke daftar Penilaian yang tersaring.
const evaluationRows = computed(() => {
  const n = s.value?.penilaian;
  if (!n) return [];
  return [
    { label: 'Belum dinilai Divisi', value: n.belum_dinilai, to: { name: 'penilaian', query: { status: 'belum_dinilai' } } },
    { label: 'Menunggu verifikasi HRD', value: n.menunggu_verifikasi, to: { name: 'penilaian', query: { status: 'menunggu_verifikasi' } } },
    { label: 'Perlu perbaikan', value: n.perlu_perbaikan, to: { name: 'penilaian', query: { status: 'perlu_perbaikan' } } },
    { label: 'Sertifikat siap diunduh', value: n.siap_diunduh, to: { name: 'penilaian', query: { status: 'siap_diunduh' } } },
  ];
});
const documentRows = computed(() => {
  const d = s.value.dokumen;
  const waiting = { name: 'peserta', query: { status: 'menunggu_data' } };
  return [
    { label: 'Dokumen menunggu verifikasi HRD', value: d.menungguVerifikasi, to: { name: 'peserta', query: { dokumen: 'menunggu' } } },
    { label: 'Belum mengunggah semua dokumen wajib', value: d.belumUnggah, to: waiting },
    { label: 'Punya dokumen ditolak, menunggu unggah ulang', value: d.ditolak, to: waiting },
    { label: 'Seluruh peserta yang masih Menunggu Data', value: d.menungguData, to: waiting },
  ];
});
const placement = (r) => [r.division.name, r.workshop?.name].filter(Boolean).join(', ');
const daysLeft = (n) => (n === 0 ? 'Hari ini' : `${n} hari lagi`);
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <StateMessage
      v-if="page.state === 'loading' && !s"
      kind="loading"
      message="Memuat ringkasan monitoring…"
    />
    <StateMessage
      v-else-if="page.state === 'error'"
      kind="error"
      message="Ringkasan tidak dapat dimuat. Periksa koneksi lalu coba lagi."
    >
      <BaseButton
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>

    <template v-else>
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p class="text-base text-teks-lembut">
          Keadaan per {{ formatDateLong(s.tanggal) }}, dihitung langsung dari data.
        </p>
        <BaseButton
          variant="secondary"
          :loading="page.state === 'loading'"
          loading-text="Memuat…"
          @click="load"
        >
          Muat ulang
        </BaseButton>
      </div>

      <section
        aria-labelledby="m-kuota"
        class="rounded-lg border border-garis bg-permukaan"
      >
        <div class="flex flex-col gap-1 border-b border-garis px-4 py-3 md:px-6">
          <h2
            id="m-kuota"
            class="text-lg font-semibold"
          >
            Kuota dibuka
          </h2>
          <p class="text-sm tabular-nums text-teks-lembut">
            {{ formatNumber(s.kuota.pengajuan) }} kebutuhan dibuka, {{ formatNumber(s.kuota.jumlah) }} kursi:
            <strong class="font-semibold text-teks">{{ formatNumber(s.kuota.terisi) }} terisi</strong>, {{ formatNumber(s.kuota.sisa) }} sisa.
          </p>
        </div>
        <StateMessage
          v-if="!s.kuota.items.length"
          kind="empty"
          message="Tidak ada kebutuhan berstatus Dibuka. Kuota baru muncul di sini setelah HRD membuka kebutuhan yang disetujui."
        />
        <template v-else>
          <ul class="divide-y divide-garis md:hidden">
            <li
              v-for="(r, i) in s.kuota.items"
              :key="r.id"
            >
              <RouterLink
                :to="{ name: 'kebutuhan-detail', params: { id: r.id } }"
                class="relative flex flex-col gap-0.5 pr-4 pl-12 py-3 hover:bg-permukaan-2"
              >
                <span
                  class="absolute left-4 top-3 text-sm tabular-nums text-teks-samar"
                  aria-hidden="true"
                >{{ i + 1 }}</span>
                <span class="text-sm font-medium text-tautan">{{ placement(r) }}</span>
                <span class="text-sm tabular-nums text-teks">{{ r.terisi }} dari {{ r.jumlah }} terisi</span>
                <span class="text-sm tabular-nums text-teks-lembut">Batas daftar {{ formatDate(r.batasPendaftaran) }}</span>
              </RouterLink>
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
                    class="px-3 py-2 font-medium md:pl-6"
                  >
                    Kebutuhan
                  </th>
                  <th
                    scope="col"
                    class="px-3 py-2 text-right font-medium"
                  >
                    Kuota
                  </th>
                  <th
                    scope="col"
                    class="px-3 py-2 text-right font-medium"
                  >
                    Terisi
                  </th>
                  <th
                    scope="col"
                    class="px-3 py-2 text-right font-medium"
                  >
                    Sisa
                  </th>
                  <th
                    scope="col"
                    class="px-3 py-2 font-medium md:pr-6"
                  >
                    Batas pendaftaran
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-garis">
                <tr
                  v-for="(r, i) in s.kuota.items"
                  :key="r.id"
                  class="hover:bg-permukaan-2"
                >
                  <td class="px-3 py-2 text-right tabular-nums text-teks-lembut">
                    {{ i + 1 }}
                  </td>
                  <td class="px-3 py-1 md:pl-6">
                    <RouterLink
                      :to="{ name: 'kebutuhan-detail', params: { id: r.id } }"
                      class="group flex min-h-11 flex-col justify-center"
                    >
                      <span class="font-medium text-tautan underline-offset-2 group-hover:underline">{{ placement(r) }}</span>
                      <span
                        v-if="r.nomor"
                        class="font-mono text-xs text-teks-lembut"
                      >{{ r.nomor }}</span>
                    </RouterLink>
                  </td>
                  <td class="px-3 py-2 text-right tabular-nums text-teks">
                    {{ r.jumlah }}
                  </td>
                  <td class="px-3 py-2 text-right tabular-nums text-teks">
                    {{ r.terisi }}
                  </td>
                  <td class="px-3 py-2 text-right tabular-nums text-teks">
                    {{ Math.max(0, r.jumlah - r.terisi) }}
                  </td>
                  <td class="whitespace-nowrap px-3 py-2 tabular-nums text-teks md:pr-6">
                    {{ formatDate(r.batasPendaftaran) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div
            v-if="s.kuota.pengajuan > s.kuota.items.length"
            class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-garis px-4 py-3 text-sm text-teks-lembut md:px-6"
          >
            <span>Menampilkan {{ s.kuota.items.length }} kebutuhan dengan batas pendaftaran terdekat.</span>
            <RouterLink
              :to="{ name: 'kebutuhan', query: { status: 'dibuka' } }"
              :class="buttonClasses('text', { compact: true })"
            >
              Lihat semua kebutuhan dibuka
            </RouterLink>
          </div>
        </template>
      </section>

      <section
        aria-labelledby="m-status"
        class="rounded-lg border border-garis bg-permukaan"
      >
        <h2
          id="m-status"
          class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
        >
          Jumlah per status
        </h2>
        <div class="grid divide-y divide-garis md:grid-cols-3 md:divide-x md:divide-y-0">
          <div
            v-for="group in statusGroups"
            :key="group.title"
            class="flex flex-col py-2"
          >
            <h3 class="px-4 py-2 text-sm font-medium text-teks-lembut md:px-6">
              {{ group.title }}
            </h3>
            <ul>
              <li
                v-for="row in group.rows"
                :key="row.status"
              >
                <RouterLink
                  :to="group.to(row.status)"
                  class="flex min-h-11 items-center justify-between gap-3 px-4 hover:bg-permukaan-2 md:px-6"
                >
                  <StatusChip :value="row.status" />
                  <span
                    class="tabular-nums"
                    :class="row.total ? 'font-semibold text-teks' : 'text-teks-lembut'"
                  >{{ formatNumber(row.total) }}</span>
                </RouterLink>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <div class="grid items-start gap-4 lg:grid-cols-2 lg:gap-6">
        <div class="flex flex-col gap-4 lg:gap-6">
          <section
            aria-labelledby="m-selesai"
            class="rounded-lg border border-garis bg-permukaan"
          >
            <h2
              id="m-selesai"
              class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
            >
              Selesai dalam {{ s.akanSelesai.hari }} hari
              <span
                v-if="s.akanSelesai.total"
                class="font-normal tabular-nums text-teks-lembut"
              >({{ formatNumber(s.akanSelesai.total) }})</span>
            </h2>
            <StateMessage
              v-if="!s.akanSelesai.items.length"
              kind="empty"
              :message="`Tidak ada peserta Siap Mulai atau Aktif yang selesai dalam ${s.akanSelesai.hari} hari ke depan.`"
            />
            <ul
              v-else
              class="divide-y divide-garis"
            >
              <li
                v-for="p in s.akanSelesai.items"
                :key="p.id"
              >
                <RouterLink
                  :to="{ name: 'peserta-detail', params: { id: p.id } }"
                  class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
                >
                  <span class="text-sm font-medium text-tautan">{{ p.nama }}, {{ placement(p) }}</span>
                  <span class="text-sm tabular-nums text-teks-lembut">{{ formatDate(p.tanggalSelesai) }}, {{ daysLeft(p.sisaHari) }}</span>
                </RouterLink>
              </li>
            </ul>
            <p
              v-if="s.akanSelesai.total > s.akanSelesai.items.length"
              class="border-t border-garis px-4 py-3 text-sm text-teks-lembut md:px-6"
            >
              Menampilkan {{ s.akanSelesai.items.length }} yang paling dekat. Daftar lengkap ada di
              <RouterLink
                :to="{ name: 'peserta', query: { status: 'aktif', urut: 'tanggalSelesai' } }"
                class="text-tautan underline underline-offset-2"
              >
                PKL Berjalan
              </RouterLink>, urut tanggal selesai.
            </p>
          </section>
          <section
            aria-labelledby="m-mou"
            class="rounded-lg border border-garis bg-permukaan"
          >
            <h2
              id="m-mou"
              class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
            >
              MOU berakhir dalam {{ s.mou.hari }} hari
              <span
                v-if="s.mou.total"
                class="font-normal tabular-nums text-teks-lembut"
              >({{ formatNumber(s.mou.total) }})</span>
            </h2>
            <StateMessage
              v-if="!s.mou.items.length"
              kind="empty"
              :message="`Tidak ada MOU aktif yang berakhir dalam ${s.mou.hari} hari ke depan.`"
            />
            <ul
              v-else
              class="divide-y divide-garis"
            >
              <li
                v-for="m in s.mou.items"
                :key="m.id"
              >
                <RouterLink
                  :to="{ name: 'sekolah-detail', params: { id: m.school.id } }"
                  class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
                >
                  <span class="text-sm font-medium text-tautan">{{ m.school.name }}</span>
                  <span
                    class="text-sm tabular-nums"
                    :class="m.sisaHari <= 30 ? 'font-medium text-warn' : 'text-teks-lembut'"
                  >Berakhir {{ formatDate(m.tanggalBerakhir) }}, {{ daysLeft(m.sisaHari) }}</span>
                </RouterLink>
              </li>
            </ul>
          </section>
          <!-- Peserta boleh diterima tanpa MOU (keputusan klien 2026-11-11); daftar ini menagih MOU yang belum ada. -->
          <section
            aria-labelledby="m-tanpa-mou"
            class="rounded-lg border border-garis bg-permukaan"
          >
            <h2
              id="m-tanpa-mou"
              class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
            >
              Peserta tanpa MOU instansi
              <span
                v-if="s.tanpaMou.total"
                class="font-normal tabular-nums text-teks-lembut"
              >({{ formatNumber(s.tanpaMou.total) }} instansi)</span>
            </h2>
            <StateMessage
              v-if="!s.tanpaMou.items.length"
              kind="empty"
              message="Semua peserta yang sedang berjalan berasal dari instansi dengan MOU aktif."
            />
            <ul
              v-else
              class="divide-y divide-garis"
            >
              <li
                v-for="row in s.tanpaMou.items"
                :key="row.school.id"
              >
                <RouterLink
                  :to="{ name: 'sekolah-detail', params: { id: row.school.id } }"
                  class="flex flex-col gap-0.5 px-4 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:justify-between md:px-6"
                >
                  <span class="text-sm font-medium text-tautan">{{ row.school.name }}</span>
                  <span class="text-sm tabular-nums font-medium text-warn">{{ formatNumber(row.peserta) }} peserta berjalan</span>
                </RouterLink>
              </li>
            </ul>
            <p
              v-if="s.tanpaMou.total > s.tanpaMou.items.length"
              class="border-t border-garis px-4 py-3 text-sm text-teks-lembut md:px-6"
            >
              Menampilkan {{ s.tanpaMou.items.length }} instansi dengan peserta terbanyak. Semua instansi tanpa MOU aktif ada di
              <RouterLink
                :to="{ name: 'sekolah', query: { mou: 'tidak_aktif' } }"
                class="text-tautan underline underline-offset-2"
              >Sekolah dan MOU</RouterLink>.
            </p>
          </section>
        </div>
        <div class="flex flex-col gap-4 lg:gap-6">
          <section
            aria-labelledby="m-dokumen"
            class="rounded-lg border border-garis bg-permukaan"
          >
            <h2
              id="m-dokumen"
              class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
            >
              Kelengkapan dokumen peserta
            </h2>
            <ul class="divide-y divide-garis">
              <li
                v-for="row in documentRows"
                :key="row.label"
              >
                <RouterLink
                  :to="row.to"
                  class="flex min-h-11 items-center justify-between gap-3 px-4 py-2 hover:bg-permukaan-2 md:px-6"
                >
                  <span class="text-sm text-teks">{{ row.label }}</span>
                  <span
                    class="tabular-nums"
                    :class="row.value ? 'font-semibold text-teks' : 'text-teks-lembut'"
                  >{{ formatNumber(row.value) }}</span>
                </RouterLink>
              </li>
            </ul>
          </section>
          <section
            aria-labelledby="m-nilai"
            class="rounded-lg border border-garis bg-permukaan"
          >
            <div class="flex flex-col gap-1 border-b border-garis px-4 py-3 md:px-6">
              <h2
                id="m-nilai"
                class="text-lg font-semibold"
              >
                Penilaian dan sertifikat
              </h2>
              <p class="text-sm text-teks-lembut">
                Peserta yang selesai dalam 14 hari atau sudah selesai.
              </p>
            </div>
            <ul class="divide-y divide-garis">
              <li
                v-for="row in evaluationRows"
                :key="row.label"
              >
                <RouterLink
                  :to="row.to"
                  class="flex min-h-11 items-center justify-between gap-3 px-4 py-2 hover:bg-permukaan-2 md:px-6"
                >
                  <span class="text-sm text-teks">{{ row.label }}</span>
                  <span
                    class="tabular-nums"
                    :class="row.value ? 'font-semibold text-teks' : 'text-teks-lembut'"
                  >{{ formatNumber(row.value) }}</span>
                </RouterLink>
              </li>
            </ul>
          </section>
          <section
            aria-labelledby="m-notif"
            class="rounded-lg border border-garis bg-permukaan"
          >
            <div class="flex flex-col gap-1 border-b border-garis px-4 py-3 md:px-6">
              <h2
                id="m-notif"
                class="text-lg font-semibold"
              >
                Pesan keluar
              </h2>
              <p class="text-sm tabular-nums text-teks-lembut">
                <strong :class="s.notifikasi.gagal ? 'font-semibold text-bahaya' : 'font-normal'">{{ formatNumber(s.notifikasi.gagal) }} gagal terkirim</strong>,
                {{ formatNumber(s.notifikasi.tertunda) }} masih dalam antrean.
              </p>
            </div>
            <StateMessage
              v-if="!s.notifikasi.items.length"
              kind="empty"
              message="Tidak ada pesan keluar yang gagal. Email yang gagal setelah tiga kali percobaan akan muncul di sini."
            />
            <template v-else>
              <ul class="divide-y divide-garis">
                <li
                  v-for="n in s.notifikasi.items"
                  :key="n.id"
                  class="flex flex-col gap-0.5 px-4 py-3 md:px-6"
                >
                  <span class="text-sm font-medium text-teks">{{ n.subject }}</span>
                  <span class="break-all text-sm text-teks-lembut">{{ n.recipient }}, {{ formatDateTime(n.updatedAt) }}</span>
                  <span
                    v-if="n.lastError"
                    class="text-sm text-bahaya"
                  >{{ n.lastError }}</span>
                </li>
              </ul>
              <p class="border-t border-garis px-4 py-3 md:px-6">
                <RouterLink
                  :to="{ name: 'pesan-keluar', query: { status: 'failed' } }"
                  :class="buttonClasses('text', { compact: true })"
                >
                  Buka Pesan keluar untuk mengirim ulang
                </RouterLink>
              </p>
            </template>
          </section>
        </div>
      </div>
    </template>
  </div>
</template>
