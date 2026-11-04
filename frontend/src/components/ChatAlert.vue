<script setup>
import { computed } from 'vue';
import Chat from '@carbon/icons/es/chat/20';
import { useAuthStore } from '../stores/auth';
import { useChatInboxStore } from '../stores/chat-inbox';
import AppIcon from './AppIcon';

// Penanda chat belum dibaca di bilah atas. Menu chat bisa berada di bawah sidebar yang terpotong di layar laptop, jadi
// penanda ini memastikan jumlahnya selalu terlihat. Di bawah 1024px jumlahnya ada di tombol Menu.
const auth = useAuthStore();
const inbox = useChatInboxStore();
const target = computed(() => ({ name: auth.hasRole('pemohon') ? 'pesan-hrd' : 'pesan-instansi' }));
</script>

<template>
  <RouterLink
    v-if="inbox.count"
    :to="target"
    class="relative hidden size-11 shrink-0 items-center justify-center rounded-md text-teks hover:bg-permukaan-2 lg:inline-flex"
    :aria-label="`${inbox.count} chat belum dibaca. Buka chat.`"
    :title="`${inbox.count} chat belum dibaca`"
  >
    <AppIcon :icon="Chat" />
    <span class="absolute right-0.5 top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primer px-1 text-xs font-semibold tabular-nums text-di-primer">
      {{ inbox.count > 99 ? '99+' : inbox.count }}
    </span>
  </RouterLink>
</template>
