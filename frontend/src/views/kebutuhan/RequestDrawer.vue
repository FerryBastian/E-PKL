<script setup>
import { computed } from 'vue';
import DocNumber from '../../components/DocNumber.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import SeatMeter from '../../components/SeatMeter.vue';
import StageTrail from '../../components/StageTrail.vue';
import StatusChip from '../../components/StatusChip.vue';
import { formatDate, formatDateTime, formatPeriod } from '../../lib/format';
import { audienceLabels, requestTypeLabels } from '../../lib/status';
import { daysLate, isOpened } from './request-stage';

// Isi laci detail kebutuhan untuk HRD (permintaan pengguna 2026-12-29): yang dipakai saat memutuskan dibagi tiga kelompok.
// Tombol keputusannya di kaki laci (RequestDetailView).
const props = defineProps({
  request: { type: Object, required: true },
  trail: { type: Object, required: true },
});
const late = computed(() => daysLate(props.request));
const empty = computed(() => Math.max(0, props.request.jumlah - (props.request.terisi ?? 0)));
const lines = (text) => (text ?? '').split('\n').map((line) => line.trim()).filter(Boolean);

const groups = computed(() => {
  const r = props.request;
  return [
    {
      title: 'Kebutuhan',
      rows: [
        { label: 'Kuota', key: 'kuota' },
        { label: 'Periode PKL', value: formatPeriod(r.periodeMulai, r.periodeSelesai) || 'Belum diisi' },
        { label: 'Jenis', value: requestTypeLabels[r.jenis] },
        { label: 'Alasan', value: r.alasan || 'Belum diisi' },
      ],
    },
    {
      title: 'Peserta yang dicari',
      rows: [
        { label: 'Asal', value: audienceLabels[r.sasaran] ?? audienceLabels.semua },
        { label: 'Jurusan', value: r.majors.map((m) => m.name).join(', ') || 'Belum dipilih' },
        { label: 'Persyaratan', items: lines(r.persyaratan), value: 'Tidak ada' },
      ],
    },
    {
      title: 'Pengajuan',
      rows: [
        { label: 'PIC Divisi', value: r.pic.name },
        { label: 'Diajukan', value: r.submittedAt ? formatDateTime(r.submittedAt) : 'Belum diajukan' },
        r.reviewer && { label: 'Ditinjau', value: `${r.reviewer.name}, ${formatDateTime(r.reviewedAt)}` },
        { label: 'Batas pendaftaran', value: r.batasPendaftaran ? formatDate(r.batasPendaftaran) : 'Ditetapkan saat program dibuka' },
        r.reviewNote && !['perlu_revisi', 'ditolak'].includes(r.status) && { label: 'Catatan HRD', value: r.reviewNote },
      ].filter(Boolean),
    },
  ];
});
</script>

<template>
  <div class="flex flex-col gap-4">
    <header class="flex flex-col gap-2">
      <div class="flex flex-wrap items-center gap-3">
        <StatusChip :value="request.status" />
        <DocNumber
          v-if="request.nomor"
          :value="request.nomor"
        />
        <span
          v-else
          class="text-sm text-teks-lembut"
        >Nomor dibuat saat diajukan</span>
      </div>
      <div>
        <h3 class="text-xl font-semibold">
          {{ request.division.name }}
        </h3>
        <p class="text-sm text-teks-lembut">
          {{ request.workshop?.name ?? 'Semua workshop' }}
        </p>
      </div>
    </header>

    <StageTrail
      :steps="trail.steps"
      :current="trail.current"
      :stopped="trail.stopped"
      label="Tahap pengajuan kebutuhan"
    />

    <InlineAlert
      v-if="late"
      tone="warn"
    >
      Batas daftar {{ formatDate(request.batasPendaftaran) }} sudah lewat {{ late }} hari, jadi program tidak lagi tampil di portal.<template v-if="empty">
        Masih ada {{ empty }} kuota kosong.
      </template>
    </InlineAlert>
    <InlineAlert
      v-if="request.pelamarMenunggu"
      tone="info"
    >
      {{ request.pelamarMenunggu }} calon peserta PKL belum diputuskan.
    </InlineAlert>
    <InlineAlert
      v-if="request.status === 'perlu_revisi'"
      tone="warn"
      title="Catatan revisi dari HRD"
    >
      <p class="whitespace-pre-line">
        {{ request.reviewNote }}
      </p>
    </InlineAlert>
    <InlineAlert
      v-if="request.closedAt"
      tone="info"
      title="Pendaftaran ditutup HRD"
    >
      <p>{{ request.closer?.name ?? 'HRD' }} menutup pendaftaran pada {{ formatDateTime(request.closedAt) }}, dengan {{ request.terisi }} dari {{ request.jumlah }} peserta diterima.</p>
      <p class="mt-1 whitespace-pre-line">
        Alasan: {{ request.closeReason }}
      </p>
    </InlineAlert>

    <section
      v-for="g in groups"
      :key="g.title"
      class="rounded-lg border border-garis bg-permukaan p-4 md:px-5"
    >
      <h4 class="mb-3 text-base font-semibold">
        {{ g.title }}
      </h4>
      <dl class="grid gap-x-4 gap-y-2.5 text-sm sm:grid-cols-[8.5rem_minmax(0,1fr)]">
        <template
          v-for="row in g.rows"
          :key="row.label"
        >
          <dt class="text-teks-lembut">
            {{ row.label }}
          </dt>
          <dd class="tabular-nums wrap-anywhere whitespace-pre-line text-teks max-sm:mb-1">
            <template v-if="row.key === 'kuota'">
              <template v-if="isOpened(request)">
                {{ request.terisi }} dari {{ request.jumlah }} terisi
                <SeatMeter
                  class="mt-1.5 max-w-40"
                  :jumlah="request.jumlah"
                  :sisa="empty"
                />
              </template>
              <template v-else>
                {{ request.jumlah }} peserta diminta
              </template>
            </template>
            <ul
              v-else-if="row.items?.length"
              class="list-disc pl-5 whitespace-normal"
            >
              <li
                v-for="item in row.items"
                :key="item"
              >
                {{ item }}
              </li>
            </ul>
            <template v-else>
              {{ row.value }}
            </template>
          </dd>
        </template>
      </dl>
    </section>
  </div>
</template>
