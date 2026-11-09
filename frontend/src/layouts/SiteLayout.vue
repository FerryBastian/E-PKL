<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import Catalog from '@carbon/icons/es/catalog/20';
import Flow from '@carbon/icons/es/flow/20';
import Help from '@carbon/icons/es/help/20';
import Home from '@carbon/icons/es/home/20';
import Laptop from '@carbon/icons/es/laptop/20';
import Login from '@carbon/icons/es/login/20';
import Moon from '@carbon/icons/es/moon/20';
import Sun from '@carbon/icons/es/sun/20';
import AppIcon from '../components/AppIcon';
import BrandLogo from '../components/BrandLogo.vue';
import MobileTabBar from '../components/MobileTabBar.vue';
import { useAuthStore } from '../stores/auth';
import { useCompanyStore } from '../stores/company';
import { themeOptions, useThemeStore } from '../stores/theme';

// Kerangka beranda publik dan detail lowongan: kepala dan kaki berlatar nav, isi halaman selebar penuh.
const route = useRoute();
const auth = useAuthStore();
const company = useCompanyStore();
const theme = useThemeStore();

const sections = [
  { hash: '#jalur', label: 'Siapa mendaftar' },
  { hash: '#lowongan', label: 'Lowongan' },
  { hash: '#divisi', label: 'Divisi' },
  { hash: '#alur', label: 'Alur pendaftaran' },
  { hash: '#ketentuan', label: 'Ketentuan' },
  { hash: '#tanya', label: 'Tanya jawab' },
];
// Portal per perusahaan (docs/multi-perusahaan.md): bagian beranda, Lowongan, dan identitas hanya ada di halaman perusahaan
// (/dtech, /bmi). Di halaman pilih perusahaan (/) kepala hanya berisi merek, tema, dan Masuk.
const onCompany = computed(() => Boolean(route.params.perusahaan));
const visibleSections = computed(() => (onCompany.value ? sections : []));
const homeLink = computed(() => (onCompany.value ? { name: 'beranda-perusahaan' } : { name: 'beranda-publik' }));
const sectionLink = (hash) => ({ name: 'beranda-perusahaan', hash });

// Tombol tema berupa ikon (matahari, bulan, laptop untuk ikuti sistem); labelnya ada di aria-label dan tooltip.
const themeIcons = { light: Sun, dark: Moon, system: Laptop };
const themeOrder = themeOptions.map((o) => o.value);
const nextTheme = computed(() => themeOrder[(themeOrder.indexOf(theme.preference) + 1) % themeOrder.length]);
const labelOf = (value) => themeOptions.find((o) => o.value === value)?.label ?? 'Ikuti sistem';
const themeTitle = computed(() => `Tema: ${labelOf(theme.preference)}. Ganti ke ${labelOf(nextTheme.value)}`);
const cycleTheme = () => theme.set(nextTheme.value);

const menuOpen = ref(false);
const menuButton = ref(null);
watch(() => route.fullPath, () => { menuOpen.value = false; });
const onKeydown = (event) => {
  if (event.key === 'Escape' && menuOpen.value) {
    menuOpen.value = false;
    menuButton.value?.focus();
  }
};

// Header bersembunyi saat digulir ke bawah dan kembali saat digulir ke atas. Tetap tampil di dekat puncak halaman,
// saat menu HP terbuka, atau saat fokus keyboard berada di dalam header.
const header = ref(null);
const headerHidden = ref(false);
let lastY = 0;
let ticking = false;
// Penempelan section bisa menarik halaman kembali setelah gulir naik yang kecil; arah roda mouse yang menentukan,
// dan sesaat setelah gulir naik gerakan ke bawah akibat penempelan tidak menyembunyikan header.
let keepShownUntil = 0;
function onWheel(event) {
  if (event.deltaY < -2) {
    headerHidden.value = false;
    keepShownUntil = Date.now() + 700;
  }
}
function updateHeader() {
  ticking = false;
  const y = window.scrollY;
  const focused = header.value?.contains(document.activeElement);
  if (y < 80 || menuOpen.value || focused) headerHidden.value = false;
  else if (y > lastY + 6 && Date.now() > keepShownUntil) headerHidden.value = true;
  else if (y < lastY - 6) headerHidden.value = false;
  lastY = y;
}
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(updateHeader);
}

