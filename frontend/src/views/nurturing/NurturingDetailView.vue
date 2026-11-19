<script setup>
import { sentOrHeld } from '../../lib/delivery';
import { computed, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import ErrorFilled from '@carbon/icons/es/error--filled/16';
import { cancelNurturing, completeNurturing, getNurturing, scheduleNurturing, updateNurturing } from '../../api/nurturings';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import SelectInput from '../../components/SelectInput.vue';
import StageTrail from '../../components/StageTrail.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDate, formatDateLong, formatDateTime } from '../../lib/format';
import { nurturingCategoryLabels, nurturingResultLabels, violationSentence } from '../../lib/status';
import { today } from '../../lib/today';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

// Detail nurturing (modal di atas daftarnya). HRD menjadwalkan panggilan, mencatat hasil, atau membatalkan laporan;
// Divisi hanya membaca perkembangan laporannya.
const route = useRoute();
const auth = useAuthStore();
const toast = useToastStore();
const isStaff = auth.hasRole('admin', 'hrd');

const page = ref({ state: 'loading', data: null });
async function load() {
  try {
    page.value = { state: 'ready', data: await getNurturing(route.params.id) };
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', data: null };
  }
}
watch(() => route.params.id, load, { immediate: true });

const n = computed(() => page.value.data);
const placement = (p) => [p.division.name, p.workshop?.name].filter(Boolean).join(', ');
const steps = [{ key: 'dilaporkan', label: 'Dilaporkan' }, { key: 'dijadwalkan', label: 'Dipanggil' }, { key: 'selesai', label: 'Hasil dicatat' }];
const trail = computed(() => (n.value.status === 'dibatalkan'
  ? { current: n.value.tanggal ? 'dijadwalkan' : 'dilaporkan', stopped: { label: 'Dibatalkan', reason: n.value.cancelReason } }
  : { current: n.value.status, stopped: null }));
const open = computed(() => ['dilaporkan', 'dijadwalkan'].includes(n.value?.status));

// Ubah isi laporan (2026-11-11): kategori, tanggal kejadian, dan kronologi, selama belum selesai atau dibatalkan. HRD dan
// admin untuk laporan siapa pun, Divisi hanya laporannya sendiri. Pesertanya tetap; laporan untuk peserta yang salah dibatalkan.
const canEdit = computed(() => open.value && (isStaff || n.value.reporter.id === auth.user?.id));
const categoryOptions = Object.entries(nurturingCategoryLabels).map(([value, label]) => ({ value, label }));
const editDialog = ref(false);
const report = reactive({ kategori: null, tanggalKejadian: '', kronologi: '', errors: {}, error: '', saving: false });
const reportDirty = computed(() => n.value && (report.kategori !== n.value.kategori || report.tanggalKejadian !== n.value.tanggalKejadian || report.kronologi !== n.value.kronologi));
function openEdit() {
  Object.assign(report, { kategori: n.value.kategori, tanggalKejadian: n.value.tanggalKejadian, kronologi: n.value.kronologi, errors: {}, error: '', saving: false });
  editDialog.value = true;
}
async function saveEdit() {
  Object.assign(report, { errors: {}, error: '', saving: true });
  try {
    page.value.data = await updateNurturing(n.value.id, { kategori: report.kategori, tanggalKejadian: report.tanggalKejadian, kronologi: report.kronologi });
    toast.success('Laporan diperbarui.');
    editDialog.value = false;
  } catch (error) {
    if (error.details) report.errors = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else report.error = error.message;
  } finally {
    report.saving = false;
  }
}

// Jadwal panggilan: disimpan ulang untuk mengubah jadwal; setiap simpan mengirim panggilan baru ke siswa.
const scheduleDialog = ref(false);
const sched = reactive({ tanggal: '', waktu: '09:00', lokasi: '', kontakHrd: '', errors: {}, error: '', saving: false });
function openSchedule() {
  Object.assign(sched, {
    tanggal: n.value.tanggal ?? '', waktu: n.value.waktu ?? '09:00', lokasi: n.value.lokasi ?? '', kontakHrd: n.value.kontakHrd ?? '', errors: {}, error: '', saving: false,
  });
  scheduleDialog.value = true;
}
async function saveSchedule() {
  Object.assign(sched, { errors: {}, error: '', saving: true });
  try {
    page.value.data = await scheduleNurturing(n.value.id, { tanggal: sched.tanggal, waktu: sched.waktu, lokasi: sched.lokasi, kontakHrd: sched.kontakHrd });
    toast.success(sentOrHeld('Jadwal disimpan. Panggilan dikirim ke siswa.', 'Jadwal disimpan. Panggilan ke siswa ditahan karena pengiriman email dan WhatsApp sedang dimatikan.'));
    scheduleDialog.value = false;
  } catch (error) {
    if (error.details) sched.errors = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else sched.error = error.message;
  } finally {
    sched.saving = false;
  }
}

const RESULTS = [
  { value: 'pembinaan', note: 'Cukup dibina, tanpa surat peringatan.' },
  { value: 'sp1', note: 'Surat peringatan pertama, diajukan di DBIS.' },
  { value: 'sp2', note: 'Surat peringatan kedua, diajukan di DBIS.' },
  { value: 'sp3', note: 'Surat peringatan ketiga, diajukan di DBIS.' },
  { value: 'dikembalikan', note: 'PKL peserta langsung diakhiri dan draft surat pengembalian dibuat.' },
];
// Hasil Dikembalikan langsung mengakhiri PKL (permintaan pengguna 2026-11-12). Surat pengembaliannya menyebut kategori
// laporan ("pelanggaran kedisiplinan"), jadi tidak ada isian tambahan; dialog hanya memperingatkan.
const completeDialog = ref(false);
const result = reactive({ hasil: '', catatan: '', errors: {}, error: '', saving: false });
const returning = computed(() => result.hasil === 'dikembalikan');
function openComplete() {
  Object.assign(result, { hasil: '', catatan: '', errors: {}, error: '', saving: false });
  completeDialog.value = true;
}
async function saveComplete() {
  Object.assign(result, { errors: {}, error: '', saving: true });
  try {
    const ended = returning.value;
    page.value.data = await completeNurturing(n.value.id, { hasil: result.hasil || undefined, catatan: result.catatan });
    toast.success(ended && page.value.data.participant.status === 'dikembalikan'
      ? `Hasil dicatat dan PKL ${page.value.data.participant.nama} diakhiri. Draft surat pengembalian ada di menu Surat.`
      : 'Hasil nurturing dicatat dan tampil di Monitoring siswa milik instansi.');
    completeDialog.value = false;
  } catch (error) {
    if (error.details) result.errors = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else result.error = error.message;
  } finally {
    result.saving = false;
  }
}

const cancelDialog = ref(false);
const cancelling = reactive({ alasan: '', error: '', saving: false });
function openCancel() {
  Object.assign(cancelling, { alasan: '', error: '', saving: false });
  cancelDialog.value = true;
}
async function confirmCancel() {
  Object.assign(cancelling, { error: '', saving: true });
  try {
    const wasScheduled = n.value.status === 'dijadwalkan';
    page.value.data = await cancelNurturing(n.value.id, cancelling.alasan.trim());
    toast.success(wasScheduled ? 'Laporan dibatalkan. Siswa diberi tahu panggilannya batal.' : 'Laporan dibatalkan.');
    cancelDialog.value = false;
  } catch (error) {
    cancelling.error = error.details?.find((d) => d.field === 'alasan')?.message ?? error.message;
  } finally {
    cancelling.saving = false;
  }
}
</script>

<template>
  <StateMessage
    v-if="page.state === 'loading'"
    kind="loading"
    message="Memuat nurturing…"
  />
  <StateMessage
    v-else-if="page.state !== 'ready'"
    :kind="page.state === 'missing' ? 'empty' : 'error'"
    :message="page.state === 'missing' ? 'Nurturing tidak ditemukan atau bukan peserta divisi Anda.' : 'Nurturing tidak dapat dimuat. Periksa koneksi lalu coba lagi.'"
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
          <StatusChip :value="n.status" />
          <span class="text-sm font-medium text-teks">{{ nurturingCategoryLabels[n.kategori] }}</span>
        </div>
        <h2 class="text-2xl font-semibold">
          {{ n.participant.nama }}
        </h2>
        <p class="text-base text-teks-lembut">
          <span class="font-mono whitespace-nowrap">{{ n.participant.kodePeserta }}</span> · {{ n.participant.school.name }} · {{ placement(n.participant) }}
        </p>
      </div>
      <StageTrail
        :steps="steps"
        :current="trail.current"
        :stopped="trail.stopped"
        label="Tahap nurturing"
      />
    </section>

    <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
      <section class="rounded-lg border border-garis bg-permukaan px-4 py-4 md:px-6">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 class="text-lg font-semibold">
            Laporan
          </h3>
          <BaseButton
            v-if="canEdit"
            variant="secondary"
            compact
            @click="openEdit"
          >
            Ubah laporan
          </BaseButton>
        </div>
        <dl class="grid gap-x-6 gap-y-2 text-base sm:grid-cols-[11rem_1fr]">
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Tanggal kejadian
          </dt>
          <dd class="tabular-nums">
            {{ formatDate(n.tanggalKejadian) }}
          </dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Kronologi
          </dt>
          <dd class="whitespace-pre-line">
            {{ n.kronologi }}
          </dd>
          <dt class="text-sm text-teks-lembut sm:pt-0.5">
            Dilaporkan
          </dt>
          <dd class="tabular-nums">
            {{ n.reporter.name }}, {{ formatDateTime(n.createdAt) }}
          </dd>
          <template v-if="n.tanggal">
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Panggilan
            </dt>
            <dd class="tabular-nums">
              {{ formatDateLong(n.tanggal) }}, {{ n.waktu }} WIB
              <span class="block text-teks-lembut">{{ n.lokasi }}. Kontak: {{ n.kontakHrd }}</span>
            </dd>
          </template>
          <template v-if="n.status === 'selesai'">
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Hasil
            </dt>
            <dd class="font-medium">
              {{ nurturingResultLabels[n.hasil] }}
            </dd>
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Catatan untuk instansi
            </dt>
            <dd class="whitespace-pre-line">
              {{ n.catatan }}
            </dd>
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Dicatat
            </dt>
            <dd class="tabular-nums">
              {{ n.completer?.name }}, {{ formatDateTime(n.completedAt) }}
            </dd>
          </template>
        </dl>
      </section>

      <section class="flex flex-col gap-3 rounded-lg border border-garis bg-permukaan px-4 py-4 md:px-6">
        <h3 class="text-lg font-semibold">
          Tindak lanjut
        </h3>
        <p class="text-sm text-teks-lembut">
          <template v-if="n.status === 'dilaporkan'">
            {{ isStaff ? 'Jadwalkan panggilan. Siswa menerima tanggal, jam, dan tempatnya lewat email dan WhatsApp.' : 'Menunggu HRD menjadwalkan panggilan siswa.' }}
          </template>
          <template v-else-if="n.status === 'dijadwalkan'">
            {{ isStaff ? 'Setelah nurturing berlangsung, catat hasilnya. Hasil dan catatan tampil ke instansi di Monitoring siswa.' : 'Siswa sudah dipanggil HRD. Hasilnya tampil di sini setelah dicatat.' }}
          </template>
          <template v-else-if="n.status === 'selesai' && n.hasil === 'dikembalikan' && n.participant.status === 'dikembalikan'">
            Hasil sudah dicatat dan tampil ke instansi di Monitoring siswa. PKL peserta diakhiri dengan status Dikembalikan.
          </template>
          <template v-else-if="n.status === 'selesai'">
            Hasil sudah dicatat dan tampil ke instansi di Monitoring siswa.
          </template>
          <template v-else>
            Laporan dibatalkan: {{ n.cancelReason }}
          </template>
        </p>
        <p
          v-if="n.status === 'selesai' && n.hasil === 'dikembalikan' && isStaff && n.participant.status === 'dikembalikan'"
          class="text-sm"
        >
          <RouterLink
            :to="{ name: 'surat' }"
            class="font-medium text-tautan underline underline-offset-2 hover:no-underline"
          >
            Periksa draft surat pengembalian di menu Surat
          </RouterLink>
        </p>
        <!-- Peserta masih Aktif hanya bila susulan saat server menyala belum berjalan untuk hasil lama. -->
        <InlineAlert
          v-if="n.status === 'selesai' && n.hasil === 'dikembalikan' && isStaff && n.participant.status === 'aktif'"
          tone="info"
        >
          Peserta masih berstatus Aktif.
          <RouterLink
            :to="{ name: 'peserta-detail', params: { id: n.participant.id } }"
            class="font-medium underline underline-offset-2"
          >
            Buka detail peserta
          </RouterLink>
          lalu pilih Akhiri PKL untuk membuat surat pengembaliannya.
        </InlineAlert>
        <div
          v-if="isStaff && open"
          class="flex flex-col gap-2"
        >
          <BaseButton
            v-if="n.status === 'dilaporkan'"
            @click="openSchedule"
          >
            Jadwalkan panggilan
          </BaseButton>
          <template v-else>
            <BaseButton @click="openComplete">
              Catat hasil
            </BaseButton>
            <BaseButton
              variant="secondary"
              @click="openSchedule"
            >
              Ubah jadwal
            </BaseButton>
          </template>
          <BaseButton
            variant="text"
            @click="openCancel"
          >
            Batalkan laporan
          </BaseButton>
        </div>
      </section>
    </div>

    <BaseDialog
      v-model:open="scheduleDialog"
      :title="n.status === 'dijadwalkan' ? 'Ubah jadwal panggilan' : 'Jadwalkan panggilan'"
      :dirty="Boolean(sched.lokasi || sched.kontakHrd) && !sched.saving"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="saveSchedule"
      >
        <p class="text-base text-teks">
          {{ n.participant.nama }} menerima panggilan berisi jadwal ini lewat email, dan WhatsApp bila nomornya tercatat.
        </p>
        <InlineAlert
          v-if="sched.error"
          tone="bahaya"
        >
          {{ sched.error }}
        </InlineAlert>
        <div class="grid gap-4 md:grid-cols-2">
          <BaseField
            v-slot="field"
            label="Tanggal"
            :error="sched.errors.tanggal"
          >
            <TextInput
              :id="field.id"
              v-model="sched.tanggal"
              type="date"
              :min="today()"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Jam (WIB)"
            :error="sched.errors.waktu"
          >
            <TextInput
              :id="field.id"
              v-model="sched.waktu"
              type="time"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
        <BaseField
          v-slot="field"
          label="Tempat"
          :error="sched.errors.lokasi"
        >
          <TextInput
            :id="field.id"
            v-model="sched.lokasi"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Kontak HRD"
          hint="Nama dan nomor yang bisa dihubungi siswa."
          :error="sched.errors.kontakHrd"
        >
          <TextInput
            :id="field.id"
            v-model="sched.kontakHrd"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="scheduleDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="sched.saving"
            loading-text="Mengirim panggilan…"
          >
            Simpan dan kirim panggilan
          </BaseButton>
        </div>
      </form>
    </BaseDialog>

    <BaseDialog
      v-model:open="completeDialog"
      title="Catat hasil nurturing"
      :dirty="Boolean(result.hasil || result.catatan) && !result.saving"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="saveComplete"
      >
        <InlineAlert
          v-if="result.error"
          tone="bahaya"
        >
          {{ result.error }}
        </InlineAlert>
        <fieldset
          class="flex flex-col"
          :aria-describedby="result.errors.hasil ? 'hasil-galat' : undefined"
        >
          <legend class="mb-1.5 text-sm font-medium text-teks-lembut">
            Hasil
          </legend>
          <label
            v-for="r in RESULTS"
            :key="r.value"
            class="flex min-h-11 items-start gap-3 py-2 text-base text-teks"
          >
            <input
              v-model="result.hasil"
              type="radio"
              :value="r.value"
              class="mt-1 size-4 accent-tautan"
            >
            <span>{{ nurturingResultLabels[r.value] }} <span class="block text-sm text-teks-lembut">{{ r.note }}</span></span>
          </label>
          <p
            v-if="result.errors.hasil"
            id="hasil-galat"
            class="mt-1 flex items-start gap-1.5 text-sm text-bahaya"
          >
            <AppIcon
              :icon="ErrorFilled"
              class="mt-0.5"
            />
            <span>{{ result.errors.hasil }}</span>
          </p>
        </fieldset>
        <BaseField
          v-slot="field"
          label="Catatan untuk instansi"
          hint="Tampil ke instansi di Monitoring siswa bersama tanggal, kategori, dan hasil. Kronologi laporan tidak ikut tampil."
          :error="result.errors.catatan"
        >
          <TextArea
            :id="field.id"
            v-model="result.catatan"
            :rows="4"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <InlineAlert
          v-if="returning"
          tone="warn"
        >
          Menyimpan hasil ini mengakhiri PKL {{ n.participant.nama }}: statusnya menjadi Dikembalikan dan draft surat pengembalian dibuat di menu Surat, dengan kalimat "{{ violationSentence(n.kategori) }}". Langkah ini tidak bisa dibatalkan.
        </InlineAlert>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="completeDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :variant="returning ? 'danger' : 'primary'"
            :loading="result.saving"
            loading-text="Menyimpan…"
          >
            {{ returning ? 'Simpan dan akhiri PKL' : 'Simpan hasil' }}
          </BaseButton>
        </div>
      </form>
    </BaseDialog>

    <BaseDialog
      v-model:open="editDialog"
      title="Ubah laporan"
      :dirty="reportDirty && !report.saving"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="saveEdit"
      >
        <InlineAlert
          v-if="report.error"
          tone="bahaya"
        >
          {{ report.error }}
        </InlineAlert>
        <p class="text-base text-teks-lembut">
          Peserta: <span class="text-teks">{{ n.participant.nama }} ({{ n.participant.kodePeserta }})</span>. Bila pesertanya salah, batalkan laporan ini lalu laporkan ulang.
        </p>
        <div class="grid gap-4 sm:grid-cols-2">
          <BaseField
            v-slot="field"
            label="Kategori pelanggaran"
            :error="report.errors.kategori"
          >
            <SelectInput
              :id="field.id"
              v-model="report.kategori"
              :options="categoryOptions"
              placeholder="Pilih kategori"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Tanggal kejadian"
            :error="report.errors.tanggalKejadian"
          >
            <TextInput
              :id="field.id"
              v-model="report.tanggalKejadian"
              type="date"
              :max="today()"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
        <BaseField
          v-slot="field"
          label="Kronologi"
          hint="Apa yang terjadi, kapan, dan siapa saksinya. Hanya dibaca HRD dan Divisi, tidak ditampilkan ke instansi."
          :error="report.errors.kronologi"
        >
          <TextArea
            :id="field.id"
            v-model="report.kronologi"
            :rows="5"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <p
          v-if="n.status === 'dijadwalkan'"
          class="text-sm text-teks-lembut"
        >
          Panggilan yang sudah dikirim ke siswa tidak dikirim ulang.
        </p>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="editDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="report.saving"
            loading-text="Menyimpan…"
            :disabled="!reportDirty"
          >
            Simpan perubahan
          </BaseButton>
        </div>
      </form>
    </BaseDialog>

    <BaseDialog
      v-model:open="cancelDialog"
      title="Batalkan laporan nurturing"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="confirmCancel"
      >
        <p class="text-base text-teks">
          {{ n.status === 'dijadwalkan' ? `${n.participant.nama} diberi tahu bahwa panggilannya batal.` : 'Laporan ditutup tanpa pemanggilan.' }}
        </p>
        <InlineAlert
          v-if="cancelling.error"
          tone="bahaya"
        >
          {{ cancelling.error }}
        </InlineAlert>
        <BaseField
          v-slot="field"
          label="Alasan"
        >
          <TextArea
            :id="field.id"
            v-model="cancelling.alasan"
            :rows="3"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="cancelDialog = false"
          >
            Kembali
          </BaseButton>
          <BaseButton
            type="submit"
            variant="danger"
            :loading="cancelling.saving"
            loading-text="Membatalkan…"
          >
            Batalkan laporan
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
  </div>
</template>
