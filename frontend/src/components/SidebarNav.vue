<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { menuFor } from '../lib/navigation';
import { useAuthStore } from '../stores/auth';
import AppIcon from './AppIcon';

defineEmits(['navigate']);
const auth = useAuthStore();
const route = useRoute();
const items = computed(() => menuFor(auth.user?.role));
// Halaman detail (mis. /sekolah/12) menandai menu induknya lewat meta.menu.
const isActive = (item) => (route.meta.menu ?? route.name) === item.to.name;
</script>

<template>
  <div class="on-nav flex h-full flex-col bg-nav text-nav-teks">
    <div class="flex h-14 shrink-0 items-center px-6">
      <!-- Logo resmi belum ada; sementara nama aplikasi sebagai teks (DESIGN.md bagian 11). -->
      <span class="text-lg font-semibold tracking-normal">E-PKL</span>
    </div>
    <nav
      aria-label="Menu utama"
      class="flex-1 overflow-y-auto px-3 py-2"
    >
      <ul class="flex flex-col gap-1">
        <li
          v-for="item in items"
          :key="item.label"
        >
          <RouterLink
            :to="item.to"
            class="flex h-11 items-center gap-3 rounded-md border-l-[3px] px-3 text-sm transition-colors duration-150 hover:bg-white/10"
            :class="isActive(item) ? 'border-aksen-nav bg-white/10 font-medium' : 'border-transparent'"
            :aria-current="isActive(item) ? 'page' : undefined"
            @click="$emit('navigate')"
          >
            <AppIcon :icon="item.icon" />
            {{ item.label }}
          </RouterLink>
        </li>
      </ul>
    </nav>
  </div>
</template>
