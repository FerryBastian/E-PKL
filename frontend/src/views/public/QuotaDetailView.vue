<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import Checkmark from '@carbon/icons/es/checkmark/16';
import ChevronDown from '@carbon/icons/es/chevron--down/16';
import Share from '@carbon/icons/es/share/20';
import { getQuota, listPublicDivisions } from '../../api/public';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import CompanyTag from '../../components/CompanyTag.vue';
import SeatMeter from '../../components/SeatMeter.vue';
import SchoolApplicationDialog from '../../components/SchoolApplicationDialog.vue';
import StudentApplicationDialog from '../../components/StudentApplicationDialog.vue';
import { buttonClasses, segmentedGroup, segmentedItem } from '../../components/button-classes';
import { pendingLockText } from '../../lib/student-lock';
import { formatDate, formatDateLong } from '../../lib/format';
import { bankRule, documents, shiftRule, workHours } from '../../lib/ketentuan-pkl';
import { closingSoon, dueLabel, placeLabel } from '../../lib/public-quota';
import { useAuthStore } from '../../stores/auth';
import { useCompanyStore } from '../../stores/company';
import { useToastStore } from '../../stores/toast';

// Detail satu lowongan untuk dibagikan ke sekolah, kampus, dan mahasiswa (desain ulang 2026-11-11). Hero biru navigasi
// seperti beranda publik memuat judul, jurusan, satu aksi utama, dan panel fakta (kursi, batas daftar, periode). Isi
// utama: persyaratan, tentang penempatan, dan lokasi. Kartu Cara mendaftar memakai Jejak Tahap untuk satu jalur sekaligus.
// Kegiatan workshop diambil dari data divisi publik bila ada.
const route = useRoute();
const toast = useToastStore();
const company = useCompanyStore();
const auth = useAuthStore();
const router = useRouter();
const applyOpen = ref(false);
// Pendaftar mandiri (akun berperan mahasiswa): mahasiswa ke program PKL untuk mahasiswa (2026-11-11), siswa SMK/SMA ke
// program PKL untuk SMK/SMA (2026-11-17). Program `semua` terbuka untuk keduanya.
const isStudent = computed(() => auth.hasRole('mahasiswa'));
const isSiswa = computed(() => isStudent.value && auth.user?.kategoriPelamar === 'siswa');
const forStudents = computed(() => page.value.quota?.sasaran !== (isSiswa.value ? 'mahasiswa' : 'sekolah'));
const forSchools = computed(() => page.value.quota?.sasaran !== 'mahasiswa');
const forMahasiswa = computed(() => page.value.quota?.sasaran !== 'sekolah');
// Satu lamaran mahasiswa diproses dalam satu waktu (2026-11-11): selama ada, tombol Lamar diganti keterangan.
const pending = computed(() => (isStudent.value ? auth.user?.lamaranAktif ?? null : null));
const lockText = computed(() => {
  if (!pending.value) return '';
  return pending.value.requestId === page.value.quota?.id
    ? `Anda sudah melamar program PKL ini (${pending.value.noRegistrasi}). Pantau statusnya di Lamaran saya.`
    : pendingLockText(pending.value);
});
const canApply = computed(() => auth.hasRole('pemohon') || (isStudent.value && forStudents.value && !pending.value));
// Siswa membuka halaman ini di dalam layout aplikasi: judul halaman sudah ada di bilah atas dan tombol Kembali
// sudah tersedia, jadi pembungkus dan tautan Semua lowongan versi publik tidak dipakai.
const inApp = computed(() => route.meta.layout === 'app');

// Halaman publik di bawah 768px (2026-11-12): kartu Selama PKL dilipat dan pita fakta dirapatkan supaya detail lowongan
// tidak terlalu panjang di HP. Mulai 768px, dan di dalam aplikasi, kartu selalu terbuka dan judulnya tidak bisa ditekan.
const phoneQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(width < 48rem)') : null;
const phone = ref(phoneQuery?.matches ?? false);
const onPhoneChange = (event) => { phone.value = event.matches; };
onMounted(() => phoneQuery?.addEventListener('change', onPhoneChange));
onBeforeUnmount(() => phoneQuery?.removeEventListener('change', onPhoneChange));
const foldable = computed(() => phone.value && !inApp.value);
const keepOpen = (event) => { if (!foldable.value) event.preventDefault(); };
const factRow = computed(() => (inApp.value ? '' : 'max-sm:flex-row max-sm:items-baseline max-sm:justify-between max-sm:gap-4 max-sm:py-3'));
const listRoute = computed(() => (inApp.value ? { name: 'lowongan-siswa' } : { name: 'kuota' }));
// Identitas perusahaan pemilik lowongan (docs/multi-perusahaan.md) untuk blok Lokasi PKL: nama, alamat, dan peta.
company.loadCompanies();
const owner = computed(() => company.companies.items.find((c) => c.kode === page.value.quota?.company?.kode) ?? null);
const id = computed(() => Number(route.params.id));