// Menandai section beranda yang sedang berada di tengah layar.
const activeHash = ref('');
let observer = null;
async function watchSections() {
  observer?.disconnect();
  activeHash.value = '';
  if (route.name !== 'beranda-perusahaan') return;
  await nextTick();
  observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const hash = `#${entry.target.id}`;
      if (entry.isIntersecting) activeHash.value = hash;
      // Kembali ke hero yang tidak punya tautan: tanda aktif dilepas.
      else if (activeHash.value === hash) activeHash.value = '';
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  for (const s of sections) {
    const el = document.querySelector(s.hash);
    if (el) observer.observe(el);
  }
}
watch(() => route.name, watchSections);

// Bilah bawah HP. Tautan bagian menyala mengikuti bagian yang sedang terbaca; bagian lain tetap menandai Beranda.
const onHome = computed(() => route.name === 'beranda-perusahaan');
const tabs = computed(() => {
  const sectionTab = (key, label, icon, hash) => ({ key, label, icon, to: sectionLink(hash), active: onHome.value && activeHash.value === hash });
  const onQuotas = route.name === 'kuota' || activeHash.value === '#lowongan';
  const signedIn = auth.isAuthenticated;
  const account = { key: 'masuk', label: signedIn ? 'E-PKL' : 'Masuk', icon: Login, to: { name: signedIn ? 'beranda' : 'masuk' } };
  if (!onCompany.value) return [{ key: 'beranda', label: 'Beranda', icon: Home, to: { name: 'beranda-publik' }, active: true }, account];
  return [
    {
      key: 'beranda',
      label: 'Beranda',
      icon: Home,
      to: { name: 'beranda-perusahaan' },
      active: onHome.value && !['#lowongan', '#alur', '#tanya'].includes(activeHash.value),
      // Di beranda tautan ini tidak berpindah halaman, jadi menekannya kembali ke puncak.
      onPress: () => { if (onHome.value) window.scrollTo({ top: 0, behavior: 'smooth' }); },
    },
    { key: 'lowongan', label: 'Lowongan', icon: Catalog, to: { name: 'kuota' }, active: onQuotas },
    sectionTab('alur', 'Alur', Flow, '#alur'),
    sectionTab('tanya', 'Tanya', Help, '#tanya'),
    account,
  ];
});

onMounted(() => {
  document.addEventListener('keydown', onKeydown);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('wheel', onWheel, { passive: true });
  watchSections();
});
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown);
  window.removeEventListener('scroll', onScroll);
  window.removeEventListener('wheel', onWheel);
  observer?.disconnect();
});

