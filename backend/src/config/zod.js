import { z } from 'zod';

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
        return `Nilai minimal ${issue.minimum}.`;
      case 'too_big':
        if (issue.origin === 'string') return `Maksimal ${issue.maximum} karakter.`;
        if (issue.origin === 'array') return `Maksimal ${issue.maximum} pilihan.`;
        return `Nilai maksimal ${issue.maximum}.`;
      case 'invalid_format':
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

export { z };
