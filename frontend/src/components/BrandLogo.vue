<script setup>
// Logo DIIP (DTECH Industrial Internship Program, 2026-11-15) dari desain pemilik, disederhanakan untuk latar nav gelap:
// huruf DIIP putih setinggi 192 unit dan toga biru #00AEEE di atas "II". Ayunan oranye, pabrik, dan bintang dari logo
// aslinya tidak ikut karena hilang di ukuran kepala halaman. `tagline` menambah nama panjang program di sebelah kanan,
// seperti susunan logo aslinya. `compact` hanya memakai huruf D bertoga, untuk ruang sempit seperti sidebar kecil.
defineProps({
  tagline: { type: Boolean, default: false },
  heightClass: { type: String, default: 'h-8' },
  compact: { type: Boolean, default: false },
});
</script>

<template>
  <svg
    v-if="compact"
    :class="[heightClass, 'w-auto']"
    viewBox="-8 0 184 260"
    role="img"
    aria-label="DIIP"
  >
    <path
      fill="#00AEEE"
      d="M-6.5 22L84 0L174.5 22L84 44Z M41.5 32V50Q84 62 126.5 50V32L84 44Z M156 22H164V58H156Z"
    />
    <path
      fill="#FFFFFF"
      fill-rule="evenodd"
      d="M0 68H72A96 96 0 0 1 72 260H0Z M38 106H72A58 58 0 0 1 72 222H38Z"
    />
  </svg>
  <span
    v-else
    class="inline-flex items-center gap-3"
  >
    <svg
      :class="[heightClass, 'w-auto shrink-0']"
      viewBox="0 0 500 260"
      role="img"
      aria-label="DIIP"
    >
      <path
        fill="#00AEEE"
        d="M174 22L264.5 0L355 22L264.5 44Z M222 32V50Q264.5 62 307 50V32L264.5 44Z M340 22H348V58H340Z"
      />
      <path
        fill="#FFFFFF"
        fill-rule="evenodd"
        d="M0 68H72A96 96 0 0 1 72 260H0Z M38 106H72A58 58 0 0 1 72 222H38Z
           M207 68H245V260H207Z M284 68H322V260H284Z
           M361 260V68H442.5A57.5 57.5 0 0 1 442.5 183H399V260Z M399 106H442.5A19.5 19.5 0 0 1 442.5 145H399Z"
      />
    </svg>
    <span
      v-if="tagline"
      class="border-l border-nav-lembut/40 pl-3 text-xs font-semibold leading-tight text-nav-teks max-[22rem]:hidden"
    >DTECH Industrial<br>Internship Program</span>
  </span>
</template>
