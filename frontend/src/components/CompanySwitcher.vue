<script setup>
import { useId } from 'vue';
import { useAuthStore } from '../stores/auth';

// Pemilih perusahaan aktif untuk superadmin (docs/multi-perusahaan.md). Menggantinya memuat ulang halaman, karena semua
// data di layar milik perusahaan sebelumnya.
const auth = useAuthStore();
const id = useId();
</script>

<template>
  <div
    v-if="auth.companies.length > 1"
    class="shrink-0"
  >
    <label
      :for="id"
      class="sr-only"
    >Perusahaan aktif</label>
    <select
      :id="id"
      :value="auth.activeCompany?.kode"
      title="Perusahaan aktif"
      class="h-11 rounded-md border border-garis-kuat bg-permukaan px-2 text-sm font-semibold text-teks transition-colors duration-150 hover:bg-permukaan-2"
      @change="auth.chooseCompany($event.target.value)"
    >
      <option
        v-for="c in auth.companies"
        :key="c.kode"
        :value="c.kode"
      >
        {{ c.namaSingkat }}
      </option>
    </select>
  </div>
</template>
