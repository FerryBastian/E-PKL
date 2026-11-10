// Template surat resmi, ditanam di kode (keputusan pengguna 2026-11-09): isinya mengikuti dokumen "SURAT PKL" dari klien
// (review 2026-11-09) dan tidak diubah lewat aplikasi. Setiap template menerima data surat dan mengembalikan paragraf:
// string biasa, { table: { columns, rows } } untuk tabel bernomor, atau { fields: [[label, nilai]] } untuk isian bertitik dua.
// `kepada: false` berarti surat tanpa tujuan (surat keterangan), dengan `title` di atas nomor.
const PKL = 'Praktik Kerja Lapangan';
const numbered = (columns, rows) => ({ table: { columns: ['No', ...columns], rows: rows.map((row, i) => [String(i + 1), ...row]) } });
const pengembalianPenutup = (d) => [
  `Maka dari itu kami mengembalikan siswa tersebut ke ${d.instansi}. Siswa tersebut selesai lebih awal dalam kegiatan ${PKL} di ${d.perusahaan} terhitung sejak tanggal ${d.sejak}.`,
  'Demikian surat ini kami sampaikan. Atas perhatiannya kami ucapkan terima kasih.',
];

export const letterTemplates = {
  balasan: {
    name: 'Surat balasan permohonan PKL',
    perihal: 'Surat Balasan Permohonan PKL',
    body: (d) => [
      'Dengan hormat,',
      `Berdasarkan surat pengajuan permohonan ${PKL} di ${d.perusahaan} yang diajukan kepada kami atas nama:`,
      numbered(['Nama', 'Jurusan'], d.peserta.map((p) => [p.nama, p.jurusan])),
      `Dengan ini kami memberikan izin kepada siswa tersebut untuk melakukan ${PKL} di ${d.perusahaan} dengan periode ${d.mulai} sampai ${d.selesai}.`,
      'Demikian surat balasan ini dibuat untuk dipergunakan sebagaimana mestinya.',
    ],
  },
  permohonan: {
    name: 'Surat permohonan PKL ke instansi',
    perihal: 'Surat Permohonan PKL',
    body: (d) => [
      'Dengan hormat,',
      `Berdasarkan kebutuhan perusahaan mengenai ${PKL} (PKL), melalui surat ini kami mengajukan permohonan kepada ${d.instansi} agar siswanya dapat melaksanakan PKL di ${d.perusahaan}.`,
      numbered(['Divisi', 'Jumlah', 'Jurusan'], d.kebutuhan.map((k) => [k.divisi, k.jumlah, k.jurusan])),
      `Sehubungan dengan hal tersebut, kami berharap Bapak/Ibu dapat menyalurkan siswa tersebut pada periode ${d.mulai} sampai ${d.selesai}. Pendaftaran siswa dilakukan melalui portal E-PKL paling lambat ${d.batas}.`,
      'Demikian surat ini kami sampaikan untuk dapat ditindaklanjuti. Atas perhatian dan kerja samanya kami ucapkan terima kasih.',
    ],
  },
  perpanjangan: {
    name: 'Surat perpanjangan PKL',
    perihal: 'Surat Perpanjangan PKL',
    body: (d) => [
      'Dengan hormat,',
      `Berdasarkan kebutuhan perusahaan serta masih diperlukannya dukungan tenaga PKL, kami mengajukan perpanjangan ${PKL} di ${d.perusahaan} atas nama:`,
      numbered(['Nama', 'Divisi'], d.peserta.map((p) => [p.nama, p.divisi])),
      `Dengan ini kami mengajukan perpanjangan ${PKL} bagi siswa tersebut di ${d.perusahaan} dengan periode ${d.mulai} sampai ${d.selesai}.`,
      'Demikian surat ini dibuat untuk dipergunakan sebagaimana mestinya.',
    ],
  },
  pengembalian: {
    name: 'Surat pengembalian (ditarik instansi)',
    perihal: `Surat Pengembalian Siswa ${PKL}`,
    body: (d) => [
      'Dengan hormat,',
      `Berdasarkan surat yang diajukan kepada perusahaan mengenai penarikan siswa oleh ${d.instansi} dari kegiatan ${PKL} di ${d.perusahaan}, atas nama:`,
      numbered(['Nama', 'Divisi'], d.peserta.map((p) => [p.nama, p.divisi])),
      ...pengembalianPenutup(d),
    ],
  },
  pengembalian_pelanggaran: {
    name: 'Surat pengembalian (pelanggaran)',
    perihal: `Surat Pengembalian Siswa ${PKL}`,
    body: (d) => [
      'Dengan hormat,',
      `Berdasarkan hasil keputusan manajemen perusahaan mengenai pelanggaran yang dilakukan oleh siswa dalam kegiatan ${PKL} di ${d.perusahaan}, atas nama:`,
      numbered(['Nama', 'Divisi', 'Pelanggaran'], d.peserta.map((p) => [p.nama, p.divisi, p.pelanggaran])),
      ...pengembalianPenutup(d),
    ],
  },
  pemberhentian: {
    name: 'Surat pemberhentian siswa PKL (dikeluarkan)',
    perihal: 'Surat Pemberhentian Siswa PKL',
    body: (d) => [
      'Dengan hormat,',
      `Sehubungan dengan pelaksanaan ${PKL} (PKL) siswa ${d.instansi} di ${d.perusahaan}, bersama surat ini kami sampaikan bahwa perusahaan memutuskan untuk mengakhiri pelaksanaan PKL terhadap siswa berikut:`,
      numbered(['Nama', 'Kategori Pelanggaran'], d.peserta.map((p) => [p.nama, p.pelanggaran])),
      'Keputusan tersebut diambil berdasarkan hasil pemantauan dan evaluasi perusahaan terhadap kedisiplinan serta kepatuhan siswa selama menjalani kegiatan PKL.',
      'Demikian surat ini dibuat untuk dipergunakan sebagaimana mestinya.',
    ],
  },
  keterangan_pkl: {
    name: 'Surat keterangan PKL',
    perihal: 'Surat Keterangan PKL',
    title: 'SURAT KETERANGAN',
    kepada: false,
    body: (d) => [
      'Yang bertanda tangan di bawah ini:',
      { fields: [['Nama', d.penandaTangan], ['Jabatan', d.jabatan]] },
      'Dengan ini menyatakan bahwa:',
      { fields: [['Nama', d.nama], ['Instansi', d.instansi]] },
      `Telah melaksanakan ${PKL} di ${d.perusahaan} pada:`,
      { fields: [['Periode', `${d.mulai} sampai ${d.selesai}`], ['Divisi', d.divisi]] },
      // Kompetensi dan predikat (template klien) hanya bila penilaian akhir sudah diverifikasi HRD.
      ...(d.kompetensi?.length ? [
        `Selama melaksanakan ${PKL}, yang bersangkutan menunjukkan sikap dan kinerja yang baik, serta telah mempelajari beberapa kompetensi, antara lain:`,
        'Kompetensi Keahlian yang Dipelajari:',
        { list: d.kompetensi },
        'Berdasarkan penilaian dari pembimbing, peserta memperoleh:',
        { fields: [['Predikat Umum', (d.predikat ?? '-').toUpperCase()]] },
      ] : [`Selama melaksanakan ${PKL}, yang bersangkutan menunjukkan sikap dan kinerja yang baik.`]),
      `Surat ini dibuat sebagai bukti bahwa yang bersangkutan benar melaksanakan ${PKL} di ${d.perusahaan} dan dapat digunakan sebagaimana mestinya.`,
    ],
  },
};

export const letterTypes = Object.keys(letterTemplates);
