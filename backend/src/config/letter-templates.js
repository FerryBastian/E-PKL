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
  permohonan: {
    name: 'Surat permohonan peserta PKL ke sekolah',
    perihal: 'Permohonan Peserta Praktik Kerja Lapangan',
    variables: ['sekolah', 'penempatan', 'jurusan', 'jumlah', 'periode', 'batas'],
    body: `Dengan hormat,

Sehubungan dengan kebutuhan peserta Praktik Kerja Lapangan (PKL) di perusahaan kami, kami mengajukan permohonan kepada {{sekolah}} untuk mengirimkan siswa dengan ketentuan berikut:

{{tabel_peserta}}

Pendaftaran dilakukan melalui portal E-PKL paling lambat {{batas}}. Sekolah perlu memiliki MOU yang masih berlaku dengan perusahaan.

Demikian permohonan ini kami sampaikan. Atas perhatian dan kerja samanya kami ucapkan terima kasih.`,
  },
  keterangan_pkl: {
    name: 'Surat keterangan pelaksanaan PKL',
    perihal: 'Keterangan Pelaksanaan Praktik Kerja Lapangan',
    variables: ['nama_peserta', 'sekolah'],
    body: `Dengan hormat,

Yang bertanda tangan di bawah ini menerangkan bahwa:

{{tabel_peserta}}

telah melaksanakan Praktik Kerja Lapangan (PKL) di perusahaan kami pada periode tersebut di atas.

Demikian surat keterangan ini dibuat untuk dipergunakan sebagaimana mestinya.`,
  },
  pengembalian: {
    name: 'Surat pengembalian peserta PKL',
    perihal: 'Pengembalian Peserta Praktik Kerja Lapangan',
    variables: ['sekolah', 'alasan'],
    body: `Dengan hormat,

Bersama surat ini kami sampaikan bahwa peserta Praktik Kerja Lapangan (PKL) dari {{sekolah}} berikut kami kembalikan ke sekolah:

{{tabel_peserta}}

Alasan pengembalian: {{alasan}}

Demikian surat ini kami sampaikan. Atas perhatian dan kerja samanya kami ucapkan terima kasih.`,
  },
  perpanjangan: {
    name: 'Surat perpanjangan masa PKL',
    perihal: 'Perpanjangan Masa Praktik Kerja Lapangan',
    variables: ['sekolah', 'alasan'],
    body: `Dengan hormat,

Bersama surat ini kami sampaikan bahwa masa Praktik Kerja Lapangan (PKL) peserta dari {{sekolah}} berikut diperpanjang:

{{tabel_peserta}}

Alasan perpanjangan: {{alasan}}

Ketentuan lain selama PKL tetap berlaku. Demikian surat ini kami sampaikan. Atas perhatian dan kerja samanya kami ucapkan terima kasih.`,
  },
};