const navButton = 'inline-flex h-11 items-center justify-center rounded-full px-5 text-sm font-semibold transition-colors duration-150';
const ghost = `${navButton} border border-nav-lembut text-nav-teks hover:bg-white/10`;
const light = `${navButton} bg-primer text-di-primer hover:bg-primer-hover`;
const themeButton = 'inline-flex size-11 shrink-0 items-center justify-center rounded-md text-nav-teks hover:bg-white/10';
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-dasar">
    <a
      href="#isi"
      class="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-md focus:bg-permukaan focus:px-4 focus:py-3 focus:text-tautan"
    >Langsung ke isi halaman</a>

    <header
      ref="header"
      class="on-nav sticky top-0 z-40 border-b border-nav-panel bg-nav text-nav-teks transition-transform duration-200 motion-reduce:transition-none"
      :class="headerHidden ? '-translate-y-full' : 'translate-y-0'"
      @focusin="headerHidden = false"
    >
      <div class="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 md:px-6 lg:px-8">
        <RouterLink
          :to="homeLink"
          class="mr-auto flex flex-col gap-1 leading-tight"
          :aria-label="company.profile.name ? `E-PKL ${company.profile.name}, ke beranda` : 'E-PKL, ke beranda'"
        >
          <BrandLogo height-class="h-6" />
          <span
            v-if="company.profile.name"
            class="text-xs text-nav-lembut"
          >{{ company.profile.name }}</span>
        </RouterLink>
        <nav
          aria-label="Bagian halaman"
          class="hidden gap-1 lg:flex"
        >
          <RouterLink
            v-for="s in visibleSections"
            :key="s.hash"
            :to="sectionLink(s.hash)"
            class="relative inline-flex h-11 items-center rounded-md px-3 text-sm font-medium transition-colors duration-150 hover:bg-white/10"
            :class="activeHash === s.hash ? 'text-white after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:rounded-full after:bg-aksen-nav' : ''"
            :aria-current="activeHash === s.hash ? 'location' : undefined"
          >
            {{ s.label }}
          </RouterLink>
        </nav>
        <button
          type="button"
          :class="themeButton"
          :aria-label="themeTitle"
          :title="themeTitle"
          @click="cycleTheme"
        >
          <AppIcon :icon="themeIcons[theme.preference] ?? Laptop" />
        </button>
        <div class="hidden items-center gap-2 lg:flex">
          <RouterLink
            v-if="auth.isAuthenticated"
            :to="{ name: 'beranda' }"
            :class="light"
          >
            Buka E-PKL
          </RouterLink>
          <RouterLink
            v-else
            :to="{ name: 'masuk' }"
            :class="light"
          >
            Masuk
          </RouterLink>
        </div>
        <button
          ref="menuButton"
          type="button"
          :class="[ghost, 'lg:hidden']"
          :aria-expanded="menuOpen ? 'true' : 'false'"
          aria-controls="menu-situs"
          @click="menuOpen = !menuOpen"
        >
          Menu
        </button>
      </div>
      <div
        v-show="menuOpen"
        id="menu-situs"
        class="border-t border-nav-panel px-4 pb-4 pt-2 lg:hidden"
      >
        <RouterLink
          v-for="s in visibleSections"
          :key="s.hash"
          :to="sectionLink(s.hash)"
          class="flex h-11 items-center font-medium"
          @click="menuOpen = false"
        >
          {{ s.label }}
        </RouterLink>
        <div class="mt-2 grid grid-cols-2 gap-2">
          <RouterLink
            v-if="auth.isAuthenticated"
            :to="{ name: 'beranda' }"
            :class="[light, 'col-span-2']"
          >
            Buka E-PKL
          </RouterLink>
          <RouterLink
            v-else
            :to="{ name: 'masuk' }"
            :class="[light, 'col-span-2']"
          >
            Masuk
          </RouterLink>
        </div>
      </div>
    </header>

    <main
      id="isi"
      class="flex-1"
    >
      <slot />
    </main>

    <footer class="on-nav bg-nav text-nav-teks">
      <div class="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-4 py-10 pb-[calc(2.5rem+var(--bilah-bawah))] md:grid-cols-[1.4fr_1fr_1fr] md:px-6 lg:px-8">
        <div class="max-md:col-span-2">
          <BrandLogo
            tagline
            height-class="h-9"
          />
          <p class="mt-5 max-w-sm text-sm text-nav-lembut">
            Sistem pendaftaran dan administrasi Praktik Kerja Lapangan. Pendaftaran dilakukan oleh sekolah atau kampus untuk siswa SMK dan mahasiswanya.
          </p>
          <p
            v-if="company.profile.name"
            class="mt-6 font-semibold text-white"
          >
            {{ company.profile.name }}
          </p>
          <a
            v-if="company.profile.address"
            :href="company.profile.mapsUrl || undefined"
            target="_blank"
            rel="noopener"
            class="mt-1 inline-flex min-h-11 max-w-sm items-center text-sm text-nav-lembut underline-offset-2 hover:underline"
          >{{ company.profile.address }}</a>
        </div>
        <nav
          v-if="visibleSections.length"
          aria-label="Halaman ini"
        >
          <p class="mb-2 text-sm font-semibold text-white">
            Informasi
          </p>
          <ul class="grid gap-1 text-sm">
            <li
              v-for="s in visibleSections.slice(0, 4)"
              :key="s.hash"
            >
              <RouterLink
                :to="sectionLink(s.hash)"
                class="inline-flex min-h-11 items-center underline-offset-2 hover:underline md:min-h-8"
              >
                {{ s.label }}
              </RouterLink>
            </li>
          </ul>
        </nav>
        <nav aria-label="Akun">
          <p class="mb-2 text-sm font-semibold text-white">
            Akun
          </p>
          <ul class="grid gap-1 text-sm">
            <li>
              <RouterLink
                :to="{ name: 'masuk' }"
                class="inline-flex min-h-11 items-center underline-offset-2 hover:underline md:min-h-8"
              >
                Masuk
              </RouterLink>
            </li>
            <li>
              <RouterLink
                :to="{ name: 'lupa-kata-sandi' }"
                class="inline-flex min-h-11 items-center underline-offset-2 hover:underline md:min-h-8"
              >
                Lupa kata sandi
              </RouterLink>
            </li>
          </ul>
        </nav>
      </div>
    </footer>

    <MobileTabBar
      v-if="!route.meta.noTabBar"
      :items="tabs"
      label="Menu utama"
    />
  </div>
</template>
