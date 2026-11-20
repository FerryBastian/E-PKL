// Ketentuan yang berlaku untuk semua peserta PKL, dipakai bagian Ketentuan beranda publik dan detail lowongan supaya
// keduanya tidak pernah berbeda.
// Jam kerja dari workflow klien bagian 10. Sejak 2026-11-20 (permintaan klien) peserta perempuan bekerja non-shift,
// hanya jam pagi, dan peserta laki-laki mengikuti shift pagi atau malam.
export const workHours = [
  { day: 'Senin sampai Jumat', hours: '7 jam', nonShift: '08.00-16.00', shift: ['08.00-16.00', '16.00-00.00'] },
  { day: 'Sabtu', hours: '5 jam', nonShift: '08.00-14.00', shift: ['08.00-14.00', '14.00-20.00'] },
  { day: 'Minggu', hours: 'Libur', nonShift: null, shift: [] },
];
export const shiftRule = 'Peserta perempuan bekerja non-shift, mulai pukul 08.00. Peserta laki-laki mengikuti shift yang ditetapkan workshop penempatannya.';
// Lama PKL (permintaan klien 2026-11-20); tanggal pasti tetap mengikuti program dan surat balasan.
export const periodRule = 'Periode PKL 4 sampai 6 bulan.';
// Dokumen data diri (settings participant_documents). Surat pernyataan wajib sejak 2026-11-10, opsional untuk mahasiswa.
export const documents = [
  { name: 'Kartu pelajar atau KTM', required: true },
  { name: 'Kartu Keluarga', required: true },
  // Sejak 2026-11-20 ditandatangani peserta di sistem saat pembekalan, tidak diunggah.
  { name: 'Surat pernyataan', required: true, note: 'ditandatangani saat pembekalan' },
  { name: 'KTP', required: false },
  { name: 'Kartu BPJS Ketenagakerjaan', required: false },
];
export const bankRule = 'Rekening bank atas nama sendiri atau orang tua. Dompet digital (e-wallet) tidak diterima.';
