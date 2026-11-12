<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import { useRoute } from 'vue-router';
import { chatMenus, isMenuActive, menuGroupsFor, menuLink } from '../lib/navigation';
import { useAuthStore } from '../stores/auth';
import { useChatInboxStore } from '../stores/chat-inbox';
import AppIcon from './AppIcon';
import SidebarLink from './SidebarLink.vue';

// Sidebar kecil: menu tanpa grup tampil sebagai ikon langsung, dan tiap grup satu ikon, supaya tidak semua halaman berderet.
// Isi grup ada di panel yang muncul saat ikon disentuh kursor atau ditekan. Yang ditekan tetap terbuka sampai ditutup; pengguna
// keyboard langsung masuk ke tautan pertama di panel.
const auth = useAuthStore();
const inbox = useChatInboxStore();
const route = useRoute();
const groups = computed(() => menuGroupsFor(auth.user?.role, auth.user));
const unreadOf = (item) => (chatMenus.includes(item.to.name) ? inbox.count : 0);
const groupUnread = (group) => group.items.reduce((sum, item) => sum + unreadOf(item), 0);
const groupActive = (group) => group.items.some((item) => isMenuActive(item, route));
const badge = (count) => (count > 99 ? '99+' : count);

const HOVER_OPEN_MS = 80;
const HOVER_CLOSE_MS = 200;
const VIEWPORT_MARGIN = 8;

const root = ref(null);
const panel = ref(null);
const panelId = useId();
const openLabel = ref(null);
const pinned = ref(false);
const placement = ref({ top: 0, caret: 0 });
const current = computed(() => (openLabel.value ? groups.value.find((group) => group.label === openLabel.value) : null));
let anchor = null;
let timer = null;

// Panel diletakkan sejajar ikonnya, lalu digeser naik bila melewati bawah layar; panahnya tetap menunjuk ikon.
async function place() {
  await nextTick();
  if (!panel.value || !anchor) return;
  const button = anchor.getBoundingClientRect();
  const lowest = window.innerHeight - panel.value.offsetHeight - VIEWPORT_MARGIN;
  const top = Math.max(VIEWPORT_MARGIN, Math.min(button.top - VIEWPORT_MARGIN, lowest));
  placement.value = { top, caret: button.top + button.height / 2 - top };
}
function show(group, button) {
  clearTimeout(timer);
  anchor = button;
  openLabel.value = group.label;
  return place();
}
function close() {
  clearTimeout(timer);
  openLabel.value = null;
  pinned.value = false;
}
function dismiss() {
  if (!openLabel.value) return;
  const button = anchor;
  close();
  button?.focus();
}

function onEnter(group, event) {
  const button = event.currentTarget;
  clearTimeout(timer);
  if (pinned.value) return;
  timer = setTimeout(() => show(group, button), openLabel.value ? 0 : HOVER_OPEN_MS);
}
const keepOpen = () => clearTimeout(timer);
function onLeave() {
  clearTimeout(timer);
  if (!pinned.value) timer = setTimeout(close, HOVER_CLOSE_MS);
}
async function onPress(group, event) {
  if (pinned.value && openLabel.value === group.label) {
    close();
    return;
  }
  pinned.value = true;
  await show(group, event.currentTarget);
  // detail 0 berarti ditekan lewat keyboard, bukan kursor.
  if (event.detail === 0) panel.value?.querySelector('a')?.focus();
}
function onFocusOut(event) {
  const target = event.relatedTarget;
  if (target && !root.value?.contains(target)) close();
}
const onOutsidePress = (event) => {
  if (openLabel.value && !root.value?.contains(event.target)) close();
};

watch(() => [route.name, route.fullPath], close);
onMounted(() => {
  document.addEventListener('pointerdown', onOutsidePress);
  window.addEventListener('resize', close);
});
onBeforeUnmount(() => {
  clearTimeout(timer);
  document.removeEventListener('pointerdown', onOutsidePress);
  window.removeEventListener('resize', close);
});

const tile = 'relative inline-flex size-12 shrink-0 items-center justify-center rounded-lg transition-colors duration-150';
const tileState = (active, open = false) => {
  if (active) return 'bg-nav-aktif text-ikon-nav-aktif';
  return open ? 'bg-white/10' : 'hover:bg-white/10';
};
const dot = 'absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-nav-sorot px-1 text-xs font-bold tabular-nums text-nav';
</script>

<template>
  <div
    ref="root"
    class="flex min-h-0 flex-1 flex-col"
    @keydown.esc="dismiss"
    @focusout="onFocusOut"
  >
    <nav
      aria-label="Menu utama"
      class="flex flex-1 flex-col items-center gap-2 overflow-y-auto overflow-x-hidden py-2"
    >
      <template
        v-for="group in groups"
        :key="group.label ?? 'utama'"
      >
        <button
          v-if="group.label"
          type="button"
          :class="[tile, tileState(groupActive(group), openLabel === group.label)]"
          :aria-label="groupUnread(group) ? `${group.label}, ${groupUnread(group)} chat belum dibaca` : group.label"
          :aria-expanded="openLabel === group.label ? 'true' : 'false'"
          :aria-controls="openLabel === group.label ? panelId : undefined"
          :data-active="groupActive(group) ? 'true' : undefined"
          @mouseenter="onEnter(group, $event)"
          @mouseleave="onLeave"
          @click="onPress(group, $event)"
        >
          <AppIcon :icon="group.icon" />
          <span
            v-if="groupUnread(group)"
            :class="dot"
          >{{ badge(groupUnread(group)) }}</span>
        </button>
        <template v-else>
          <RouterLink
            v-for="item in group.items"
            :key="item.label"
            :to="menuLink(item)"
            :class="[tile, tileState(isMenuActive(item, route))]"
            :aria-label="unreadOf(item) ? `${item.label}, ${unreadOf(item)} chat belum dibaca` : item.label"
            :aria-current="isMenuActive(item, route) ? 'page' : undefined"
            :title="item.label"
          >
            <AppIcon :icon="item.icon" />
            <span
              v-if="unreadOf(item)"
              :class="dot"
            >{{ badge(unreadOf(item)) }}</span>
          </RouterLink>
        </template>
      </template>
    </nav>

    <div
      v-if="current"
      :id="panelId"
      ref="panel"
      data-panel
      class="fixed left-20 z-40 flex max-h-[calc(100dvh-1rem)] w-64 flex-col rounded-lg border border-nav-panel bg-nav p-2 text-nav-teks shadow-xl"
      :style="{ top: `${placement.top}px` }"
      @mouseenter="keepOpen"
      @mouseleave="onLeave"
    >
      <span
        aria-hidden="true"
        class="absolute -left-1.5 size-3 -translate-y-1/2 rotate-45 border-b border-l border-nav-panel bg-nav"
        :style="{ top: `${placement.caret}px` }"
      />
      <p class="px-4 pb-1 pt-1.5 text-sm font-semibold text-white">
        {{ current.label }}
      </p>
      <ul class="flex min-h-0 flex-col gap-1 overflow-y-auto">
        <li
          v-for="item in current.items"
          :key="item.label"
        >
          <SidebarLink
            :item="item"
            :unread="unreadOf(item)"
          />
        </li>
      </ul>
    </div>
  </div>
</template>
