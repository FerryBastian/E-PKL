<script setup>
import { computed } from 'vue';
import { chatMenus, menuGroupsFor } from '../lib/navigation';
import { useAuthStore } from '../stores/auth';
import { useChatInboxStore } from '../stores/chat-inbox';
import { useCompanyStore } from '../stores/company';
import { useSidebarStore } from '../stores/sidebar';
import BrandLogo from './BrandLogo.vue';
import SidebarLink from './SidebarLink.vue';
import SidebarRail from './SidebarRail.vue';

// `collapsible` untuk sidebar tetap: logo menjadi tombol penyusut. Laci di HP selalu berisi menu lengkap.
const props = defineProps({ collapsible: { type: Boolean, default: false } });
defineEmits(['navigate']);
const auth = useAuthStore();
const company = useCompanyStore();
const inbox = useChatInboxStore();
const sidebar = useSidebarStore();
const groups = computed(() => menuGroupsFor(auth.user?.role, auth.user));
const unreadOf = (item) => (chatMenus.includes(item.to.name) ? inbox.count : 0);
const small = computed(() => props.collapsible && sidebar.collapsed);
const logoAttrs = computed(() => {
  if (!props.collapsible) return {};
  const label = small.value ? 'Perbesar menu' : 'Perkecil menu';
  return { type: 'button', 'aria-label': label, title: label, onClick: sidebar.toggle };
});
</script>

<template>
  <div class="on-nav flex h-full flex-col bg-nav text-nav-teks">
    <component
      :is="collapsible ? 'button' : 'div'"
      v-bind="logoAttrs"
      class="flex h-14 w-full shrink-0 flex-col justify-center gap-1 text-left"
      :class="[small ? 'items-center' : 'px-6', collapsible ? 'transition-colors duration-150 hover:bg-white/10' : '']"
    >
      <BrandLogo
        :compact="small"
        height-class="h-7"
      />
      <span
        v-if="!small"
        class="block max-w-full truncate text-xs leading-none text-nav-lembut"
      >{{ auth.activeCompany?.nama ?? company.profile.name }}</span>
    </component>
    <SidebarRail v-if="small" />
    <nav
      v-else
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
            <SidebarLink
              :item="item"
              :unread="unreadOf(item)"
              @click="$emit('navigate')"
            />
          </li>
        </ul>
      </div>
    </nav>
  </div>
</template>
