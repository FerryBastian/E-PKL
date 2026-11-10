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

// `filters` adalah kalimat filter yang dipakai (mis. "Status Aktif, Divisi Produksi"), ditulis di baris kedua supaya
// pembaca file tahu isinya tidak selalu seluruh peserta.
export async function participantsWorkbook(rows, { judul, filters }) {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('Master Data PKL');
  sheet.addRow([judul]).font = { bold: true, size: 13 };
  sheet.addRow([`${rows.length} peserta. ${filters ? `Filter: ${filters}.` : 'Tanpa filter: semua status.'}`]);
  sheet.addRow([]);
  const header = sheet.addRow(COLUMNS.map((c) => c.header));
  header.font = { bold: true };
  COLUMNS.forEach((c, i) => { sheet.getColumn(i + 1).width = c.width; });
  // NIK, NISN, rekening, dan nomor HP ditulis sebagai teks supaya angka nol di depan dan digit panjang tidak berubah.
  // exceljs menyimpan string sebagai teks biasa, termasuk yang diawali karakter rumus; tanggal tetap string ISO.
  rows.forEach((p, i) => sheet.addRow(COLUMNS.map((c) => c.value(p, i) ?? null)));
  sheet.views = [{ state: 'frozen', ySplit: 4, xSplit: 3 }];
  sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: COLUMNS.length } };
  return Buffer.from(await book.xlsx.writeBuffer());
}
