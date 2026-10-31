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
      hint: `${joinIndonesian(rules.allowedMimes.map((mime) => labels[mime] ?? mime))}. Maksimal ${rules.maxSizeMb} MB.`,
    })).catch((error) => {
      cached = null;
      throw error;
    });
  }
  return cached;
}

export function joinIndonesian(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')}, atau ${items.at(-1)}`;
}

export function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`;
}
