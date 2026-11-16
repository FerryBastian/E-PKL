<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import Catalog from '@carbon/icons/es/catalog/20';
import Email from '@carbon/icons/es/email/16';
import Flow from '@carbon/icons/es/flow/20';
import Help from '@carbon/icons/es/help/20';
import Home from '@carbon/icons/es/home/20';
import Login from '@carbon/icons/es/login/20';
import Phone from '@carbon/icons/es/phone/16';
import { getHrdContacts } from '../api/public';
import AppIcon from '../components/AppIcon';
import BrandLogo from '../components/BrandLogo.vue';
import MobileTabBar from '../components/MobileTabBar.vue';
import ThemeToggle from '../components/ThemeToggle.vue';
import { useAuthStore } from '../stores/auth';

// Kerangka beranda publik dan detail lowongan: kepala dan kaki berlatar nav, isi halaman selebar penuh.
const route = useRoute();
const auth = useAuthStore();

const sections = [
  { hash: '#jalur', label: 'Siapa mendaftar' },
  { hash: '#lowongan', label: 'Program PKL' },
  // Bagian Divisi tidak tampil di bawah 768px, jadi tautannya juga disembunyikan di sana.
  { hash: '#divisi', label: 'Divisi', hideOnPhone: true },
  { hash: '#alur', label: 'Alur pendaftaran' },
  { hash: '#ketentuan', label: 'Ketentuan' },
  { hash: '#tanya', label: 'Tanya jawab' },
];
const sectionLink = (hash) => ({ name: 'beranda-publik', hash });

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
const onHome = computed(() => route.name === 'beranda-publik');
const tabs = computed(() => {
  const sectionTab = (key, label, icon, hash) => ({ key, label, icon, to: sectionLink(hash), active: onHome.value && activeHash.value === hash });
  const onQuotas = route.name === 'kuota' || activeHash.value === '#lowongan';
  const signedIn = auth.isAuthenticated;
  const account = { key: 'masuk', label: signedIn ? 'DIIP' : 'Masuk', icon: Login, to: { name: signedIn ? 'beranda' : 'masuk' } };
  return [
    {
      key: 'beranda',
      label: 'Beranda',
      icon: Home,
      to: { name: 'beranda-publik' },
      active: onHome.value && !['#lowongan', '#alur', '#tanya'].includes(activeHash.value),
      // Di beranda tautan ini tidak berpindah halaman, jadi menekannya kembali ke puncak.
      onPress: () => { if (onHome.value) window.scrollTo({ top: 0, behavior: 'smooth' }); },
    },
    // Tab bawah selebar 72px di layar 360px: "Program PKL" terpotong, jadi cukup "Program" (menu atas tetap Program PKL).
    { key: 'lowongan', label: 'Program', icon: Catalog, to: { name: 'kuota' }, active: onQuotas },
    sectionTab('alur', 'Alur', Flow, '#alur'),
    sectionTab('tanya', 'Tanya', Help, '#tanya'),
    account,
  ];
});

// Kontak HRD di kaki halaman (2026-11-12). Beranda satu untuk semua perusahaan, jadi sejak 2026-11-16 setiap perusahaan
// tampil dengan kontak HRD-nya sendiri; perusahaan yang belum mengisi kontak tidak tampil. Gagal dimuat berarti kaki
// halaman tampil tanpa kontak.
const contacts = ref([]);
const telOf = (phone) => phone.replace(/[^\d+]/g, '');
async function loadContact() {
  try {
    contacts.value = await getHrdContacts();
  } catch {
    contacts.value = [];
  }
}

