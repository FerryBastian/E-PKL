<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { approvePlacementChange, getPlacementChange, rejectPlacementChange } from '../../api/placement-changes';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import StageTrail from '../../components/StageTrail.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextArea from '../../components/TextArea.vue';
import { formatDate, formatDateTime, formatPeriod } from '../../lib/format';
import { isTertuju } from '../../lib/placement-unit';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Detail usulan rolling/perbantuan (modal di atas daftarnya). Divisi tertuju menyetujui atau menolak langkah pertama,
// HRD langkah kedua (HRD juga boleh menolak di langkah pertama).
const route = useRoute();
const auth = useAuthStore();
const toast = useToastStore();
const isStaff = auth.hasRole('admin', 'hrd');

const page = ref({ state: 'loading', data: null });
async function load() {
  try {
    page.value = { state: 'ready', data: await getPlacementChange(route.params.id) };
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', data: null };
  }
}
watch(() => route.params.id, load, { immediate: true });

const c = computed(() => page.value.data);
const JENIS = { rolling: 'Rolling', perbantuan: 'Perbantuan' };
const placeOf = (division, workshop) => [division.name, workshop?.name].filter(Boolean).join(', ');
const tertuju = computed(() => (c.value?.jenis === 'rolling' ? c.value.toDivision : c.value?.fromDivision));
const steps = computed(() => [
  { key: 'diajukan', label: 'Diajukan' },
  { key: 'disetujui_divisi', label: `Disetujui ${tertuju.value?.name ?? 'divisi'}` },
  { key: 'disetujui', label: 'Disetujui HRD' },
]);
const trail = computed(() => (c.value.status === 'ditolak'
  ? { current: c.value.divisionApprover ? 'disetujui_divisi' : 'diajukan', stopped: { label: 'Ditolak', reason: c.value.rejectReason } }
  : { current: c.value.status, stopped: null }));
const canApprove = computed(() => c.value && ((c.value.status === 'diajukan' && (isStaff || isTertuju(auth.user, c.value))) || (c.value.status === 'disetujui_divisi' && isStaff)));
const canReject = computed(() => c.value && ((c.value.status === 'diajukan' && (isStaff || isTertuju(auth.user, c.value))) || (c.value.status === 'disetujui_divisi' && isStaff)));

const actionError = ref('');
const approving = ref(false);
async function approve() {
  approving.value = true;
  actionError.value = '';
  try {
    await approvePlacementChange(c.value.id);
    toast.success('Usulan disetujui.');
    await load();
  } catch (error) {
    actionError.value = error.message;
  } finally {
    approving.value = false;
  }
}
const rejectDialog = ref(false);
const rejecting = reactive({ alasan: '', error: '', saving: false });
async function confirmReject() {
  rejecting.saving = true;
  rejecting.error = '';
  try {
    await rejectPlacementChange(c.value.id, rejecting.alasan.trim());
    toast.success('Usulan ditolak.');
    rejectDialog.value = false;
    await load();
  } catch (error) {
    rejecting.error = error.details?.find((d) => d.field === 'alasan')?.message ?? error.message;
  } finally {
    rejecting.saving = false;
  }
}
</script>

