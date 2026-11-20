<script setup>
import { computed, inject, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import View from '@carbon/icons/es/view/16';
import { apiBlob } from '../../api/client';
import { getEvaluation, previewCertificate, returnEvaluation, submitEvaluation, verifyEvaluation } from '../../api/evaluations';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import DocNumber from '../../components/DocNumber.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import SignaturePad from '../../components/SignaturePad.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { CLOSE_DETAIL } from '../../lib/detail-modal';
import { formatDate, formatDateTime, formatPeriod } from '../../lib/format';
import { today } from '../../lib/today';
import { useAuthStore } from '../../stores/auth';
import { useFilePreviewStore } from '../../stores/file-preview';
import { useToastStore } from '../../stores/toast';
import AspectSettingsDialog from './AspectSettingsDialog.vue';
import EvaluationCorrectionForm from './EvaluationCorrectionForm.vue';

// Detail penilaian satu peserta (modal di atas daftar Penilaian). Divisi mengisi nilai per aspek 0–100; nilai akhir
// adalah rata-ratanya. HRD memverifikasi (sertifikat terbit setelah masa PKL habis) atau mengembalikan dengan alasan.
// Sebelum itu, termasuk selama PKL berjalan, HRD bisa mempratinjau sertifikatnya.
const route = useRoute();
const auth = useAuthStore();
const toast = useToastStore();
const isDivisi = auth.hasRole('divisi');
const isStaff = auth.hasRole('admin', 'hrd');

const page = ref({ state: 'loading', data: null, message: '' });
// Dua kelompok nilai seperti daftar nilai sertifikat klien: kompetensi (aspek workshop, divisi, atau umum) dan unsur
// kepribadian (sama untuk semua divisi). Nilai akhir = rata-rata dari rata-rata kedua kelompok.
const groupsOf = (data) => [
  { key: 'kompetensi', label: 'Kompetensi/sub kompetensi', names: data?.aspekPenilaian ?? [] },
  { key: 'kepribadian', label: 'Unsur kepribadian', names: data?.aspekKepribadian ?? [] },
].filter((g) => g.names.length);
const fieldKey = (kelompok, nama) => `${kelompok}:${nama}`;
// `tandaTangan`: PNG dari kotak tanda tangan, wajib setiap kali nilai dikirim (permintaan klien 2026-11-20).
const form = reactive({ nilai: {}, catatan: '', tandaTangan: null });
// HRD mengoreksi nilai di tempat sebelum menerbitkan sertifikat (permintaan pengguna 2026-11-10).
const correcting = ref(false);
// `keepTyped`: setelah kompetensi diubah dari form ini, nilai yang sudah diketik untuk nama yang sama tetap terisi.
async function load({ keepTyped = false } = {}) {
  correcting.value = false;
  try {
    const data = await getEvaluation(route.params.participantId);
    page.value = { state: 'ready', data, message: '' };
    const saved = (data.evaluation?.aspek ?? []).map((a) => [fieldKey(a.kelompok ?? 'kompetensi', a.nama), String(a.nilai)]);
    const typed = keepTyped ? Object.entries(form.nilai).filter(([, v]) => v !== '') : [];
    const current = new Map([...saved, ...typed]);
    form.nilai = Object.fromEntries(groupsOf(data).flatMap((g) => g.names.map((nama) => {
      const key = fieldKey(g.key, nama);
      return [key, current.get(key) ?? ''];
    })));
    if (!keepTyped) {
      form.catatan = data.evaluation?.catatan ?? '';
      form.tandaTangan = null;
    }
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', data: null, message: error.message };
  }
}
watch(() => route.params.participantId, load, { immediate: true });

const p = computed(() => page.value.data);
// Asal daftar aspek yang dipakai (review klien butir 11): workshop, divisi, atau aspek umum di Pengaturan.
const sourceLabel = computed(() => {
  const { sumberAspek, workshop, division } = p.value ?? {};
  if (sumberAspek === 'workshop') return `Kompetensi khusus workshop ${workshop?.name}.`;
  if (sumberAspek === 'divisi') return `Kompetensi khusus divisi ${division?.name}.`;
  return 'Kompetensi umum. Divisi ini belum punya kompetensi penilaian sendiri.';
});
// Divisi bisa langsung mengubah kompetensi divisinya dari sini (permintaan pengguna 2026-11-10).
const aspectDialog = ref(false);
const ev = computed(() => p.value?.evaluation);
const unitName = (u) => [u?.division?.name, u?.workshop?.name].filter(Boolean).join(', ');
const placement = computed(() => unitName(p.value));
// Peserta rolling dinilai divisi yang paling lama ia ikuti (2026-11-20); `penempatanSekarang` ada bila itu bukan
// penempatannya sekarang.
const nowAt = computed(() => (p.value?.penempatanSekarang ? unitName(p.value.penempatanSekarang) : ''));
const canEdit = computed(() => isDivisi && p.value?.bisaDinilai && p.value.statusPenilaian !== 'siap_diunduh');
const groups = computed(() => groupsOf(p.value));
const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
// Rata-rata satu kelompok, atau null selama ada nilai yang belum diisi.
function groupAverage(g) {
  const values = g.names.map((nama) => form.nilai[fieldKey(g.key, nama)]).filter((v) => v !== '' && v !== undefined).map(Number);
  return values.length === g.names.length ? mean(values) : null;
}
const average = computed(() => {
  const means = groups.value.map(groupAverage);
  return means.length && means.every((m) => m !== null) ? Math.round(mean(means)) : null;
});
// Indeks isian di daftar aspek yang dikirim, untuk mencocokkan galat per isian dari server.
const offsetOf = (gi) => groups.value.slice(0, gi).reduce((sum, g) => sum + g.names.length, 0);
// Tampilan nilai yang sudah ada, dikelompokkan seperti formulir; nilai lama tanpa kelompok masuk kompetensi.
const savedGroups = computed(() => ['kompetensi', 'kepribadian']
  .map((key) => ({ key, label: key === 'kompetensi' ? 'Kompetensi/sub kompetensi' : 'Unsur kepribadian', items: (ev.value?.aspek ?? []).filter((a) => (a.kelompok ?? 'kompetensi') === key) }))
  .filter((g) => g.items.length));
// Masa PKL habis setelah tanggal selesai lewat; hari terakhir PKL belum boleh menerbitkan sertifikat.
const finished = computed(() => p.value && p.value.tanggalSelesai < today());
const issuableFrom = computed(() => {
  const date = new Date(`${p.value.tanggalSelesai}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
});

const closeDetail = inject(CLOSE_DETAIL, null);
const errors = ref({});
const actionError = ref('');
const busy = ref('');
// Galat nilai memakai urutan aspek yang dikirim ("aspek.3.nilai"); galat itu hilang begitu nilainya diisi lagi.
const flatKeys = computed(() => groups.value.flatMap((g) => g.names.map((nama) => fieldKey(g.key, nama))));
watch(() => ({ ...form.nilai }), (now, before) => {
  const changed = Object.entries(errors.value).filter(([key]) => {
    const match = key.match(/^aspek\.(\d+)\.nilai$/);
    const field = match && flatKeys.value[Number(match[1])];
    return field && now[field] !== before?.[field];
  });
  if (changed.length) errors.value = Object.fromEntries(Object.entries(errors.value).filter(([key]) => !changed.some(([k]) => k === key)));
});
async function submit() {
  errors.value = {};
  actionError.value = '';
  const aspek = groups.value.flatMap((g) => g.names.map((nama) => ({ nama, kelompok: g.key, nilai: form.nilai[fieldKey(g.key, nama)] })));
  // Nilai kosong tidak boleh terkirim (audit 2026-11-19: dulu tersimpan sebagai 0 dan sertifikatnya bisa terbit).
  const empty = aspek.map((a, i) => (String(a.nilai ?? '').trim() === '' ? i : -1)).filter((i) => i >= 0);
  const unsigned = !form.tandaTangan;
  if (empty.length || unsigned) {
    errors.value = {
      ...Object.fromEntries(empty.map((i) => [`aspek.${i}.nilai`, 'Isi nilai 0 sampai 100.'])),
      ...(unsigned ? { tandaTangan: 'Tanda tangani dulu sebelum mengirim nilai ke HRD.' } : {}),
    };
    actionError.value = empty.length ? `Isi semua nilai sebelum dikirim ke HRD. ${empty.length} nilai masih kosong.` : '';
    return;
  }
  busy.value = 'submit';
  try {
    await submitEvaluation(p.value.id, { aspek, catatan: form.catatan, tandaTangan: form.tandaTangan });
    toast.success('Nilai disimpan dan dikirim ke HRD untuk diverifikasi.');
    // Pengisian selesai: tutup modal dan kembali ke daftar (daftar memuat ulang statusnya).
    if (closeDetail) closeDetail();
    else await load();
  } catch (error) {
    if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    actionError.value = error.details?.find((d) => d.field === 'aspek')?.message ?? (error.details ? 'Periksa nilai yang ditandai. Nilai 0 sampai 100.' : error.message);
  } finally {
    busy.value = '';
  }
}
const aspectError = (i) => errors.value[`aspek.${i}.nilai`];
watch(() => form.tandaTangan, (value) => {
  if (value && errors.value.tandaTangan) errors.value = Object.fromEntries(Object.entries(errors.value).filter(([key]) => key !== 'tandaTangan'));
});

// Tanda tangan yang tersimpan bersama nilai, untuk diperiksa HRD sebelum verifikasi. Nilai lama tidak punya tanda tangan.
const savedSignature = ref('');
watch(() => ev.value?.signatureFileId ?? null, async (fileId) => {
  if (savedSignature.value) URL.revokeObjectURL(savedSignature.value);
  savedSignature.value = '';
  if (!fileId) return;
  try {
    savedSignature.value = URL.createObjectURL(await apiBlob(`/files/${fileId}`));
  } catch {
    savedSignature.value = '';
  }
}, { immediate: true });
onBeforeUnmount(() => { if (savedSignature.value) URL.revokeObjectURL(savedSignature.value); });

async function verify() {
  actionError.value = '';
  busy.value = 'verify';
  try {
    await verifyEvaluation(p.value.id);
    toast.success('Nilai diverifikasi. Sertifikat terbit dan peserta diberi tahu lewat email.');
    await load();
  } catch (error) {
    actionError.value = error.message;
  } finally {
    busy.value = '';
  }
}

const returnDialog = ref(false);
const returning = reactive({ alasan: '', error: '', saving: false });
async function confirmReturn() {
  returning.saving = true;
  returning.error = '';
  try {
    await returnEvaluation(p.value.id, returning.alasan.trim());
    toast.success('Nilai dikembalikan ke Divisi untuk diperbaiki.');
    returnDialog.value = false;
    await load();
  } catch (error) {
    returning.error = error.details?.find((d) => d.field === 'alasan')?.message ?? error.message;
  } finally {
    returning.saving = false;
  }
}

const files = useFilePreviewStore();
// PDF dibuat ulang setiap dibuka, jadi pratinjau setelah koreksi memakai nilai terbaru.
const openPreview = () => files.open({
  key: `pratinjau-sertifikat-${p.value.id}`,
  name: `Pratinjau-sertifikat-${p.value.kodePeserta}.pdf`,
  load: () => previewCertificate(p.value.id),
});
</script>

<template>
  <StateMessage
    v-if="page.state === 'loading'"
    kind="loading"
    message="Memuat penilaian…"
  />
  <StateMessage
    v-else-if="page.state !== 'ready'"
    :kind="page.state === 'missing' ? 'empty' : 'error'"
    :message="page.state === 'missing' ? 'Peserta tidak ditemukan atau bukan peserta divisi Anda.' : 'Penilaian tidak dapat dimuat. Periksa koneksi lalu coba lagi.'"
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
    <section class="flex flex-col gap-1 rounded-lg border border-garis bg-permukaan p-5 md:p-6">
      <div class="flex flex-wrap items-center gap-3">
        <StatusChip :value="p.statusPenilaian" />
        <DocNumber :value="p.kodePeserta" />
      </div>
      <h2 class="text-2xl font-semibold">
        {{ p.nama }}
      </h2>
      <p class="text-base text-teks-lembut">
        {{ p.school.name }} · {{ placement }} · <span class="tabular-nums">{{ formatPeriod(p.tanggalMasuk, p.tanggalSelesai) }}</span>
      </p>
      <p
        v-if="nowAt"
        class="text-sm text-teks-lembut"
      >
        Peserta ini dirolling dan sekarang di {{ nowAt }}. Nilai diisi {{ placement }} karena paling lama diikuti peserta.
      </p>
    </section>

    <InlineAlert
      v-if="actionError"
      tone="bahaya"
    >
      {{ actionError }}
    </InlineAlert>
    <InlineAlert
      v-if="p.statusPenilaian === 'perlu_perbaikan'"
      tone="bahaya"
      title="HRD meminta perbaikan nilai"
    >
      <p class="whitespace-pre-line">
        {{ ev.reviewNote }}
      </p>
    </InlineAlert>
    <InlineAlert
      v-if="!p.bisaDinilai"
      tone="info"
    >
      Penilaian dibuka {{ p.hariSebelumSelesai }} hari sebelum tanggal selesai PKL.
    </InlineAlert>

    <!-- Saat Divisi mengisi, formulir memakai selebar modal dan kartu sertifikat turun ke bawahnya. -->
    <div
      class="grid items-start gap-4 lg:gap-6"
      :class="{ 'lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]': !canEdit }"
    >
      <!-- Form nilai untuk Divisi; ringkasan nilai untuk yang lain. -->
      <section
        aria-labelledby="judul-nilai-akhir"
        class="rounded-lg border border-garis bg-permukaan"
      >
        <div class="flex items-baseline justify-between gap-3 border-b border-garis px-4 py-3 md:px-6">
          <h3
            id="judul-nilai-akhir"
            class="text-lg font-semibold"
          >
            Nilai akhir
          </h3>
          <span class="text-sm text-teks-lembut">Skala 0–100</span>
        </div>
        <div
          v-if="canEdit && p.sumberAspek"
          class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-garis px-4 py-1.5 md:px-6"
        >
          <p class="text-sm text-teks-lembut">
            {{ sourceLabel }}
          </p>
          <BaseButton
            variant="text"
            compact
            class="-mx-2"
            @click="aspectDialog = true"
          >
            Atur kompetensi
          </BaseButton>
        </div>
        <form
          v-if="canEdit"
          class="flex flex-col gap-4 px-4 py-4 md:px-6"
          novalidate
          @submit.prevent="submit"
        >
          <!-- Mulai 1024px kedua kelompok berdampingan, seperti dua tabel di daftar nilai sertifikat. -->
          <div class="grid gap-6 lg:grid-cols-2 lg:gap-8">
            <fieldset
              v-for="(g, gi) in groups"
              :key="g.key"
              class="flex min-w-0 flex-col gap-3"
            >
              <legend class="mb-1 flex w-full flex-wrap items-baseline justify-between gap-x-3 text-sm font-semibold text-teks">
                {{ g.label }}
                <span
                  v-if="g.key === 'kompetensi' && p.kompetensiKeahlian"
                  class="font-normal text-teks-lembut"
                >Kompetensi keahlian: {{ p.kompetensiKeahlian }}</span>
              </legend>
              <div
                v-for="(nama, i) in g.names"
                :key="nama"
                class="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]"
              >
                <label
                  :for="`nilai-${g.key}-${i}`"
                  class="text-base text-teks"
                >{{ nama }}</label>
                <div>
                  <TextInput
                    :id="`nilai-${g.key}-${i}`"
                    v-model="form.nilai[fieldKey(g.key, nama)]"
                    type="number"
                    inputmode="numeric"
                    min="0"
                    max="100"
                    class="text-right tabular-nums"
                    :invalid="Boolean(aspectError(offsetOf(gi) + i))"
                  />
                  <p
                    v-if="aspectError(offsetOf(gi) + i)"
                    class="mt-1 text-sm text-bahaya"
                  >
                    {{ aspectError(offsetOf(gi) + i) }}
                  </p>
                </div>
              </div>
              <p class="mt-auto flex justify-between gap-3 border-t border-garis pt-2 text-sm text-teks-lembut">
                Rata-rata {{ g.label.toLowerCase() }}
                <span class="font-semibold tabular-nums text-teks">{{ groupAverage(g) === null ? '–' : Math.round(groupAverage(g)) }}</span>
              </p>
            </fieldset>
          </div>
          <!-- Mulai 1024px catatan di kiri, nilai akhir dan tombol kirim di kanan. -->
          <div class="flex flex-col gap-4 lg:flex-row lg:items-end lg:gap-8">
            <div class="flex flex-col gap-4 lg:flex-1">
              <BaseField
                v-slot="field"
                label="Catatan untuk HRD"
                optional
              >
                <TextArea
                  :id="field.id"
                  v-model="form.catatan"
                  :rows="3"
                  :described-by="field.describedBy"
                />
              </BaseField>
              <BaseField
                id="tanda-tangan"
                v-slot="field"
                label="Tanda tangan penanggung jawab"
                hint="Tercetak di daftar nilai sertifikat, di atas nama Anda. Tanda tangani lagi setiap kali nilai dikirim."
                :error="errors.tandaTangan"
              >
                <SignaturePad
                  :id="field.id"
                  v-model="form.tandaTangan"
                  :invalid="field.invalid"
                  :described-by="field.describedBy"
                />
              </BaseField>
            </div>
            <div class="flex flex-col gap-4 lg:w-[calc(50%-1rem)]">
              <div class="flex items-baseline justify-between gap-3 rounded-md bg-permukaan-2 px-4 py-3">
                <span class="text-sm text-teks-lembut">Nilai akhir (rata-rata kedua kelompok)</span>
                <span class="text-2xl font-semibold tabular-nums">{{ average ?? '–' }}</span>
              </div>
              <BaseButton
                type="submit"
                class="self-end"
                :loading="busy === 'submit'"
                loading-text="Mengirim…"
              >
                {{ ev ? 'Simpan dan kirim ulang ke HRD' : 'Kirim ke HRD' }}
              </BaseButton>
            </div>
          </div>
        </form>
        <EvaluationCorrectionForm
          v-else-if="correcting && ev"
          :participant-id="p.id"
          :evaluation="ev"
          :fallback-skill="p.kompetensiKeahlian ?? ''"
          @saved="load"
          @cancel="correcting = false"
        />
        <div
          v-else-if="ev"
          class="flex flex-col gap-4 px-4 py-4 md:px-6"
        >
          <p
            v-if="ev.kompetensiKeahlian"
            class="text-sm text-teks"
          >
            <span class="text-teks-lembut">Kompetensi keahlian:</span> {{ ev.kompetensiKeahlian }}
          </p>
          <section
            v-for="g in savedGroups"
            :key="g.key"
            :aria-label="g.label"
            class="flex flex-col gap-3"
          >
            <h4
              v-if="savedGroups.length > 1"
              class="text-sm font-semibold text-teks"
            >
              {{ g.label }}
            </h4>
            <ul class="flex flex-col gap-3">
              <li
                v-for="a in g.items"
                :key="a.nama"
                class="flex flex-col gap-1"
              >
                <span class="flex justify-between gap-2 text-sm">
                  <span class="text-teks">{{ a.nama }}</span>
                  <span class="font-semibold tabular-nums">{{ a.nilai }}</span>
                </span>
                <span
                  class="h-1.5 overflow-hidden rounded-full bg-permukaan-2"
                  aria-hidden="true"
                >
                  <span
                    class="block h-full rounded-full bg-tautan"
                    :style="{ width: `${a.nilai}%` }"
                  />
                </span>
              </li>
            </ul>
          </section>
          <div class="flex items-baseline justify-between gap-3 rounded-md bg-permukaan-2 px-4 py-3">
            <span class="text-sm text-teks-lembut">Nilai akhir</span>
            <span class="flex items-baseline gap-3">
              <span
                v-if="p.predikat"
                class="text-base font-semibold text-teks"
              >{{ p.predikat }}</span>
              <span class="text-3xl font-semibold tabular-nums">{{ ev.nilaiAkhir }}</span>
            </span>
          </div>
          <p
            v-if="ev.catatan"
            class="text-sm text-teks"
          >
            <span class="text-teks-lembut">Catatan Divisi:</span> {{ ev.catatan }}
          </p>
          <div
            v-if="savedSignature"
            class="flex flex-col gap-1.5"
          >
            <span class="text-sm text-teks-lembut">Tanda tangan penanggung jawab</span>
            <!-- Latar putih seperti di sertifikat, supaya tinta gelap tetap terbaca di tema gelap. -->
            <img
              :src="savedSignature"
              :alt="`Tanda tangan ${ev.evaluator?.name ?? 'penanggung jawab'}`"
              class="h-16 w-auto max-w-60 self-start rounded-md border border-garis bg-white object-contain p-1.5"
            >
          </div>
        </div>
        <p
          v-else
          class="px-4 py-4 text-base text-teks-lembut md:px-6"
        >
          Divisi belum mengisi nilai akhir peserta ini.
        </p>
      </section>

      <!-- Riwayat dan tindakan HRD. -->
      <section
        aria-labelledby="judul-sertifikat"
        class="flex flex-col gap-4 rounded-lg border border-garis bg-permukaan px-4 py-4 md:px-6"
      >
        <h3
          id="judul-sertifikat"
          class="text-lg font-semibold"
        >
          Verifikasi dan sertifikat
        </h3>
        <dl class="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
          <template v-if="ev">
            <dt class="text-teks-lembut">
              Dinilai
            </dt>
            <dd class="tabular-nums text-teks">
              {{ ev.evaluator.name }}, {{ formatDateTime(ev.evaluatedAt) }}
            </dd>
          </template>
          <template v-if="ev?.corrector">
            <dt class="text-teks-lembut">
              Dikoreksi HRD
            </dt>
            <dd class="tabular-nums text-teks">
              {{ ev.corrector.name }}, {{ formatDateTime(ev.correctedAt) }}
            </dd>
          </template>
          <template v-if="ev?.verifier && ev.status === 'siap_diunduh'">
            <dt class="text-teks-lembut">
              Diverifikasi
            </dt>
            <dd class="tabular-nums text-teks">
              {{ ev.verifier.name }}, {{ formatDateTime(ev.verifiedAt) }}
            </dd>
            <dt class="text-teks-lembut">
              Nomor sertifikat
            </dt>
            <dd class="font-mono text-teks">
              {{ ev.certificateNumber }}
            </dd>
          </template>
        </dl>
        <p
          v-if="!ev"
          class="text-sm text-teks-lembut"
        >
          Sertifikat terbit setelah Divisi mengisi nilai dan HRD memverifikasinya.
        </p>
        <template v-if="isStaff && p.statusPenilaian === 'menunggu_verifikasi'">
          <p class="text-sm text-teks-lembut">
            Periksa nilai, periode, dan identitas peserta di pratinjau sertifikat.
            <template v-if="finished">
              Verifikasi menerbitkan sertifikat dan mengirim email ke peserta.
            </template>
            <template v-else>
              Sertifikat bisa diterbitkan mulai <span class="tabular-nums">{{ formatDate(issuableFrom) }}</span>, setelah masa PKL habis.
            </template>
            Ada yang perlu dibetulkan? Koreksi langsung di sini, atau kembalikan ke Divisi.
          </p>
          <p
            v-if="correcting"
            class="text-sm font-medium text-teks"
          >
            Simpan atau batalkan koreksi dulu sebelum mempratinjau atau menerbitkan sertifikat.
          </p>
          <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <BaseButton
              :disabled="!finished || correcting"
              :loading="busy === 'verify'"
              loading-text="Menerbitkan…"
              @click="verify"
            >
              Verifikasi dan terbitkan sertifikat
            </BaseButton>
            <BaseButton
              variant="secondary"
              :disabled="correcting"
              @click="openPreview"
            >
              <AppIcon :icon="View" />
              Pratinjau sertifikat
            </BaseButton>
            <BaseButton
              v-if="!correcting"
              variant="secondary"
              @click="correcting = true"
            >
              Koreksi nilai
            </BaseButton>
            <BaseButton
              variant="secondary"
              :disabled="correcting"
              @click="returnDialog = true; returning.alasan = ''; returning.error = ''"
            >
              Kembalikan ke Divisi
            </BaseButton>
          </div>
        </template>
        <BaseButton
          v-if="isStaff && ev?.certificateFile"
          variant="secondary"
          class="self-start"
          @click="files.openFile(ev.certificateFile)"
        >
          <AppIcon :icon="View" />
          Lihat sertifikat
        </BaseButton>
        <p
          v-if="p.statusPenilaian === 'siap_diunduh'"
          class="text-sm text-teks-lembut"
        >
          Peserta mengunduh sertifikat lewat tautan status yang dikirim ke emailnya.
        </p>
      </section>
    </div>

    <BaseDialog
      v-model:open="returnDialog"
      title="Kembalikan nilai ke Divisi"
      :dirty="Boolean(returning.alasan.trim())"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="confirmReturn"
      >
        <BaseField
          v-slot="field"
          label="Yang perlu diperbaiki"
          hint="Tampil untuk PIC divisi di halaman penilaian."
          :error="returning.error"
        >
          <TextArea
            :id="field.id"
            v-model="returning.alasan"
            :rows="3"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="returnDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="returning.saving"
            loading-text="Mengirim…"
          >
            Kembalikan
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
    <AspectSettingsDialog
      v-if="isDivisi"
      v-model:open="aspectDialog"
      :division-id="p?.division.id ?? null"
      @saved="load({ keepTyped: true })"
    />
  </div>
</template>
