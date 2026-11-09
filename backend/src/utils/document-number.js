import { currentCompanyId } from './company-context.js';
import { today } from './dates.js';

// Urutan per jenis per tahun. INSERT ... ON CONFLICT menaikkan angka secara atomik,
// jadi dua transaksi bersamaan tidak pernah mendapat angka yang sama. Wajib dipanggil di dalam transaksi bisnis.
export async function nextSequence(tx, type, year = Number(today().slice(0, 4))) {
  const [{ last_number: number }] = await tx.$queryRaw`
    INSERT INTO document_sequences (type, year, last_number) VALUES (${type}, ${year}, 1)
    ON CONFLICT (type, year) DO UPDATE SET last_number = document_sequences.last_number + 1
    RETURNING last_number`;
  return number;
}

// Nomor dokumen internal: REQ-2026-0001, REG-2026-0001, PKL-2026-0001.
export async function nextDocumentNumber(tx, prefix, year = Number(today().slice(0, 4))) {
  const number = await nextSequence(tx, prefix, year);
  return `${prefix}-${year}-${String(number).padStart(4, '0')}`;
}

// Urutan milik satu perusahaan (nomor surat dan sertifikat, docs/multi-perusahaan.md): kuncinya diawali id perusahaan aktif,
// jadi DTECH dan BMI masing-masing mulai dari 001. Kode peserta, registrasi, dan kebutuhan tetap satu urutan bersama.
export function nextCompanySequence(tx, type, year) {
  const companyId = currentCompanyId();
  if (!companyId) throw new Error(`Company sequence ${type} needs an active company`);
  return nextSequence(tx, `c${companyId}:${type}`, year);
}
