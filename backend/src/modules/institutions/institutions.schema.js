import { z } from '../../config/zod.js';

const text = (max) => z.string().trim().max(max);
// Kosong berarti diisi manual (tidak dipilih dari hasil pencarian).
const optionalId = (pattern, message) => z.preprocess((value) => (value === '' ? null : value), text(40).regex(pattern, { message }).nullable().optional());

export const searchQuery = z.object({
  jenis: z.enum(['sekolah', 'kampus']),
  q: text(100).min(3, { error: 'Ketik minimal 3 huruf.' }),
});
export const detailQuery = z.object({ jenis: z.enum(['sekolah', 'kampus']), id: text(60).min(1) });

// Identitas instansi dari form; `npsn`/`kampusId` terisi bila dipilih dari hasil pencarian.
export const institutionBody = z.object({
  npsn: optionalId(/^\d{8}$/, 'NPSN terdiri dari 8 angka.'),
  kampusId: optionalId(/^[\w-]+$/, 'Kode kampus tidak valid.'),
  name: text(200).min(1),
  type: z.enum(['smk', 'sma', 'universitas', 'politeknik', 'lainnya'], { error: 'Pilih jenis instansi.' }),
  address: text(500).min(1),
  city: text(120).min(1),
  province: text(120).min(1),
});
