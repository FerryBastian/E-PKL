// Template surat resmi, ditanam di kode (keputusan pengguna 2026-11-09): kalimatnya disamakan kata per kata dengan
// dokumen "SURAT PKL" dari klien (permintaan pengguna 2026-11-12: template yang sama dengan surat manual sebelumnya),
// termasuk istilah "Magang Kerja" dan "Kerja Praktek". Data contoh di dokumen diganti data surat. Setiap template
// menerima data surat dan mengembalikan paragraf:
// - string biasa, atau { runs: [[teks, tebal]] } untuk kalimat dengan bagian tebal;
// - { table: { columns, rows, widths } } untuk tabel bernomor (judul kolom ditulis persis seperti template);
// - { fields: [[label, nilai]] } untuk isian bertitik dua, { list: [...] } untuk daftar bernomor.
// `kepada: false` berarti surat tanpa tujuan dan `nomor: false` tanpa baris Nomor dan Perihal (surat keterangan, seperti
// template). Salah ketik di template ("atas nama: :", "Dilakukan") ikut ditulis apa adanya.
const PKL = 'Praktik Kerja Lapangan';
const numbered = (columns, rows, widths) => ({ table: { columns: ['NO', ...columns], rows: rows.map((row, i) => [String(i + 1), ...row]), widths } });
const upper = (text) => String(text ?? '').toUpperCase();
// Jenis pelanggaran di kalimat surat (2026-11-12): kategori nurturing atau pilihan HRD di Akhiri PKL. Tanpa kategori
// (surat yang dibuat sebelumnya) tetap "absensi" seperti template klien; Lainnya tanpa kata tambahan.
export const PELANGGARAN_KATEGORI = ['absensi', 'kedisiplinan', 'sikap_etika', 'k3', 'lainnya'];
const PELANGGARAN = { absensi: ' absensi', kedisiplinan: ' kedisiplinan', sikap_etika: ' sikap dan etika', k3: ' keselamatan kerja (K3)', lainnya: '' };
const jenisPelanggaran = (kategori) => PELANGGARAN[kategori ?? 'absensi'] ?? PELANGGARAN.absensi;
const pengembalianPenutup = (d) => [
  `Maka dari itu kami mengembalikan siswa tersebut ke ${d.instansi}. Siswa tersebut selesai lebih awal dalam kegiatan Praktek Kerja Lapangan di ${upper(d.perusahaan)} terhitung sejak tanggal ${d.sejak}.`,
  'Demikian surat ini kami sampaikan atas perhatiannya diucapkan terima kasih.',
];

