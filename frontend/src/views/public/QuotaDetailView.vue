<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getQuota, listPublicDivisions } from '../../api/public';
import BaseButton from '../../components/BaseButton.vue';
import SeatMeter from '../../components/SeatMeter.vue';
import StudentApplyDialog from '../../components/StudentApplyDialog.vue';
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
const id = computed(() => Number(route.params.id));

const page = ref({ state: 'loading', quota: null, division: null });
async function load() {
  page.value = { state: 'loading', quota: null, division: null };
  try {
    const [quota, divisions] = await Promise.all([getQuota(id.value), listPublicDivisions().catch(() => [])]);
    page.value = { state: 'ready', quota, division: divisions.find((d) => d.name === quota.division.name) ?? null };
    document.title = `${placeLabel(quota)} | Lowongan PKL | E-PKL`;
    // Tautan /daftar/:id milik siswa yang sudah masuk dialihkan ke sini dengan ?daftar=1 (router).
    if (route.query.daftar === '1') {
      router.replace({ query: {} });
      if (auth.hasRole('siswa')) applyOpen.value = true;
    }
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', quota: null, division: null };
  }
}
watch(id, load, { immediate: true });

const quota = computed(() => page.value.quota);
const workshop = computed(() => page.value.division?.workshops.find((w) => w.name === quota.value?.workshop?.name) ?? null);

const copyError = ref('');
async function copyLink() {
  copyError.value = '';
  try {
    await navigator.clipboard.writeText(window.location.href);
    toast.success('Tautan lowongan disalin.');
  } catch {
    copyError.value = `Tautan tidak dapat disalin otomatis. Salin dari bilah alamat: ${window.location.href}`;
  }
}
</script>

<template>
  <div class="mx-auto max-w-6xl px-4 py-8 md:px-6 lg:px-8 lg:py-12">
    <RouterLink
      :to="{ name: 'beranda-publik', hash: '#lowongan' }"
      class="inline-flex min-h-11 items-center text-sm text-primer underline-offset-2 hover:underline"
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
        :to="{ name: 'beranda-publik', hash: '#lowongan' }"
        :class="buttonClasses('secondary')"
      >
        Lihat lowongan lain
      </RouterLink>
    </div>

    <template v-else>
      <header class="mt-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <span
            class="inline-block rounded-sm px-2 py-0.5 text-xs font-medium"
            :class="closingSoon(quota.batasPendaftaran) ? 'bg-warn-latar text-warn' : 'bg-info-latar text-info'"
          >{{ dueLabel(quota.batasPendaftaran) }}</span>
          <h1 class="mt-2 text-2xl font-semibold md:text-3xl">
            {{ quota.division.name }}
          </h1>
          <p class="text-lg text-teks-lembut">
            {{ quota.workshop?.name ?? 'Workshop ditentukan saat penempatan' }}
          </p>
        </div>
        <BaseButton
          variant="secondary"
          class="self-start md:self-auto"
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
            <dl class="mt-5 grid gap-x-6 gap-y-3 text-base sm:grid-cols-[10rem_1fr]">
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
          class="flex flex-col gap-4 rounded-lg border border-primer bg-primer-lembut p-5 md:p-6 lg:sticky lg:top-24"
          aria-labelledby="judul-daftar"
        >
          <h2
            id="judul-daftar"
            class="text-lg font-semibold"
          >
            Cara mendaftar
          </h2>
          <p class="text-base text-teks-lembut">
            Sekolah atau kampus asal harus punya MOU aktif dengan perusahaan.
          </p>
          <!-- Siswa yang sudah masuk cukup satu tombol; datanya terisi otomatis dari pengajuan terakhir. -->
          <template v-if="auth.hasRole('siswa')">
            <BaseButton
              block
              @click="applyOpen = true"
            >
              Daftar PKL ini
            </BaseButton>
            <p class="text-sm text-teks-lembut">
              Data dari pengajuan terakhir Anda terisi otomatis. Siapkan surat pengajuan dari sekolah atau kampus.
            </p>
          </template>
          <RouterLink
            v-else-if="auth.hasRole('sekolah')"
            :to="{ name: 'pendaftaran', query: { baru: '1', kuota: quota.id } }"
            :class="buttonClasses('primary', { block: true })"
          >
            Daftarkan siswa
          </RouterLink>
          <div
            v-else
            class="flex flex-col gap-2"
          >
            <RouterLink
              :to="{ name: 'pendaftaran', query: { baru: '1', kuota: quota.id } }"
              :class="buttonClasses('primary', { block: true })"
            >
              Daftarkan siswa lewat akun sekolah
            </RouterLink>
            <RouterLink
              :to="{ name: 'daftar-mandiri', params: { id: quota.id } }"
              :class="buttonClasses('secondary', { block: true })"
            >
              Daftar mandiri sebagai siswa
            </RouterLink>
          </div>
          <p
            v-if="!auth.isAuthenticated"
            class="text-sm text-teks-lembut"
          >
            Belum punya akun sekolah?
            <RouterLink
              :to="{ name: 'daftar-sekolah' }"
              class="text-primer underline underline-offset-2"
            >
              Daftar akun sekolah
            </RouterLink>
          </p>
          <RouterLink
            :to="{ name: 'beranda-publik', hash: '#alur' }"
            class="inline-flex min-h-11 items-center text-sm text-primer underline-offset-2 hover:underline"
          >
            Lihat alur pendaftaran
          </RouterLink>
          <div
            v-if="company.profile.address"
            class="border-t border-primer/30 pt-4"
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
              class="inline-flex min-h-11 items-center text-sm text-primer underline underline-offset-2"
            >Buka di Google Maps</a>
          </div>
        </aside>
      </div>
    </template>
    <StudentApplyDialog
      v-if="quota"
      v-model:open="applyOpen"
      :quota="quota"
    />
  </div>
</template>
