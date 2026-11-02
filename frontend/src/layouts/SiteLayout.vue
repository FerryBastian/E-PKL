<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import BrandLogo from '../components/BrandLogo.vue';
import { useAuthStore } from '../stores/auth';
import { useCompanyStore } from '../stores/company';
import { themeOptions, useThemeStore } from '../stores/theme';

// Kerangka beranda publik dan detail lowongan: kepala dan kaki berlatar nav, isi halaman selebar penuh.
const route = useRoute();
const auth = useAuthStore();
const company = useCompanyStore();
const theme = useThemeStore();

const sections = [
  { hash: '#lowongan', label: 'Lowongan' },
  { hash: '#divisi', label: 'Divisi' },
  { hash: '#alur', label: 'Alur pendaftaran' },
  { hash: '#ketentuan', label: 'Ketentuan' },
  { hash: '#tanya', label: 'Tanya jawab' },
];
const sectionLink = (hash) => ({ name: 'beranda-publik', hash });

const themeLabel = computed(() => themeOptions.find((o) => o.value === theme.preference)?.label ?? 'Ikuti sistem');
function cycleTheme() {
  const order = themeOptions.map((o) => o.value);
  theme.set(order[(order.indexOf(theme.preference) + 1) % order.length]);
}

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
  if (route.name !== 'beranda-publik') return;
  await nextTick();
  observer = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) activeHash.value = `#${entry.target.id}`;
  }, { rootMargin: '-45% 0px -50% 0px' });
  for (const s of sections) {
    const el = document.querySelector(s.hash);
    if (el) observer.observe(el);
  }
}
watch(() => route.name, watchSections);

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

const navButton = 'inline-flex h-11 items-center justify-center rounded-md px-4 text-sm font-medium transition-colors duration-150';
const ghost = `${navButton} border border-nav-lembut text-nav-teks hover:bg-white/10`;
const light = `${navButton} bg-nav-teks text-nav hover:bg-white`;
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-dasar">
    <a
      href="#isi"
      class="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-md focus:bg-permukaan focus:px-4 focus:py-3 focus:text-primer"
    >Langsung ke isi halaman</a>

    <header
      ref="header"
      class="on-nav sticky top-0 z-40 border-b border-nav-panel bg-nav text-nav-teks transition-transform duration-200 motion-reduce:transition-none"
      :class="headerHidden ? '-translate-y-full' : 'translate-y-0'"
      @focusin="headerHidden = false"
    >
      <div class="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 md:px-6 lg:px-8">
        <RouterLink
          :to="{ name: 'beranda-publik' }"
          class="mr-auto flex flex-col gap-1 leading-tight"
          :aria-label="`E-PKL ${company.profile.name}, ke beranda`"
        >
          <BrandLogo height-class="h-6" />
          <span class="text-xs text-nav-lembut">{{ company.profile.name }}</span>
        </RouterLink>
        <nav
          aria-label="Bagian halaman"
          class="hidden gap-1 lg:flex"
        >
          <RouterLink
            v-for="s in sections"
            :key="s.hash"
            :to="sectionLink(s.hash)"
            class="relative inline-flex h-11 items-center rounded-md px-3 text-sm font-medium transition-colors duration-150 hover:bg-white/10"
            :class="activeHash === s.hash ? 'text-white after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:rounded-full after:bg-aksen-nav' : ''"
            :aria-current="activeHash === s.hash ? 'location' : undefined"
          >
            {{ s.label }}
          </RouterLink>
        </nav>
        <div class="hidden items-center gap-2 lg:flex">
          <button
            type="button"
            :class="ghost"
            @click="cycleTheme"
          >
            Tema: {{ themeLabel }}
          </button>
          <RouterLink
            v-if="auth.isAuthenticated"
            :to="{ name: 'beranda' }"
            :class="light"
          >
            Buka E-PKL
          </RouterLink>
          <template v-else>
            <RouterLink
              :to="{ name: 'daftar-sekolah' }"
              :class="ghost"
            >
              Daftar akun sekolah
            </RouterLink>
            <RouterLink
              :to="{ name: 'masuk' }"
              :class="light"
            >
              Masuk
            </RouterLink>
          </template>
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
          v-for="s in sections"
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
          <template v-else>
            <RouterLink
              :to="{ name: 'daftar-sekolah' }"
              :class="ghost"
            >
              Daftar akun sekolah
            </RouterLink>
            <RouterLink
              :to="{ name: 'masuk' }"
              :class="light"
            >
              Masuk
            </RouterLink>
          </template>
          <button
            type="button"
            :class="[ghost, 'col-span-2']"
            @click="cycleTheme"
          >
            Tema: {{ themeLabel }}
          </button>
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
      <div class="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-[1.4fr_1fr_1fr] md:px-6 lg:px-8">
        <div>
          <BrandLogo
            tagline
            height-class="h-9"
          />
          <p class="mt-5 max-w-sm text-sm text-nav-lembut">
            Sistem pendaftaran dan administrasi Praktik Kerja Lapangan untuk siswa SMK dan mahasiswa dari sekolah atau kampus mitra.
          </p>
          <p class="mt-6 font-semibold text-white">
            {{ company.profile.name }}
          </p>
          <a
            v-if="company.profile.address"
            :href="company.profile.mapsUrl || undefined"
            target="_blank"
            rel="noopener"
            class="mt-1 inline-flex max-w-sm text-sm text-nav-lembut underline-offset-2 hover:underline"
          >{{ company.profile.address }}</a>
        </div>
        <nav aria-label="Halaman ini">
          <p class="mb-2 text-sm font-semibold text-white">
            Informasi
          </p>
          <ul class="grid gap-1 text-sm">
            <li
              v-for="s in sections.slice(0, 4)"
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
                :to="{ name: 'daftar-sekolah' }"
                class="inline-flex min-h-11 items-center underline-offset-2 hover:underline md:min-h-8"
              >
                Daftar akun sekolah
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
  </div>
</template>
