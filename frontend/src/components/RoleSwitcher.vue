<script setup>
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { useRouter } from 'vue-router';
import Checkmark from '@carbon/icons/es/checkmark/16';
import ChevronDown from '@carbon/icons/es/chevron--down/16';
import UserMultiple from '@carbon/icons/es/user--multiple/20';
import { switchTargets } from '../api/auth';
import { homeRouteName } from '../lib/home-route';
import { roleLabels } from '../lib/status';
import { useAuthStore } from '../stores/auth';
import { useToastStore } from '../stores/toast';
import AppIcon from './AppIcon';
import CompanyTag from './CompanyTag.vue';
import { buttonClasses } from './button-classes';

// Tombol Ganti akun di bilah atas: superadmin beralih ke akun lain tanpa keluar-masuk. Hanya tampil bila server
// mengizinkan (profil memuat `roleSwitch`). Saat memakai akun lain, tombolnya berwarna info supaya tetap kelihatan.
const auth = useAuthStore();
const toast = useToastStore();
const router = useRouter();
const actor = computed(() => auth.user.roleSwitch.actor);
const switched = computed(() => auth.user.id !== actor.value.id);

const open = ref(false);
const root = ref(null);
const trigger = ref(null);
const panelId = useId();
const targets = ref({ state: 'idle', items: [] });
const error = ref('');
const switching = ref(false);

async function load() {
  targets.value = { state: 'loading', items: [] };
  try {
    targets.value = { state: 'ready', items: await switchTargets() };
  } catch {
    targets.value = { state: 'error', items: [] };
  }
}

function toggle() {
  open.value = !open.value;
  error.value = '';
  if (open.value && targets.value.state !== 'ready') load();
}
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

const groups = computed(() => ['admin', 'hrd', 'divisi', 'pemohon', 'mahasiswa']
  .map((role) => ({ role, label: roleLabels[role], items: targets.value.items.filter((u) => u.role === role) }))
  .filter((g) => g.items.length));

async function choose(userId) {
  if (userId === auth.user.id) {
    close({ focusTrigger: true });
    return;
  }
  error.value = '';
  switching.value = true;
  try {
    await auth.switchAccount(userId);
    toast.success(userId === actor.value.id ? 'Kembali ke akun superadmin.' : `Sekarang memakai akun ${auth.user.name} (${roleLabels[auth.user.role]}).`);
    close({ focusTrigger: true });
    // Langsung ke beranda peran barunya. Berpindah ke 'beranda' saat sudah di sana tidak menjalankan penjaga rute, jadi
    // akun instansi atau mahasiswa akan tertinggal di beranda admin.
    await router.push({ name: homeRouteName(auth.user.role) });
  } catch (err) {
    error.value = err.message;
  } finally {
    switching.value = false;
  }
}

const itemClass = 'flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-2 text-left text-sm text-teks hover:bg-permukaan-2 disabled:cursor-not-allowed disabled:opacity-60';
</script>

<template>
  <div
    ref="root"
    class="relative"
  >
    <button
      ref="trigger"
      type="button"
      class="flex h-11 min-w-11 items-center justify-center gap-2 rounded-md px-2 text-sm font-medium md:px-3"
      :class="switched ? 'bg-info-latar text-info hover:bg-info-latar' : 'text-teks hover:bg-permukaan-2'"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-controls="panelId"
      aria-label="Ganti akun"
      title="Ganti akun"
      @click="toggle"
    >
      <AppIcon :icon="UserMultiple" />
      <span class="hidden md:inline">Ganti akun</span>
      <AppIcon
        :icon="ChevronDown"
        class="hidden md:block"
        :class="switched ? 'text-info' : 'text-teks-lembut'"
      />
    </button>

    <div
      v-show="open"
      :id="panelId"
      class="absolute right-0 top-full z-40 mt-1 flex max-h-[min(32rem,calc(100dvh-5rem))] w-72 max-w-[calc(100vw-1rem)] flex-col rounded-lg border border-garis bg-permukaan shadow-md"
    >
      <p class="shrink-0 border-b border-garis px-4 py-3 text-sm text-teks-lembut">
        Mode demo. Pilih akun yang ingin dipakai.
      </p>
      <div class="min-h-0 overflow-y-auto p-2">
        <p
          v-if="targets.state === 'loading'"
          class="px-2 py-3 text-sm text-teks-lembut"
        >
          Memuat daftar akun…
        </p>
        <div
          v-else-if="targets.state === 'error'"
          class="flex flex-col gap-2 px-2 py-3 text-sm"
        >
          <p class="text-bahaya">
            Daftar akun tidak dapat dimuat.
          </p>
          <button
            type="button"
            :class="['self-start', buttonClasses('text', { compact: true })]"
            @click="load"
          >
            Coba lagi
          </button>
        </div>
        <template v-else>
          <button
            type="button"
            :class="itemClass"
            :disabled="switching"
            :aria-current="!switched ? 'true' : undefined"
            @click="choose(actor.id)"
          >
            <span class="truncate">{{ actor.name }}</span>
            <AppIcon
              v-if="!switched"
              :icon="Checkmark"
              class="shrink-0 text-tautan"
            />
          </button>
          <section
            v-for="group in groups"
            :key="group.role"
            class="mt-2 border-t border-garis pt-2"
            :aria-labelledby="`${panelId}-${group.role}`"
          >
            <h2
              :id="`${panelId}-${group.role}`"
              class="px-2 py-1 text-xs font-medium text-teks-samar"
            >
              {{ group.label }}
            </h2>
            <button
              v-for="u in group.items"
              :key="u.id"
              type="button"
              :class="itemClass"
              :disabled="switching"
              :aria-current="u.id === auth.user.id ? 'true' : undefined"
              @click="choose(u.id)"
            >
              <span class="flex min-w-0 items-center gap-2">
                <span class="truncate">{{ u.name }}</span>
                <!-- HRD dan Divisi milik satu perusahaan; labelnya membedakan akun DTECH dan BMI yang berperan sama. -->
                <CompanyTag
                  v-if="u.company && ['hrd', 'divisi'].includes(u.role)"
                  :company="u.company"
                />
              </span>
              <AppIcon
                v-if="u.id === auth.user.id"
                :icon="Checkmark"
                class="shrink-0 text-tautan"
              />
            </button>
          </section>
        </template>
      </div>
      <p
        v-if="switching || error"
        class="shrink-0 border-t border-garis px-4 py-3 text-sm"
        :class="error ? 'text-bahaya' : 'text-teks-lembut'"
        :role="error ? 'alert' : 'status'"
      >
        {{ error || 'Mengalihkan akun…' }}
      </p>
    </div>
  </div>
</template>
