<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import ChevronDown from '@carbon/icons/es/chevron--down/16';
import ArrowRight from '@carbon/icons/es/arrow--right/16';
import FilterIcon from '@carbon/icons/es/filter/16';
import SearchIcon from '@carbon/icons/es/search/20';
import { listPublicDivisions, listQuotas } from '../../api/public';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import CompanyFilter from '../../components/CompanyFilter.vue';
import CompanyTag from '../../components/CompanyTag.vue';
import QuotaCarousel from '../../components/QuotaCarousel.vue';
import QuotaList from '../../components/QuotaList.vue';
import SeatMeter from '../../components/SeatMeter.vue';
import SectionPhoto from '../../components/SectionPhoto.vue';
import SelectInput from '../../components/SelectInput.vue';
import { buttonClasses } from '../../components/button-classes';
import { formatDate, formatDateLong, formatNumber } from '../../lib/format';
import { closingSoon, dueParts, placeLabel } from '../../lib/public-quota';
import { vReveal } from '../../lib/reveal';
import { useCompanyStore } from '../../stores/company';
import { documents, periodRule, shiftRule, workHours } from '../../lib/ketentuan-pkl';

// Beranda publik (DESIGN.md bagian 5): siapa yang mendaftar, program PKL yang dibuka, divisi dan kegiatannya, alur, dan
// ketentuan PKL. Semua isi berasal dari API publik atau dokumen workflow; tidak ada angka atau kegiatan karangan.
// Satu beranda untuk semua perusahaan (docs/multi-perusahaan.md): program PKL DTECH dan BMI tampil bersama dengan penanda
// perusahaannya. Nama lengkap dan alamat perusahaan hanya ada di detail program PKL.
const company = useCompanyStore();
const companyNames = computed(() => {
  // Spasi pertama tidak boleh dipatah, supaya "PT" tidak tertinggal sendirian di ujung baris judul.
  const names = company.companies.items.map((c) => (c.nama ?? c.namaSingkat).replace(' ', '\u00a0'));
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} dan ${names.at(-1)}` : (names[0] ?? '');
});
const quotas = ref({ state: 'loading', items: [] });
const activeTab = ref(0);
// Khusus HP: panel siapa mendaftar ditampilkan satu per satu, dan filter program PKL dilipat supaya kartunya cepat terlihat.
const audience = ref('instansi');
const audiences = [
  { value: 'instansi', label: 'Sekolah atau kampus' },
  { value: 'siswa', label: 'Siswa atau mahasiswa' },
];
const filterOpen = ref(false);
// Slider hanya untuk layar lebar. Di HP program PKL tampil sebagai daftar, supaya bisa dibandingkan tanpa digeser satu per satu.
const PHONE_QUOTAS = 3;
const phoneQuery = window.matchMedia?.('(width < 48rem)');
const isPhone = ref(Boolean(phoneQuery?.matches));
const onPhoneChange = (event) => { isPhone.value = event.matches; };
onMounted(() => phoneQuery?.addEventListener('change', onPhoneChange));
onBeforeUnmount(() => phoneQuery?.removeEventListener('change', onPhoneChange));
const showAllQuotas = ref(false);
const divisions = ref({ state: 'loading', items: [] });

async function loadQuotas() {
  quotas.value = { state: 'loading', items: [] };
  try {
    const { items } = await listQuotas({ limit: 50 });
    quotas.value = { state: 'ready', items };
  } catch {
    quotas.value = { state: 'error', items: [] };
  }
}
async function loadDivisions() {
  divisions.value = { state: 'loading', items: [] };
  try {
    const items = await listPublicDivisions();
    divisions.value = { state: 'ready', items };
    // Buka lebih dulu divisi yang sedang punya program PKL.
    activeTab.value = Math.max(0, items.findIndex((d) => d.kuotaDibuka > 0));
  } catch {
    divisions.value = { state: 'error', items: [] };
  }
}
// Isi di atas bagian tujuan baru ada setelah data dimuat; gulir ulang supaya #alur dan lainnya tidak terdorong ke bawah.
const route = useRoute();
onMounted(async () => {
  document.documentElement.classList.add('snap-sections');
  await Promise.all([loadQuotas(), loadDivisions(), company.loadCompanies()]);
  await nextTick();
  revealTab(activeTab.value);
  updateEdges();
  window.addEventListener('resize', updateEdges);
  if (route.hash) document.querySelector(route.hash)?.scrollIntoView({ block: 'start' });
});
onBeforeUnmount(() => {
  document.documentElement.classList.remove('snap-sections');
  window.removeEventListener('resize', updateEdges);
});

const seatsLeft = computed(() => quotas.value.items.reduce((sum, q) => sum + q.sisa, 0));
const nearest = computed(() => quotas.value.items.slice(0, 3));
// Divisi disaring per perusahaan dan nama, karena nama divisi bisa sama di dua perusahaan.
const filters = ref({ company: '', division: '', major: '', search: '' });
const divisionKey = (q) => `${q.company?.kode ?? ''}:${q.division.name}`;
// Pilihan perusahaan: semua perusahaan aktif, termasuk yang belum punya program PKL, dengan jumlah program PKL-nya di beranda ini.
const companyChoices = computed(() => company.companies.items.map((c) => ({
  kode: c.kode, nama: c.nama ?? c.namaSingkat, count: quotas.value.items.filter((q) => q.company?.kode === c.kode).length,
})));
const divisionOptions = computed(() => [
  { value: '', label: 'Semua divisi' },
  ...[...new Map(quotas.value.items
    .filter((q) => !filters.value.company || q.company?.kode === filters.value.company)
    .map((q) => [divisionKey(q), filters.value.company || !q.company ? q.division.name : `${q.division.name} (${q.company.nama ?? q.company.namaSingkat})`])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1], 'id')).map(([value, label]) => ({ value, label })),
]);
const majorOptions = computed(() => [
  { value: '', label: 'Semua jurusan' },
  ...[...new Map(quotas.value.items.flatMap((q) => q.majors).map((m) => [String(m.id), m.name])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1], 'id')).map(([value, label]) => ({ value, label })),
]);
const panelFilterCount = computed(() => [filters.value.division, filters.value.major].filter(Boolean).length);
const filtered = computed(() => Boolean(filters.value.company || filters.value.division || filters.value.major || filters.value.search.trim()));
// Divisi terpilih dilepas bila perusahaannya diganti.
watch(() => filters.value.company, (kode) => {
  if (kode && filters.value.division && !filters.value.division.startsWith(`${kode}:`)) filters.value.division = '';
});
const shown = computed(() => {
  const text = filters.value.search.trim().toLowerCase();
  return quotas.value.items.filter((q) => (!filters.value.company || q.company?.kode === filters.value.company)
    && (!filters.value.division || divisionKey(q) === filters.value.division)
    && (!filters.value.major || q.majors.some((m) => String(m.id) === filters.value.major))
    && (!text || [placeLabel(q), ...q.majors.map((m) => m.name)].join(' ').toLowerCase().includes(text)));
});
const resultText = computed(() => (filtered.value
  ? `${shown.value.length} dari ${quotas.value.items.length} program PKL cocok dengan filter.`
  : `${quotas.value.items.length} program PKL dibuka, diurutkan dari batas pendaftaran terdekat.`));
const allQuotasRoute = computed(() => ({ name: 'kuota', query: filters.value.company ? { perusahaan: filters.value.company } : {} }));
const textLink = 'inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-tautan hover:underline hover:underline-offset-4';
const divisionDescription = (name, kode) => divisions.value.items.find((d) => d.name === name && (!kode || d.company?.kode === kode))?.deskripsi ?? null;

const listedQuotas = computed(() => (showAllQuotas.value ? shown.value : shown.value.slice(0, PHONE_QUOTAS)));
const hiddenQuotas = computed(() => shown.value.length - listedQuotas.value.length);
watch(filters, () => { showAllQuotas.value = false; }, { deep: true });
// Tombolnya hilang sesudah ditekan, jadi fokus pindah ke program PKL pertama yang baru tampil.
async function showMoreQuotas() {
  showAllQuotas.value = true;
  await nextTick();
  document.querySelector(`#lowongan li:nth-child(${PHONE_QUOTAS + 1}) a`)?.focus({ preventScroll: true });
}

