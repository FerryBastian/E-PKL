// Ketentuan yang berlaku untuk semua peserta PKL, dipakai bagian Ketentuan beranda publik dan detail lowongan supaya
// keduanya tidak pernah berbeda.
export const workHours = [
  { day: 'Senin sampai Jumat', hours: '7 jam', shift: '08.00-16.00 atau 16.00-00.00' },
  { day: 'Sabtu', hours: '5 jam', shift: '08.00-14.00 atau 14.00-20.00' },
  { day: 'Minggu', hours: 'Libur', shift: '-' },
];
// Dokumen data diri (settings participant_documents). Surat pernyataan wajib sejak 2026-11-10, opsional untuk mahasiswa.
export const documents = [
  { name: 'Kartu pelajar atau KTM', required: true },
  { name: 'Kartu Keluarga', required: true },
  { name: 'Surat pernyataan bermaterai', required: true, note: 'tidak wajib untuk mahasiswa' },
  { name: 'KTP', required: false },
  { name: 'Kartu BPJS Ketenagakerjaan', required: false },
];
export const bankRule = 'Rekening bank atas nama sendiri atau orang tua. Dompet digital (e-wallet) tidak diterima.';
