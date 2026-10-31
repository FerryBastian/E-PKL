// Template bawaan per jenis surat. Seed menyalinnya ke tabel letter_templates; jika tabel belum berisi
// template aktif untuk suatu jenis, modul surat memakai isi di sini. Paragraf dipisah baris kosong,
// dan baris {{tabel_peserta}} diganti tabel data peserta.
export const defaultLetterTemplates = {
  balasan: {
    name: 'Surat balasan penerimaan PKL',
    perihal: 'Balasan Permohonan Praktik Kerja Lapangan',
    variables: ['sekolah', 'no_registrasi', 'nama_peserta', 'kode_peserta', 'nisn_nim', 'jurusan', 'penempatan', 'periode'],
    body: `Dengan hormat,

Menindaklanjuti permohonan Praktik Kerja Lapangan (PKL) dari {{sekolah}} dengan nomor registrasi {{no_registrasi}}, kami sampaikan bahwa siswa berikut DITERIMA untuk melaksanakan PKL di perusahaan kami:

{{tabel_peserta}}

Peserta diminta melengkapi data diri, rekening, dan dokumen melalui tautan yang dikirim ke email peserta, lalu mengikuti pembekalan sesuai undangan dari HRD. Selama PKL, peserta mengikuti tata tertib dan jam kerja yang berlaku di perusahaan.

Demikian surat ini kami sampaikan. Atas perhatian dan kerja samanya kami ucapkan terima kasih.`,
  },
};
