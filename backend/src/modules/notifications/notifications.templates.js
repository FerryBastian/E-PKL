import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'templates');
const cache = new Map();
const read = (file) => {
  if (!cache.has(file)) cache.set(file, readFileSync(path.join(dir, file), 'utf8'));
  return cache.get(file);
};

const escapeHtml = (value) => String(value)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

function fill(text, data, name) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (data[key] === undefined || data[key] === null) throw new Error(`Template ${name} is missing variable: ${key}`);
    return String(data[key]);
  });
}

const paragraphHtml = (paragraph) => {
  const linked = escapeHtml(paragraph).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#245FC7;">$1</a>');
  return `<p style="margin:0 0 16px;line-height:24px;">${linked.replaceAll('\n', '<br>')}</p>`;
};

// Template ditulis untuk email. Frasa yang salah bila dibaca di WhatsApp dipadankan satu per satu, karena "email ini"
// kadang berarti pesannya dan kadang alamatnya. Ajakan membalas dihapus: nomor sistem tidak dipantau.
const WHATSAPP_WORDING = [
  ['balas email ini atau hubungi HRD', 'hubungi HRD'],
  ['Bersama email ini', 'Bersama pesan ini'],
  ['terlampir di email ini', 'terlampir di pesan ini'],
  ['Simpan email ini', 'Simpan pesan ini'],
  ['abaikan email ini', 'abaikan pesan ini'],
  ['dengan email ini', 'dengan email Anda'],
  ['memakai email ini', 'memakai email Anda'],
  ['pastikan email ini', 'pastikan email Anda'],
  ['dikirim ke email ini', 'dikirim ke email Anda'],
];
export function toWhatsappText(subject, text) {
  const body = WHATSAPP_WORDING.reduce((result, [from, to]) => result.replaceAll(from, to), text);
  return `*${subject}*\n\n${body}`;
}

// Pesan untuk staf perusahaan sendiri (HRD, Divisi, admin) dan pesan akun. Pesan lain dikirim ke siswa, mahasiswa, atau
// instansi, dan ditutup dengan nama HRD perusahaannya supaya penerima tahu pengirimnya (DTECH atau BMI).
const INTERNAL = new Set([
  'instansi-baru', 'akun-instansi-perlu-persetujuan', 'laporan-nurturing', 'mou-akan-berakhir', 'mou-diunggah', 'nilai-perlu-perbaikan', 'pengingat-kebutuhan',
  'pengingat-penilaian', 'perpanjangan-menunggu', 'rolling-perbantuan', 'status-kebutuhan', 'akun-baru', 'atur-ulang-kata-sandi',
  'uji-coba', 'uji-coba-whatsapp',
]);

// Format file template: baris pertama "Subjek: ...", baris kosong, lalu isi teks. HTML dibentuk dari teks yang sama.
// Isian opsional yang kosong tidak meninggalkan baris kosong berlebih. `company` (perusahaan pesan, dari konteks
// perusahaan aktif) menjadi kepala email dan penutup pesan untuk penerima di luar perusahaan. HRD selalu milik satu
// perusahaan: pesan tanpa perusahaan (mis. akun instansi menyetujui rekannya) tidak dikirim HRD, jadi tanpa penutup HRD.
export function render(name, data = {}, { company = null } = {}) {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`Invalid template name: ${name}`);
  const [firstLine, ...rest] = read(`${name}.txt`).split('\n');
  if (!firstLine.startsWith('Subjek:')) throw new Error(`Template ${name} must start with "Subjek:"`);
  const subject = fill(firstLine.slice('Subjek:'.length).trim(), data, name);
  let text = fill(rest.join('\n'), data, name).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!INTERNAL.has(name) && company?.nama) text = `${text}\n\nSalam,\nHRD ${company.nama}`;
  const content = text.split(/\n{2,}/).map(paragraphHtml).join('\n    ');
  const html = read('_layout.html')
    .replace('{{brand}}', escapeHtml(company?.nama ?? 'DIIP'))
    .replace('{{subject}}', escapeHtml(subject))
    .replace('{{content}}', content);
  return { subject, text, html };
}
