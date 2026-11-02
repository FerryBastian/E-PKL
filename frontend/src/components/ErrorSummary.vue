<script setup>
import { nextTick, ref, watch } from 'vue';

// Ringkasan error di atas formulir panjang (DESIGN.md bagian 6). `errors` berisi [{ id, message }];
// `id` adalah id field tujuan tautan. Fokus pindah ke ringkasan hanya bila ada error baru (biasanya setelah kirim).
// Error yang berkurang karena field sedang diperbaiki tidak memindahkan fokus, supaya ketikan pengguna tidak terputus.
const props = defineProps({ errors: { type: Array, required: true } });
const box = ref(null);

watch(() => props.errors, async (errors, previous = []) => {
  const known = new Set(previous.map((e) => `${e.id}|${e.message}`));
  if (!errors.some((e) => !known.has(`${e.id}|${e.message}`))) return;
  await nextTick();
  box.value?.focus();
});

function jump(id) {
  const target = document.getElementById(id);
  target?.focus();
  target?.scrollIntoView({ block: 'center' });
}
</script>

<template>
  <div
    v-if="errors.length"
    ref="box"
    tabindex="-1"
    role="alert"
    class="rounded-lg bg-bahaya-latar p-4 text-sm text-bahaya"
  >
    <p class="font-medium">
      Ada {{ errors.length }} isian yang perlu diperbaiki:
    </p>
    <ul class="mt-2 flex list-disc flex-col gap-1 pl-5">
      <li
        v-for="error in errors"
        :key="error.id + error.message"
      >
        <a
          :href="`#${error.id}`"
          class="underline underline-offset-2"
          @click.prevent="jump(error.id)"
        >{{ error.message }}</a>
      </li>
    </ul>
  </div>
</template>
