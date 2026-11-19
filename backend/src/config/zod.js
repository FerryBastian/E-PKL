import { z } from 'zod';
import { isDateString } from '../utils/dates.js';

// Pesan bawaan zod dalam Bahasa Indonesia, supaya error validasi per field langsung bisa ditampilkan.
// Pesan yang ditulis langsung di skema (`message`/`error`) tetap didahulukan.
z.config({
  customError: (issue) => {
    switch (issue.code) {
      case 'invalid_type':
        if (issue.input === undefined || issue.input === null) return 'Wajib diisi.';
        return 'Format isian tidak sesuai.';
      case 'too_small':
        if (issue.origin === 'string') return issue.minimum === 1 ? 'Wajib diisi.' : `Minimal ${issue.minimum} karakter.`;
        if (issue.origin === 'array') return `Pilih minimal ${issue.minimum}.`;
        if (issue.inclusive === false) return `Nilai harus lebih dari ${issue.minimum}.`;
        return `Nilai minimal ${issue.minimum}.`;
      case 'too_big':
        if (issue.origin === 'string') return `Maksimal ${issue.maximum} karakter.`;
        if (issue.origin === 'array') return `Maksimal ${issue.maximum} pilihan.`;
        return `Nilai maksimal ${issue.maximum}.`;
      case 'invalid_format':
        if (issue.input === '') return 'Wajib diisi.';
        if (issue.format === 'email') return 'Alamat email tidak valid.';
        return 'Format isian tidak sesuai.';
      case 'invalid_value':
        if (issue.input === undefined || issue.input === null) return 'Wajib diisi.';
        return 'Pilihan tidak tersedia.';
      case 'invalid_union':
      case 'unrecognized_keys':
        return 'Format isian tidak sesuai.';
      default:
        return undefined;
    }
  },
});

// Isian angka dan pilihan dari formulir. z.coerce.number() mengubah "" dan null menjadi 0, sehingga nilai yang dikosongkan
// lolos sebagai 0 dan pilihan kosong ditolak dengan "Nilai minimal 0.". Di sini isian kosong berarti belum diisi.
const toNumber = (value) => {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'string') return value.trim() === '' ? undefined : Number(value.trim());
  return value;
};
// `build` menambah aturan pada angkanya (int, min, max); `required` pesan bila belum diisi atau belum dipilih.
export function formNumber(build = (n) => n, required = 'Wajib diisi.') {
  const base = z.number({
    error: (issue) => {
      if (issue.code !== 'invalid_type') return undefined;
      if (issue.input === undefined) return required;
      return issue.expected === 'int' ? 'Isi dengan bilangan bulat.' : 'Isi dengan angka.';
    },
  });
  return z.preprocess(toNumber, build(base));
}
export const formId = (required = 'Wajib diisi.') => formNumber((n) => n.int().positive(), required);

// Tanggal kalender "YYYY-MM-DD" dari formulir. Isian kosong mendapat "Isi tanggal.", bukan "Tanggal tidak valid.".
export const formDate = (required = 'Isi tanggal.') => z.string({ error: required }).trim()
  .min(1, { error: required, abort: true })
  .refine(isDateString, { message: 'Tanggal tidak valid.' });

export { z };
