import Certificate from '@carbon/icons/es/certificate/20';
import DocumentAttachment from '@carbon/icons/es/document--attachment/20';
import HealthCross from '@carbon/icons/es/health-cross/20';
import Wallet from '@carbon/icons/es/wallet/20';
import { formatDate } from '../../lib/format';

// Data Diri PKL dibagi empat kategori (permintaan klien 2026-11-10): rekening untuk uang saku, identitas untuk BPJS
// (ditarik petugas BPJS), data sertifikat, serta dokumen dan kontak. Setiap kategori didahului identitas dan tempat PKL
// (kolom dasar di DataDiriRows). Tabel hanya memuat kolom yang terbaca penuh tanpa digeser (permintaan pengguna
// 2026-12-29); email, alamat, dan nomor HP ortu dibaca di laci detail. Excel (participants.xlsx.js) tetap lengkap.
const dash = (value) => value || '–';
const DOC_STATE = {
  terverifikasi: { label: 'Terverifikasi', cls: 'text-sukses' },
  diunggah: { label: 'Menunggu', cls: 'font-medium text-warn' },
  ditolak: { label: 'Ditolak', cls: 'font-medium text-bahaya' },
};
const docState = (p, type) => DOC_STATE[p.documents.find((d) => d.type === type)?.status] ?? { label: 'Belum', cls: 'text-teks-lembut' };
const doc = (type, label) => ({ label, value: (p) => docState(p, type).label, cls: (p) => docState(p, type).cls });

// Kolom setiap kategori HANYA kolom sheet DATA DIRI PKL klien, dengan nama yang sama (kesepakatan klien 2026-11-10);
// jangan menambah kolom yang tidak ada di sheet.
export const KATEGORI = [
  {
    key: 'uang-saku',
    label: 'Uang saku',
    icon: Wallet,
    hint: 'No rekening, bank, dan atas nama',
    columns: [
      { label: 'No rekening', value: (p) => dash(p.noRekening), num: true },
      { label: 'Bank', value: (p) => dash(p.bankName) },
      { label: 'A.n', value: (p) => dash(p.namaPemilikRekening) },
    ],
  },
  {
    key: 'bpjs',
    label: 'BPJS',
    icon: HealthCross,
    hint: 'NIK, nama sesuai KTP/KK, tanggal lahir, dan nomor HP',
    columns: [
      { label: 'NIK', value: (p) => dash(p.nik), num: true },
      { label: 'Nama (sesuai KTP/KK)', value: (p) => dash(p.namaKtp) },
      { label: 'Tanggal lahir', value: (p) => (p.tanggalLahir ? formatDate(p.tanggalLahir) : '–'), num: true },
      { label: 'Nomor HP', value: (p) => dash(p.phone), num: true },
    ],
  },
  {
    key: 'sertifikat',
    label: 'Identitas sertifikat',
    icon: Certificate,
    hint: 'NISN dan tanggal lahir',
    columns: [
      { label: 'NISN', value: (p) => dash(p.nisnNim), num: true },
      { label: 'Tanggal lahir', value: (p) => (p.tanggalLahir ? formatDate(p.tanggalLahir) : '–'), num: true },
    ],
  },
  {
    key: 'dokumen',
    label: 'Dokumen dan kontak',
    icon: DocumentAttachment,
    hint: 'Kartu pelajar, KK, KTP, dan BPJS Ketenagakerjaan; alamat dan kontak di detail',
    columns: [
      doc('kartu_pelajar', 'Kartu pelajar'),
      doc('kk', 'Kartu keluarga (KK)'),
      doc('ktp', 'KTP'),
      doc('bpjs_tk', 'BPJS Ketenagakerjaan'),
    ],
  },
];
export const DEFAULT_KATEGORI = KATEGORI[0].key;
export const kategoriOf = (key) => KATEGORI.find((k) => k.key === key) ?? KATEGORI[0];