function clearFilters() {
  filters.value = { company: '', division: '', major: '', search: '' };
}

const tabRefs = ref([]);
const activeDivision = computed(() => divisions.value.items[activeTab.value] ?? null);
// Penanda tepi gulir: 'atas'/'bawah' (vertikal, layar lebar) atau 'kiri'/'kanan' (mendatar, HP) menyebut sisi yang
// masih menyimpan isi; CSS `.fade-tepi` memudarkan sisi itu.
const tabScroller = ref(null);
const panelScroller = ref(null);
const tabEdges = ref('');
const panelEdges = ref('');
function edgesOf(el) {
  if (!el) return '';
  const sides = [];
  if (el.scrollTop > 2) sides.push('atas');
  if (el.scrollTop + el.clientHeight < el.scrollHeight - 2) sides.push('bawah');
  if (el.scrollLeft > 2) sides.push('kiri');
  if (el.scrollLeft + el.clientWidth < el.scrollWidth - 2) sides.push('kanan');
  return sides.join(' ');
}
function updateEdges() {
  tabEdges.value = edgesOf(tabScroller.value);
  panelEdges.value = edgesOf(panelScroller.value);
}

// Menggeser daftar divisi (bukan halaman) supaya tab terpilih terlihat, ke arah mana pun daftar itu menggulir.
function revealTab(index) {
  const list = tabScroller.value;
  const tab = tabRefs.value[index];
  if (!list || !tab) return;
  if (tab.offsetTop < list.scrollTop) list.scrollTop = tab.offsetTop;
  else if (tab.offsetTop + tab.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = tab.offsetTop + tab.offsetHeight - list.clientHeight;
  if (tab.offsetLeft < list.scrollLeft) list.scrollLeft = tab.offsetLeft;
  else if (tab.offsetLeft + tab.offsetWidth > list.scrollLeft + list.clientWidth) list.scrollLeft = tab.offsetLeft + tab.offsetWidth - list.clientWidth;
}

async function selectTab(index) {
  activeTab.value = index;
  await nextTick();
  tabRefs.value[index]?.focus({ preventScroll: true });
  revealTab(index);
  // Isi divisi baru selalu dimulai dari atas.
  if (panelScroller.value) panelScroller.value.scrollTop = 0;
  updateEdges();
}
function onTabKey(event) {
  const last = divisions.value.items.length - 1;
  const moves = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
  let next = null;
  if (event.key in moves) next = (activeTab.value + moves[event.key] + last + 1) % (last + 1);
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = last;
  if (next === null) return;
  event.preventDefault();
  selectTab(next);
}
function showDivisionQuotas(division) {
  filters.value = { company: '', division: `${division.company?.kode ?? ''}:${division.name}`, major: '', search: '' };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById('lowongan')?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
}

// Dari dokumen workflow PKL: urutan tahap, waktu kerja, dan dokumen peserta.
const steps = [
  { who: 'Sekolah, kampus, atau mahasiswa', title: 'Ajukan pendaftaran', text: 'Sekolah atau kampus mendaftarkan siswa dengan surat pengajuan resmi. Mahasiswa juga bisa mendaftar sendiri dengan surat pengantar kampus.' },
  { who: 'Sistem', title: 'Nomor registrasi', text: 'Nomor registrasi tampil begitu pendaftaran terkirim. Siswa menerima tautan cek status di emailnya, dan mahasiswa memantau dari akunnya.' },
  { who: 'HRD dan pendaftar', title: 'Interview', text: 'Undangan berisi tanggal, jam, dan tautan Zoom.' },
  { who: 'HRD', title: 'Surat balasan', text: 'Siswa yang diterima mendapat surat balasan berisi penempatan dan periode.' },
  { who: 'Siswa', title: 'Lengkapi data diri', text: 'Isi identitas, rekening, dan unggah dokumen lewat tautan di email.' },
  { who: 'Siswa dan HRD', title: 'Pembekalan', text: 'Hadir di kantor HRD dan aktifkan akun DBIS dengan email yang terdaftar.' },
  { who: 'Siswa', title: 'PKL berjalan', text: 'Absensi dan izin dicatat di DBIS mulai tanggal masuk.' },
];
// Alur pendaftaran dalam tiga fase (permintaan klien 2026-11-16: tampilan lebih menarik). Tujuh kolom sempit memaksa
// keterangan turun sampai sembilan baris; tiga kartu fase memberi tiap langkah lebar baca yang cukup. Nomor langkah tetap
// bersambung 1 sampai 7 (`start` pada daftar tiap fase).
const phases = [
  { title: 'Mendaftar', start: 0, steps: steps.slice(0, 2) },
  { title: 'Seleksi', start: 2, steps: steps.slice(2, 4) },
  { title: 'Mulai PKL', start: 4, steps: steps.slice(4) },
];
const faqs = [
  { q: 'Bisakah saya mendaftar sendiri?', a: 'Mahasiswa aktif bisa: masuk dengan akun Google, isi profil dengan CV dan KTM, lalu lamar program PKL yang terbuka untuk mahasiswa dengan surat pengantar dari kampus. Siswa SMK/SMA biasanya didaftarkan sekolahnya; bila sekolah membebaskan Anda mencari tempat PKL sendiri, masuk dengan akun Google, pilih Siswa SMK/SMA, isi profil singkat (NISN, jurusan, kelas, guru pembimbing, dan nomor telepon sekolah), lalu daftar ke program PKL untuk SMK/SMA. Sekolah dikabari saat Anda diterima.' },
  { q: 'Bagaimana sekolah atau kampus mulai mendaftar?', a: 'Masuk dengan akun Google, lalu isi data sekolah atau kampus sekali. Akun langsung bisa dipakai tanpa menunggu persetujuan HRD, dan beberapa guru dari sekolah yang sama boleh memakai akunnya masing-masing.' },
  { q: 'Sekolah atau kampus saya belum punya MOU. Apakah tetap bisa mendaftar?', a: 'Bisa. MOU adalah perjanjian kerja sama antara sekolah atau kampus dan perusahaan. Pendaftaran tetap diterima dan siswa tetap bisa diterima. MOU dilengkapi setelah siswa bergabung; HRD menghubungi sekolah atau kampus untuk menyelesaikannya.' },
  { q: 'Berapa lama periode PKL?', a: '4 sampai 6 bulan. Tanggal mulai dan selesai tertulis di setiap program PKL, dan periode pasti setiap peserta tertulis di surat balasan.' },
  { q: 'Apakah peserta PKL bekerja shift?', a: 'Peserta laki-laki mengikuti shift yang ditetapkan workshop penempatannya: Senin sampai Jumat 08.00-16.00 atau 16.00-00.00, Sabtu 08.00-14.00 atau 14.00-20.00. Peserta perempuan bekerja non-shift: Senin sampai Jumat 08.00-16.00 dan Sabtu 08.00-14.00. Minggu libur.' },
  { q: 'Bagaimana cara melihat status pendaftaran?', a: 'Siswa yang didaftarkan sekolah menerima email berisi tautan cek status, dan sekolah atau kampus memantau semua siswanya di menu Pengajuan PKL. Siswa dan mahasiswa yang mendaftar sendiri memantau pendaftarannya di menu Lamaran saya.' },
  { q: 'Interview dilakukan di mana?', a: 'Lewat Zoom. Tanggal, jam, dan tautannya dikirim ke email siswa atau mahasiswa.' },
  { q: 'Bolehkah rekening memakai dompet digital?', a: 'Tidak. Gunakan rekening bank atas nama sendiri atau orang tua.' },
  { q: 'Bagaimana jika periode PKL perlu diperpanjang?', a: 'Perpanjangan diajukan sebelum tanggal selesai dan perlu persetujuan Divisi serta HRD. Surat perpanjangan dikirim ke sekolah atau kampus.' },
];

const wrap = 'mx-auto w-full max-w-7xl px-4 md:px-6 lg:px-8';
// Mulai 1024px setiap bagian setinggi layar, jadi judul, teks, dan kartunya dibuat satu tingkat lebih besar
// supaya isi yang sedikit tidak tenggelam di ruang kosong (DESIGN.md bagian 5). Di HP ukurannya tetap.
const sectionHead = 'text-3xl font-bold leading-tight tracking-tight max-md:text-2xl lg:text-4xl';
const workCell = 'px-3 py-2.5 tabular-nums max-md:col-span-2 max-md:grid max-md:grid-cols-subgrid max-md:p-0 max-md:before:text-teks-lembut max-md:before:content-[attr(data-label)] xl:whitespace-nowrap lg:px-4 lg:py-3';
// Kepala bagian: judul lalu paragraf pembuka tepat di bawahnya, rata kiri (2026-11-15: posisi paragraf di kanan judul
// terasa terpisah dari judulnya). Paragraf pembuka dibuat ringkas supaya tiap bagian tetap muat satu layar laptop.
const sectionTop = 'grid gap-1.5';
const sectionIntro = 'max-w-3xl text-base text-teks-lembut';
</script>

<template>
  <section
    class="relative isolate on-nav flex flex-col justify-center bg-nav text-nav-teks md:min-h-[calc(100dvh-4rem)]"
    aria-labelledby="judul-hero"
  >
    <SectionPhoto
      src="/foto/mesin-cnc.jpg"
      tone="nav"
    />
    <div :class="[wrap, 'grid gap-8 py-10 max-md:gap-6 max-md:pb-8 max-md:pt-7 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center lg:gap-12 lg:py-8'] ">
      <div>
        <h1
          id="judul-hero"
          v-reveal="1"
          class="text-4xl font-bold leading-[1.08] text-white max-md:text-3xl max-md:leading-[1.12] sm:text-5xl lg:text-[2.5rem] xl:text-5xl"
        >
          Praktik Kerja Lapangan<template v-if="companyNames">
            di {{ companyNames }}
          </template>
        </h1>
        <p
          v-reveal="2"
          class="mt-4 max-w-xl text-lg leading-relaxed text-nav-lembut max-md:mt-3 max-md:text-base"
        >
          Untuk siswa SMK/SMA dan mahasiswa. <strong class="font-semibold text-white">Siswa didaftarkan oleh sekolahnya, mahasiswa bisa mendaftar sendiri.</strong><span class="max-md:hidden"> Setiap program PKL menyebut perusahaannya, dan pendaftaran masuk ke HRD perusahaan itu.</span>
        </p>
        <!-- Di HP dua angka ini menggantikan kalimat ringkasan di bawahnya, supaya layar pertama langsung menjawab: ada program PKL atau tidak. -->
        <dl
          v-if="quotas.state === 'ready' && quotas.items.length"
          v-reveal="3"
          class="mt-4 grid grid-cols-2 gap-2 md:hidden"
        >
          <div class="rounded-md bg-nav-panel px-3 py-2.5">
            <dd class="text-2xl font-bold tabular-nums text-white">
              {{ formatNumber(quotas.items.length) }}
            </dd>
            <dt class="text-sm text-nav-lembut">
              program PKL dibuka
            </dt>
          </div>
          <div class="rounded-md bg-nav-panel px-3 py-2.5">
            <dd class="text-2xl font-bold tabular-nums text-white">
              {{ formatNumber(seatsLeft) }}
            </dd>
            <dt class="text-sm text-nav-lembut">
              kuota peserta terbuka
            </dt>
          </div>
        </dl>
        <p
          v-reveal="3"
          class="mt-4 max-w-xl text-base"
          :class="quotas.state === 'ready' && quotas.items.length ? 'max-md:hidden' : ''"
          aria-live="polite"
        >
          <template v-if="quotas.state === 'loading'">
            Memuat program PKL yang dibuka…
          </template>
          <template v-else-if="quotas.state === 'error'">
            Daftar program PKL tidak dapat dimuat saat ini.
          </template>
          <template v-else-if="!quotas.items.length">
            Saat ini belum ada program PKL yang dibuka. Program PKL baru tampil di halaman ini begitu HRD membukanya.
          </template>
          <template v-else>
            Saat ini tersedia <strong class="font-semibold text-white tabular-nums">{{ formatNumber(quotas.items.length) }} program PKL</strong> dengan total
            <strong class="font-semibold text-white tabular-nums">{{ formatNumber(seatsLeft) }} kuota peserta</strong> yang masih terbuka.
            Periode pendaftaran terdekat akan ditutup pada <strong class="font-semibold text-white">{{ formatDateLong(quotas.items[0].batasPendaftaran) }}</strong>.
          </template>
        </p>
        <div
          v-reveal="3"
          class="mt-6 flex flex-wrap gap-3 max-md:mt-4 max-md:grid max-md:grid-cols-2 max-md:gap-2 max-[24rem]:grid-cols-1"
        >
          <RouterLink
            :to="{ name: 'beranda-publik', hash: '#lowongan' }"
            class="tombol inline-flex h-12 items-center rounded-full bg-primer px-6 text-base font-semibold text-di-primer transition-colors duration-150 hover:bg-primer-hover max-md:justify-center max-md:px-3"
          >
            <!-- Di HP tombol berbagi baris dengan Cara mendaftar (175px), jadi labelnya dipendekkan supaya tetap satu baris. -->
            <span class="md:hidden">Lihat program PKL</span>
            <span class="max-md:hidden">Lihat program PKL yang tersedia</span>
          </RouterLink>
          <RouterLink
            :to="{ name: 'beranda-publik', hash: '#alur' }"
            class="tombol inline-flex h-12 items-center rounded-full border border-nav-lembut px-6 text-base font-semibold transition-colors duration-150 hover:bg-white/10 max-md:justify-center max-md:px-3"
          >
            Cara mendaftar
          </RouterLink>
        </div>
      </div>

      <!-- Tidak tampil di HP (2026-11-12): bagian Program PKL tepat di bawah hero sudah menampilkan program PKL terdekat yang
           sama, jadi hero cukup judul, dua angka, dan dua tombol. -->
      <!-- Redesain 2026-11-15 (permintaan pengguna, lebih premium dan profesional): satu daftar bergaris pemisah tipis,
           bukan kartu di dalam kartu. Perusahaan ditulis sebagai teks netral, sisa hari menjadi angka besar di kanan
           (putih bila tinggal 7 hari atau kurang, abu bila masih lama), dan satu-satunya warna aksen adalah meter kuota. -->
      <aside
        v-reveal="4"
        class="rounded-lg border border-nav-lembut/20 bg-nav-panel max-md:hidden"
        aria-labelledby="judul-tenggat"
      >
        <div class="px-6 pb-3 pt-4">
          <h2
            id="judul-tenggat"
            class="text-lg font-semibold text-white"
          >
            Segera ditutup
          </h2>
          <p class="mt-0.5 text-sm text-nav-lembut">
            Diurutkan dari batas pendaftaran terdekat.
          </p>
        </div>
        <ol
          v-if="nearest.length"
          class="divide-y divide-nav-lembut/15 border-t border-nav-lembut/15"
        >
          <li
            v-for="q in nearest"
            :key="q.id"
          >
            <RouterLink
              :to="{ name: 'lowongan-detail', params: { id: q.id } }"
              class="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-6 gap-y-2 px-6 py-3 transition-colors duration-150 hover:bg-nav/60 focus-visible:-outline-offset-2"
            >
              <span class="min-w-0">
                <span class="block text-xs font-semibold text-nav-lembut">{{ q.company?.nama ?? q.company?.namaSingkat }}<template v-if="q.workshop?.name"> · {{ q.workshop.name }}</template></span>
                <span class="mt-1 block font-display text-lg font-semibold leading-snug text-white">{{ q.division.name }}</span>
              </span>
              <span
                class="text-right"
                :class="closingSoon(q.batasPendaftaran) ? 'text-white' : 'text-nav-lembut'"
              >
                <span class="block font-display text-2xl font-bold leading-none tabular-nums">{{ dueParts(q.batasPendaftaran).value }}</span>
                <span class="mt-1 block text-xs">{{ dueParts(q.batasPendaftaran).label }}</span>
              </span>
              <span class="col-span-2 grid gap-2">
                <SeatMeter
                  :sisa="q.sisa"
                  :jumlah="q.jumlah"
                  on-nav
                />
                <span class="text-sm tabular-nums text-nav-lembut">Sisa {{ q.sisa }} dari {{ q.jumlah }} kuota · mulai {{ formatDate(q.periodeMulai) }}</span>
              </span>
            </RouterLink>
          </li>
        </ol>
        <p
          v-else
          class="border-t border-nav-lembut/15 px-6 py-5 text-sm text-nav-lembut"
        >
          {{ quotas.state === 'loading' ? 'Memuat program PKL yang segera ditutup…' : 'Belum ada program PKL yang dibuka.' }}
        </p>
        <p
          v-if="nearest.length"
          class="border-t border-nav-lembut/15 px-6 py-2.5 text-xs text-nav-lembut"
        >
          Kotak berwarna berarti kuota sudah terisi.
        </p>
      </aside>
    </div>
  </section>

  <section
    id="jalur"
    class="relative isolate flex snap-start flex-col justify-center md:min-h-dvh border-b border-garis bg-permukaan py-10 md:py-12 lg:py-6"
    aria-labelledby="judul-jalur"
  >
    <SectionPhoto
      src="/foto/kunjungan-lab.jpg"
      tone="permukaan"
    />
    <div :class="wrap">
      <div :class="sectionTop">
        <h2
          id="judul-jalur"
          v-reveal="1"
          :class="sectionHead"
        >
          Siapa yang bisa mendaftar
        </h2>
        <p
          v-reveal="2"
          :class="sectionIntro"
        >
          Siswa SMK/SMA didaftarkan sekolahnya. Mahasiswa aktif bisa mendaftar sendiri atau lewat kampus.
        </p>
      </div>
      <!-- Di HP dua panel panjang ditampilkan satu per satu, supaya pembaca langsung melihat jalurnya sendiri. -->
      <div
        role="group"
        aria-label="Tampilkan penjelasan untuk"
        class="mt-5 grid grid-cols-2 gap-1 rounded-full border border-garis-kuat bg-permukaan p-1 md:hidden"
      >
        <button
          v-for="option in audiences"
          :key="option.value"
          type="button"
          class="min-h-11 rounded-full px-2 text-sm font-semibold transition-colors duration-150"
          :class="audience === option.value ? 'bg-primer text-di-primer ring-1 ring-inset ring-tautan' : 'text-teks-lembut'"
          :aria-pressed="audience === option.value ? 'true' : 'false'"
          @click="audience = option.value"
        >
          {{ option.label }}
        </button>
      </div>
      <!-- Dua jalur (2026-11-11, mahasiswa boleh melamar sendiri): panel sekolah atau kampus berwarna karena di situlah
           sebagian besar pendaftaran dimulai; panel siswa dan mahasiswa kini juga punya tindakan. -->
      <div
        v-reveal="3"
        class="mt-6 grid grid-cols-1 gap-4 max-md:mt-3 lg:mt-4 lg:grid-cols-2 lg:gap-6"
      >
        <div
          class="flex flex-col gap-3 rounded-xl bg-primer p-6 text-di-primer max-md:p-5 lg:gap-3 lg:p-6"
          :class="audience === 'instansi' ? '' : 'max-md:hidden'"
        >
          <h3 class="text-xl font-semibold">
            Sekolah atau kampus
          </h3>
          <ul class="grid list-disc gap-1.5 pl-5">
            <li>Masuk dengan akun Google, lalu isi data sekolah atau kampus sekali.</li>
            <li>Satu pendaftaran bisa berisi banyak siswa, cukup dengan satu surat pengajuan resmi.</li>
            <!-- Di HP cukup dua butir inti (2026-11-12); MOU dan pemantauan dijelaskan juga di Tanya jawab. -->
            <li class="max-md:hidden">
              Belum punya perjanjian kerja sama (MOU) dengan perusahaan tetap bisa mendaftar, dan siswa tetap bisa diterima. MOU dilengkapi setelah siswa bergabung, dibantu HRD.
            </li>
            <li class="max-md:hidden">
              Status setiap siswa dipantau di menu Pengajuan PKL, bersama guru lain dari sekolah yang sama.
            </li>
          </ul>
          <div class="mt-auto pt-1">
            <RouterLink
              :to="{ name: 'masuk' }"
              class="tombol inline-flex h-12 items-center whitespace-nowrap rounded-full bg-nav px-6 text-base font-semibold text-nav-teks transition-colors duration-150 hover:bg-nav-panel focus-visible:!outline-di-primer max-md:w-full max-md:justify-center max-md:px-3 max-md:text-sm"
            >
              Masuk sebagai sekolah/kampus
            </RouterLink>
          </div>
        </div>
        <div
          class="flex flex-col gap-3 rounded-xl border border-garis bg-dasar p-6 max-md:p-5 lg:gap-3 lg:p-6"
          :class="audience === 'siswa' ? '' : 'max-md:hidden'"
        >
          <h3 class="text-lg font-semibold lg:text-xl">
            Siswa atau mahasiswa
          </h3>
          <ul class="grid list-disc gap-1.5 pl-5">
            <li><span class="font-semibold">Siswa SMK/SMA:</span> kirim tautan program PKL ke guru pembimbing atau BKK di sekolah, atau bila sekolah membebaskan Anda mencari sendiri, masuk dengan akun Google dan daftar langsung.<span class="max-md:hidden"> Cukup NISN, jurusan, kelas, guru pembimbing, dan nomor telepon sekolah.</span></li>
            <li><span class="font-semibold">Mahasiswa aktif:</span> masuk dengan akun Google, isi profil dengan CV dan KTM, lalu lamar langsung dengan surat pengantar dari kampus.</li>
          </ul>
          <div class="mt-auto flex flex-wrap gap-3 pt-1">
            <RouterLink
              :to="{ name: 'masuk' }"
              :class="buttonClasses('secondary')"
            >
              Masuk sebagai siswa atau mahasiswa
            </RouterLink>
            <RouterLink
              :to="{ name: 'beranda-publik', hash: '#lowongan' }"
              :class="buttonClasses('text')"
            >
              Lihat program PKL yang tersedia
            </RouterLink>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section
    id="lowongan"
    class="relative isolate flex snap-start flex-col justify-center md:min-h-dvh py-10 md:py-12 lg:py-6"
    aria-labelledby="judul-lowongan"
  >
    <SectionPhoto
      src="/foto/siswa-akademi.jpg"
      tone="dasar"
    />
    <div :class="wrap">
      <div :class="sectionTop">
        <h2
          id="judul-lowongan"
          v-reveal="1"
          :class="sectionHead"
        >
          Program PKL yang dibuka
        </h2>
        <p
          v-reveal="2"
          :class="sectionIntro"
        >
          Pendaftar boleh lebih banyak dari jumlah kuota, karena HRD memilih lewat seleksi dan interview.
        </p>
      </div>

      <!-- Baris filter (redesain 2026-11-15): perusahaan, divisi, jurusan, dan pencarian sebaris di layar lebar. Label
           Divisi dan Jurusan hanya untuk pembaca layar karena isiannya bertuliskan "Semua divisi" dan "Semua jurusan";
           pencarian memakai ikon dan placeholder seperti ListToolbar di aplikasi. -->
      <div
        v-if="quotas.state === 'ready' && quotas.items.length"
        v-reveal="3"
        class="mt-4 flex flex-col gap-3"
      >
        <CompanyFilter
          v-if="companyChoices.length > 1"
          v-model="filters.company"
          :companies="companyChoices"
          :total="quotas.items.length"
        />
        <form
          class="grid min-w-0 flex-1 gap-3 md:grid-cols-[minmax(0,12rem)_minmax(0,12rem)_minmax(0,1fr)]"
          role="search"
          @submit.prevent
        >
          <BaseField
            v-slot="field"
            label="Divisi"
            hide-label
            class="max-md:order-2"
            :class="filterOpen ? '' : 'max-md:hidden'"
          >
            <SelectInput
              :id="field.id"
              v-model="filters.division"
              :options="divisionOptions"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Jurusan"
            hide-label
            class="max-md:order-3"
            :class="filterOpen ? '' : 'max-md:hidden'"
          >
            <SelectInput
              :id="field.id"
              v-model="filters.major"
              :options="majorOptions"
            />
          </BaseField>
          <!-- Di HP pencarian di atas, dengan Divisi dan Jurusan dilipat di balik tombol Filter; mulai 768px tiga kolom. -->
          <div class="flex items-center gap-2 max-md:order-1 md:contents">
            <div class="relative min-w-0 flex-1">
              <label
                for="cari-lowongan"
                class="sr-only"
              >Cari divisi, workshop, atau jurusan</label>
              <AppIcon
                :icon="SearchIcon"
                class="pointer-events-none absolute left-3 top-3 text-teks-samar"
              />
              <input
                id="cari-lowongan"
                v-model="filters.search"
                type="search"
                autocomplete="off"
                placeholder="Cari divisi, workshop, atau jurusan"
                class="h-11 w-full rounded-md border border-garis-kuat bg-permukaan pl-10 pr-3 text-base text-teks transition-colors duration-150 placeholder:text-teks-samar"
              >
            </div>
            <button
              type="button"
              :class="[buttonClasses('secondary'), 'shrink-0 px-4 md:hidden']"
              :aria-expanded="filterOpen ? 'true' : 'false'"
              @click="filterOpen = !filterOpen"
            >
              <AppIcon :icon="FilterIcon" />
              Filter
              <span
                v-if="panelFilterCount"
                class="inline-flex size-5 items-center justify-center rounded-full bg-primer text-xs tabular-nums text-di-primer"
              >{{ panelFilterCount }}<span class="sr-only"> filter aktif</span></span>
            </button>
          </div>
        </form>
      </div>

      <!-- Ringkasan hasil. Di layar lebar dengan hasil, ringkasan dan tautannya pindah ke baris kontrol slider (slot
           QuotaCarousel), jadi baris ini hanya untuk HP dan saat filter tidak menyisakan program PKL. Tautan teks, bukan
           tombol biru: tombol utama beranda cukup satu (Lihat program PKL di hero); panah menandai pindah halaman. -->
      <div
        v-if="quotas.state === 'ready' && quotas.items.length && (isPhone || !shown.length)"
        class="mt-3 flex flex-wrap items-center justify-between gap-x-3"
      >
        <p
          class="text-sm text-teks-lembut"
          aria-live="polite"
        >
          {{ resultText }}
        </p>
        <RouterLink
          :to="allQuotasRoute"
          :class="[textLink, 'max-md:hidden']"
        >
          Lihat semua program PKL
          <AppIcon :icon="ArrowRight" />
        </RouterLink>
      </div>

      <template v-if="quotas.state === 'ready' && shown.length">
        <template v-if="isPhone">
          <QuotaList
            v-reveal="3"
            class="mt-3"
            :items="listedQuotas"
          />
          <BaseButton
            v-if="hiddenQuotas"
            variant="secondary"
            block
            class="mt-3"
            @click="showMoreQuotas"
          >
            Tampilkan {{ hiddenQuotas }} program PKL lainnya
          </BaseButton>
          <RouterLink
            v-else
            :to="allQuotasRoute"
            :class="[buttonClasses('secondary', { block: true }), 'mt-3']"
          >
            Lihat semua program PKL
          </RouterLink>
        </template>
        <QuotaCarousel
          v-else
          v-reveal="3"
          class="mt-3"
          :items="shown"
          :description="divisionDescription"
        >
          <template #summary>
            <p
              class="text-sm text-teks-lembut"
              aria-live="polite"
            >
              {{ resultText }}
            </p>
          </template>
          <template #actions>
            <RouterLink
              :to="allQuotasRoute"
              :class="textLink"
            >
              Lihat semua program PKL
              <AppIcon :icon="ArrowRight" />
            </RouterLink>
          </template>
        </QuotaCarousel>
      </template>
      <div
        v-if="!(quotas.state === 'ready' && shown.length)"
        class="mt-6 flex flex-col items-start gap-4 rounded-lg border border-garis bg-permukaan px-6 py-10 md:items-center md:text-center"
        :role="quotas.state === 'error' ? 'alert' : 'status'"
      >
        <p
          class="max-w-prose text-base"
          :class="quotas.state === 'error' ? 'text-bahaya' : 'text-teks-lembut'"
        >
          <template v-if="quotas.state === 'loading'">
            Memuat daftar program PKL…
          </template>
          <template v-else-if="quotas.state === 'error'">
            Daftar program PKL tidak dapat dimuat. Periksa koneksi lalu coba lagi.
          </template>
          <template v-else-if="filtered">
            Tidak ada program PKL yang cocok dengan filter ini.
          </template>
          <template v-else>
            Belum ada program PKL yang dibuka. Program PKL baru tampil di sini begitu HRD membukanya.
          </template>
        </p>
        <BaseButton
          v-if="quotas.state === 'error'"
          variant="secondary"
          @click="loadQuotas"
        >
          Coba lagi
        </BaseButton>
        <BaseButton
          v-else-if="filtered"
          variant="secondary"
          @click="clearFilters"
        >
          Hapus filter
        </BaseButton>
      </div>
    </div>
  </section>

  <!-- Tidak tampil di HP (2026-11-12): isinya panjang dan tumpang tindih dengan detail program PKL. -->
  <section
    id="divisi"
    class="max-md:hidden relative isolate flex snap-start flex-col justify-center md:min-h-dvh border-y border-garis bg-permukaan py-10 md:py-12 lg:py-6"
    aria-labelledby="judul-divisi"
  >
    <SectionPhoto
      src="/foto/demo-mesin.jpg"
      tone="permukaan"
    />
    <div :class="wrap">
      <div :class="sectionTop">
        <h2
          id="judul-divisi"
          v-reveal="1"
          :class="sectionHead"
        >
          Divisi dan kegiatan PKL
        </h2>
        <p
          v-reveal="2"
          :class="sectionIntro"
        >
          Penempatan ditulis di surat balasan. Kegiatan di bawah menggambarkan pekerjaan harian peserta di tiap workshop.
        </p>
      </div>

      <p
        v-if="divisions.state === 'loading'"
        class="mt-6 text-base text-teks-lembut"
        role="status"
      >
        Memuat daftar divisi…
      </p>
      <div
        v-else-if="divisions.state === 'error'"
        class="mt-6 flex flex-wrap items-center gap-4"
        role="alert"
      >
        <p class="text-base text-bahaya">
          Daftar divisi tidak dapat dimuat.
        </p>
        <BaseButton
          variant="secondary"
          @click="loadDivisions"
        >
          Coba lagi
        </BaseButton>
      </div>
      <p
        v-else-if="!divisions.items.length"
        class="mt-6 text-base text-teks-lembut"
      >
        Informasi divisi belum tersedia.
      </p>
      <!-- Ukuran tetap: daftar divisi dan kartu panel setinggi sama berapa pun isinya, supaya tidak meloncat saat
           berpindah divisi. Isi yang lebih panjang digulir di dalam wadahnya; tepi memudar menandai isi yang tersembunyi. -->
      <div
        v-else
        v-reveal="3"
        class="mt-6 grid gap-4 lg:mt-10 lg:h-[30rem] lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-6"
      >
        <div
          ref="tabScroller"
          role="tablist"
          aria-label="Pilih divisi"
          class="fade-tepi relative flex gap-2 overflow-x-auto pb-1 lg:h-full lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden lg:pb-0 lg:pr-1"
          :data-tepi="tabEdges"
          @keydown="onTabKey"
          @scroll.passive="updateEdges"
        >
          <button
            v-for="(d, i) in divisions.items"
            :id="`tab-divisi-${d.id}`"
            :key="d.id"
            :ref="(el) => { tabRefs[i] = el; }"
            type="button"
            role="tab"
            aria-controls="panel-divisi"
            :aria-selected="i === activeTab ? 'true' : 'false'"
            :tabindex="i === activeTab ? 0 : -1"
            class="grid min-h-11 shrink-0 gap-0.5 rounded-lg border px-3.5 py-3 text-left transition-colors duration-150 lg:px-5"
            :class="i === activeTab ? 'border-tautan bg-primer-lembut' : 'border-garis bg-dasar hover:bg-permukaan-2'"
            @click="selectTab(i)"
          >
            <CompanyTag
              :company="d.company"
              lengkap
              class="justify-self-start"
            />
            <span
              class="font-semibold lg:text-lg"
              :class="i === activeTab ? 'text-tautan' : 'text-teks'"
            >{{ d.name }}</span>
            <span
              class="text-sm"
              :class="d.kuotaDibuka ? 'font-medium text-sukses' : 'text-teks-samar'"
            >{{ d.kuotaDibuka ? `${d.kuotaDibuka} program PKL dibuka` : 'Belum ada program PKL' }}</span>
          </button>
        </div>

        <div
          v-if="activeDivision"
          id="panel-divisi"
          role="tabpanel"
          :aria-labelledby="`tab-divisi-${activeDivision.id}`"
          tabindex="0"
          class="flex h-[30rem] min-h-0 flex-col overflow-hidden rounded-lg border border-garis bg-dasar max-md:h-auto lg:h-full"
        >
          <header class="shrink-0 px-5 pb-4 pt-5 md:px-7 md:pt-6">
            <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3 class="flex flex-wrap items-center gap-2 text-xl font-semibold lg:text-2xl">
                {{ activeDivision.name }}
                <CompanyTag
                  :company="activeDivision.company"
                  lengkap
                />
              </h3>
              <span class="text-sm tabular-nums text-teks-lembut">{{ activeDivision.workshops.length }} workshop</span>
            </div>
            <p
              v-if="activeDivision.deskripsi"
              class="mt-1 line-clamp-2 max-w-prose text-base text-teks-lembut max-md:line-clamp-none"
              :title="activeDivision.deskripsi"
            >
              {{ activeDivision.deskripsi }}
            </p>
          </header>

          <div
            ref="panelScroller"
            class="fade-tepi min-h-0 flex-1 overflow-y-auto px-5 pb-4 max-md:overflow-visible md:px-7"
            :data-tepi="panelEdges"
            @scroll.passive="updateEdges"
          >
            <div
              v-if="activeDivision.workshops.length"
              class="grid gap-3 md:grid-cols-2 lg:gap-4"
            >
              <div
                v-for="w in activeDivision.workshops"
                :key="w.id"
                class="rounded-lg border border-garis bg-permukaan p-4 lg:p-5"
              >
                <h4 class="font-semibold lg:text-lg">
                  {{ w.name }}
                </h4>
                <ul
                  v-if="w.kegiatan.length"
                  class="mt-2 grid list-disc gap-1 pl-5 text-[0.9375rem] lg:gap-1.5 lg:text-base"
                >
                  <li
                    v-for="k in w.kegiatan"
                    :key="k"
                  >
                    {{ k }}
                  </li>
                </ul>
                <p
                  v-else
                  class="mt-2 text-sm text-teks-samar"
                >
                  Rincian kegiatan belum diisi.
                </p>
              </div>
            </div>
            <p
              v-else
              class="flex h-full items-center justify-center text-center text-base text-teks-samar"
            >
              Belum ada workshop yang dicatat untuk divisi ini.
            </p>
          </div>

          <footer class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-garis px-5 py-4 text-[0.9375rem] text-teks-lembut md:px-7">
            <span>{{ activeDivision.kuotaDibuka ? `${activeDivision.kuotaDibuka} program PKL sedang dibuka di divisi ini.` : 'Belum ada program PKL dibuka di divisi ini.' }}</span>
            <BaseButton
              v-if="activeDivision.kuotaDibuka"
              variant="secondary"
              @click="showDivisionQuotas(activeDivision)"
            >
              Lihat program PKL {{ activeDivision.name }}
            </BaseButton>
          </footer>
        </div>
      </div>
    </div>
  </section>

  <section
    id="alur"
    class="relative isolate flex snap-start flex-col justify-center md:min-h-dvh py-10 md:py-12 lg:py-6"
    aria-labelledby="judul-alur"
  >
    <SectionPhoto
      src="/foto/kunjungan-workshop.jpg"
      tone="dasar"
    />
    <div :class="wrap">
      <div :class="sectionTop">
        <h2
          id="judul-alur"
          v-reveal="1"
          :class="sectionHead"
        >
          Alur pendaftaran
        </h2>
        <p
          v-reveal="2"
          :class="sectionIntro"
        >
          Dimulai dari sekolah, kampus, atau mahasiswa yang mendaftar sendiri. Setiap tahap diberitahukan lewat email, jadi simpan email dari DIIP karena berisi cara memantau status dan tautan data diri.
        </p>
      </div>
      <!-- Tiga kartu fase, sejajar mulai 1024px dan bertumpuk di bawahnya. Di dalam kartu, langkah memakai Jejak Tahap tegak
           (DESIGN.md bagian 2). Fase pertama satu-satunya yang berwarna penuh (gaya panel Sekolah atau kampus di Siapa
           mendaftar), karena hanya fase itu yang dikerjakan pendaftar dan seluruh alur berawal dari sana. -->
      <ol class="mt-6 grid gap-4 max-md:mt-4 lg:mt-8 lg:grid-cols-3 lg:gap-6">
        <li
          v-for="(phase, p) in phases"
          :key="phase.title"
          v-reveal="3 + p"
          data-fase
          class="flex flex-col rounded-xl p-5 lg:p-6"
          :class="p === 0 ? 'bg-primer text-di-primer' : 'border border-garis bg-dasar'"
        >
          <div class="flex items-baseline justify-between gap-3">
            <h3 class="text-xl font-bold lg:text-2xl">
              {{ phase.title }}
            </h3>
            <span
              class="text-sm font-medium tabular-nums"
              :class="p === 0 ? '' : 'text-teks-lembut'"
            >Langkah {{ phase.start + 1 }}–{{ phase.start + phase.steps.length }}</span>
          </div>
          <ol
            :start="phase.start + 1"
            class="mt-4 grid lg:mt-5"
          >
            <li
              v-for="(s, i) in phase.steps"
              :key="s.title"
              class="relative grid grid-cols-[2.5rem_1fr] gap-x-4 pb-5 last:pb-0"
            >
              <span
                v-if="i < phase.steps.length - 1"
                class="absolute bottom-0 left-[19px] top-10 w-0.5"
                :class="p === 0 ? 'bg-di-primer/25' : 'bg-garis-kuat'"
                aria-hidden="true"
              />
              <!-- Nomor sudah dibacakan oleh daftar bernomor, jadi lingkarannya hanya penanda visual. -->
              <span
                class="relative z-10 grid size-10 place-items-center rounded-full text-base font-semibold tabular-nums"
                :class="p === 0 ? 'bg-di-primer text-primer' : 'border-2 border-tautan bg-dasar text-tautan'"
                aria-hidden="true"
              >{{ phase.start + i + 1 }}</span>
              <div class="pt-0.5">
                <span
                  class="text-sm font-medium"
                  :class="p === 0 ? '' : 'text-teks-lembut'"
                >{{ s.who }}</span>
                <h4 class="text-lg font-semibold leading-snug">
                  {{ s.title }}
                </h4>
                <!-- Di HP hanya pelaku dan judul langkah (2026-11-12), supaya tujuh langkah muat tanpa menggulir panjang. -->
                <p
                  class="mt-1 text-[0.9375rem] max-md:hidden lg:text-base"
                  :class="p === 0 ? '' : 'text-teks-lembut'"
                >
                  {{ s.text }}
                </p>
              </div>
            </li>
          </ol>
        </li>
      </ol>
    </div>
  </section>

  <section
    id="ketentuan"
    class="relative isolate flex snap-start flex-col justify-center md:min-h-dvh border-y border-garis bg-permukaan py-10 md:py-12 lg:py-6"
    aria-labelledby="judul-ketentuan"
  >
    <SectionPhoto
      src="/foto/hangar-pesawat.jpg"
      tone="permukaan"
    />
    <div :class="wrap">
      <div :class="sectionTop">
        <h2
          id="judul-ketentuan"
          v-reveal="1"
          :class="sectionHead"
        >
          Ketentuan selama PKL
        </h2>
        <p
          v-reveal="2"
          :class="sectionIntro"
        >
          Ringkasan aturan yang berlaku untuk semua peserta.
        </p>
      </div>
      <div
        v-reveal="3"
        class="mt-6 grid gap-4 lg:mt-10 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start lg:gap-8"
      >
        <div class="rounded-lg border border-garis bg-dasar p-5 md:p-6 lg:p-8">
          <h3 class="text-lg font-semibold lg:text-2xl">
            Periode dan waktu kerja
          </h3>
          <p class="mt-1 text-base text-teks-lembut lg:mt-2 lg:text-lg">
            {{ periodRule }} {{ shiftRule }}
          </p>
          <div class="mt-4 overflow-x-auto rounded-md border border-garis bg-permukaan lg:mt-6">
            <!-- Di HP tiga kolom terlalu sempit untuk jam shift, jadi tiap hari menjadi blok berlabel. -->
            <table class="w-full text-left text-[0.9375rem] max-md:block lg:text-base">
              <thead class="bg-permukaan-2 text-sm text-teks-lembut max-md:sr-only lg:text-base">
                <tr>
                  <th
                    scope="col"
                    class="px-3 py-2.5 font-medium xl:whitespace-nowrap lg:px-4 lg:py-3"
                  >
                    Hari
                  </th>
                  <th
                    scope="col"
                    class="px-3 py-2.5 font-medium xl:whitespace-nowrap lg:px-4 lg:py-3"
                  >
                    Jam kerja
                  </th>
                  <th
                    scope="col"
                    class="px-3 py-2.5 font-medium xl:whitespace-nowrap lg:px-4 lg:py-3"
                  >
                    Perempuan
                  </th>
                  <th
                    scope="col"
                    class="px-3 py-2.5 font-medium xl:whitespace-nowrap lg:px-4 lg:py-3"
                  >
                    Laki-laki
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-garis max-md:block">
                <tr
                  v-for="row in workHours"
                  :key="row.day"
                  class="max-md:grid max-md:grid-cols-[6rem_minmax(0,1fr)] max-md:gap-x-3 max-md:gap-y-1 max-md:px-3 max-md:py-3"
                >
                  <td class="px-3 py-2.5 max-md:col-span-2 max-md:p-0 max-md:font-semibold xl:whitespace-nowrap lg:px-4 lg:py-3">
                    {{ row.day }}
                  </td>
                  <td
                    data-label="Jam kerja"
                    :class="workCell"
                  >
                    {{ row.hours }}
                  </td>
                  <td
                    data-label="Perempuan"
                    :class="[workCell, row.nonShift ? '' : 'max-md:hidden']"
                  >
                    <span class="whitespace-nowrap">{{ row.nonShift ?? '-' }}</span>
                  </td>
                  <!-- Dua jam shift ditulis bertumpuk supaya empat kolom tetap muat tanpa digulir di laptop. -->
                  <td
                    data-label="Laki-laki"
                    :class="[workCell, row.shift.length ? '' : 'max-md:hidden']"
                  >
                    <!-- Satu pembungkus, supaya di HP kedua jam tetap di kolom isi grid berlabel. -->
                    <span>
                      <span
                        v-for="(s, i) in row.shift"
                        :key="s"
                        class="block whitespace-nowrap"
                      >{{ i ? `atau ${s}` : s }}</span>
                      <template v-if="!row.shift.length">-</template>
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="mt-4 text-base text-teks-lembut lg:mt-6 lg:text-lg">
            Absensi, izin sakit, izin kegiatan sekolah, terlambat, dan pulang lebih awal diajukan lewat aplikasi DBIS beserta buktinya.
          </p>
        </div>
        <div class="grid gap-4 lg:gap-6">
          <div class="rounded-lg border border-garis bg-dasar p-5 md:p-6 lg:p-8">
            <h3 class="text-lg font-semibold lg:text-2xl">
              Dokumen yang disiapkan
            </h3>
            <ul class="mt-3 grid gap-2 lg:mt-5 lg:gap-3 lg:text-lg">
              <li
                v-for="d in documents"
                :key="d.name"
                class="flex items-baseline gap-2.5"
              >
                <span
                  class="rounded-sm px-1.5 py-px text-xs font-medium lg:text-sm"
                  :class="d.required ? 'bg-info-latar text-info' : 'bg-permukaan-2 text-teks-lembut'"
                >{{ d.required ? 'Wajib' : 'Jika ada' }}</span>
                <span>{{ d.name }}<span
                  v-if="d.note"
                  class="text-teks-lembut"
                >, {{ d.note }}</span></span>
              </li>
            </ul>
            <p class="mt-3 text-base text-teks-lembut lg:mt-5 lg:text-lg">
              Diunggah setelah diterima, lewat tautan data diri di email.
            </p>
          </div>
          <div class="rounded-lg border border-garis bg-dasar p-5 md:p-6 lg:p-8">
            <h3 class="text-lg font-semibold lg:text-2xl">
              Rekening
            </h3>
            <p class="mt-1 text-base text-teks-lembut lg:mt-2 lg:text-lg">
              Rekening bank atas nama sendiri atau orang tua. Dompet digital (e-wallet) tidak diterima. Peserta di bawah 18 tahun menyertakan nomor HP dan persetujuan orang tua atau wali.
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section
    id="tanya"
    class="relative isolate flex snap-start flex-col justify-center md:min-h-dvh py-10 md:py-12 lg:py-6"
    aria-labelledby="judul-tanya"
  >
    <SectionPhoto
      src="/foto/demo-mesin.jpg"
      tone="dasar"
    />
    <div :class="wrap">
      <h2
        id="judul-tanya"
        v-reveal="1"
        :class="sectionHead"
      >
        Tanya jawab
      </h2>
      <div
        v-reveal="3"
        class="mt-6 grid max-w-3xl gap-2 lg:mt-10 lg:max-w-4xl lg:gap-3"
      >
        <details
          v-for="f in faqs"
          :key="f.q"
          class="group rounded-lg border border-garis bg-permukaan"
        >
          <summary class="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 font-medium lg:px-7 lg:py-5 lg:text-lg [&::-webkit-details-marker]:hidden">
            {{ f.q }}
            <AppIcon
              :icon="ChevronDown"
              class="shrink-0 text-teks-lembut transition-transform duration-150 group-open:rotate-180"
            />
          </summary>
          <p class="max-w-prose px-5 pb-4 text-base text-teks-lembut lg:px-7 lg:pb-6 lg:text-lg">
            {{ f.a }}
          </p>
        </details>
      </div>
    </div>
  </section>
</template>
