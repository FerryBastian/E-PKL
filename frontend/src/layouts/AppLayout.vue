<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import Close from '@carbon/icons/es/close/20';
import Menu from '@carbon/icons/es/menu/20';
import AppIcon from '../components/AppIcon';
import BackButton from '../components/BackButton.vue';
import ChatAlert from '../components/ChatAlert.vue';
import MobileTabBar from '../components/MobileTabBar.vue';
import NotificationBell from '../components/NotificationBell.vue';
import CompanySwitcher from '../components/CompanySwitcher.vue';
import InlineAlert from '../components/InlineAlert.vue';
import RoleSwitcher from '../components/RoleSwitcher.vue';
import SidebarNav from '../components/SidebarNav.vue';
import ThemeToggle from '../components/ThemeToggle.vue';
import UserMenu from '../components/UserMenu.vue';
import { arrivedFromPage, backOverride, showsBack } from '../lib/back-navigation';
import { badgeText, useMenuBadges } from '../lib/menu-badges';
import { hasMoreMenu, isMenuActive, menuFor, menuLink, tabsFor } from '../lib/navigation';
import { usePageEntrance } from '../lib/page-entrance';
import { useChatNotifications } from '../lib/use-chat-notifications';
import { usePolling } from '../lib/use-polling';
import { useAuthStore } from '../stores/auth';
import { useSidebarStore } from '../stores/sidebar';
import { useTaskCountsStore } from '../stores/task-counts';

const route = useRoute();
const auth = useAuthStore();
const sidebar = useSidebarStore();
const taskCounts = useTaskCountsStore();
const { badgeOf, sumOf } = useMenuBadges();
useChatNotifications();
// Penanda tugas tertunda di menu (2026-11-19): dimuat ulang seperti lonceng, dan dikosongkan saat akun berganti supaya
// angka akun sebelumnya tidak tertinggal.
usePolling(taskCounts.refresh);
watch(() => auth.user?.id, () => {
  taskCounts.reset();
  taskCounts.refresh();
});
// Tombol Menu (768–1023px) membuka laci berisi semua menu, jadi angkanya gabungan semua penanda.
const allBadges = computed(() => sumOf(menuFor(auth.user?.role, auth.user)));
// `titleFor` menggantikan judul untuk peran tertentu (mis. lowongan untuk mahasiswa bukan bagian Pengajuan PKL instansi).
const title = computed(() => route.meta.titleFor?.[auth.user?.role] || route.meta.title || 'DIIP');
const showBack = computed(() => Boolean(backOverride.value) || showsBack(route, auth.user?.role, arrivedFromPage.value));
// Mulai 1024px daftar dan chat tampil berdampingan, jadi chat yang dibuka dari daftarnya tidak perlu kembali ke mana pun.
const backOnNarrowOnly = computed(() => route.name === 'pesan-instansi-detail' && !arrivedFromPage.value);
// Di layar sempit tombol Kembali dan pengalih peran menyisakan terlalu sedikit lebar untuk judul, jadi kata Menu mengalah.
const crowded = computed(() => showBack.value || Boolean(auth.user?.roleSwitch));

// Kunci memakai rute teratas: detail yang terbuka sebagai modal di atas daftarnya (DetailOutlet) bukan halaman baru.
const main = ref(null);
usePageEntrance(main, () => `${route.matched[0]?.path}|${auth.user?.id}`);

// Laci memakai <dialog> supaya fokus terkunci, Escape menutup, dan fokus kembali ke tombol Menu.
const drawer = ref(null);
const openDrawer = () => drawer.value?.showModal();
const closeDrawer = () => drawer.value?.close();
const onBackdropClick = (event) => {
  if (event.target === drawer.value) closeDrawer();
};
watch(() => route.fullPath, closeDrawer);

// Bilah bawah HP. Halaman di luar empat tujuannya menandai Menu, karena dari situlah halaman itu dibuka.
const tabs = computed(() => {
  const role = auth.user?.role;
  const tabMenus = tabsFor(role, auth.user);
  const items = tabMenus.map((tab) => ({
    key: tab.to.name,
    label: tab.label,
    icon: tab.icon,
    to: menuLink(tab),
    active: isMenuActive(tab, route),
    badge: badgeOf(tab).count,
    badgeLabel: badgeOf(tab).label,
  }));
  if (!hasMoreMenu(role, auth.user)) return items;
  // Tab Menu menghitung menu yang tidak punya tab sendiri, supaya tugas di dalam laci tetap terlihat dari bilah bawah.
  const hidden = sumOf(menuFor(role, auth.user).filter((item) => !tabMenus.some((tab) => tab.to.name === item.to.name)));
  return [...items, {
    key: 'menu', label: 'Menu', icon: Menu, active: !items.some((item) => item.active), onPress: openDrawer, badge: hidden.count, badgeLabel: hidden.label,
  }];
});
</script>

