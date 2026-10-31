import { z } from 'zod';

// Pesan bawaan zod dalam Bahasa Indonesia, supaya error validasi per field langsung bisa ditampilkan.
z.setErrorMap((issue, ctx) => {
  switch (issue.code) {
    case z.ZodIssueCode.invalid_type:
      if (issue.received === 'undefined' || issue.received === 'null') return { message: 'Wajib diisi.' };
      return { message: 'Format isian tidak sesuai.' };
    case z.ZodIssueCode.too_small:
      if (issue.type === 'string') {
        return { message: issue.minimum === 1 ? 'Wajib diisi.' : `Minimal ${issue.minimum} karakter.` };
      }
      if (issue.type === 'array') return { message: `Pilih minimal ${issue.minimum}.` };
      return { message: `Nilai minimal ${issue.minimum}.` };
    case z.ZodIssueCode.too_big:
      if (issue.type === 'string') return { message: `Maksimal ${issue.maximum} karakter.` };
      if (issue.type === 'array') return { message: `Maksimal ${issue.maximum} pilihan.` };
      return { message: `Nilai maksimal ${issue.maximum}.` };
    case z.ZodIssueCode.invalid_string:
      if (issue.validation === 'email') return { message: 'Alamat email tidak valid.' };
      return { message: 'Format isian tidak sesuai.' };
    case z.ZodIssueCode.invalid_enum_value:
      return { message: 'Pilihan tidak tersedia.' };
    default:
      return { message: ctx.defaultError };
  }
});

export { z };
