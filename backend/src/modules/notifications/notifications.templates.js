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

// Format file template: baris pertama "Subjek: ...", baris kosong, lalu isi teks. HTML dibentuk dari teks yang sama.
export function render(name, data = {}) {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`Invalid template name: ${name}`);
  const [firstLine, ...rest] = read(`${name}.txt`).split('\n');
  if (!firstLine.startsWith('Subjek:')) throw new Error(`Template ${name} must start with "Subjek:"`);
  const subject = fill(firstLine.slice('Subjek:'.length).trim(), data, name);
  const text = fill(rest.join('\n').trim(), data, name);
  const content = text.split(/\n{2,}/).map(paragraphHtml).join('\n    ');
  const html = read('_layout.html').replace('{{subject}}', escapeHtml(subject)).replace('{{content}}', content);
  return { subject, text, html };
}
