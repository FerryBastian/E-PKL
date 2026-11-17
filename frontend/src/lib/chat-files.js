// Jenis file di chat. Nilai ini hanya untuk cek awal di browser; penentunya backend, yang memeriksa isi file.
const EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'docx', 'xlsx'];
export const CHAT_ACCEPT = EXTENSIONS.map((ext) => `.${ext}`).join(',');
export const MAX_FILES_PER_SEND = 5;

export const isImage = (mime) => Boolean(mime?.startsWith('image/'));

// Gambar memakai batas gambar (1 MB sejak 2026-11-16), file lain batas umum.
export function chatFileError(file, maxSizeMb, maxImageSizeMb = maxSizeMb) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (!EXTENSIONS.includes(ext)) return `${file.name} tidak bisa dikirim. Gunakan gambar, PDF, Word, atau Excel.`;
  const limit = isImage(file.type) || ['jpg', 'jpeg', 'png', 'webp'].includes(ext) ? maxImageSizeMb : maxSizeMb;
  if (file.size > limit * 1024 * 1024) return `${file.name} melebihi batas ${limit} MB.`;
  return null;
}

// Teks singkat untuk daftar percakapan dan toast, termasuk pesan yang hanya berisi file.
export const chatPreview = ({ isi, fileName, fileMime, deletedAt }) => {
  if (deletedAt) return 'Pesan dihapus';
  return isi || (isImage(fileMime) ? 'Mengirim gambar' : `Mengirim ${fileName}`);
};
export const messagePreview = (message) => chatPreview({ ...message, fileName: message.file?.originalName, fileMime: message.file?.mime });
