<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import View from '@carbon/icons/es/view/16';
import { getApplication } from '../../api/applications';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import DocNumber from '../../components/DocNumber.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import { buttonClasses } from '../../components/button-classes';
import { formatDateTime, formatPeriod } from '../../lib/format';
import { useFilePreviewStore } from '../../stores/file-preview';

const route = useRoute();
const id = computed(() => Number(route.params.id));
const page = ref({ state: 'loading', app: null });
async function load() {
  try {
    page.value = { state: 'ready', app: await getApplication(id.value) };
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', app: null };
  }
}
watch(id, load, { immediate: true });
const app = computed(() => page.value.app);
// Lamaran mahasiswa yang melamar sendiri; akun kampus melihatnya setelah diterima (2026-11-11).
const mandiri = computed(() => app.value?.source === 'siswa');

const files = useFilePreviewStore();
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat pengajuan…"
    />
    <section
      v-else-if="page.state !== 'ready'"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StateMessage
        :kind="page.state === 'error' ? 'error' : 'empty'"
        :message="page.state === 'missing' ? 'Pengajuan tidak ditemukan.' : 'Pengajuan tidak dapat dimuat. Periksa koneksi lalu coba lagi.'"
      >
        <BaseButton
          v-if="page.state === 'error'"
          variant="secondary"
          @click="load"
        >
          Coba lagi
        </BaseButton>
        <RouterLink
          v-else
          :to="{ name: 'beranda' }"
          :class="buttonClasses('secondary')"
        >
          Kembali ke beranda
        </RouterLink>
      </StateMessage>
    </section>

    <template v-else>
      <header class="flex flex-col gap-2">
        <DocNumber :value="app.noRegistrasi" />
        <h2 class="text-xl font-semibold md:text-2xl">
          {{ app.request.division.name }}{{ app.request.workshop ? `, ${app.request.workshop.name}` : '' }}
        </h2>
        <p class="text-base tabular-nums text-teks-lembut">
          Periode {{ formatPeriod(app.request.periodeMulai, app.request.periodeSelesai) }}. Diajukan {{ formatDateTime(app.submittedAt) }}.
        </p>
      </header>

      <div class="grid items-start gap-4 lg:gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div class="@container flex min-w-0 flex-col gap-4 lg:gap-6">
          <section
            aria-labelledby="judul-siswa"
            class="rounded-lg border border-garis bg-permukaan"
          >
            <h3
              id="judul-siswa"
              class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
            >
              {{ mandiri ? 'Mahasiswa' : 'Siswa' }} ({{ app.students.length }})
            </h3>
            <ul class="divide-y divide-garis">
              <li
                v-for="s in app.students"
                :key="s.id"
                class="flex flex-col gap-1 px-4 py-3 md:flex-row md:items-center md:gap-4 md:px-6"
              >
                <span class="flex-1">
                  <span class="block font-medium text-teks">{{ s.nama }}</span>
                  <span class="block text-sm text-teks-lembut">{{ s.major.name }}</span>
                </span>
                <span class="font-mono text-sm text-teks-lembut whitespace-nowrap">{{ s.noRegistrasiPeserta }}</span>
                <StatusChip
                  :value="s.status"
                  class="self-start md:self-auto"
                />
              </li>
            </ul>
            <p
              v-if="mandiri"
              class="border-t border-garis px-4 py-3 text-sm text-teks-lembut md:px-6"
            >
              Mahasiswa ini mendaftar sendiri dari akunnya, bukan didaftarkan instansi. Absensi dan penilaiannya tampil di Monitoring siswa setelah PKL berjalan.
            </p>
            <p
              v-else
              class="border-t border-garis px-4 py-3 text-sm text-teks-lembut md:px-6"
            >
              Setiap siswa menerima tautan cek status di emailnya. Undangan interview dan hasil seleksi dikirim ke email siswa.
            </p>
          </section>
        </div>
        <div class="@container flex min-w-0 flex-col gap-4 lg:gap-6">
          <section class="rounded-lg border border-garis bg-permukaan p-4 md:p-6">
            <dl class="grid gap-x-6 gap-y-2 text-base @md:grid-cols-[10rem_1fr]">
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                {{ mandiri ? 'Calon peserta PKL' : 'Pemohon' }}
              </dt>
              <dd class="text-teks">
                {{ app.contactName }}, {{ app.contactPhone }}
              </dd>
              <dt class="text-sm text-teks-lembut sm:pt-0.5">
                {{ mandiri ? 'Email calon peserta PKL' : 'Email pemohon' }}
              </dt>
              <dd class="break-all text-teks">
                {{ app.contactEmail }}
              </dd>
              <!-- Siswa SMK/SMA yang mendaftar sendiri tidak mengunggah surat pengantar (2026-11-17). -->
              <dt
                v-if="app.surat"
                class="text-sm text-teks-lembut sm:pt-0.5"
              >
                {{ mandiri ? 'Surat pengantar kampus' : 'Surat pengajuan' }}
              </dt>
              <dd v-if="app.surat">
                <button
                  type="button"
                  class="inline-flex items-start gap-1.5 py-2.5 text-left text-tautan underline-offset-2 hover:underline md:py-0"
                  @click="files.openFile(app.surat)"
                >
                  <AppIcon
                    :icon="View"
                    class="mt-1 shrink-0"
                  />
                  {{ app.surat.originalName }}
                </button>
              </dd>
            </dl>
          </section>
        </div>
      </div>
    </template>
  </div>
</template>