<template>
  <StateMessage
    v-if="page.state === 'loading'"
    kind="loading"
    message="Memuat usulan…"
  />
  <StateMessage
    v-else-if="page.state !== 'ready'"
    :kind="page.state === 'missing' ? 'empty' : 'error'"
    :message="page.state === 'missing' ? 'Usulan tidak ditemukan atau tidak menyangkut divisi Anda.' : 'Usulan tidak dapat dimuat. Periksa koneksi lalu coba lagi.'"
  >
    <BaseButton
      v-if="page.state === 'error'"
      variant="secondary"
      @click="load"
    >
      Coba lagi
    </BaseButton>
  </StateMessage>

  <div
    v-else
    class="flex flex-col gap-4 lg:gap-6"
  >
    <section class="flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-5 md:p-6">
      <div class="flex flex-col gap-1">
        <div class="flex flex-wrap items-center gap-3">
          <StatusChip :value="c.status" />
          <span class="text-sm font-medium text-teks">{{ JENIS[c.jenis] }}{{ c.koreksi ? ' koreksi' : '' }}</span>
        </div>
        <!-- Rolling koreksi (2026-11-20): dicatat HRD setelah peserta ternyata sudah pindah, tanpa persetujuan berjenjang. -->
        <p
          v-if="c.koreksi"
          class="text-sm text-teks-lembut"
        >
          Dicatat HRD setelah peserta ternyata sudah pindah. Tanggal mulai adalah tanggal pindah sebenarnya, dan penempatan langsung diubah tanpa persetujuan berjenjang.
        </p>
        <h2 class="text-2xl font-semibold">
          {{ c.participant.nama }}
        </h2>
        <p class="text-base text-teks-lembut">
          <span class="font-mono whitespace-nowrap">{{ c.participant.kodePeserta }}</span> · {{ c.participant.school.name }} · <span class="tabular-nums">PKL {{ formatPeriod(c.participant.tanggalMasuk, c.participant.tanggalSelesai) }}</span>
        </p>
      </div>
      <StageTrail
        :steps="steps"
        :current="trail.current"
        :stopped="trail.stopped"
        label="Tahap persetujuan"
      />
    </section>

    <InlineAlert
      v-if="actionError"
      tone="bahaya"
    >
      {{ actionError }}
    </InlineAlert>

    <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
      <section class="rounded-lg border border-garis bg-permukaan px-4 py-4 md:px-6">
        <h3 class="mb-3 text-lg font-semibold">
          Isi usulan
        </h3>
        <dl class="grid gap-x-6 gap-y-2 text-base sm:grid-cols-[11rem_1fr]">
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Penempatan asal
          </dt>
          <dd>{{ placeOf(c.fromDivision, c.fromWorkshop) }}</dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            {{ c.jenis === 'rolling' ? 'Penempatan baru' : 'Membantu di' }}
          </dt>
          <dd>{{ placeOf(c.toDivision, c.toWorkshop) }}</dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            {{ c.jenis === 'rolling' ? 'Tanggal efektif' : 'Periode perbantuan' }}
          </dt>
          <dd class="tabular-nums">
            {{ c.tanggalSelesai ? formatPeriod(c.tanggalMulai, c.tanggalSelesai) : formatDate(c.tanggalMulai) }}
          </dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Alasan
          </dt>
          <dd class="whitespace-pre-line">
            {{ c.alasan }}
          </dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Diajukan
          </dt>
          <dd class="tabular-nums">
            {{ c.requester.name }}, {{ formatDateTime(c.createdAt) }}
          </dd>
          <template v-if="c.divisionApprover">
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Disetujui divisi
            </dt>
            <dd class="tabular-nums">
              {{ c.divisionApprover.name }}, {{ formatDateTime(c.divisionApprovedAt) }}
            </dd>
          </template>
          <template v-if="c.hrdApprover">
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Disetujui HRD
            </dt>
            <dd class="tabular-nums">
              {{ c.hrdApprover.name }}, {{ formatDateTime(c.hrdApprovedAt) }}
            </dd>
          </template>
        </dl>
      </section>

      <section class="flex flex-col gap-3 rounded-lg border border-garis bg-permukaan px-4 py-4 md:px-6">
        <h3 class="text-lg font-semibold">
          Tindak lanjut
        </h3>
        <p
          v-if="c.status === 'diajukan'"
          class="text-sm text-teks-lembut"
        >
          Menunggu persetujuan divisi {{ tertuju.name }}.
        </p>
        <p
          v-else-if="c.status === 'disetujui_divisi'"
          class="text-sm text-teks-lembut"
        >
          Divisi {{ tertuju.name }} sudah menyetujui. Menunggu persetujuan HRD.
        </p>
        <p
          v-else-if="c.status === 'disetujui'"
          class="text-sm text-teks"
        >
          <template v-if="c.jenis === 'rolling'">
            {{ c.appliedAt ? `Penempatan peserta sudah berubah sejak ${formatDateTime(c.appliedAt)}.` : `Penempatan peserta berubah otomatis pada ${formatDate(c.tanggalMulai)}.` }}
          </template>
          <template v-else>
            Peserta membantu divisi {{ c.toDivision.name }} pada periode tersebut. Penempatan utamanya tidak berubah.
          </template>
        </p>
        <p
          v-else
          class="text-sm text-teks"
        >
          Usulan ditolak. Alasan: {{ c.rejectReason }}
        </p>
        <div
          v-if="canApprove || canReject"
          class="flex flex-col gap-2 sm:flex-row"
        >
          <BaseButton
            v-if="canApprove"
            :loading="approving"
            loading-text="Menyetujui…"
            @click="approve"
          >
            {{ c.status === 'diajukan' ? 'Setujui' : 'Setujui sebagai HRD' }}
          </BaseButton>
          <BaseButton
            v-if="canReject"
            variant="secondary"
            @click="rejectDialog = true; rejecting.alasan = ''; rejecting.error = ''"
          >
            Tolak
          </BaseButton>
        </div>
      </section>
    </div>

    <BaseDialog
      v-model:open="rejectDialog"
      title="Tolak usulan"
      :dirty="Boolean(rejecting.alasan.trim())"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="confirmReject"
      >
        <BaseField
          v-slot="field"
          label="Alasan penolakan"
          hint="Tampil untuk pengusul di halaman usulan ini."
          :error="rejecting.error"
        >
          <TextArea
            :id="field.id"
            v-model="rejecting.alasan"
            :rows="3"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="rejectDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            variant="danger"
            :loading="rejecting.saving"
            loading-text="Menolak…"
          >
            Tolak usulan
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
  </div>
</template>
