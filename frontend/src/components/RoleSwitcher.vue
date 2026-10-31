<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { switchTargets } from '../api/auth';
import { roleLabels } from '../lib/status';
import { useAuthStore } from '../stores/auth';
import { useToastStore } from '../stores/toast';

// Strip Mode demo: superadmin beralih ke akun lain tanpa keluar-masuk. Hanya tampil bila server mengizinkan
// (profil memuat `roleSwitch`), dan selalu terlihat supaya jelas sesi ini memakai akun siapa.
const auth = useAuthStore();
const toast = useToastStore();
const router = useRouter();
const actor = computed(() => auth.user.roleSwitch.actor);
const targets = ref([]);
const error = ref('');
const switching = ref(false);

async function load() {
  try {
    targets.value = await switchTargets();
  } catch {
    error.value = 'Daftar akun tidak dapat dimuat. Muat ulang halaman.';
  }
}
onMounted(load);

const groups = computed(() => ['admin', 'hrd', 'divisi', 'sekolah']
  .map((role) => ({ role, label: roleLabels[role], items: targets.value.filter((u) => u.role === role) }))
  .filter((g) => g.items.length));
const detail = (u) => u.division?.name ?? u.school?.name ?? u.email;
const selected = ref(String(auth.user.id));
watch(() => auth.user.id, (id) => { selected.value = String(id); });

async function change(event) {
  const userId = Number(event.target.value);
  if (userId === auth.user.id) return;
  error.value = '';
  switching.value = true;
  try {
    await auth.switchAccount(userId);
    toast.success(userId === actor.value.id ? 'Kembali ke akun superadmin.' : `Sekarang memakai akun ${auth.user.name} (${roleLabels[auth.user.role]}).`);
    await router.push({ name: 'beranda' });
  } catch (err) {
    selected.value = String(auth.user.id);
    error.value = err.message;
  } finally {
    switching.value = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-2 border-b border-garis bg-info-latar px-4 py-2 md:flex-row md:items-center md:gap-3 md:px-6 lg:px-8">
    <label
      for="role-switch"
      class="text-sm font-medium text-teks"
    >
      Mode demo, pakai akun
    </label>
    <select
      id="role-switch"
      v-model="selected"
      class="h-11 w-full rounded-md border border-garis-kuat bg-permukaan px-3 text-base text-teks disabled:bg-permukaan-2 md:w-96"
      :disabled="switching"
      :aria-describedby="error ? 'role-switch-error' : undefined"
      @change="change"
    >
      <option :value="String(actor.id)">
        {{ actor.name }} (superadmin)
      </option>
      <optgroup
        v-for="group in groups"
        :key="group.role"
        :label="group.label"
      >
        <option
          v-for="u in group.items"
          :key="u.id"
          :value="String(u.id)"
        >
          {{ u.name }}, {{ detail(u) }}
        </option>
      </optgroup>
    </select>
    <p
      v-if="switching"
      class="text-sm text-teks-lembut"
      role="status"
    >
      Mengalihkan akun…
    </p>
    <p
      v-else-if="error"
      id="role-switch-error"
      class="text-sm text-bahaya"
    >
      {{ error }}
    </p>
  </div>
</template>
