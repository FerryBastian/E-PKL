<script setup>
import AppIcon from './AppIcon';

// Bilah bawah di HP (DESIGN.md bagian 5): tujuan utama tetap sejangkauan jempol, berlatar `nav` seperti sidebar.
// Kelas `bilah-bawah` mengaktifkan --bilah-bawah di main.css, jadi isi halaman otomatis memberi ruang.
defineProps({
  items: { type: Array, required: true },
  label: { type: String, required: true },
});
const itemClass = 'group flex h-14 w-full flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors duration-150';
</script>

<template>
  <nav
    :aria-label="label"
    class="bilah-bawah on-nav fixed inset-x-0 bottom-0 z-30 border-t border-nav-panel bg-nav pb-[env(safe-area-inset-bottom)] text-nav-teks print:hidden md:hidden"
  >
    <ul
      class="grid"
      :style="{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }"
    >
      <li
        v-for="item in items"
        :key="item.key"
      >
        <component
          :is="item.to ? 'RouterLink' : 'button'"
          :to="item.to"
          :type="item.to ? undefined : 'button'"
          :class="[itemClass, item.active ? 'font-semibold text-white' : '']"
          :aria-current="item.to && item.active ? 'page' : undefined"
          @click="item.onPress?.()"
        >
          <!-- Kapsul pada ikon mengulang tanda menu aktif di sidebar. -->
          <span
            class="relative inline-flex h-7 w-12 items-center justify-center rounded-full"
            :class="item.active ? 'bg-nav-aktif text-ikon-nav-aktif' : ''"
          >
            <AppIcon :icon="item.icon" />
            <span
              v-if="item.badge"
              class="absolute -right-0.5 -top-1 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-nav-sorot px-1 text-[0.6875rem] font-bold tabular-nums text-nav"
            >{{ item.badge > 99 ? '99+' : item.badge }}<span class="sr-only">{{ ` ${item.badgeLabel}` }}</span></span>
          </span>
          <span class="max-w-full truncate leading-4">{{ item.label }}</span>
        </component>
      </li>
    </ul>
  </nav>
</template>
