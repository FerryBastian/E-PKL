<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { menuGroupsFor } from '../lib/navigation';
import { useAuthStore } from '../stores/auth';
import { useCompanyStore } from '../stores/company';
import AppIcon from './AppIcon';
import BrandLogo from './BrandLogo.vue';

defineEmits(['navigate']);
const auth = useAuthStore();
const company = useCompanyStore();
const route = useRoute();
const groups = computed(() => menuGroupsFor(auth.user?.role));
// Halaman detail (mis. /sekolah/12) menandai menu induknya lewat meta.menu.
const isActive = (item) => (route.meta.menu ?? route.name) === item.to.name;
</script>

<template>
  <div class="on-nav flex h-full flex-col bg-nav text-nav-teks">
    <div class="flex h-14 shrink-0 flex-col justify-center gap-1 px-6">
      <BrandLogo height-class="h-5" />
      <span class="truncate text-xs leading-none text-nav-lembut">{{ company.profile.name }}</span>
    </div>
    <nav
      aria-label="Menu utama"
      class="flex-1 overflow-y-auto px-3 py-2"
    >
      <div
        v-for="group in groups"
        :key="group.label ?? 'utama'"
        class="mb-2"
      >
        <p
          v-if="group.label"
          class="px-3 pb-1 pt-3 text-xs font-medium text-nav-lembut"
        >
          {{ group.label }}
        </p>
        <ul class="flex flex-col gap-1">
          <li
            v-for="item in group.items"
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
      </div>
    </nav>
  </div>
</template>
