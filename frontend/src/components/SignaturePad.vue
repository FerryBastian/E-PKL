<script setup>
import { onMounted, ref, watch } from 'vue';
import BaseButton from './BaseButton.vue';

// Kotak tanda tangan (permintaan klien 2026-11-20: Divisi menandatangani saat mengirim nilai). Digambar dengan mouse,
// jari, atau pena; bagi yang tidak bisa menggambar, gambar tanda tangan bisa diunggah dan latar terangnya dibuang.
// v-model berisi PNG transparan yang sudah dipotong ke goresannya (data URL), atau null bila kosong.
// Kotaknya selalu putih seperti kertas sertifikat, juga di tema gelap, supaya tinta gelapnya terbaca.
const props = defineProps({
  id: { type: String, required: true },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
});
const model = defineModel({ type: String, default: null });

const INK = '#1F2430';
const canvas = ref(null);
const fileInput = ref(null);
const uploadError = ref('');
let ctx = null;
let size = { w: 0, h: 0 };
let drawing = false;
let last = null;
let mark = false;

function setup() {
  const el = canvas.value;
  const rect = el.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  size = { w: rect.width || 448, h: rect.height || 160 };
  el.width = Math.round(size.w * dpr);
  el.height = Math.round(size.h * dpr);
  ctx = el.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  Object.assign(ctx, { lineCap: 'round', lineJoin: 'round', lineWidth: 2.2, strokeStyle: INK, fillStyle: INK });
}
onMounted(setup);

// Titik dihitung terhadap ukuran saat kotak disiapkan, jadi goresan tetap di bawah jari walau lebar kotak berubah.
function point(event) {
  const rect = canvas.value.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * (size.w / rect.width), y: (event.clientY - rect.top) * (size.h / rect.height) };
}
function start(event) {
  if (!ctx) return;
  event.preventDefault();
  canvas.value.setPointerCapture?.(event.pointerId);
  drawing = true;
  last = point(event);
  ctx.beginPath();
  ctx.arc(last.x, last.y, ctx.lineWidth / 2, 0, Math.PI * 2);
  ctx.fill();
  mark = true;
}
function move(event) {
  if (!drawing) return;
  const events = event.getCoalescedEvents?.() ?? [event];
  for (const e of events) {
    const p = point(e);
    // Garis lewat titik tengah supaya goresan halus, bukan patah-patah.
    const mid = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 };
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.quadraticCurveTo(last.x, last.y, mid.x, mid.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last = p;
  }
}
function end() {
  if (!drawing) return;
  drawing = false;
  publish();
}

// Hasil dipotong ke goresan (ditambah sedikit ruang) supaya di sertifikat tanda tangan memenuhi tempatnya.
function publish() {
  const el = canvas.value;
  const { data, width, height } = ctx.getImageData(0, 0, el.width, el.height);
  let [minX, minY, maxX, maxY] = [width, height, -1, -1];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) {
    model.value = null;
    return;
  }
  const pad = 6;
  const [sx, sy] = [Math.max(0, minX - pad), Math.max(0, minY - pad)];
  const [sw, sh] = [Math.min(width, maxX + pad) - sx, Math.min(height, maxY + pad) - sy];
  const out = document.createElement('canvas');
  out.width = sw;
  out.height = sh;
  out.getContext('2d').drawImage(el, sx, sy, sw, sh, 0, 0, sw, sh);
  model.value = out.toDataURL('image/png');
}

function clear() {
  if (ctx) ctx.clearRect(0, 0, size.w, size.h);
  mark = false;
  uploadError.value = '';
  model.value = null;
}
// Formulir yang dimuat ulang mengosongkan v-model; kotaknya ikut dibersihkan.
watch(model, (value) => { if (!value && mark && !drawing) clear(); });

// Unggahan: gambar diletakkan di tengah kotak, lalu piksel terang (kertas) dijadikan transparan.
async function upload(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  uploadError.value = '';
  if (!file) return;
  if (!['image/png', 'image/jpeg'].includes(file.type)) {
    uploadError.value = 'Unggah gambar PNG atau JPG.';
    return;
  }
  try {
    const bitmap = await createImageBitmap(file);
    ctx.clearRect(0, 0, size.w, size.h);
    const scale = Math.min((size.w - 16) / bitmap.width, (size.h - 16) / bitmap.height, 1);
    const [w, h] = [bitmap.width * scale, bitmap.height * scale];
    ctx.drawImage(bitmap, (size.w - w) / 2, (size.h - h) / 2, w, h);
    const el = canvas.value;
    const image = ctx.getImageData(0, 0, el.width, el.height);
    const px = image.data;
    for (let i = 0; i < px.length; i += 4) {
      const light = Math.max(px[i], px[i + 1], px[i + 2]);
      px[i + 3] = Math.min(px[i + 3], Math.max(0, Math.round((235 - light) * 3)));
    }
    ctx.putImageData(image, 0, 0);
    mark = true;
    publish();
    if (!model.value) uploadError.value = 'Tanda tangan tidak terbaca di gambar ini. Pakai gambar bertinta gelap di atas latar terang.';
  } catch {
    uploadError.value = 'Gambar tidak bisa dibaca. Coba gambar lain.';
  }
}
</script>

<template>
  <div
    :id="props.id"
    role="group"
    :aria-describedby="props.describedBy"
    class="flex flex-col gap-2"
  >
    <div
      class="relative h-40 w-full max-w-md overflow-hidden rounded-md border bg-white"
      :class="props.invalid ? 'border-bahaya' : 'border-garis-kuat'"
    >
      <canvas
        ref="canvas"
        class="block size-full cursor-crosshair touch-none"
        role="img"
        :aria-label="model ? 'Tanda tangan sudah dibuat' : 'Kotak tanda tangan, masih kosong'"
        @pointerdown="start"
        @pointermove="move"
        @pointerup="end"
        @pointercancel="end"
        @pointerleave="end"
      />
      <span
        v-if="!model"
        class="pointer-events-none absolute inset-x-0 bottom-3 text-center text-sm text-[#5B6270]"
        aria-hidden="true"
      >Tanda tangan di sini</span>
    </div>
    <p
      v-if="uploadError"
      class="text-sm text-bahaya"
      role="alert"
    >
      {{ uploadError }}
    </p>
    <div class="flex flex-wrap gap-2">
      <BaseButton
        variant="secondary"
        compact
        :disabled="!model"
        @click="clear"
      >
        Ulangi
      </BaseButton>
      <BaseButton
        variant="text"
        compact
        @click="fileInput.click()"
      >
        Unggah gambar tanda tangan
      </BaseButton>
      <input
        ref="fileInput"
        type="file"
        accept="image/png,image/jpeg"
        class="sr-only"
        tabindex="-1"
        aria-hidden="true"
        @change="upload"
      >
    </div>
  </div>
</template>
