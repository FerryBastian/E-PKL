<script setup>
// Logo E-PKL dari desain pemilik, digambar ulang sebagai SVG dengan tinggi huruf 192 unit.
// Dipakai di atas latar nav, jadi huruf putih dan P memakai biru logo #009FE3. `tagline` menambah baris "Praktik | Kerja | Lapangan".
// `compact` hanya memakai huruf E dan P dari logo yang sama, untuk ruang sempit seperti sidebar kecil.
defineProps({
  tagline: { type: Boolean, default: false },
  heightClass: { type: String, default: 'h-7' },
  compact: { type: Boolean, default: false },
});
</script>

<template>
  <svg
    v-if="compact"
    :class="[heightClass, 'w-auto']"
    viewBox="0 0 291 192"
    role="img"
    aria-label="E-PKL"
  >
    <path
      fill="#FFFFFF"
      d="M0 0H128V38H38V77H102V115H38V154H128V192H0Z"
    />
    <g transform="translate(-123)">
      <path
        fill="#009FE3"
        d="M275 192V0H356.5A57.5 57.5 0 0 1 356.5 115H339V77H356.5A19.5 19.5 0 0 0 356.5 38H313V192Z"
      />
      <rect
        fill="#009FE3"
        x="339"
        y="154"
        width="38"
        height="38"
      />
    </g>
  </svg>
  <span
    v-else
    class="inline-flex flex-col items-start gap-2"
  >
    <svg
      :class="[heightClass, 'w-auto']"
      viewBox="0 0 761 192"
      role="img"
      aria-label="E-PKL"
    >
      <path
        fill="#FFFFFF"
        d="M0 0H128V38H38V77H102V115H38V154H128V192H0Z"
      />
      <rect
        fill="#FFFFFF"
        x="167"
        y="77"
        width="70"
        height="38"
      />
      <path
        fill="#009FE3"
        d="M275 192V0H356.5A57.5 57.5 0 0 1 356.5 115H339V77H356.5A19.5 19.5 0 0 0 356.5 38H313V192Z"
      />
      <rect
        fill="#009FE3"
        x="339"
        y="154"
        width="38"
        height="38"
      />
      <path
        fill="#FFFFFF"
        d="M455 0H493V77L559 0H606L525.5 96L607 192H561L493 115V192H455Z"
      />
      <path
        fill="#FFFFFF"
        d="M646 0H684V154H761V192H646Z"
      />
    </svg>
    <span
      v-if="tagline"
      class="text-sm tracking-[0.25em] text-nav-teks"
    >Praktik | Kerja | Lapangan</span>
  </span>
</template>