onMounted(() => {
  loadContact();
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
          :to="{ name: 'beranda-publik' }"
          class="mr-auto flex flex-col gap-1 leading-tight"
          aria-label="DIIP, ke beranda"
        >
          <BrandLogo
            tagline
            height-class="h-8"
          />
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
        <ThemeToggle tone="nav" />
        <div class="hidden items-center gap-2 lg:flex">
          <RouterLink
            v-if="auth.isAuthenticated"
            :to="{ name: 'beranda' }"
            :class="light"
          >
            Buka DIIP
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
          v-for="s in sections"
          :key="s.hash"
          :to="sectionLink(s.hash)"
          class="flex h-11 items-center font-medium"
          :class="s.hideOnPhone ? 'max-md:hidden' : ''"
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
            Buka DIIP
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

    <!-- Kaki halaman (2026-11-12): kontak HRD dan catatan biaya untuk semua lebar. Di HP daftar tautan disembunyikan
         karena sudah ada di bilah bawah dan menu, dan logo dibuat lebih kecil tanpa tagline. -->
    <footer class="on-nav bg-nav text-nav-teks">
      <div class="mx-auto grid max-w-6xl gap-6 px-4 py-8 pb-[calc(2rem+var(--bilah-bawah))] md:grid-cols-[1.3fr_1fr_1fr_1.3fr] md:gap-8 md:px-6 md:py-10 lg:px-8">
        <div>
          <BrandLogo
            tagline
            height-class="h-10"
            class="max-md:hidden"
          />
          <BrandLogo
            height-class="h-8"
            class="md:hidden"
          />
          <p class="mt-3 max-w-sm text-sm text-nav-lembut md:mt-5">
            Sistem pendaftaran dan administrasi Praktik Kerja Lapangan untuk siswa SMK/SMA dan mahasiswa.
          </p>
        </div>
        <nav
          aria-label="Halaman ini"
          class="max-md:hidden"
        >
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
                class="inline-flex min-h-8 items-center underline-offset-2 hover:underline"
              >
                {{ s.label }}
              </RouterLink>
            </li>
          </ul>
        </nav>
        <nav
          aria-label="Akun"
          class="max-md:hidden"
        >
          <p class="mb-2 text-sm font-semibold text-white">
            Akun
          </p>
          <ul class="grid gap-1 text-sm">
            <li>
              <RouterLink
                :to="{ name: 'masuk' }"
                class="inline-flex min-h-8 items-center underline-offset-2 hover:underline"
              >
                Masuk
              </RouterLink>
            </li>
            <li>
              <RouterLink
                :to="{ name: 'lupa-kata-sandi' }"
                class="inline-flex min-h-8 items-center underline-offset-2 hover:underline"
              >
                Lupa kata sandi
              </RouterLink>
            </li>
          </ul>
        </nav>
        <section
          v-if="contacts.length"
          aria-labelledby="judul-kontak-hrd"
        >
          <h2
            id="judul-kontak-hrd"
            class="mb-2 text-sm font-semibold text-white"
          >
            Hubungi HRD
          </h2>
          <ul class="grid gap-3 text-sm">
            <li
              v-for="contact in contacts"
              :key="contact.kode"
            >
              <h3
                class="text-sm font-medium text-nav-lembut"
                :title="contact.nama"
              >
                {{ contact.namaSingkat }}
              </h3>
              <ul class="grid gap-1">
                <li v-if="contact.email">
                  <a
                    :href="`mailto:${contact.email}`"
                    :aria-label="`Email HRD ${contact.namaSingkat}: ${contact.email}`"
                    class="inline-flex min-h-11 items-center gap-2.5 break-all underline-offset-2 hover:underline md:min-h-8"
                  >
                    <AppIcon
                      :icon="Email"
                      class="text-nav-lembut"
                    />{{ contact.email }}
                  </a>
                </li>
                <li v-if="contact.phone">
                  <a
                    :href="`tel:${telOf(contact.phone)}`"
                    :aria-label="`Telepon HRD ${contact.namaSingkat}: ${contact.phone}`"
                    class="inline-flex min-h-11 items-center gap-2.5 tabular-nums underline-offset-2 hover:underline md:min-h-8"
                  >
                    <AppIcon
                      :icon="Phone"
                      class="text-nav-lembut"
                    />{{ contact.phone }}
                  </a>
                </li>
              </ul>
            </li>
          </ul>
        </section>
        <p class="border-t border-nav-panel pt-4 text-sm text-nav-lembut md:col-span-4 md:pt-6">
          Pendaftaran PKL tidak dipungut biaya apa pun.
        </p>
      </div>
    </footer>

    <MobileTabBar
      v-if="!route.meta.noTabBar"
      :items="tabs"
      label="Menu utama"
    />
  </div>
</template>
