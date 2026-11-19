import { watch } from 'vue';

const valueAt = (source, path) => path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), source);
const fingerprint = (value) => JSON.stringify(value ?? null);

// Pesan error sebuah isian hilang begitu nilainya diubah (audit 2026-11-19): sebelumnya pesan dari server tetap merah sampai
// formulir dikirim ulang, walau isiannya sudah dibetulkan. Kunci error mengikuti jalur di `source()` ("students.0.nama");
// error yang kuncinya tidak ada di formulir (mis. kesalahan umum) tetap tampil sampai dikirim ulang.
export function useErrorReset(errors, source) {
  let snapshot = {};
  watch(errors, (current) => {
    snapshot = Object.fromEntries(Object.keys(current ?? {}).map((key) => [key, fingerprint(valueAt(source(), key))]));
  }, { immediate: true });
  watch(source, () => {
    const current = errors.value ?? {};
    const kept = Object.entries(current).filter(([key]) => fingerprint(valueAt(source(), key)) === snapshot[key]);
    if (kept.length !== Object.keys(current).length) errors.value = Object.fromEntries(kept);
  }, { deep: true });
}