<template>
  <!-- --lebar-sidebar dipakai BaseDialog supaya modal berada di tengah area isi, tidak menimpa sidebar (mulai 1024px). -->
  <div
    class="min-h-dvh"
    :class="sidebar.collapsed ? 'lg:[--lebar-sidebar:4.5rem]' : 'lg:[--lebar-sidebar:16rem]'"
  >
    <aside
      class="fixed inset-y-0 left-0 z-30 hidden overflow-hidden transition-[width] duration-150 motion-reduce:transition-none lg:block"
      :class="sidebar.collapsed ? 'w-18' : 'w-64'"
    >
      <SidebarNav collapsible />
    </aside>

    <dialog
      ref="drawer"
      aria-label="Menu"
      class="epkl-drawer m-0 h-dvh max-h-none w-64 max-w-[85vw] bg-nav p-0 shadow-xl lg:hidden"
      @click="onBackdropClick"
    >
      <div class="relative h-full">
        <SidebarNav @navigate="closeDrawer" />
        <button
          type="button"
          class="on-nav absolute right-2 top-1.5 inline-flex size-11 items-center justify-center rounded-md text-nav-teks hover:bg-white/10"
          aria-label="Tutup menu"
          @click="closeDrawer"
        >
          <AppIcon :icon="Close" />
        </button>
      </div>
    </dialog>

    <div
      class="transition-[padding] duration-150 motion-reduce:transition-none"
      :class="sidebar.collapsed ? 'lg:pl-18' : 'lg:pl-64'"
    >
      <header class="sticky top-0 z-20 flex h-14 items-center gap-1 border-b border-garis bg-permukaan px-2 max-md:pl-4 sm:gap-2 md:px-4 lg:px-8">
        <button
          type="button"
          class="inline-flex h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-teks hover:bg-permukaan-2 max-md:hidden lg:hidden"
          @click="openDrawer"
        >
          <AppIcon :icon="Menu" />
          <span :class="{ 'max-sm:sr-only': crowded }">Menu</span>
          <span
            v-if="allBadges.count"
            class="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primer px-1 text-xs font-bold tabular-nums text-di-primer"
          >
            {{ badgeText(allBadges.count) }}<span class="sr-only">{{ ` ${allBadges.label}` }}</span>
          </span>
        </button>
        <BackButton
          v-if="showBack"
          compact
          :class="{ 'lg:hidden': backOnNarrowOnly }"
        />
        <!-- Bilah atas hanya berisi kontrol yang berfungsi (permintaan klien 2026-11-10); judul halaman ada di kepala isi. -->
        <div class="flex-1" />
        <!-- Pendaftar mandiri tidak menerima notifikasi aplikasi; kabar lamarannya lewat email. -->
        <NotificationBell
          v-if="auth.user?.role !== 'mahasiswa'"
          :key="auth.user?.id"
        />
        <ChatAlert />
        <CompanySwitcher />
        <RoleSwitcher
          v-if="auth.user?.roleSwitch"
          :key="auth.user.roleSwitch.actor.id"
        />
        <ThemeToggle />
        <UserMenu />
      </header>
      <main
        ref="main"
        class="px-4 pt-5 pb-[calc(1.5rem+var(--bilah-bawah))] md:px-6 lg:px-8"
      >
        <!-- Saklar MESSAGING_PAUSED (2026-11-18): admin dan HRD perlu tahu bahwa kalimat "dikirim ke email" di aplikasi
             sedang tidak benar-benar terkirim. -->
        <InlineAlert
          v-if="auth.user?.pengirimanDimatikan"
          tone="warn"
          title="Pengiriman email dan WhatsApp sedang dimatikan"
          class="mb-4"
        >
          Pesan dari sistem tetap dicatat di
          <RouterLink
            :to="{ name: 'pesan-keluar', query: { status: 'ditahan' } }"
            class="font-medium underline underline-offset-2"
          >Pesan keluar</RouterLink>
          dengan status Ditahan, tetapi tidak dikirim ke siapa pun.
        </InlineAlert>
        <!-- Judul halaman di baris sendiri, tanpa tombol atau navigasi (keputusan klien 2026-11-10). Aksi halaman ada di
             ujung kanan toolbar daftar (PageIntro), seperti toolbar tabel IBM Carbon. Halaman dengan sambutan sendiri
             (Beranda, meta.hideTitle) menyimpan judulnya hanya untuk pembaca layar. -->
        <h1
          class="mb-4 text-2xl font-bold leading-tight wrap-anywhere"
          :class="{ 'sr-only': route.meta.hideTitle }"
        >
          {{ title }}
        </h1>
        <slot />
      </main>
    </div>

    <MobileTabBar
      v-if="!route.meta.noTabBar"
      :items="tabs"
      label="Menu utama"
    />
  </div>
</template>

<style>
.epkl-drawer[open] {
  animation: epkl-slide 200ms ease-out;
}
@keyframes epkl-slide {
  from { transform: translateX(-100%); }
  to { transform: translateX(0); }
}
</style>
