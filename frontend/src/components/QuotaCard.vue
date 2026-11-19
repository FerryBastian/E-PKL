<script setup>
import { computed } from 'vue';
import ArrowRight from '@carbon/icons/es/arrow--right/16';
import { formatDate, formatPeriod } from '../lib/format';
import { closingSoon, dueParts, majorMismatch } from '../lib/public-quota';
import { audienceLabels } from '../lib/status';
import { useAuthStore } from '../stores/auth';
import AppIcon from './AppIcon';
import BaseButton from './BaseButton.vue';
import SeatMeter from './SeatMeter.vue';

// Satu lowongan di beranda publik. Hanya field aman dari GET /public/quotas.
const props = defineProps({
  quota: { type: Object, required: true },
  description: { type: String, default: null },
});
// Akun instansi yang sudah masuk mendaftar lewat dialog di halaman pemakai kartu ini.
defineEmits(['apply']);
const soon = computed(() => closingSoon(props.quota.batasPendaftaran));
const due = computed(() => dueParts(props.quota.batasPendaftaran));
// Instansi mendaftarkan siswanya dan mahasiswa melamar sendiri (2026-11-11); pengunjung membuka detail lowongan yang berisi
// ajakan masuk.
const auth = useAuthStore();
const isInstitution = computed(() => auth.hasRole('pemohon', 'mahasiswa'));
const isStudent = computed(() => auth.hasRole('mahasiswa'));
// Mahasiswa yang lamarannya masih diproses tidak mendapat tombol Lamar (satu lamaran dalam satu waktu, 2026-11-11).
const mismatch = computed(() => majorMismatch(props.quota, auth.user));
const showApply = computed(() => isInstitution.value && !(isStudent.value && auth.user?.lamaranAktif) && !mismatch.value);
const detailRoute = computed(() => (isInstitution.value
  ? { name: 'lowongan-siswa-detail', params: { id: props.quota.id } }
  : { name: 'lowongan-detail', params: { id: props.quota.id } }));
</script>

<template>
  <!-- Redesain 2026-11-15, sebahasa dengan panel Segera ditutup di hero: perusahaan dan workshop sebagai teks kecil di atas
       judul divisi, sisa hari sebagai angka besar di kanan (hitam bila tinggal 7 hari atau kurang, abu bila masih lama),
       rincian dipisah garis tipis, dan Lihat detail berupa tautan teks. Warna portal sama untuk semua perusahaan. -->
  <article
    :id="`lowongan-${quota.id}`"
    :aria-labelledby="`judul-lowongan-${quota.id}`"
    class="flex flex-col rounded-lg border border-garis bg-permukaan transition-colors duration-150 hover:border-tautan"
  >
    <div class="flex flex-1 flex-col gap-3 p-5">
      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0">
          <p class="text-xs font-semibold text-teks-samar">
            <template v-if="quota.company">
              {{ quota.company.nama ?? quota.company.namaSingkat }} ·
            </template>{{ quota.workshop?.name ?? 'Workshop ditentukan saat penempatan' }}
          </p>
          <h3
            :id="`judul-lowongan-${quota.id}`"
            class="mt-1 text-xl font-semibold leading-snug"
          >
            <RouterLink
              :to="detailRoute"
              class="hover:text-tautan"
            >
              {{ quota.division.name }}
            </RouterLink>
          </h3>
        </div>
        <p
          class="shrink-0 text-right"
          :class="soon ? 'text-teks' : 'text-teks-lembut'"
        >
          <span class="block font-display text-2xl font-bold leading-none tabular-nums">{{ due.value }}</span>
          <span class="mt-1 block text-xs">{{ due.label }}</span>
          <span class="block text-xs tabular-nums text-teks-samar">tutup {{ formatDate(quota.batasPendaftaran) }}</span>
        </p>
      </div>
      <p
        v-if="description"
        class="-mt-1 line-clamp-2 text-sm text-teks-lembut"
      >
        {{ description }}
      </p>
      <div>
        <SeatMeter
          :sisa="quota.sisa"
          :jumlah="quota.jumlah"
        />
        <p class="mt-1.5 text-sm tabular-nums text-teks-lembut">
          <b class="font-semibold text-teks">{{ quota.sisa }}</b> dari {{ quota.jumlah }} kuota tersedia
        </p>
      </div>
      <!-- Tanggal tutup ada di bawah sisa hari, jadi rincian cukup jurusan dan periode. Jurusan ditulis sebagai teks supaya
           kartu tidak memanjang karena chip yang patah baris. -->
      <dl class="mt-auto grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1.5 border-t border-garis pt-3 text-sm">
        <dt class="text-teks-lembut">
          Jurusan
        </dt>
        <dd>{{ quota.majors.map((m) => m.name).join(', ') }}</dd>
        <template v-if="quota.sasaran && quota.sasaran !== 'semua'">
          <dt class="text-teks-lembut">
            Untuk
          </dt>
          <dd>{{ audienceLabels[quota.sasaran] }}</dd>
        </template>
        <dt class="text-teks-lembut">
          Periode
        </dt>
        <dd class="tabular-nums">
          {{ formatPeriod(quota.periodeMulai, quota.periodeSelesai) }}
        </dd>
      </dl>
    </div>
    <p
      v-if="mismatch && !auth.user?.lamaranAktif"
      class="border-t border-garis px-5 py-3 text-sm text-teks-lembut"
    >
      {{ mismatch }}
    </p>
    <div class="flex flex-wrap items-center gap-3 border-t border-garis px-5 py-1">
      <BaseButton
        v-if="showApply"
        class="max-md:flex-1"
        @click="$emit('apply', quota)"
      >
        {{ isStudent ? 'Lamar' : 'Daftar' }}
      </BaseButton>
      <RouterLink
        :to="detailRoute"
        class="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-tautan hover:underline hover:underline-offset-4"
        :class="showApply ? 'ml-auto' : ''"
      >
        Lihat detail
        <AppIcon :icon="ArrowRight" />
      </RouterLink>
    </div>
  </article>
</template>
