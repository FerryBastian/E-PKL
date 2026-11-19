<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { getEvaluation } from '../../api/evaluations';
import { listExtensions } from '../../api/extensions';
import { getParticipant } from '../../api/participants';
import BaseButton from '../../components/BaseButton.vue';
import DocNumber from '../../components/DocNumber.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import { buttonClasses } from '../../components/button-classes';
import { formatDate, formatPeriod } from '../../lib/format';
import { daysLeft } from '../../lib/public-quota';
import { today } from '../../lib/today';
import ExtensionDialog from '../peserta/ExtensionDialog.vue';

// Detail peserta untuk akun Divisi: hanya data kerja (API tidak mengirim data pribadi ke Divisi) dan tindakan yang
// menjadi kewenangan Divisi: absensi, nilai akhir, perpanjangan, dan usulan rolling.
const route = useRoute();
const id = computed(() => Number(route.params.id));
const page = ref({ state: 'loading', data: null, extensions: [], evaluation: null });
async function load() {
  try {
    const [data, extensions] = await Promise.all([getParticipant(id.value), listExtensions({ participantId: id.value, limit: 10 })]);
    // Status penilaian dan `bisaDinilai` dari API penilaian, supaya rentang pengisian nilai mengikuti pengaturan.
    const evaluation = ['aktif', 'selesai'].includes(data.status) ? await getEvaluation(id.value).catch(() => null) : null;
    page.value = { state: 'ready', data, extensions: extensions.items, evaluation };
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', data: null, extensions: [], evaluation: null };
  }
}
watch(id, load, { immediate: true });
const p = computed(() => page.value.data);

