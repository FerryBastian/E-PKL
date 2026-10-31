<script setup>
import { onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { useRouter } from 'vue-router';
import ChevronDown from '@carbon/icons/es/chevron--down/16';
import { roleLabels } from '../lib/status';
import { useAuthStore } from '../stores/auth';
import { themeOptions, useThemeStore } from '../stores/theme';
import AppIcon from './AppIcon';
import BaseButton from './BaseButton.vue';

const auth = useAuthStore();
const theme = useThemeStore();
const router = useRouter();
const open = ref(false);
const root = ref(null);
const trigger = ref(null);
const panelId = useId();
const loggingOut = ref(false);

function close({ focusTrigger = false } = {}) {
  open.value = false;
  if (focusTrigger) trigger.value?.focus();
}

const onDocumentClick = (event) => {
  if (open.value && root.value && !root.value.contains(event.target)) close();
};
const onKeydown = (event) => {
  if (open.value && event.key === 'Escape') close({ focusTrigger: true });
};
onMounted(() => {
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick);
  document.removeEventListener('keydown', onKeydown);
});

async function logout() {
  loggingOut.value = true;
  try {
    await auth.logout();
  } finally {
    loggingOut.value = false;
    router.push({ name: 'masuk' });
  }
}
</script>

<template>
  <div
    ref="root"
    class="relative"
  >
    <button
      ref="trigger"
      type="button"
      class="flex h-11 items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-permukaan-2 md:px-3"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-controls="panelId"
      @click="open = !open"
    >
      <span class="hidden flex-col leading-tight sm:flex">
        <span class="max-w-48 truncate font-medium text-teks">{{ auth.user.name }}</span>
        <span class="text-xs text-teks-samar">{{ roleLabels[auth.user.role] }}</span>
      </span>
      <span class="font-medium text-teks sm:hidden">Akun</span>
      <AppIcon
        :icon="ChevronDown"
        class="text-teks-lembut"
      />
    </button>

    <div
      v-show="open"
      :id="panelId"
      class="absolute right-0 top-full z-40 mt-1 w-72 max-w-[calc(100vw-2rem)] rounded-lg border border-garis bg-permukaan p-4 shadow-md"
    >
      <p class="truncate font-medium text-teks">
        {{ auth.user.name }}
      </p>
      <p class="truncate text-sm text-teks-lembut">
        {{ auth.user.email }}
      </p>
      <p class="mt-1 text-sm text-teks-lembut">
        {{ roleLabels[auth.user.role] }}<template v-if="auth.user.division">
          , {{ auth.user.division.name }}
        </template><template v-if="auth.user.school">
          , {{ auth.user.school.name }}
        </template>
      </p>

      <div class="mt-4 border-t border-garis pt-4">
        <fieldset>
          <legend class="mb-1 text-sm font-medium text-teks-lembut">
            Tema
          </legend>
          <label
            v-for="option in themeOptions"
            :key="option.value"
            class="flex h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-sm text-teks hover:bg-permukaan-2"
          >
            <input
              type="radio"
              name="tema"
              class="size-4 accent-primer"
              :value="option.value"
              :checked="theme.preference === option.value"
              @change="theme.set(option.value)"
            >
            {{ option.label }}
          </label>
        </fieldset>
      </div>

      <div class="mt-4 border-t border-garis pt-4">
        <BaseButton
          variant="secondary"
          block
          :loading="loggingOut"
          loading-text="Keluar…"
          @click="logout"
        >
          Keluar
        </BaseButton>
      </div>
    </div>
  </div>
</template>
