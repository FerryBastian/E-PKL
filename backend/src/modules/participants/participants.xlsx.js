import ExcelJS from 'exceljs';

// Excel Master Data PKL (review klien butir 1): semua kolom yang dipegang HRD, mengikuti sheet DATA DIRI PKL klien.
// Baris sudah tersaring sesuai filter di halaman Master Data; NIK dan rekening sudah terdekripsi oleh service.
const STATUS = {
  menunggu_data: 'Menunggu Data', data_lengkap: 'Data Lengkap', siap_mulai: 'Siap Mulai', aktif: 'Aktif', selesai: 'Selesai',
  mengundurkan_diri: 'Mengundurkan Diri', dikembalikan: 'Dikembalikan',
};
const DOCUMENT = { kartu_pelajar: 'Kartu pelajar', kk: 'KK', ktp: 'KTP', bpjs_tk: 'BPJS TK', surat_pernyataan: 'Surat pernyataan' };
// Surat pernyataan: dokumen yang diunggah di E-PKL lebih dulu, lalu tanda dari sheet klien untuk peserta impor.
function statementStatus(p) {
  const doc = p.documents.find((d) => d.type === 'surat_pernyataan');
  if (doc) return doc.status === 'terverifikasi' ? 'Sudah' : doc.status === 'ditolak' ? 'Ditolak' : 'Menunggu verifikasi';
  if (p.suratPernyataan === null || p.suratPernyataan === undefined) return null;
  return p.suratPernyataan ? 'Sudah' : 'Belum';
}
const DOCUMENT_STATUS = { belum: 'belum', diunggah: 'menunggu verifikasi', terverifikasi: 'terverifikasi', ditolak: 'ditolak' };
const OWNER = { sendiri: 'Sendiri', orang_tua: 'Orang tua' };

export const COLUMNS = [
  { header: 'No', width: 5, value: (p, i) => i + 1 },
  { header: 'Kode peserta', width: 15, value: (p) => p.kodePeserta },
  { header: 'Nama', width: 28, value: (p) => p.nama },
  { header: 'Nama sesuai KTP/KK', width: 28, value: (p) => p.namaKtp },
  { header: 'Status', width: 17, value: (p) => STATUS[p.status] ?? p.status },
  { header: 'NIK', width: 19, value: (p) => p.nik },
  { header: 'NISN/NIM', width: 14, value: (p) => p.nisnNim },
  { header: 'Tempat lahir', width: 16, value: (p) => p.tempatLahir },
  { header: 'Tanggal lahir', width: 13, value: (p) => p.tanggalLahir },
  { header: 'Alamat', width: 36, value: (p) => p.alamat },
  { header: 'No HP', width: 15, value: (p) => p.phone },
  { header: 'No HP wali', width: 15, value: (p) => p.phoneWali },
  { header: 'Email', width: 28, value: (p) => p.email },
  { header: 'Sekolah/kampus', width: 30, value: (p) => p.school?.name },
  { header: 'Jurusan', width: 24, value: (p) => p.major?.name },
  { header: 'Divisi', width: 18, value: (p) => p.division?.name },
  { header: 'Workshop', width: 22, value: (p) => p.workshop?.name },
  { header: 'PIC', width: 18, value: (p) => p.pic },
  { header: 'Keterangan', width: 30, value: (p) => p.keterangan },
  { header: 'Tanggal masuk', width: 13, value: (p) => p.tanggalMasuk },
  { header: 'Tanggal selesai', width: 13, value: (p) => p.tanggalSelesai },
  { header: 'Bank', width: 22, value: (p) => p.bankName },
  { header: 'No rekening', width: 19, value: (p) => p.noRekening },
  { header: 'Nama pemilik rekening', width: 26, value: (p) => p.namaPemilikRekening },
  { header: 'Pemilik rekening', width: 14, value: (p) => OWNER[p.hubunganPemilik] ?? null },
  { header: 'Status BPJS', width: 16, value: (p) => p.statusBpjs },
  { header: 'Surat pernyataan', width: 15, value: statementStatus },
  { header: 'Nama orang tua/wali', width: 24, value: (p) => p.namaOrangTua },
  { header: 'Pekerjaan orang tua/wali', width: 20, value: (p) => p.pekerjaanOrangTua },
  { header: 'Pilihan uang saku', width: 18, value: (p) => (p.butuhUangSaku === true ? 'Membutuhkan' : p.butuhUangSaku === false ? 'Tidak membutuhkan' : null) },
  { header: 'Alasan pilihan uang saku', width: 30, value: (p) => p.alasanUangSaku },
  { header: 'Akun DBIS', width: 11, value: (p) => (p.dbisStatus === 'aktif' ? 'Aktif' : 'Belum') },
  {
    header: 'Dokumen', width: 40,
    value: (p) => p.documents.map((d) => `${DOCUMENT[d.type] ?? d.type} ${DOCUMENT_STATUS[d.status] ?? d.status}`).join(', ') || null,
  },
  { header: 'No registrasi pengajuan', width: 22, value: (p) => p.applicant?.noRegistrasiPeserta },
  { header: 'Asal data', width: 14, value: (p) => (p.importedAt ? 'Impor sheet' : 'Pengajuan') },
];

