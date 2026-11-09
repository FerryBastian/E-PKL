<script setup>
import Close from '@carbon/icons/es/close/16';
import Chat from '@carbon/icons/es/chat/20';
import CheckmarkFilled from '@carbon/icons/es/checkmark--filled/20';
import { useToastStore } from '../stores/toast';
import AppIcon from './AppIcon';

const toast = useToastStore();
</script>

<template>
  <div
    aria-live="polite"
    class="pointer-events-none fixed inset-x-4 bottom-[calc(1rem+var(--bilah-bawah))] z-50 flex flex-col items-center gap-2 md:inset-x-auto md:right-6 md:items-end"
  >
    <div
      v-for="item in toast.items"
      :key="item.id"
      class="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border border-garis bg-permukaan p-3 pl-4 text-sm text-teks shadow-md"
    >
      <AppIcon
        :icon="item.kind === 'message' ? Chat : CheckmarkFilled"
        class="mt-0.5"
        :class="item.kind === 'message' ? 'text-tautan' : 'text-sukses'"
      />
      <div class="min-w-0 flex-1 pt-0.5">
        <p :class="item.kind === 'message' ? 'font-semibold' : ''">
          {{ item.message }}
        </p>
        <p
          v-if="item.detail"
          class="mt-0.5 line-clamp-2 break-words text-teks-lembut"
        >
          {{ item.detail }}
        </p>
        <RouterLink
          v-if="item.to"
          :to="item.to"
          class="inline-flex min-h-11 items-center font-semibold text-tautan underline-offset-2 hover:underline"
          @click="toast.dismiss(item.id)"
        >
          Buka chat
        </RouterLink>
      </div>
      <button
        type="button"
        class="-my-1.5 -mr-1.5 inline-flex size-11 items-center justify-center rounded-md text-teks-lembut hover:bg-permukaan-2"
        aria-label="Tutup pemberitahuan"
        @click="toast.dismiss(item.id)"
      >
        <AppIcon :icon="Close" />
      </button>
    </div>
  </div>
</template>
