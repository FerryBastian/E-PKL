<script setup>
defineProps({
  id: { type: String, required: true },
  type: { type: String, default: 'text' },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
});
// Number juga diterima: isian angka (jumlah peserta, semester) diisi dari data API berupa angka (audit 2026-11-19).
const model = defineModel({ type: [String, Number], default: '' });
</script>

<template>
  <!-- text-base (16px) mencegah HP memperbesar layar saat field disentuh. -->
  <input
    :id="id"
    v-model="model"
    :type="type"
    :aria-invalid="invalid ? 'true' : undefined"
    :aria-describedby="describedBy"
    class="h-11 w-full rounded-md border border-garis-kuat bg-permukaan px-3 text-base text-teks transition-colors duration-150 placeholder:text-teks-samar disabled:bg-permukaan-2 aria-invalid:border-bahaya"
  >
</template>
