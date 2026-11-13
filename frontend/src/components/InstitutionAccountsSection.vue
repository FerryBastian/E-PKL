<script setup>
import { onMounted, ref } from 'vue';
import BaseButton from './BaseButton.vue';
import InlineAlert from './InlineAlert.vue';
import StateMessage from './StateMessage.vue';
import StatusChip from './StatusChip.vue';
import { formatDate } from '../lib/format';
import { useToastStore } from '../stores/toast';

// Akun instansi dan permintaan bergabung (audit keamanan 2026-11-13). Dipakai di Identitas instansi (akun instansi yang
// sudah disetujui) dan di detail sekolah (HRD). `load()` mengembalikan daftar akun; `decide(id, setuju)` mengembalikan
// daftar terbaru setelah keputusan.
const props = defineProps({
  load: { type: Function, required: true },
  decide: { type: Function, required: true },
  // Kalimat pengantar berbeda untuk instansi dan HRD.
  forStaff: { type: Boolean, default: false },
});
const emit = defineEmits(['decided']);
const toast = useToastStore();

const state = ref('loading');
const accounts = ref([]);
const error = ref('');
const busy = ref('');

async function refresh() {
  state.value = 'loading';
  try {
    accounts.value = await props.load();
    state.value = 'ready';
  } catch {
    state.value = 'error';
  }
}
onMounted(refresh);

async function act(account, approve) {
  error.value = '';
  busy.value = `${approve ? 'a' : 'r'}${account.id}`;
  try {
    accounts.value = await props.decide(account.id, approve);
    toast.success(approve ? `${account.name} bergabung dengan instansi ini.` : `Permintaan ${account.name} ditolak.`);
    emit('decided');
  } catch (err) {
    error.value = err.message;
  } finally {
    busy.value = '';
  }
}
</script>

<template>
  <section
    aria-labelledby="judul-akun-instansi"
    class="rounded-lg border border-garis bg-permukaan"
  >
    <div class="flex flex-col gap-1 border-b border-garis px-4 py-3 md:px-6">
      <h3
        id="judul-akun-instansi"
        class="text-lg font-semibold"
      >
        Akun instansi
      </h3>
      <p class="max-w-prose text-sm text-teks-lembut">
        {{ forStaff
          ? 'Setujui hanya akun yang terbukti milik perwakilan instansi ini, misalnya setelah menghubungi kontak sekolah. Akun yang disetujui melihat semua pengajuan, Monitoring siswa, MOU, dan chat HRD instansi ini.'
          : 'Setujui hanya akun yang Anda kenal sebagai rekan di instansi ini. Akun yang disetujui melihat semua pengajuan, Monitoring siswa, MOU, dan chat HRD instansi ini.' }}
      </p>
    </div>
    <InlineAlert
      v-if="error"
      tone="bahaya"
      class="mx-4 mt-3 md:mx-6"
    >
      {{ error }}
    </InlineAlert>
    <StateMessage
      v-if="state === 'loading'"
      kind="loading"
      message="Memuat akun instansi…"
    />
    <StateMessage
      v-else-if="state === 'error'"
      kind="error"
      message="Akun instansi tidak dapat dimuat. Periksa koneksi lalu coba lagi."
    >
      <BaseButton
        variant="secondary"
        @click="refresh"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>
    <StateMessage
      v-else-if="!accounts.length"
      kind="empty"
      message="Belum ada akun yang tertaut ke instansi ini."
    />
    <ul
      v-else
      class="divide-y divide-garis"
    >
      <li
        v-for="account in accounts"
        :key="account.id"
        class="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between md:px-6"
      >
        <div class="flex min-w-0 flex-col gap-0.5">
          <span class="flex flex-wrap items-center gap-2">
            <span class="font-medium text-teks">{{ account.name }}</span>
            <StatusChip
              v-if="account.menunggu"
              value="menunggu_persetujuan"
            />
          </span>
          <span class="truncate text-sm text-teks-lembut">
            {{ account.email }}<template v-if="!account.menunggu && account.disetujuiAt">, bergabung {{ formatDate(account.disetujuiAt) }}</template>
          </span>
        </div>
        <div
          v-if="account.menunggu"
          class="flex gap-2 max-sm:[&>*]:flex-1"
        >
          <BaseButton
            variant="secondary"
            compact
            :loading="busy === `a${account.id}`"
            loading-text="Menyimpan…"
            :disabled="Boolean(busy)"
            :aria-label="`Setujui ${account.name} bergabung`"
            @click="act(account, true)"
          >
            Setujui
          </BaseButton>
          <BaseButton
            variant="danger-soft"
            compact
            :loading="busy === `r${account.id}`"
            loading-text="Menyimpan…"
            :disabled="Boolean(busy)"
            :aria-label="`Tolak permintaan ${account.name}`"
            @click="act(account, false)"
          >
            Tolak
          </BaseButton>
        </div>
      </li>
    </ul>
  </section>
</template>
