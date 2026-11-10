import { formatDate } from '../../lib/format';

// Data Diri PKL dibagi empat kategori (permintaan klien 2026-11-10): rekening untuk uang saku, identitas untuk BPJS
// (ditarik petugas BPJS), data sertifikat, serta dokumen dan kontak. Setiap kategori didahului identitas dan tempat PKL
// (kolom dasar di DataDiriRows). Kolom unduhan Excel diatur terpisah di backend (participants.xlsx.js) dengan isi sama.
const dash = (value) => value || '–';
// Sama dengan kolom Pemilik rekening di unduhan Excel.
const OWNER = { sendiri: 'Sendiri', orang_tua: 'Orang tua' };
const DOC_STATE = {
  terverifikasi: { label: 'Terverifikasi', cls: 'text-sukses' },
  diunggah: { label: 'Menunggu', cls: 'font-medium text-warn' },
  ditolak: { label: 'Ditolak', cls: 'font-medium text-bahaya' },
};
const docState = (p, type) => DOC_STATE[p.documents.find((d) => d.type === type)?.status] ?? { label: 'Belum', cls: 'text-teks-lembut' };
const doc = (type, label) => ({ label, value: (p) => docState(p, type).label, cls: (p) => docState(p, type).cls, nowrap: true });

export const KATEGORI = [
  {
    key: 'uang-saku',
    label: 'Uang saku',
    columns: [
      { label: 'No rekening', value: (p) => dash(p.noRekening), nowrap: true, num: true },
      { label: 'Bank', value: (p) => dash(p.bankName) },
      { label: 'A.n', value: (p) => dash(p.namaPemilikRekening), wide: true },
      { label: 'Pemilik rekening', value: (p) => dash(OWNER[p.hubunganPemilik]) },
      { label: 'Pilihan uang saku', value: (p) => (p.butuhUangSaku === true ? 'Membutuhkan' : p.butuhUangSaku === false ? 'Tidak membutuhkan' : '–') },
    ],
  },
  {
    key: 'bpjs',
    label: 'BPJS',
    columns: [
      { label: 'NIK', value: (p) => dash(p.nik), nowrap: true, num: true },
      { label: 'Nama sesuai KTP/KK', value: (p) => dash(p.namaKtp), wide: true },
      { label: 'Tanggal lahir', value: (p) => (p.tanggalLahir ? formatDate(p.tanggalLahir) : '–'), nowrap: true },
      { label: 'Nomor HP', value: (p) => dash(p.phone), nowrap: true, num: true },
      { label: 'Email', value: (p) => dash(p.email), wide: true },
      { label: 'BPJS', value: (p) => dash(p.statusBpjs) },
    ],
  },
  {
    key: 'sertifikat',
    label: 'Identitas sertifikat',
    columns: [
      { label: 'NISN', value: (p) => dash(p.nisnNim), nowrap: true, num: true },
      { label: 'Jurusan', value: (p) => dash(p.major?.name), wide: true },
      { label: 'Tempat lahir', value: (p) => dash(p.tempatLahir) },
      { label: 'Tanggal lahir', value: (p) => (p.tanggalLahir ? formatDate(p.tanggalLahir) : '–'), nowrap: true },
    ],
  },
  {
    key: 'dokumen',
    label: 'Dokumen dan kontak',
    columns: [
      doc('kartu_pelajar', 'Kartu pelajar'),
      doc('kk', 'KK'),
      doc('ktp', 'KTP'),
      doc('bpjs_tk', 'BPJS TK'),
      { label: 'Alamat', value: (p) => dash(p.alamat), wide: true },
      { label: 'Nomor HP orang tua', value: (p) => dash(p.phoneWali), nowrap: true, num: true },
    ],
  },
];
export const DEFAULT_KATEGORI = KATEGORI[0].key;
export const kategoriOf = (key) => KATEGORI.find((k) => k.key === key) ?? KATEGORI[0];
