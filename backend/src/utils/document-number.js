import { today } from './dates.js';

// Nomor dokumen per jenis per tahun (REQ-2026-0001). INSERT ... ON CONFLICT menaikkan angka secara atomik,
// jadi dua transaksi bersamaan tidak pernah mendapat nomor yang sama. Wajib dipanggil di dalam transaksi bisnis.
export async function nextDocumentNumber(tx, prefix, year = Number(today().slice(0, 4))) {
  const [{ last_number: number }] = await tx.$queryRaw`
    INSERT INTO document_sequences (type, year, last_number) VALUES (${prefix}, ${year}, 1)
    ON CONFLICT (type, year) DO UPDATE SET last_number = document_sequences.last_number + 1
    RETURNING last_number`;
  return `${prefix}-${year}-${String(number).padStart(4, '0')}`;
}
