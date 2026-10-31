<script setup>
defineProps({
  id: { type: String, required: true },
  rows: { type: Number, default: 4 },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
});
const model = defineModel({ type: String, default: '' });
</script>

<template>
  <textarea
    :id="id"
    v-model="model"
    :rows="rows"
    :aria-invalid="invalid ? 'true' : undefined"
    :aria-describedby="describedBy"
    class="w-full rounded-md border border-garis-kuat bg-permukaan px-3 py-2.5 text-base text-teks transition-colors duration-150 aria-invalid:border-bahaya"
  />
</template>