const running = computed(() => ['aktif', 'selesai'].includes(p.value.status));
// Nilai akhir menjadi tindakan utama hanya saat sudah bisa diisi dan belum terkunci oleh sertifikat.
const evaluation = computed(() => page.value.evaluation);
const gradable = computed(() => Boolean(evaluation.value?.bisaDinilai) && evaluation.value.statusPenilaian !== 'siap_diunduh');
const pendingExtension = computed(() => page.value.extensions.find((e) => ['diajukan', 'disetujui_divisi'].includes(e.status)));
const canExtend = computed(() => ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif'].includes(p.value.status) && p.value.tanggalSelesai >= today() && !pendingExtension.value);
const canRoll = computed(() => ['aktif', 'siap_mulai'].includes(p.value.status));
const remaining = computed(() => {
  if (p.value.status === 'aktif') {
    const n = daysLeft(p.value.tanggalSelesai);
    return n > 0 ? `Selesai ${n} hari lagi` : 'Selesai hari ini';
  }
  if (['menunggu_data', 'data_lengkap', 'siap_mulai'].includes(p.value.status)) {
    const n = daysLeft(p.value.tanggalMasuk);
    return n > 0 ? `Masuk ${n} hari lagi` : 'Masuk hari ini';
  }
  return '';
});
const extDialog = ref(false);
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat data peserta…"
    />
    <section
      v-else-if="page.state !== 'ready'"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StateMessage
        :kind="page.state === 'error' ? 'error' : 'empty'"
        :message="page.state === 'missing' ? 'Peserta tidak ditemukan di divisi Anda.' : 'Data peserta tidak dapat dimuat. Periksa koneksi lalu coba lagi.'"
      >
        <BaseButton
          v-if="page.state === 'error'"
          variant="secondary"
          @click="load"
        >
          Coba lagi
        </BaseButton>
      </StateMessage>
    </section>

    <template v-else>
      <header class="flex flex-col gap-2">
        <div class="flex flex-wrap items-center gap-3">
          <StatusChip :value="p.status" />
          <DocNumber :value="p.kodePeserta" />
        </div>
        <h2 class="text-xl font-semibold md:text-2xl">
          {{ p.nama }}
        </h2>
        <p class="text-base text-teks-lembut">
          {{ [p.school.name, p.major?.name].filter(Boolean).join(', ') }}
        </p>
      </header>

      <div class="grid items-start gap-4 lg:gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div class="flex min-w-0 flex-col gap-4 lg:gap-6">
          <section
            aria-labelledby="judul-tindakan"
            class="flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
          >
            <h3
              id="judul-tindakan"
              class="text-lg font-semibold"
            >
              Tindakan Divisi
            </h3>
            <div
              v-if="running || canExtend || canRoll"
              class="flex flex-col gap-2 sm:flex-row sm:flex-wrap"
            >
              <RouterLink
                v-if="running"
                :to="{ name: 'penilaian-detail', params: { participantId: p.id } }"
                :class="buttonClasses(gradable ? 'primary' : 'secondary')"
              >
                Nilai akhir
              </RouterLink>
              <RouterLink
                v-if="running"
                :to="{ name: 'absensi-detail', params: { id: p.id } }"
                :class="buttonClasses('secondary')"
              >
                Lihat absensi
              </RouterLink>
              <BaseButton
                v-if="canExtend"
                variant="secondary"
                @click="extDialog = true"
              >
                Ajukan perpanjangan
              </BaseButton>
              <RouterLink
                v-if="canRoll"
                :to="{ name: 'rolling', query: { usul: p.id } }"
                :class="buttonClasses('secondary')"
              >
                Usulkan rolling
              </RouterLink>
            </div>
            <p
              v-else
              class="text-base text-teks-lembut"
            >
              Tidak ada tindakan untuk peserta yang sudah selesai atau berhenti.
            </p>
            <p
              v-if="pendingExtension"
              class="text-sm text-teks"
            >
              Perpanjangan sampai {{ formatDate(pendingExtension.tanggalSelesaiBaru) }} sedang menunggu persetujuan
              {{ pendingExtension.status === 'diajukan' ? 'Divisi' : 'HRD' }}.
            </p>
            <p
              v-if="evaluation"
              class="flex flex-wrap items-center gap-2 text-sm text-teks-lembut"
            >
              Penilaian akhir:
              <StatusChip :value="evaluation.statusPenilaian" />
              <span v-if="!evaluation.bisaDinilai">Nilai bisa diisi menjelang tanggal selesai; pengingatnya muncul di notifikasi (ikon lonceng).</span>
            </p>
          </section>

          <section
            v-if="page.extensions.length"
            aria-labelledby="judul-perpanjangan"
            class="flex flex-col gap-3 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
          >
            <h3
              id="judul-perpanjangan"
              class="text-lg font-semibold"
            >
              Riwayat perpanjangan
            </h3>
            <ul class="divide-y divide-garis">
              <li
                v-for="e in page.extensions"
                :key="e.id"
                class="flex flex-col gap-1 py-3 first:pt-0 last:pb-0"
              >
                <span class="flex flex-wrap items-center gap-3">
                  <StatusChip :value="e.status" />
                  <span class="text-sm tabular-nums text-teks">Sampai {{ formatDate(e.tanggalSelesaiBaru) }}</span>
                </span>
                <span class="text-sm text-teks-lembut">{{ e.alasan }}</span>
              </li>
            </ul>
          </section>
        </div>

        <section
          aria-labelledby="judul-pkl"
          class="flex flex-col gap-3 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
        >
          <h3
            id="judul-pkl"
            class="text-lg font-semibold"
          >
            PKL
          </h3>
          <dl class="flex flex-col gap-3 text-base">
            <div>
              <dt class="text-sm text-teks-lembut">
                Penempatan
              </dt>
              <dd>{{ [p.division.name, p.workshop?.name].filter(Boolean).join(', ') }}</dd>
            </div>
            <div>
              <dt class="text-sm text-teks-lembut">
                Periode
              </dt>
              <dd class="tabular-nums">
                {{ formatPeriod(p.tanggalMasuk, p.tanggalSelesai) }}
                <span
                  v-if="remaining"
                  class="block text-sm text-teks-lembut"
                >{{ remaining }}</span>
              </dd>
            </div>
          </dl>
          <p class="text-sm text-teks-lembut">
            Data pribadi, rekening, dan dokumen peserta hanya bisa dilihat HRD.
          </p>
        </section>
      </div>
    </template>

    <ExtensionDialog
      v-model:open="extDialog"
      :participant="p"
      @done="load"
    />
  </div>
</template>
