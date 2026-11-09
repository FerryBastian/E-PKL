<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import Share from '@carbon/icons/es/share/20';
import { getQuota, listPublicDivisions } from '../../api/public';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import SeatMeter from '../../components/SeatMeter.vue';
import SchoolApplicationDialog from '../../components/SchoolApplicationDialog.vue';
import { buttonClasses } from '../../components/button-classes';
import { formatDateLong, formatPeriod } from '../../lib/format';
import { closingSoon, dueLabel, placeLabel } from '../../lib/public-quota';
import { useAuthStore } from '../../stores/auth';
import { useCompanyStore } from '../../stores/company';
import { useToastStore } from '../../stores/toast';

// Detail satu lowongan untuk dibagikan ke sekolah. Kegiatan workshop diambil dari data divisi publik bila ada.
const route = useRoute();
const toast = useToastStore();
const company = useCompanyStore();
const auth = useAuthStore();
const router = useRouter();
const applyOpen = ref(false);
// Siswa membuka halaman ini di dalam layout aplikasi: judul halaman sudah ada di bilah atas dan tombol Kembali
// sudah tersedia, jadi pembungkus dan tautan Semua lowongan versi publik tidak dipakai.
const inApp = computed(() => route.meta.layout === 'app');
// Perusahaan pemilik lowongan (docs/multi-perusahaan.md): dari alamat, atau dari lowongannya saat dibuka lewat alamat lama.
const companyKode = computed(() => route.params.perusahaan ?? page.value.quota?.company?.kode ?? null);
const listRoute = computed(() => {
  if (inApp.value) return { name: 'lowongan-siswa' };
  return companyKode.value ? { name: 'kuota', params: { perusahaan: companyKode.value } } : { name: 'beranda-publik' };
});
const id = computed(() => Number(route.params.id));

const page = ref({ state: 'loading', quota: null, division: null });
async function load() {
  page.value = { state: 'loading', quota: null, division: null };
  try {
    const [quota, divisions] = await Promise.all([getQuota(id.value), listPublicDivisions().catch(() => [])]);
    page.value = { state: 'ready', quota, division: divisions.find((d) => d.name === quota.division.name) ?? null };
    document.title = `${placeLabel(quota)} | Lowongan PKL | E-PKL`;
    // Alamat lama (/lowongan/:id) atau perusahaan di alamat tidak cocok: pindah ke alamat lowongan di perusahaannya.
    if (!inApp.value && quota.company && route.params.perusahaan !== quota.company.kode) {
      router.replace({ name: 'lowongan-detail', params: { perusahaan: quota.company.kode, id: quota.id }, query: route.query, hash: route.hash });
      return;
    }
    // Tautan /daftar/:id milik siswa yang sudah masuk dialihkan ke sini dengan ?daftar=1 (router).
    if (route.query.daftar === '1') {
      router.replace({ query: {} });
      if (auth.hasRole('pemohon')) applyOpen.value = true;
    }
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', quota: null, division: null };
  }
}
watch(id, load, { immediate: true });

const quota = computed(() => page.value.quota);
const workshop = computed(() => page.value.division?.workshops.find((w) => w.name === quota.value?.workshop?.name) ?? null);

const copyError = ref('');
const publicUrl = () => new URL(router.resolve({ name: 'lowongan-detail', params: { perusahaan: companyKode.value, id: id.value } }).href, window.location.origin).href;
async function copyLink() {
  copyError.value = '';
  try {
    // Yang disalin selalu tautan publik, supaya bisa dibuka orang lain tanpa akun.
    await navigator.clipboard.writeText(publicUrl());
    toast.success('Tautan lowongan disalin.');
  } catch {
    copyError.value = `Tautan tidak dapat disalin otomatis. Salin tautan ini: ${publicUrl()}`;
  }
}

// Di HP siswa biasanya meneruskan lowongan ke guru lewat aplikasi chat, jadi lembar bagikan bawaan HP lebih tepat daripada salin.
// Browser tanpa lembar bagikan menyalin tautannya, dan toast memberi tahu hasilnya.
const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
async function shareLink() {
  if (!canShare) return copyLink();
  try {
    await navigator.share({ title: `Lowongan PKL ${placeLabel(quota.value)}`, url: publicUrl() });
  } catch (error) {
    if (error.name !== 'AbortError') await copyLink();
  }
  return undefined;
}
</script>

