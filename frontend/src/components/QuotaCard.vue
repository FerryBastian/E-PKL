<script setup>
import { computed } from 'vue';
import { formatDate, formatPeriod } from '../lib/format';
import { closingSoon, dueLabel } from '../lib/public-quota';
import { audienceLabels } from '../lib/status';
import { useAuthStore } from '../stores/auth';
import BaseButton from './BaseButton.vue';
import CompanyTag from './CompanyTag.vue';
import { buttonClasses } from './button-classes';
import SeatMeter from './SeatMeter.vue';

// Satu lowongan di beranda publik. Hanya field aman dari GET /public/quotas.
const props = defineProps({
  quota: { type: Object, required: true },
  description: { type: String, default: null },
});
// Akun instansi yang sudah masuk mendaftar lewat dialog di halaman pemakai kartu ini.
defineEmits(['apply']);
const soon = computed(() => closingSoon(props.quota.batasPendaftaran));
// Instansi mendaftarkan siswanya dan mahasiswa melamar sendiri (2026-11-11); pengunjung membuka detail lowongan yang berisi
// ajakan masuk.
const auth = useAuthStore();
const isInstitution = computed(() => auth.hasRole('pemohon', 'mahasiswa'));
const isStudent = computed(() => auth.hasRole('mahasiswa'));
// Mahasiswa yang lamarannya masih diproses tidak mendapat tombol Lamar (satu lamaran dalam satu waktu, 2026-11-11).
const showApply = computed(() => isInstitution.value && !(isStudent.value && auth.user?.lamaranAktif));
const detailRoute = computed(() => (isInstitution.value
  ? { name: 'lowongan-siswa-detail', params: { id: props.quota.id } }
  : { name: 'lowongan-detail', params: { id: props.quota.id } }));
</script>

<template>
  <!-- Aksen perusahaan pemilik lowongan (data-aksen, 2026-11-11): bingkai bernuansa warna merek, tombol utama, meter
       kursi, dan tautan judul memakai warna DTECH atau BMI; latar kartu tetap netral halaman. -->
  <article
    :id="`lowongan-${quota.id}`"
    :aria-labelledby="`judul-lowongan-${quota.id}`"
    :data-aksen="quota.company?.kode"
    class="flex flex-col rounded-lg border border-tautan/30 bg-permukaan transition-colors duration-150 hover:border-tautan/70"
  >
    <div class="flex flex-col gap-4 p-5 md:p-6">
      <CompanyTag
        :company="quota.company"
        class="-mb-2 self-start"
      />
      <h3
        :id="`judul-lowongan-${quota.id}`"
        class="text-xl font-semibold leading-snug"
      >
        <RouterLink
          :to="detailRoute"
          class="hover:text-tautan hover:underline hover:underline-offset-2"
        >
          {{ quota.division.name }}
        </RouterLink>
        <span class="block text-base font-normal text-teks-lembut">{{ quota.workshop?.name ?? 'Workshop ditentukan saat penempatan' }}</span>
      </h3>
      <p
        v-if="description"
        class="-mt-2 line-clamp-2 text-sm text-teks-lembut"
      >
        {{ description }}
      </p>
      <div class="flex flex-col gap-2">
        <p class="flex justify-between text-sm text-teks-lembut">
          <span>Kursi tersedia</span>
          <span class="tabular-nums"><b class="font-semibold text-teks">{{ quota.sisa }}</b> dari {{ quota.jumlah }}</span>
        </p>
        <SeatMeter
          :sisa="quota.sisa"
          :jumlah="quota.jumlah"
        />
      </div>
      <dl class="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1.5 text-sm">
        <dt class="text-teks-lembut">
          Jurusan
        </dt>
        <dd class="flex flex-wrap gap-1.5">
          <span
            v-for="m in quota.majors"
            :key="m.id"
            class="rounded-sm bg-permukaan-2 px-2 py-0.5 font-medium text-teks-lembut"
          >{{ m.name }}</span>
        </dd>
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
        <dt class="text-teks-lembut">
          Daftar sampai
        </dt>
        <dd class="flex flex-wrap items-center gap-2 tabular-nums">
          {{ formatDate(quota.batasPendaftaran) }}
          <span
            class="rounded-sm px-2 py-0.5 text-xs font-medium"
            :class="soon ? 'bg-warn-latar text-warn' : 'bg-info-latar text-info'"
          >{{ dueLabel(quota.batasPendaftaran) }}</span>
        </dd>
      </dl>
    </div>
    <div class="mt-auto flex flex-wrap gap-2 border-t border-garis px-5 py-4 md:px-6">
      <BaseButton
        v-if="showApply"
        class="max-md:flex-1"
        @click="$emit('apply', quota)"
      >
        {{ isStudent ? 'Lamar' : 'Daftar' }}
      </BaseButton>
      <RouterLink
        :to="detailRoute"
        :class="[buttonClasses(showApply ? 'secondary' : 'primary'), 'max-md:flex-1']"
      >
        Lihat detail
      </RouterLink>
    </div>
  </article>
</template>