// Data Diri PKL per kategori (permintaan klien 2026-11-10): rekening untuk uang saku, identitas untuk BPJS (ditarik
// petugas BPJS), data sertifikat, serta dokumen dan kontak. Setiap kategori diawali identitas dan tempat PKL.
// Kolom BPJS mengikuti template BPJS di sheet klien: tanggal lahir DD-MM-YYYY dan nomor HP diawali 08.
const dmy = (date) => (date ? date.split('-').reverse().join('-') : null);
export function phone08(value) {
  if (!value) return null;
  const digits = String(value).replace(/\D/g, '');
  if (digits.startsWith('62')) return `0${digits.slice(2)}`;
  if (digits.startsWith('8')) return `0${digits}`;
  return digits || null;
}
const documentStatus = (type) => (p) => {
  const doc = p.documents.find((d) => d.type === type);
  return doc ? DOCUMENT_STATUS[doc.status] ?? doc.status : 'belum';
};
const BASE = [
  { header: 'No', width: 5, value: (p, i) => i + 1 },
  { header: 'Nama', width: 28, value: (p) => p.nama },
  { header: 'Asal sekolah', width: 30, value: (p) => p.school?.name },
  { header: 'Mulai', width: 12, value: (p) => p.tanggalMasuk },
  { header: 'Selesai', width: 12, value: (p) => p.tanggalSelesai },
  { header: 'Area workshop', width: 22, value: (p) => p.workshop?.name },
  { header: 'Divisi', width: 22, value: (p) => p.division?.name },
];
// Kolom setiap kategori HANYA kolom sheet DATA DIRI PKL klien, dengan nama yang sama (kesepakatan klien 2026-11-10).
// Tanggal lahir DD-MM-YYYY dan nomor HP diawali 08 mengikuti template BPJS klien; judul kolomnya tetap nama di sheet.
export const DATA_DIRI = {
  'uang-saku': {
    label: 'Uang saku',
    columns: [
      { header: 'No rekening', width: 19, value: (p) => p.noRekening },
      { header: 'Bank', width: 18, value: (p) => p.bankName },
      { header: 'A.n', width: 26, value: (p) => p.namaPemilikRekening },
    ],
  },
  bpjs: {
    label: 'BPJS',
    columns: [
      { header: 'NIK', width: 19, value: (p) => p.nik },
      { header: 'Nama (sesuai KTP/KK)', width: 28, value: (p) => p.namaKtp },
      { header: 'Tanggal lahir', width: 14, value: (p) => dmy(p.tanggalLahir) },
      { header: 'Nomor HP', width: 15, value: (p) => phone08(p.phone) },
      { header: 'Email', width: 28, value: (p) => p.email },
    ],
  },
  sertifikat: {
    label: 'Identitas sertifikat',
    columns: [
      { header: 'NISN', width: 14, value: (p) => p.nisnNim },
      { header: 'Tanggal lahir', width: 14, value: (p) => dmy(p.tanggalLahir) },
    ],
  },
  dokumen: {
    label: 'Dokumen dan kontak',
    columns: [
      { header: 'Kartu pelajar', width: 18, value: documentStatus('kartu_pelajar') },
      { header: 'Kartu keluarga (KK)', width: 20, value: documentStatus('kk') },
      { header: 'KTP', width: 18, value: documentStatus('ktp') },
      { header: 'BPJS Ketenagakerjaan', width: 22, value: documentStatus('bpjs_tk') },
      { header: 'Alamat', width: 36, value: (p) => p.alamat },
      { header: 'Nomor HP ortu', width: 15, value: (p) => p.phoneWali },
    ],
  },
};
export const dataDiriColumns = (kategori) => [...BASE, ...DATA_DIRI[kategori].columns];