<template>
  <div :class="inApp ? 'max-md:pb-20' : 'mx-auto max-w-6xl px-4 py-8 max-md:pb-24 max-md:pt-4 md:px-6 lg:px-8 lg:py-12'">
    <RouterLink
      v-if="!inApp"
      :to="listRoute"
      class="inline-flex min-h-11 items-center text-sm text-tautan underline-offset-2 hover:underline"
    >
      Semua lowongan
    </RouterLink>

    <p
      v-if="page.state === 'loading'"
      class="mt-6 text-base text-teks-lembut"
      role="status"
    >
      Memuat lowongan…
    </p>

    <div
      v-else-if="page.state !== 'ready'"
      class="mt-6 flex flex-col items-start gap-4 rounded-lg border border-garis bg-permukaan px-6 py-10 md:items-center md:text-center"
      :role="page.state === 'error' ? 'alert' : undefined"
    >
      <p
        class="max-w-prose text-base"
        :class="page.state === 'error' ? 'text-bahaya' : 'text-teks-lembut'"
      >
        {{ page.state === 'missing'
          ? 'Lowongan ini tidak ditemukan atau pendaftarannya sudah ditutup.'
          : 'Lowongan tidak dapat dimuat. Periksa koneksi lalu coba lagi.' }}
      </p>
      <BaseButton
        v-if="page.state === 'error'"
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
      <RouterLink
        v-else
        :to="listRoute"
        :class="buttonClasses('secondary')"
      >
        Lihat lowongan lain
      </RouterLink>
    </div>

    <template v-else>
      <header
        class="flex flex-col gap-3 md:flex-row md:items-end md:justify-between"
        :class="inApp ? '' : 'mt-4'"
      >
        <div>
          <span
            class="inline-block rounded-sm px-2 py-0.5 text-xs font-medium"
            :class="closingSoon(quota.batasPendaftaran) ? 'bg-warn-latar text-warn' : 'bg-info-latar text-info'"
          >{{ dueLabel(quota.batasPendaftaran) }}</span>
          <!-- Di layout aplikasi h1 sudah dipakai judul bilah atas. -->
          <component
            :is="inApp ? 'h2' : 'h1'"
            class="mt-2 text-2xl font-semibold md:text-3xl"
          >
            {{ quota.division.name }}
          </component>
          <p class="text-lg text-teks-lembut">
            {{ quota.workshop?.name ?? 'Workshop ditentukan saat penempatan' }}
          </p>
        </div>
        <BaseButton
          variant="secondary"
          class="self-start max-md:hidden md:self-auto"
          @click="copyLink"
        >
          Salin tautan
        </BaseButton>
      </header>
      <p
        v-if="copyError"
        class="mt-3 break-all text-sm text-bahaya"
        role="alert"
      >
        {{ copyError }}
      </p>

      <div class="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-6">
        <div class="flex min-w-0 flex-col gap-4 lg:gap-6">
          <section
            class="rounded-lg border border-garis bg-permukaan p-5 md:p-6"
            aria-labelledby="judul-ringkas"
          >
            <h2
              id="judul-ringkas"
              class="sr-only"
            >
              Ringkasan lowongan
            </h2>
            <p class="flex justify-between text-sm text-teks-lembut">
              <span>Kursi tersedia</span>
              <span class="tabular-nums"><b class="font-semibold text-teks">{{ quota.sisa }}</b> dari {{ quota.jumlah }}</span>
            </p>
            <SeatMeter
              class="mt-2"
              :sisa="quota.sisa"
              :jumlah="quota.jumlah"
            />
            <dl class="mt-5 grid gap-x-6 gap-y-3 text-base max-sm:grid-cols-[6.5rem_minmax(0,1fr)] max-sm:gap-x-3 sm:grid-cols-[10rem_1fr]">
              <dt class="text-teks-lembut">
                Jurusan
              </dt>
              <dd class="flex flex-wrap gap-1.5">
                <span
                  v-for="m in quota.majors"
                  :key="m.id"
                  class="rounded-sm bg-permukaan-2 px-2 py-0.5 text-sm font-medium text-teks-lembut"
                >{{ m.name }}</span>
              </dd>
              <dt class="text-teks-lembut">
                Periode PKL
              </dt>
              <dd class="tabular-nums">
                {{ formatPeriod(quota.periodeMulai, quota.periodeSelesai) }}
              </dd>
              <dt class="text-teks-lembut">
                Daftar sampai
              </dt>
              <dd>{{ formatDateLong(quota.batasPendaftaran) }}</dd>
            </dl>
          </section>

          <section
            v-if="quota.persyaratan"
            class="rounded-lg border border-garis bg-permukaan p-5 md:p-6"
            aria-labelledby="judul-syarat"
          >
            <h2
              id="judul-syarat"
              class="text-lg font-semibold"
            >
              Persyaratan peserta
            </h2>
            <p class="mt-2 max-w-prose whitespace-pre-line text-base">
              {{ quota.persyaratan }}
            </p>
          </section>

          <section
            v-if="page.division?.deskripsi || workshop?.kegiatan.length"
            class="rounded-lg border border-garis bg-permukaan p-5 md:p-6"
            aria-labelledby="judul-kegiatan"
          >
            <h2
              id="judul-kegiatan"
              class="text-lg font-semibold"
            >
              Tentang penempatan ini
            </h2>
            <p
              v-if="page.division?.deskripsi"
              class="mt-2 max-w-prose text-base text-teks-lembut"
            >
              {{ page.division.deskripsi }}
            </p>
            <template v-if="workshop?.kegiatan.length">
              <h3 class="mt-4 font-semibold">
                Kegiatan harian di {{ workshop.name }}
              </h3>
              <ul class="mt-2 grid list-disc gap-1 pl-5 text-base">
                <li
                  v-for="k in workshop.kegiatan"
                  :key="k"
                >
                  {{ k }}
                </li>
              </ul>
            </template>
          </section>
        </div>

        <aside
          class="flex flex-col gap-4 rounded-lg border border-tautan bg-primer-lembut p-5 md:p-6 lg:sticky lg:top-24"
          aria-labelledby="judul-daftar"
        >
          <h2
            id="judul-daftar"
            class="text-lg font-semibold"
          >
            Cara mendaftar
          </h2>
          <p class="text-base text-teks-lembut">
            Hanya sekolah atau kampus yang bisa mendaftar, bukan siswa langsung. Instansi tanpa MOU tetap bisa mendaftar; MOU diselesaikan bersama HRD sebelum peserta diterima.
          </p>
          <!-- Akun instansi yang sudah masuk cukup satu tombol; formulirnya dialog di halaman ini. -->
          <template v-if="auth.hasRole('pemohon')">
            <BaseButton
              block
              @click="applyOpen = true"
            >
              Daftar PKL ini
            </BaseButton>
            <p class="text-sm text-teks-lembut">
              Daftarkan satu atau beberapa siswa dari instansi Anda. Siapkan surat pengajuan resmi.
            </p>
          </template>
          <template v-else>
            <RouterLink
              :to="{ name: 'masuk', query: { redirect: `/lowongan/${quota.id}?daftar=1` } }"
              :class="buttonClasses('primary', { block: true })"
            >
              Masuk sebagai instansi
            </RouterLink>
            <p class="text-sm text-teks-lembut">
              Guru, BKK, atau bagian kerja sama masuk dengan Google, mengisi identitas instansi sekali, lalu mendaftarkan siswanya. Siswa cukup mengirim tautan lowongan ini ke sekolah atau kampusnya, lalu menerima tautan cek status dan form data diri lewat email.
            </p>
          </template>
          <RouterLink
            :to="companyKode ? { name: 'beranda-perusahaan', params: { perusahaan: companyKode }, hash: '#alur' } : { name: 'beranda-publik' }"
            class="inline-flex min-h-11 items-center text-sm text-tautan underline-offset-2 hover:underline"
          >
            Lihat alur pendaftaran
          </RouterLink>
          <div
            v-if="company.profile.address"
            class="border-t border-tautan/30 pt-4"
          >
            <h3 class="text-sm font-semibold">
              Lokasi PKL
            </h3>
            <p class="mt-1 text-sm text-teks">
              {{ company.profile.name }}
            </p>
            <p class="text-sm text-teks-lembut">
              {{ company.profile.address }}
            </p>
            <a
              v-if="company.profile.mapsUrl"
              :href="company.profile.mapsUrl"
              target="_blank"
              rel="noopener"
              class="inline-flex min-h-11 items-center text-sm text-tautan underline underline-offset-2"
            >Buka di Google Maps</a>
          </div>
        </aside>
      </div>
      <!-- Aksi tetap terjangkau di HP tanpa menggulir sampai kartu Cara mendaftar di bawah. -->
      <div class="fixed inset-x-0 bottom-0 z-20 flex gap-2 border-t border-garis bg-permukaan px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 print:hidden md:hidden">
        <BaseButton
          variant="secondary"
          class="shrink-0 px-4"
          @click="shareLink"
        >
          <AppIcon :icon="Share" />
          Bagikan
        </BaseButton>
        <BaseButton
          v-if="auth.hasRole('pemohon')"
          class="min-w-0 flex-1 px-3"
          @click="applyOpen = true"
        >
          Daftar PKL ini
        </BaseButton>
        <RouterLink
          v-else
          :to="{ name: 'masuk', query: { redirect: `/lowongan/${quota.id}?daftar=1` } }"
          :class="[buttonClasses('primary'), 'min-w-0 flex-1 px-3']"
        >
          Masuk sebagai instansi
        </RouterLink>
      </div>
    </template>
    <SchoolApplicationDialog
      v-if="quota"
      v-model:open="applyOpen"
      :preset-quota="quota.id"
      @saved="router.push({ name: 'pengajuan-saya' })"
    />
  </div>
</template>