export const letterTemplates = {
  balasan: {
    name: 'Surat balasan permohonan PKL',
    perihal: 'Surat Balasan Permohonan PKL',
    body: (d) => [
      'Dengan hormat,',
      `Berdasarkan surat pengajuan permohonan ${PKL} di ${d.perusahaan} yang diajukan kepada kami atas nama :`,
      numbered(['Nama', 'Jurusan'], d.peserta.map((p) => [p.nama, p.jurusan]), [49, 217, 185]),
      `Dengan ini kami memberikan izin kepada siswa tersebut untuk melakukan praktik kerja lapangan di ${d.perusahaan} dengan periode mulai ${d.mulai} - ${d.selesai}`,
      'Demikian surat balasan ini dibuat untuk dipergunakan sebagaimana mestinya.',
    ],
  },
  permohonan: {
    name: 'Surat permohonan PKL ke instansi',
    perihal: 'Surat Permohonan Magang Kerja',
    body: (d) => [
      'Dengan hormat,',
      `Berdasarkan kebutuhan perusahaan mengenai Magang Kerja, melalui surat ini kami ingin mengajukan permohonan untuk siswa ${d.instansi} agar dapat melaksanakan Magang Kerja di ${d.perusahaan}.`,
      numbered(['DIVISI', 'JUMLAH', 'JURUSAN'], d.kebutuhan.map((k) => [k.divisi, k.jumlah, k.jurusan]), [46, 194, 100, 110]),
      { runs: [['Sehubungan hal tersebut, kami berharap Bapak/Ibu dapat menyalurkan siswa tersebut pada periode ', false], [`${d.mulai} - ${d.selesai}`, true]] },
      'Demikian surat ini kami sampaikan untuk dapat ditindaklanjuti. Atas perhatian dan kerjasama kami ucapkan terima kasih.',
    ],
  },
  perpanjangan: {
    name: 'Surat perpanjangan PKL',
    perihal: 'Surat Perpanjangan PKL',
    body: (d) => [
      'Dengan hormat,',
      `Berdasarkan kebutuhan perusahaan serta masih diperlukannya dukungan tenaga PKL, maka kami mengajukan perpanjangan ${PKL} di ${d.perusahaan} atas nama:`,
      numbered(['NAMA', 'DIVISI'], d.peserta.map((p) => [p.nama, p.divisi]), [49, 217, 185]),
      { runs: [[`Dengan ini kami memberikan permohonan kepada siswa tersebut untuk melakukan perpanjangan ${PKL} di ${d.perusahaan} dengan periode mulai `, false], [`${d.mulai} - ${d.selesai}`, true]] },
      'Demikian surat balasan ini dibuat untuk dipergunakan sebagaimana mestinya',
    ],
  },
  pengembalian: {
    name: 'Surat pengembalian (ditarik instansi)',
    perihal: `Surat Pengembalian Siswa ${PKL}`,
    body: (d) => [
      'Dengan hormat,',
      // "Universitas" di template adalah instansi pada contohnya, jadi diisi nama instansi.
      `Berdasarkan surat yang diajukan kepada perusahaan mengenai Dilakukan penarikan oleh ${d.instansi} dalam kegiatan ${PKL} di ${upper(d.perusahaan)}, atas nama: :`,
      numbered(['NAMA', 'DIVISI'], d.peserta.map((p) => [p.nama, p.divisi]), [49, 217, 185]),
      ...pengembalianPenutup(d),
    ],
  },
  pengembalian_pelanggaran: {
    name: 'Surat pengembalian (pelanggaran)',
    perihal: `Surat Pengembalian Siswa ${PKL}`,
    body: (d) => [
      'Dengan hormat,',
      `Berdasarkan hasil keputusan manajemen perusahaan, mengenai pelanggaran${jenisPelanggaran(d.kategori)} yang dilakukan oleh siswa dalam kegiatan ${PKL} di ${upper(d.perusahaan)}, atas nama:`,
      numbered(['NAMA', 'DIVISI'], d.peserta.map((p) => [p.nama, p.divisi]), [49, 217, 185]),
      ...pengembalianPenutup(d),
    ],
  },
  pemberhentian: {
    name: 'Surat pemberhentian siswa PKL (dikeluarkan)',
    perihal: 'Surat Pemberhentian Siswa PKL',
    body: (d) => [
      'Dengan hormat,',
      `Sehubungan dengan pelaksanaan ${PKL} (PKL) siswa ${d.instansi} di ${upper(d.perusahaan)}, bersama surat ini kami sampaikan bahwa perusahaan memutuskan untuk mengakhiri pelaksanaan PKL terhadap siswa berikut:`,
      numbered(['Nama', 'Kategori Pelanggaran'], d.peserta.map((p) => [p.nama, p.pelanggaran]), [38, 219, 189]),
      // Kalimat catatan absensi hanya untuk kategori absensi (2026-11-12); surat tanpa kategori tetap seperti template klien.
      ['Keputusan tersebut diambil berdasarkan hasil pemantauan dan evaluasi Perusahaan terhadap kedisiplinan serta kepatuhan siswa selama menjalani kegiatan PKL.',
        ...((d.kategori ?? 'absensi') === 'absensi' ? ['Berdasarkan catatan absensi yang ada, ditemukan ketidakhadiran siswa tanpa disertai keterangan atau pemberitahuan yang dapat dipertanggungjawabkan.'] : [])].join(' '),
      'Demikian surat balasan ini dibuat untuk dipergunakan sebagaimana mestinya.',
    ],
  },
  keterangan_pkl: {
    name: 'Surat keterangan PKL',
    perihal: 'Surat Keterangan PKL',
    kepada: false,
    nomor: false,
    body: (d) => [
      'Yang bertanda tangan di bawah ini:',
      { fields: [['Nama', d.penandaTangan], ['Jabatan', d.jabatan]] },
      'Dengan ini menyatakan bahwa:',
      { fields: [['Nama', d.nama], ['Instansi', d.instansi]] },
      { runs: [['Telah melaksanakan ', false], ['Kerja Praktek ', true], ['di ', false], [upper(d.perusahaan), true], [' pada:', false]] },
      { fields: [['Periode Magang Kerja', `${d.mulai} - ${d.selesai}`], ['Divisi', d.divisi]] },
      'Selama melaksanakan Kerja Praktek, yang bersangkutan menunjukkan sikap dan kinerja yang baik, serta telah mempelajari beberapa kompetensi, antara lain:',
      'Kompetensi Keahlian yang Dipelajari:',
      // Kompetensi dan predikat dari penilaian yang sudah diverifikasi HRD; tanpa itu nomor 1 sampai 5 dan predikat
      // dibiarkan kosong seperti template, untuk diisi tangan.
      { list: d.kompetensi?.length ? d.kompetensi : ['', '', '', '', ''] },
      'Berdasarkan penilaian dari pembimbing, peserta memperoleh:',
      { runs: [['Predikat Umum: ', false], [upper(d.predikat ?? ''), true]] },
      { runs: [['Surat ini dibuat sebagai bukti bahwa yang bersangkutan ', false], [`benar melaksanakan Kerja Praktek di ${d.perusahaan}`, true], [' dan dapat digunakan sebagaimana mestinya.', false]] },
    ],
  },
};

export const letterTypes = Object.keys(letterTemplates);