const page = ref({ state: 'loading', quota: null, division: null });
async function load() {
  page.value = { state: 'loading', quota: null, division: null };
  try {
    const [quota, divisions] = await Promise.all([getQuota(id.value), listPublicDivisions().catch(() => [])]);
    // Nama divisi bisa sama di dua perusahaan, jadi perusahaannya ikut dicocokkan.
    const division = divisions.find((d) => d.name === quota.division.name && (!d.company || d.company.kode === quota.company?.kode));
    page.value = { state: 'ready', quota, division: division ?? null };
    document.title = `${placeLabel(quota)} | Program PKL | DIIP`;
    // Tautan /daftar/:id milik siswa yang sudah masuk dialihkan ke sini dengan ?daftar=1 (router).
    if (route.query.daftar === '1') {
      router.replace({ query: {} });
      if (canApply.value) applyOpen.value = true;
    }
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', quota: null, division: null };
  }
}
watch(id, load, { immediate: true });

const quota = computed(() => page.value.quota);
const workshop = computed(() => page.value.division?.workshops.find((w) => w.name === quota.value?.workshop?.name) ?? null);

// Jalur pendaftaran yang terbuka untuk lowongan ini. Sasaran `sekolah` lewat sekolah atau siswa sendiri (sejak
// 2026-11-17); `mahasiswa` lewat kampus atau mahasiswa sendiri; `semua` ketiganya. Akun yang sudah masuk hanya melihat
// jalurnya sendiri.
const INSTANSI_STEPS = [
  { who: 'Sekolah atau kampus', title: 'Masuk dengan akun Google', text: 'Guru pembimbing, BKK, atau bagian kerja sama mengisi data sekolah atau kampus sekali.' },
  { who: 'Sekolah atau kampus', title: 'Daftarkan siswa', text: 'Pilih program PKL ini, isi data siswa, lalu unggah surat pengajuan resmi.' },
  { who: 'HRD', title: 'Seleksi dan interview', text: 'Jadwal interview dan hasilnya dikirim ke email setiap siswa.' },
  { who: 'Siswa', title: 'Lengkapi data diri', text: 'Siswa yang diterima mengisi data diri dan mengunggah dokumen lewat tautan di email.' },
];
const SISWA_STEPS = [
  { who: 'Siswa', title: 'Masuk dengan akun Google', text: 'Pilih Siswa SMK/SMA saat pertama kali masuk.' },
  { who: 'Siswa', title: 'Isi profil singkat', text: 'NISN, sekolah, jurusan, kelas, guru pembimbing, dan nomor telepon sekolah.' },
  { who: 'Siswa', title: 'Daftar program PKL ini', text: 'Tanpa surat pengantar. Sekolah dikabari saat Anda diterima.' },
  { who: 'HRD', title: 'Seleksi dan interview', text: 'Pantau jadwal interview dan hasilnya di menu Lamaran saya.' },
];
const MAHASISWA_STEPS = [
  { who: 'Mahasiswa', title: 'Masuk dengan akun Google', text: 'Pilih Mahasiswa saat pertama kali masuk.' },
  { who: 'Mahasiswa', title: 'Isi profil', text: 'NIM, kampus, program studi, nomor telepon kampus, CV, dan KTM. Cukup sekali untuk semua lamaran.' },
  { who: 'Mahasiswa', title: 'Lamar program PKL ini', text: 'Unggah surat pengantar dari kampus dan pilih periode magang.' },
  { who: 'HRD', title: 'Seleksi dan interview', text: 'Pantau jadwal interview dan hasilnya di menu Lamaran saya.' },
];
const paths = computed(() => {
  const sasaran = quota.value?.sasaran ?? 'semua';
  const instansi = { key: 'instansi', label: { sekolah: 'Sekolah', mahasiswa: 'Kampus', semua: 'Sekolah/kampus' }[sasaran], steps: INSTANSI_STEPS,
    note: 'Sekolah atau kampus yang belum punya perjanjian kerja sama (MOU) dengan perusahaan tetap bisa mendaftar. Siswa tetap bisa diterima; MOU dilengkapi setelah siswa bergabung.' };
  const mahasiswa = { key: 'mahasiswa', label: 'Mahasiswa', steps: MAHASISWA_STEPS,
    note: 'Perjanjian kerja sama (MOU) tetap dibuat antara perusahaan dan kampus Anda. Bila belum ada, HRD yang menghubungi kampus.' };
  const siswa = { key: 'siswa', label: 'Siswa', steps: SISWA_STEPS,
    note: 'Untuk siswa yang dibebaskan sekolahnya mencari tempat PKL sendiri. Perjanjian kerja sama (MOU) tetap dibuat antara perusahaan dan sekolah.' };
  const open = [instansi, forSchools.value ? siswa : null, forMahasiswa.value ? mahasiswa : null].filter(Boolean);
  if (auth.hasRole('pemohon')) return [instansi];
  if (isStudent.value) return [isSiswa.value ? siswa : mahasiswa];
  return open;
});
const chosenPath = ref(null);
const path = computed(() => paths.value.find((p) => p.key === chosenPath.value) ?? paths.value[0]);
const audienceLine = computed(() => ({ sekolah: 'Untuk siswa SMK/SMA sederajat', mahasiswa: 'Untuk mahasiswa', semua: 'Untuk siswa SMK/SMA dan mahasiswa' })[quota.value?.sasaran ?? 'semua']);
// Lama PKL dibulatkan ke bulan, supaya pembaca langsung tahu panjangnya tanpa menghitung tanggal.
const duration = computed(() => {
  if (!quota.value?.periodeMulai || !quota.value?.periodeSelesai) return '';
  const days = (new Date(quota.value.periodeSelesai) - new Date(quota.value.periodeMulai)) / 86400000 + 1;
  const months = Math.round(days / 30.44);
  return months >= 1 ? `sekitar ${months} bulan` : `${Math.round(days)} hari`;
});
// Isi lowongan: kegiatan workshop dari data divisi (satu butir per baris). Tugas dan yang akan dipelajari tidak lagi diisi
// di kebutuhan (permintaan pengguna 2026-11-17). Fasilitas dari profil perusahaan; sertifikat selalu ada karena nilai
// akhir dan sertifikat terbit di E-PKL.
const lines = (text) => (text ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
const tasks = computed(() => workshop.value?.kegiatan ?? []);
const requirements = computed(() => lines(quota.value?.persyaratan));
const facilities = computed(() => [
  `Sertifikat PKL${quota.value?.kompetensiKeahlian ? ` kompetensi ${quota.value.kompetensiKeahlian}` : ''} setelah dinilai pembimbing`,
  ...lines(owner.value?.fasilitasPkl),
]);
const applyLabel = computed(() => (isStudent.value && !isSiswa.value ? 'Lamar magang' : 'Daftar PKL ini'));

const copyError = ref('');
const publicUrl = () => new URL(router.resolve({ name: 'lowongan-detail', params: { id: id.value } }).href, window.location.origin).href;
async function copyLink() {
  copyError.value = '';
  try {
    // Yang disalin selalu tautan publik, supaya bisa dibuka orang lain tanpa akun.
    await navigator.clipboard.writeText(publicUrl());
    toast.success('Tautan program PKL disalin.');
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
    await navigator.share({ title: `Program PKL ${placeLabel(quota.value)}`, url: publicUrl() });
  } catch (error) {
    if (error.name !== 'AbortError') await copyLink();
  }
  return undefined;
}
</script>

<template>
  <div :class="inApp ? 'max-md:pb-20' : 'max-md:pb-24'">
    <p
      v-if="page.state === 'loading'"
      :class="[inApp ? '' : 'mx-auto max-w-6xl px-4 py-10 md:px-6 lg:px-8', 'text-base text-teks-lembut']"
      role="status"
    >
      Memuat program PKL…
    </p>

    <div
      v-else-if="page.state !== 'ready'"
      :class="inApp ? '' : 'mx-auto max-w-6xl px-4 py-10 md:px-6 lg:px-8'"
    >
      <div
        class="flex flex-col items-start gap-4 rounded-lg border border-garis bg-permukaan px-6 py-10 md:items-center md:text-center"
        :role="page.state === 'error' ? 'alert' : undefined"
      >
        <p
          class="max-w-prose text-base"
          :class="page.state === 'error' ? 'text-bahaya' : 'text-teks-lembut'"
        >
          {{ page.state === 'missing'
            ? 'Program PKL ini tidak ditemukan atau pendaftarannya sudah ditutup.'
            : 'Program PKL tidak dapat dimuat. Periksa koneksi lalu coba lagi.' }}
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
          Lihat program PKL lain
        </RouterLink>
      </div>
    </div>

    <template v-else>
      <!-- Hero biru navigasi seperti beranda publik (ENERGY 3 portal): satu titik fokus berupa judul dan aksi utama,
           fakta program PKL di panel sebelahnya. Di dalam aplikasi hero menjadi panel bersudut, bukan pita selebar layar. -->
      <section
        class="on-nav bg-nav text-nav-teks"
        :class="inApp ? 'rounded-xl' : ''"
        aria-labelledby="judul-lowongan"
      >
        <div :class="inApp ? 'p-5 md:p-8' : 'mx-auto max-w-6xl px-4 pb-10 pt-6 md:px-6 md:pb-12 lg:px-8 lg:pt-8'">
          <RouterLink
            v-if="!inApp"
            :to="listRoute"
            class="inline-flex min-h-11 items-center text-sm text-nav-lembut underline-offset-2 hover:text-white hover:underline"
          >
            Semua program PKL
          </RouterLink>
          <!-- Judul dan aksi sebaris mulai 1024px, lalu fakta dalam satu pita selebar hero: tidak ada celah kosong
               di tengah sependek apa pun nama divisinya. -->
          <div class="mt-2 grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-10">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                <CompanyTag
                  :company="quota.company"
                  lengkap
                  on-nav
                />
                <span class="text-sm text-nav-lembut">{{ audienceLine }}</span>
              </div>
              <!-- Di layout aplikasi h1 sudah dipakai judul bilah atas. -->
              <component
                :is="inApp ? 'h2' : 'h1'"
                id="judul-lowongan"
                class="mt-3 break-words text-4xl font-bold leading-[1.08] text-white max-md:text-3xl lg:text-5xl"
              >
                {{ quota.division.name }}
              </component>
              <p class="mt-2 text-lg text-nav-lembut">
                {{ quota.workshop?.name ?? 'Workshop ditentukan saat penempatan' }}
              </p>
              <!-- Jurusan kuota menjadi jurusan utama yang ditonjolkan, bukan syarat (permintaan klien 2026-11-20). -->
              <ul
                class="mt-4 flex flex-wrap gap-2"
                aria-label="Jurusan utama"
              >
                <li
                  v-for="m in quota.majors"
                  :key="m.id"
                  class="rounded-md bg-nav-panel px-3 py-1.5 text-sm font-medium text-white"
                >
                  {{ m.name }}
                </li>
              </ul>
              <p class="mt-2 text-sm text-nav-lembut">
                Jurusan utama program ini. Jurusan lain tetap bisa mendaftar.
              </p>
            </div>
            <div class="flex flex-wrap gap-3 max-md:hidden lg:justify-end">
              <button
                v-if="canApply"
                type="button"
                class="tombol inline-flex h-12 items-center rounded-full bg-primer px-6 text-base font-semibold text-di-primer transition-colors duration-150 hover:bg-primer-hover"
                @click="applyOpen = true"
              >
                {{ applyLabel }}
              </button>
              <RouterLink
                v-else-if="lockText"
                :to="{ name: 'lamaran-saya' }"
                class="tombol inline-flex h-12 items-center rounded-full bg-primer px-6 text-base font-semibold text-di-primer transition-colors duration-150 hover:bg-primer-hover"
              >
                Lihat lamaran saya
              </RouterLink>
              <a
                v-else
                href="#cara-daftar"
                class="tombol inline-flex h-12 items-center rounded-full bg-primer px-6 text-base font-semibold text-di-primer transition-colors duration-150 hover:bg-primer-hover"
              >
                Cara mendaftar
              </a>
              <button
                type="button"
                class="tombol inline-flex h-12 items-center rounded-full border border-nav-lembut px-6 text-base font-semibold transition-colors duration-150 hover:bg-white/10"
                @click="copyLink"
              >
                Salin tautan
              </button>
            </div>
          </div>

          <!-- Di bawah 640px ketiga fakta bertumpuk, jadi tiap sel menjadi satu baris rapat: label kiri, nilai kanan
               (2026-11-12). Meter kuota hanya mulai 640px karena angkanya sudah tertulis. -->
          <dl
            class="mt-8 grid gap-px overflow-hidden rounded-lg bg-nav-lembut/25 sm:grid-cols-3"
            :class="inApp ? '' : 'max-md:mt-5'"
          >
            <div
              class="flex flex-col gap-1 bg-nav-panel p-5 max-md:p-4"
              :class="factRow"
            >
              <dt class="text-sm text-nav-lembut">
                Kuota tersedia
              </dt>
              <dd :class="inApp ? '' : 'max-sm:text-right'">
                <span
                  class="text-3xl font-bold tabular-nums text-white"
                  :class="inApp ? '' : 'max-sm:text-xl'"
                >{{ quota.sisa }}</span>
                <span
                  class="text-base text-nav-lembut"
                  :class="inApp ? '' : 'max-sm:text-sm'"
                > dari {{ quota.jumlah }}</span>
                <SeatMeter
                  class="mt-2"
                  :class="inApp ? '' : 'max-sm:hidden'"
                  :sisa="quota.sisa"
                  :jumlah="quota.jumlah"
                  on-nav
                />
              </dd>
            </div>
            <div
              class="flex flex-col gap-1 bg-nav-panel p-5 max-md:p-4"
              :class="factRow"
            >
              <dt class="text-sm text-nav-lembut">
                Daftar sampai
              </dt>
              <dd :class="inApp ? '' : 'max-sm:text-right'">
                <span
                  class="block text-lg font-semibold text-white"
                  :class="inApp ? '' : 'max-sm:text-base'"
                >{{ formatDateLong(quota.batasPendaftaran) }}</span>
                <span
                  class="text-sm"
                  :class="closingSoon(quota.batasPendaftaran) ? 'font-semibold text-nav-sorot' : 'text-nav-lembut'"
                >{{ dueLabel(quota.batasPendaftaran) }}</span>
              </dd>
            </div>
            <div
              class="flex flex-col gap-1 bg-nav-panel p-5 max-md:p-4"
              :class="factRow"
            >
              <dt class="shrink-0 text-sm text-nav-lembut">
                Periode PKL
              </dt>
              <dd :class="inApp ? '' : 'max-sm:text-right'">
                <span
                  class="block text-lg font-semibold tabular-nums text-white"
                  :class="inApp ? '' : 'max-sm:text-base'"
                >{{ formatDate(quota.periodeMulai) }} sampai {{ formatDate(quota.periodeSelesai) }}</span>
                <span class="text-sm text-nav-lembut">{{ duration }}</span>
              </dd>
            </div>
          </dl>
        </div>
      </section>
      <p
        v-if="copyError"
        :class="[inApp ? 'mt-3' : 'mx-auto mt-3 max-w-6xl px-4 md:px-6 lg:px-8', 'break-all text-sm text-bahaya']"
        role="alert"
      >
        {{ copyError }}
      </p>

      <!-- Isi di bawah hero memakai warna portal untuk semua perusahaan (aksen per perusahaan dilepas 2026-11-15). -->
      <div
        :class="[inApp ? 'mt-6' : 'mx-auto max-w-6xl px-4 py-8 md:px-6 md:py-12 lg:px-8', 'grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-10']"
      >
        <div class="flex min-w-0 flex-col gap-8">
          <section
            v-if="tasks.length || page.division?.deskripsi"
            aria-labelledby="judul-tugas"
          >
            <h2
              id="judul-tugas"
              class="text-xl font-bold"
            >
              Yang akan dikerjakan
            </h2>
            <p
              v-if="page.division?.deskripsi"
              class="mt-2 max-w-prose text-base text-teks-lembut"
            >
              {{ page.division.deskripsi }}
            </p>
            <ul
              v-if="tasks.length"
              class="mt-3 grid max-w-prose list-disc gap-1.5 pl-5 text-base marker:text-tautan"
            >
              <li
                v-for="t in tasks"
                :key="t"
              >
                {{ t }}
              </li>
            </ul>
          </section>

          <section aria-labelledby="judul-belajar">
            <h2
              id="judul-belajar"
              class="text-xl font-bold"
            >
              Bimbingan dan penilaian
            </h2>
            <!-- Permendikbud 50/2020 Pasal 12 dan 13: peserta dibimbing dan dinilai instruktur dari tempat PKL. -->
            <p class="mt-3 max-w-prose text-base text-teks-lembut">
              Selama PKL Anda dibimbing instruktur dari divisi {{ quota.division.name }}, yang juga memberi nilai akhir untuk sertifikat.
            </p>
          </section>

          <section
            v-if="requirements.length"
            aria-labelledby="judul-syarat"
          >
            <h2
              id="judul-syarat"
              class="text-xl font-bold"
            >
              Persyaratan peserta
            </h2>
            <ul class="mt-3 grid max-w-prose list-disc gap-1.5 pl-5 text-base marker:text-tautan">
              <li
                v-for="p in requirements"
                :key="p"
              >
                {{ p }}
              </li>
            </ul>
          </section>

          <section aria-labelledby="judul-fasilitas">
            <h2
              id="judul-fasilitas"
              class="text-xl font-bold"
            >
              Fasilitas
            </h2>
            <ul class="mt-3 grid max-w-prose gap-2 text-base">
              <li
                v-for="f in facilities"
                :key="f"
                class="flex items-start gap-2.5"
              >
                <AppIcon
                  :icon="Checkmark"
                  class="mt-1 shrink-0 text-tautan"
                />
                {{ f }}
              </li>
            </ul>
          </section>

          <!-- Ketentuan yang sama dengan bagian Ketentuan beranda (lib/ketentuan-pkl.js): yang perlu diketahui siswa
               sebelum memutuskan mendaftar. -->
          <section aria-labelledby="judul-selama">
            <h2
              id="judul-selama"
              class="text-xl font-bold"
            >
              Selama PKL
            </h2>
            <p class="mt-1 text-base text-teks-lembut">
              Berlaku untuk semua peserta.
            </p>
            <div class="mt-4 grid gap-4 md:grid-cols-2">
              <details
                class="group rounded-lg border border-garis bg-permukaan"
                :open="!foldable"
              >
                <summary
                  class="flex list-none items-center justify-between gap-3 px-5 pt-5 [&::-webkit-details-marker]:hidden"
                  :class="foldable ? 'min-h-11 cursor-pointer py-3 group-open:pb-0' : ''"
                  @click="keepOpen"
                >
                  <h3 class="font-semibold">
                    Waktu kerja dan shift
                  </h3>
                  <AppIcon
                    v-if="foldable"
                    :icon="ChevronDown"
                    class="shrink-0 text-teks-lembut transition-transform duration-150 group-open:rotate-180"
                  />
                </summary>
                <p class="mt-3 px-5 text-sm text-teks-lembut">
                  {{ shiftRule }}
                </p>
                <dl class="mt-3 grid gap-3 px-5 pb-5 text-[0.9375rem]">
                  <div
                    v-for="row in workHours"
                    :key="row.day"
                    class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3"
                  >
                    <dt class="font-medium">
                      {{ row.day }}
                    </dt>
                    <dd class="text-right tabular-nums">
                      {{ row.hours }}
                    </dd>
                    <template v-if="row.nonShift">
                      <dd class="col-span-2 text-sm tabular-nums text-teks-lembut">
                        Perempuan {{ row.nonShift }}
                      </dd>
                      <dd class="col-span-2 text-sm tabular-nums text-teks-lembut">
                        Laki-laki {{ row.shift.join(' atau ') }}
                      </dd>
                    </template>
                  </div>
                </dl>
              </details>
              <details
                class="group rounded-lg border border-garis bg-permukaan"
                :open="!foldable"
              >
                <summary
                  class="flex list-none items-center justify-between gap-3 px-5 pt-5 [&::-webkit-details-marker]:hidden"
                  :class="foldable ? 'min-h-11 cursor-pointer py-3 group-open:pb-0' : ''"
                  @click="keepOpen"
                >
                  <h3 class="font-semibold">
                    Dokumen setelah diterima
                  </h3>
                  <AppIcon
                    v-if="foldable"
                    :icon="ChevronDown"
                    class="shrink-0 text-teks-lembut transition-transform duration-150 group-open:rotate-180"
                  />
                </summary>
                <div class="px-5 pb-5">
                  <ul class="mt-3 grid gap-2 text-[0.9375rem]">
                    <li
                      v-for="d in documents"
                      :key="d.name"
                      class="flex items-baseline gap-2.5"
                    >
                      <span
                        class="shrink-0 rounded-sm px-1.5 py-px text-xs font-medium"
                        :class="d.required ? 'bg-info-latar text-info' : 'bg-permukaan-2 text-teks-lembut'"
                      >{{ d.required ? 'Wajib' : 'Jika ada' }}</span>
                      <span>{{ d.name }}<span
                        v-if="d.note"
                        class="text-teks-lembut"
                      >, {{ d.note }}</span></span>
                    </li>
                  </ul>
                  <p class="mt-3 text-sm text-teks-lembut">
                    Diunggah lewat tautan data diri di email.
                  </p>
                </div>
              </details>
            </div>
            <p class="mt-4 max-w-prose text-[0.9375rem] text-teks-lembut">
              <span class="font-medium text-teks">Rekening uang saku.</span> {{ bankRule }}
            </p>
          </section>

          <section
            v-if="owner?.alamat"
            aria-labelledby="judul-lokasi"
            class="rounded-lg border border-garis bg-permukaan p-5 md:p-6"
          >
            <h2
              id="judul-lokasi"
              class="text-xl font-bold"
            >
              Tentang {{ owner.nama ?? owner.namaSingkat }}
            </h2>
            <p
              v-if="owner.tentang"
              class="mt-3 max-w-prose whitespace-pre-line text-base"
            >
              {{ owner.tentang }}
            </p>
            <h3 class="mt-4 font-semibold">
              Lokasi PKL
            </h3>
            <p class="mt-1 font-medium text-teks">
              {{ owner.nama }}
            </p>
            <p class="text-base text-teks-lembut">
              {{ owner.alamat }}
            </p>
            <p
              v-if="quota.workshop"
              class="mt-1 text-sm text-teks-lembut"
            >
              Penempatan di {{ quota.workshop.name }}.
            </p>
            <a
              v-if="owner.mapsUrl"
              :href="owner.mapsUrl"
              target="_blank"
              rel="noopener"
              :class="['mt-3', buttonClasses('secondary', { compact: true })]"
            >Buka di Google Maps</a>
          </section>
        </div>

        <!-- Cara mendaftar memakai Jejak Tahap (motif identitas, DESIGN.md bagian 2). Bila dua jalur terbuka, pembaca
             memilih satu sehingga hanya langkah jalurnya yang tampil. -->
        <aside
          id="cara-daftar"
          class="flex scroll-mt-24 flex-col gap-5 rounded-xl border border-tautan bg-primer-lembut p-5 md:p-6 lg:sticky lg:top-24"
          aria-labelledby="judul-daftar"
        >
          <h2
            id="judul-daftar"
            class="text-xl font-bold"
          >
            Cara mendaftar
          </h2>
          <div
            v-if="paths.length > 1"
            role="group"
            aria-label="Pilih jalur pendaftaran"
            :class="[segmentedGroup, 'w-full']"
          >
            <button
              v-for="p in paths"
              :key="p.key"
              type="button"
              :class="[segmentedItem(p.key === path.key, { dense: true }), 'min-w-0 flex-auto max-sm:h-auto max-sm:min-h-11 max-sm:py-1 max-sm:leading-tight']"
              :aria-pressed="p.key === path.key ? 'true' : 'false'"
              @click="chosenPath = p.key"
            >
              <!-- Di HP sempit "Sekolah/kampus" boleh turun ke dua baris di dalam tombolnya, tidak keluar tombol (audit 2026-11-19). -->
              <span class="min-w-0 break-words">{{ p.label }}</span>
            </button>
          </div>
          <ol class="grid">
            <li
              v-for="(s, i) in path.steps"
              :key="s.title"
              class="relative grid grid-cols-[2rem_1fr] gap-3 pb-5 last:pb-0"
            >
              <span
                v-if="i < path.steps.length - 1"
                class="absolute bottom-0 left-[15px] top-8 w-0.5 bg-garis-kuat"
                aria-hidden="true"
              />
              <!-- Tahap pertama berwarna penuh: di situlah pembaca mulai. -->
              <span
                class="relative z-10 grid size-8 place-items-center rounded-full border-2 border-tautan text-sm font-semibold"
                :class="i === 0 ? 'bg-primer text-di-primer' : 'bg-primer-lembut text-tautan'"
              >{{ i + 1 }}</span>
              <div>
                <span class="text-xs font-medium text-teks-lembut">{{ s.who }}</span>
                <h3 class="font-semibold leading-snug">
                  {{ s.title }}
                </h3>
                <p class="mt-0.5 text-sm text-teks-lembut">
                  {{ s.text }}
                </p>
              </div>
            </li>
          </ol>
          <template v-if="isStudent && !forStudents">
            <p class="text-base text-teks">
              {{ isSiswa ? 'Program PKL ini hanya untuk mahasiswa. Cari program PKL lain yang terbuka untuk siswa SMK/SMA.' : 'Program PKL ini hanya untuk siswa SMK/SMA sederajat. Cari program PKL lain yang terbuka untuk mahasiswa.' }}
            </p>
          </template>
          <template v-else-if="lockText">
            <p class="text-base text-teks">
              {{ lockText }}
            </p>
            <RouterLink
              :to="{ name: 'lamaran-saya' }"
              :class="buttonClasses('primary', { block: true })"
            >
              Lihat lamaran saya
            </RouterLink>
          </template>
          <BaseButton
            v-else-if="canApply"
            block
            @click="applyOpen = true"
          >
            {{ applyLabel }}
          </BaseButton>
          <RouterLink
            v-else-if="!auth.isAuthenticated"
            :to="{ name: 'masuk', query: { redirect: `/lowongan/${quota.id}?daftar=1` } }"
            :class="buttonClasses('primary', { block: true })"
          >
            {{ { mahasiswa: 'Masuk sebagai mahasiswa', siswa: 'Masuk sebagai siswa' }[path.key] ?? 'Masuk sebagai sekolah/kampus' }}
          </RouterLink>
          <p class="text-sm text-teks-lembut">
            {{ path.note }}
          </p>
          <!-- Kontak HRD (pengaturan hrd_contact) dan peringatan biaya, seperti lowongan di portal kerja pada umumnya. -->
          <div class="border-t border-tautan/30 pt-4 text-sm">
            <p
              v-if="quota.kontakHrd"
              class="text-teks"
            >
              Ada pertanyaan? Hubungi HRD di
              <a
                v-if="quota.kontakHrd.email"
                :href="`mailto:${quota.kontakHrd.email}`"
                class="break-all font-medium text-tautan underline underline-offset-2"
              >{{ quota.kontakHrd.email }}</a><template v-if="quota.kontakHrd.email && quota.kontakHrd.phone">
                atau
              </template><span
                v-if="quota.kontakHrd.phone"
                class="font-medium tabular-nums"
              >{{ quota.kontakHrd.phone }}</span>.
            </p>
            <p class="mt-2 text-teks-lembut">
              Pendaftaran PKL tidak dipungut biaya apa pun.
            </p>
          </div>
          <RouterLink
            v-if="!inApp"
            :to="{ name: 'beranda-publik', hash: '#alur' }"
            :class="['self-start', buttonClasses('text', { compact: true })]"
          >
            Lihat alur lengkap
          </RouterLink>
        </aside>
      </div>
      <!-- Aksi tetap terjangkau di HP tanpa menggulir sampai kartu Cara mendaftar di bawah. -->
      <div
        class="fixed inset-x-0 bottom-0 z-20 flex gap-2 border-t border-garis bg-permukaan px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 print:hidden md:hidden"
      >
        <BaseButton
          variant="secondary"
          class="shrink-0 px-4"
          @click="shareLink"
        >
          <AppIcon :icon="Share" />
          Bagikan
        </BaseButton>
        <BaseButton
          v-if="canApply"
          class="min-w-0 flex-1 px-3"
          @click="applyOpen = true"
        >
          {{ applyLabel }}
        </BaseButton>
        <RouterLink
          v-else-if="lockText"
          :to="{ name: 'lamaran-saya' }"
          :class="[buttonClasses('primary'), 'min-w-0 flex-1 px-3']"
        >
          Lihat lamaran saya
        </RouterLink>
        <a
          v-else-if="!auth.isAuthenticated"
          href="#cara-daftar"
          :class="[buttonClasses('primary'), 'min-w-0 flex-1 px-3']"
        >
          Cara mendaftar
        </a>
      </div>
    </template>
    <StudentApplicationDialog
      v-if="quota && isStudent"
      v-model:open="applyOpen"
      :quota="quota"
      @saved="router.push({ name: 'lamaran-saya' })"
    />
    <SchoolApplicationDialog
      v-else-if="quota"
      v-model:open="applyOpen"
      :preset-quota="quota.id"
      @saved="router.push({ name: 'pengajuan-saya' })"
    />
  </div>
</template>
