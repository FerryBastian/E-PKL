import { createRequire } from 'node:module';
import PDFDocument from 'pdfkit';

const require = createRequire(import.meta.url);
const fonts = {
  regular: require.resolve('@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff'),
  semibold: require.resolve('@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff'),
};
const TEXT = '#172B4D';
const MUTED = '#6B778C';
const LINE = '#405675';
const SIZE = 10.5;

// Isi pernyataan mengikuti template klien "SURAT PERNYATAAN PKL" (review butir 7).
const POINTS = [
  'Akan menjalankan dengan disiplin dan melaksanakan tugas dengan penuh rasa tanggung jawab.',
  'Wajib menjaga kerahasiaan perusahaan seperti data perusahaan, inventaris perusahaan, ataupun informasi lainnya.',
  'Akan menjaga nama baik diri sendiri, keluarga dan sekolah.',
  'Bersedia melaksanakan praktik dengan sistem shift.',
  'Sanggup menaati segala peraturan sekolah dan DU/DI.',
  'Saya tidak mengambil foto/video tanpa persetujuan dari pembimbing lapangan.',
  'Tidak merokok, tidak memakai make-up, tidak meminum minuman keras, tidak memakai atau terlibat NARKOBA.',
  'Menaati dan menjaga etika, norma, serta tata krama yang berlaku selama melaksanakan Praktik Kerja Lapangan (PKL), baik di lingkungan perusahaan maupun di lingkungan tempat tinggal (kontrakan/kost).',
];

// Kotak pilihan uang saku; yang dipilih siswa diberi tanda silang supaya tetap terbaca setelah dicetak hitam-putih.
function checkbox(doc, x, y, checked) {
  doc.rect(x, y, 10, 10).lineWidth(0.8).strokeColor(LINE).stroke();
  if (checked) doc.moveTo(x + 2, y + 2).lineTo(x + 8, y + 8).moveTo(x + 8, y + 2).lineTo(x + 2, y + 8).lineWidth(1.2).stroke();
}

