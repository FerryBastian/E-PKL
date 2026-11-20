import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Penanda tangan halaman depan sertifikat ditetapkan di kode (permintaan klien 2026-11-20), sama untuk semua perusahaan,
// dan tidak lagi diisi dari menu Identitas perusahaan. Gambar tanda tangan dibaca dari backend/assets/sertifikat (diambil
// dari template sertifikat klien); bila berkasnya hilang atau rusak, tempatnya dibiarkan kosong. Sertifikat tidak memakai
// cap (keputusan klien 2026-11-20).
export const CERTIFICATE_SIGNER = { name: 'Fajar Budi Laksono, M.Eng', title: 'Direktur Operasional' };

export const ASSET_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../assets/sertifikat');
const asset = async (name) => {
  try {
    return await readFile(path.join(ASSET_DIR, name));
  } catch {
    return null;
  }
};

export async function certificateSigner() {
  return {
    signerName: CERTIFICATE_SIGNER.name, signerTitle: CERTIFICATE_SIGNER.title,
    signature: await asset('tanda-tangan.png'),
  };
}