// PKL Berjalan (koreksi klien 2026-11-11): kolom dan urutan sama dengan tab "PKL Berjalan 2026 (new)" di sheet klien.
// Keterangan berisi catatan HRD; Sertifikat berisi status penilaian akhir yang menjadi dasar sertifikat.
// Label sama dengan halaman Penilaian dan sertifikat.
const SERTIFIKAT = { menunggu_verifikasi: 'Menunggu Verifikasi HRD', perlu_perbaikan: 'Perlu Perbaikan', siap_diunduh: 'Siap Diunduh' };
export const BERJALAN_COLUMNS = [
  { header: 'No', width: 5, value: (p, i) => i + 1 },
  { header: 'Nama', width: 28, value: (p) => p.nama },
  { header: 'Asal sekolah', width: 30, value: (p) => p.school?.name },
  { header: 'Mulai magang', width: 13, value: (p) => p.tanggalMasuk },
  { header: 'Selesai magang', width: 14, value: (p) => p.tanggalSelesai },
  { header: 'Area workshop', width: 22, value: (p) => p.workshop?.name },
  { header: 'Divisi', width: 22, value: (p) => p.division?.name },
  { header: 'Keterangan', width: 30, value: (p) => p.keterangan },
  { header: 'Sertifikat', width: 22, value: (p) => SERTIFIKAT[p.statusSertifikat] ?? 'Belum Dinilai' },
  { header: 'Jurusan', width: 24, value: (p) => p.major?.name },
  { header: 'PIC', width: 18, value: (p) => p.penanggungJawab },
];

// `filters` adalah kalimat filter yang dipakai (mis. "Status Aktif, Divisi Produksi"), ditulis di baris kedua supaya
// pembaca file tahu isinya tidak selalu seluruh peserta.
export async function participantsWorkbook(rows, { judul, filters, columns = COLUMNS, sheetName = 'Master Data PKL', frozen = 3 }) {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet(sheetName);
  sheet.addRow([judul]).font = { bold: true, size: 13 };
  sheet.addRow([`${rows.length} peserta. ${filters ? `Filter: ${filters}.` : 'Tanpa filter: semua status.'}`]);
  sheet.addRow([]);
  const header = sheet.addRow(columns.map((c) => c.header));
  header.font = { bold: true };
  columns.forEach((c, i) => { sheet.getColumn(i + 1).width = c.width; });
  // NIK, NISN, rekening, dan nomor HP ditulis sebagai teks supaya angka nol di depan dan digit panjang tidak berubah.
  // exceljs menyimpan string sebagai teks biasa, termasuk yang diawali karakter rumus; tanggal tetap string ISO.
  rows.forEach((p, i) => sheet.addRow(columns.map((c) => c.value(p, i) ?? null)));
  sheet.views = [{ state: 'frozen', ySplit: 4, xSplit: frozen }];
  sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: columns.length } };
  return Buffer.from(await book.xlsx.writeBuffer());
}
