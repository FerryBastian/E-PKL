<script setup>
import { computed, nextTick, provide, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { CLOSE_DETAIL } from '../lib/detail-modal';
import ChevronLeft from '@carbon/icons/es/chevron--left/20';
import ChevronRight from '@carbon/icons/es/chevron--right/20';
import AppIcon from './AppIcon';
import BaseDialog from './BaseDialog.vue';

// Detail data dibuka sebagai modal lebar di atas daftarnya (keputusan pengguna 2026-11-02, DESIGN.md bagian 5); detail
// peserta sebagai laci dari kanan (`meta.modalSize: 'drawer'`, 2026-12-29). Detail
// adalah rute anak dengan alamat lamanya (mis. /kebutuhan/12), jadi tautan email, muat ulang, dan tombol back tetap
// berfungsi. Menutup modal kembali ke halaman sebelum modal dibuka (daftar beserta filternya, beranda, audit log, …);
// bila detail dibuka langsung dari tautan, kembali ke daftar. `closed` dipancarkan supaya daftar memuat ulang datanya.
// `size` mengalahkan `meta.modalSize`, untuk daftar yang membuka detail yang sama dengan bentuk lain per peran.
const props = defineProps({ list: { type: String, required: true }, size: { type: String, default: '' } });
const emit = defineEmits(['closed']);
const route = useRoute();
const router = useRouter();

let entry = null;
// Pemicu yang membuka detail (tautan baris), difokuskan lagi setelah laci selesai bergeser keluar.
let opener = null;
// Browser bisa meminta penutupan dua kali (cancel lalu close). Tanpa penanda ini riwayat mundur dua langkah.
let closing = false;
watch(() => route.name !== props.list && route.matched.some((r) => r.name === props.list), (inDetail) => {
  if (!inDetail) closing = false;
  if (inDetail && !entry) {
    entry = { position: window.history.state?.position, hadBack: Boolean(window.history.state?.back) };
    opener = document.activeElement;
  }
  if (!inDetail && entry) {
    entry = null;
    emit('closed');
  }
}, { immediate: true });

function restoreFocus() {
  if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
  opener = null;
}

function close() {
  if (closing) return;
  closing = true;
  const position = window.history.state?.position;
  if (entry?.hadBack && typeof entry.position === 'number' && typeof position === 'number') router.go(entry.position - position - 1);
  else router.push({ name: props.list });
}
// Detail boleh menutup modalnya sendiri setelah pekerjaannya selesai (mis. nilai terkirim ke HRD).
provide(CLOSE_DETAIL, close);

// Sebelumnya/Berikutnya: urutan diambil dari tautan detail yang terlihat di daftar di belakang modal, jadi selalu sama
// dengan yang dilihat pengguna (filter, halaman, kelompok yang terbuka) tanpa kode di tiap halaman daftar. Daftar
// dibekukan selama modal terbuka (useUrlList). Pindah memakai `replace` supaya menutup modal tetap kembali ke daftar.
const sequence = ref([]);
const paramsKey = (params) => JSON.stringify(Object.entries(params).map(([k, v]) => [k, String(v)]).sort());
const visible = (el) => (el.checkVisibility ? el.checkVisibility() : el.getClientRects().length > 0);
function collect() {
  const found = [];
  for (const link of document.querySelectorAll('main a[href]')) {
    if (link.closest('dialog') || !visible(link) || !link.getAttribute('href').startsWith('/')) continue;
    const target = router.resolve(link.getAttribute('href'));
    if (target.name !== route.name) continue;
    const key = paramsKey(target.params);
    if (!found.some((item) => item.key === key)) found.push({ key, href: target.fullPath });
  }
  sequence.value = found;
}
watch(() => route.fullPath, async () => {
  if (route.name === props.list || !route.matched.some((r) => r.name === props.list)) return;
  await nextTick();
  collect();
}, { immediate: true });
const position = computed(() => sequence.value.findIndex((item) => item.key === paramsKey(route.params)));
const go = (step) => router.replace(sequence.value[position.value + step].href);
const navButton = 'inline-flex size-11 items-center justify-center rounded-md text-teks-lembut hover:bg-permukaan-2 hover:text-teks disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent';
</script>

<template>
  <RouterView v-slot="{ Component, route: detail }">
    <Transition
      name="epkl-laci"
      @after-leave="restoreFocus"
    >
      <BaseDialog
        v-if="Component"
        :open="true"
        :size="size || (detail.meta.modalSize ?? 'xl')"
        :title="detail.meta.modalTitle ?? 'Detail'"
        @update:open="(value) => { if (!value) close(); }"
      >
        <template
          v-if="position >= 0 && sequence.length > 1"
          #actions
        >
          <nav
            aria-label="Data lain di daftar"
            class="flex items-center gap-1 border-r border-garis pr-2 max-sm:gap-0 max-sm:pr-1"
          >
            <!-- Di HP penghitung hanya untuk pembaca layar, supaya judul dialog tidak pecah menjadi beberapa baris (audit 2026-11-19). -->
            <span class="px-1 text-sm tabular-nums text-teks-lembut max-sm:sr-only">
              {{ position + 1 }} dari {{ sequence.length }}<span class="sr-only"> di daftar</span>
            </span>
            <button
              type="button"
              :class="navButton"
              :disabled="position === 0"
              aria-label="Data sebelumnya di daftar"
              title="Sebelumnya"
              @click="go(-1)"
            >
              <AppIcon :icon="ChevronLeft" />
            </button>
            <button
              type="button"
              :class="navButton"
              :disabled="position === sequence.length - 1"
              aria-label="Data berikutnya di daftar"
              title="Berikutnya"
              @click="go(1)"
            >
              <AppIcon :icon="ChevronRight" />
            </button>
          </nav>
        </template>
        <component
          :is="Component"
          :key="detail.path"
        />
      </BaseDialog>
    </Transition>
  </RouterView>
</template>
