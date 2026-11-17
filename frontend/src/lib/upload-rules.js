import { uploadRules } from '../api/files';
import { publicUploadRules } from '../api/public';

const labels = { 'application/pdf': 'PDF', 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WEBP' };
const extensions = { 'application/pdf': '.pdf', 'image/jpeg': '.jpg,.jpeg', 'image/png': '.png', 'image/webp': '.webp' };
let cached = null;

// Aturan dibaca sekali per sesi dari settings; ditampilkan di field unggah dan dipakai untuk cek awal di browser.
// Halaman publik memakai endpoint publik karena belum ada sesi login.
export function loadUploadRules({ publicPage = false } = {}) {
  if (!cached) {
    cached = (publicPage ? publicUploadRules() : uploadRules()).then((rules) => ({
      ...rules,
      accept: rules.allowedMimes.map((mime) => extensions[mime] ?? mime).join(','),
      hint: sizeHint(rules),
    })).catch((error) => {
      cached = null;
      throw error;
    });
  }
  return cached;
}

// Gambar punya batas sendiri (1 MB sejak 2026-11-16); PDF dan dokumen lain memakai batas umum.
const imageLimit = (rules) => rules.maxImageSizeMb ?? rules.maxSizeMb;
function sizeHint(rules) {
  const kinds = joinIndonesian(rules.allowedMimes.map((mime) => labels[mime] ?? mime));
  const images = rules.allowedMimes.some((mime) => mime.startsWith('image/'));
  const others = rules.allowedMimes.some((mime) => !mime.startsWith('image/'));
  if (images && others && imageLimit(rules) !== rules.maxSizeMb) return `${kinds}. PDF maksimal ${rules.maxSizeMb} MB, gambar maksimal ${imageLimit(rules)} MB.`;
  return `${kinds}. Maksimal ${images && !others ? imageLimit(rules) : rules.maxSizeMb} MB.`;
}
export const maxBytesFor = (file, rules) => (file.type?.startsWith('image/') ? imageLimit(rules) : rules.maxSizeMb) * 1024 * 1024;

// Pesan bila file melebihi batasnya, atau kosong bila muat. `action` mengakhiri kalimat (unggah lagi, pilih lagi).
export function sizeError(file, rules, action = 'unggah lagi') {
  if (!rules || file.size <= maxBytesFor(file, rules)) return '';
  const image = file.type?.startsWith('image/');
  const limit = image ? imageLimit(rules) : rules.maxSizeMb;
  return `Ukuran ${image ? 'gambar' : 'file'} ${formatSize(file.size)} melebihi batas ${limit} MB. Kecilkan ${image ? 'gambar' : 'file'} lalu ${action}.`;
}

export function joinIndonesian(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')}, atau ${items.at(-1)}`;
}

export function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`;
}
