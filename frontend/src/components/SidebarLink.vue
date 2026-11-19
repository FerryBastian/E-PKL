<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { isMenuActive, menuLink } from '../lib/navigation';
import { badgeText } from '../lib/menu-badges';
import AppIcon from './AppIcon';

// Satu baris menu, dipakai sidebar lebar dan panel grup di sidebar kecil. `badge` ({ count, label }) dari useMenuBadges:
// chat belum dibaca atau tugas tertunda.
const props = defineProps({
  item: { type: Object, required: true },
  badge: { type: Object, default: null },
});
const route = useRoute();
const active = computed(() => isMenuActive(props.item, route));
</script>

<template>
  <RouterLink
    :to="menuLink(item)"
    class="flex h-11 items-center gap-3 rounded-full px-4 text-sm font-medium transition-colors duration-150"
    :class="active ? 'bg-nav-aktif font-semibold text-di-nav-aktif' : 'hover:bg-white/10'"
    :aria-current="active ? 'page' : undefined"
  >
    <AppIcon
      :icon="item.icon"
      :class="active ? 'text-ikon-nav-aktif' : ''"
    />
    {{ item.label }}
    <span
      v-if="badge?.count"
      class="ml-auto inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-nav-sorot px-1.5 text-xs font-bold tabular-nums text-nav"
    >
      {{ badgeText(badge.count) }}<span class="sr-only">{{ ` ${badge.label}` }}</span>
    </span>
  </RouterLink>
</template>
