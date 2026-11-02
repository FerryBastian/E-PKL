<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import Close from '@carbon/icons/es/close/20';
import Menu from '@carbon/icons/es/menu/20';
import AppIcon from '../components/AppIcon';
import BackButton from '../components/BackButton.vue';
import OutboxAlert from '../components/OutboxAlert.vue';
import RoleSwitcher from '../components/RoleSwitcher.vue';
import SidebarNav from '../components/SidebarNav.vue';
import UserMenu from '../components/UserMenu.vue';
import { useAuthStore } from '../stores/auth';

const route = useRoute();
const auth = useAuthStore();
const title = computed(() => route.meta.title || 'E-PKL');
// Beranda tiap peran adalah titik awal, jadi tidak diberi tombol Kembali.
const showBack = computed(() => !['beranda', 'pengajuan-saya'].includes(route.name));

// Laci memakai <dialog> supaya fokus terkunci, Escape menutup, dan fokus kembali ke tombol Menu.
const drawer = ref(null);
const openDrawer = () => drawer.value?.showModal();
const closeDrawer = () => drawer.value?.close();
const onBackdropClick = (event) => {
  if (event.target === drawer.value) closeDrawer();
};
watch(() => route.fullPath, closeDrawer);
</script>

<template>
  <div class="min-h-dvh">
    <aside class="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
      <SidebarNav />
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

    <div class="lg:pl-64">
      <header class="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-garis bg-permukaan px-2 md:px-4 lg:px-8">
        <button
          type="button"
          class="inline-flex h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-teks hover:bg-permukaan-2 lg:hidden"
          @click="openDrawer"
        >
          <AppIcon :icon="Menu" />
          Menu
        </button>
        <BackButton
          v-if="showBack"
          compact
        />
        <!-- Di HP bilah atas memuat Menu, Kembali, dan beberapa ikon, jadi judul boleh dua baris alih-alih terpotong. -->
        <h1 class="min-w-0 flex-1 text-lg font-semibold leading-tight max-md:line-clamp-2 md:truncate md:text-2xl">
          {{ title }}
        </h1>
        <OutboxAlert v-if="auth.hasRole('admin', 'hrd')" />
        <RoleSwitcher
          v-if="auth.user?.roleSwitch"
          :key="auth.user.roleSwitch.actor.id"
        />
        <UserMenu />
      </header>
      <main class="px-4 py-6 md:px-6 lg:px-8">
        <slot />
      </main>
    </div>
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
