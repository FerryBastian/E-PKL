<script setup>
// Bilah aksi massal yang mengambang di bawah layar, hanya tampil saat ada baris dicentang. Letakkan setelah daftar,
// supaya tetap terlihat saat daftarnya digulir.
defineProps({
  count: { type: Number, required: true },
  noun: { type: String, required: true },
});
defineEmits(['clear']);
</script>

<template>
  <div
    v-if="count"
    role="region"
    :aria-label="`Aksi untuk ${noun} terpilih`"
    class="on-nav sticky bottom-[calc(1rem+var(--bilah-bawah))] z-10 mx-4 my-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-nav px-4 py-2.5 text-nav-teks shadow-lg md:mx-6"
  >
    <p
      class="text-sm font-semibold tabular-nums"
      aria-live="polite"
    >
      {{ count }} {{ noun }} dipilih
    </p>
    <div class="ml-auto flex flex-wrap items-center gap-2">
      <slot />
      <button
        type="button"
        class="h-11 rounded-full px-3 text-sm font-semibold hover:bg-white/10 lg:h-8"
        @click="$emit('clear')"
      >
        Batal pilih
      </button>
    </div>
  </div>
</template>