// Surat pernyataan A4 terisi data siswa: identitas, delapan butir pernyataan, pilihan uang saku, lalu tempat tanda
// tangan orang tua/wali, siswa (di atas materai 10.000), dan guru pembimbing. Tanggal dibiarkan kosong untuk ditulis
// saat ditandatangani.
export function renderStatementPdf({ company, peserta }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margins: { top: 40, bottom: 40, left: 56, right: 56 }, info: { Title: `Surat pernyataan PKL ${peserta.nama}`, Author: company.name } });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.registerFont('regular', fonts.regular);
    doc.registerFont('semibold', fonts.semibold);
    const left = doc.page.margins.left;
    const width = doc.page.width - left - doc.page.margins.right;

    doc.font('semibold').fontSize(13).fillColor(TEXT).text('SURAT PERNYATAAN', left, doc.y, { width, align: 'center', underline: true });
    doc.moveDown(0.7);
    doc.font('regular').fontSize(SIZE).text('Yang bertanda tangan di bawah ini:', left, doc.y, { width });
    doc.moveDown(0.5);
    const fields = [
      ['Nama', peserta.nama],
      ['Tempat, tanggal lahir', [peserta.tempatLahir, peserta.tanggalLahir].filter(Boolean).join(', ')],
      ['Asal universitas/sekolah', peserta.sekolah],
      ['Nama orang tua/wali', peserta.namaOrangTua],
      ['Pekerjaan orang tua/wali', peserta.pekerjaanOrangTua],
      ['Alamat', peserta.alamat],
    ];
    for (const [label, value] of fields) {
      const y = doc.y;
      doc.text(label, left + 16, y, { width: 150 });
      doc.text(`: ${value ?? ''}`, left + 170, y, { width: width - 170 });
      doc.moveDown(0.25);
    }
    doc.moveDown(0.4);
    doc.text('Dengan sungguh-sungguh dan penuh kesadaran:', left, doc.y, { width });
    doc.moveDown(0.4);
    doc.font('semibold').fontSize(12).text('MENYATAKAN', left, doc.y, { width, align: 'center', underline: true });
    doc.moveDown(0.5);
    doc.font('regular').fontSize(SIZE).text('Bahwa selama mengikuti Praktik Kerja Lapangan:', left, doc.y, { width });
    doc.moveDown(0.3);
    POINTS.forEach((point, i) => {
      const y = doc.y;
      doc.text(`${i + 1}.`, left + 16, y, { width: 18 });
      doc.text(point, left + 36, y, { width: width - 36, align: 'justify' });
      doc.moveDown(0.15);
    });
    doc.moveDown(0.4);
    doc.text('Apabila saya tidak menaati hal tersebut di atas dan dikeluarkan dari DU/DI selama Praktik Kerja Lapangan, maka saya sanggup menerima sanksi.', left, doc.y, { width, align: 'justify' });
    doc.moveDown(0.4);
    doc.text('Surat pernyataan ini saya buat dengan sebenarnya, dan diketahui oleh orang tua murid. Demikian surat pernyataan ini saya buat, agar dapat dipergunakan sebagaimana mestinya.', left, doc.y, { width, align: 'justify' });
    doc.moveDown(0.6);

    // Tabel pilihan uang saku: kalimat pengantar, dua pilihan berdampingan, lalu alasan.
    const pad = 6;
    let y = doc.y;
    const intro = `Selama menjalankan PKL dengan periode ${peserta.periode} saya dapat memenuhi kebutuhan saya dan saya tidak memerlukan uang saku dari perusahaan.`;
    const introH = doc.heightOfString(intro, { width: width - pad * 2 }) + pad * 2;
    doc.rect(left, y, width, introH).lineWidth(0.6).strokeColor(LINE).stroke();
    doc.text(intro, left + pad, y + pad, { width: width - pad * 2, align: 'center' });
    y += introH;
    const half = width / 2;
    const optionH = 26;
    [['YA', ' saya membutuhkan uang saku', peserta.butuhUangSaku === true], ['Saya ', 'TIDAK membutuhkan uang saku', peserta.butuhUangSaku === false]].forEach(([a, b, checked], i) => {
      const x = left + half * i;
      doc.rect(x, y, half, optionH).lineWidth(0.6).strokeColor(LINE).stroke();
      checkbox(doc, x + 14, y + 8, checked);
      const label = i === 0 ? [['semibold', a], ['regular', b]] : [['regular', a], ['semibold', 'TIDAK'], ['regular', ' membutuhkan uang saku']];
      let tx = x + 32;
      for (const [font, part] of label) {
        doc.font(font).text(part, tx, y + 7, { lineBreak: false });
        tx += doc.widthOfString(part);
      }
      doc.font('regular');
    });
    y += optionH;
    const reason = `Alasan: ${peserta.alasanUangSaku || ''}`;
    const reasonH = Math.max(36, doc.heightOfString(reason, { width: width - pad * 2 }) + pad * 2);
    doc.rect(left, y, width, reasonH).lineWidth(0.6).strokeColor(LINE).stroke();
    doc.text(reason, left + pad, y + pad, { width: width - pad * 2 });
    y += reasonH + 12;

    // Tanda tangan: tanggal ditulis tangan saat penandatanganan. Batas bawah dilonggarkan supaya blok tanda tangan dan
    // kaki halaman tidak memicu halaman baru.
    doc.page.margins.bottom = 0;
    const col = width / 2;
    doc.text(`${company.kota ?? ''}, ...........................`, left + col, y, { width: col, align: 'center' });
    y += 18;
    doc.text('Orang tua/Wali murid', left, y, { width: col, align: 'center' });
    doc.text('Yang membuat pernyataan', left + col, y, { width: col, align: 'center' });
    doc.font('regular').fontSize(8.5).fillColor(MUTED).text('Materai 10.000', left + col + col / 2 - 50, y + 26, { width: 70, align: 'left' });
    doc.fontSize(SIZE).fillColor(TEXT);
    y += 54;
    doc.text(`( ${peserta.namaOrangTua || '.............................'} )`, left, y, { width: col, align: 'center' });
    doc.text(`( ${peserta.nama} )`, left + col, y, { width: col, align: 'center' });
    y += 24;
    doc.text('Guru pembimbing', left, y, { width, align: 'center' });
    y += 46;
    doc.text('( ............................................. )', left, y, { width, align: 'center' });

    // Kode peserta untuk mencocokkan scan, dan kode formulir perusahaan, di kaki halaman.
    const footY = doc.page.height - 28;
    doc.fontSize(8.5).fillColor(MUTED).text(peserta.kodePeserta, left, footY, { width: col, lineBreak: false });
    if (company.formCode) doc.text(company.formCode, left + col, footY, { width: col, align: 'right', lineBreak: false });
    doc.end();
  });
}
