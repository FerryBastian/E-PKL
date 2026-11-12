import PDFDocument from 'pdfkit';

// Tampilan dan kalimat mengikuti template klien "SURAT PERNYATAAN PKL" (review butir 7; disamakan kata per kata
// 2026-11-12, termasuk salah ketik "PKLdengan"): A4, margin 1 cm, Arial 11pt hitam (Helvetica bawaan PDF), isi menjorok
// 23pt seperti template.
const FONT = { regular: 'Helvetica', bold: 'Helvetica-Bold', italic: 'Helvetica-Oblique' };
const TEXT = '#000000';
// Warna tulisan "Materai 10.000" di template.
const MATERAI = '#ACB9CA';
const SIZE = 11;
const GAP = 3;
const MARGIN = 28.35;
const INDENT = 23;

const POINTS = [
  'Akan menjalankan dengan disiplin dan melaksanakan tugas dengan penuh rasa tanggung jawab.',
  'Wajib menjaga kerahasiaan perusahaan seperti data perusahaan, inventaris perusahaan, ataupun informasi lainnya.',
  'Akan menjaga nama baik diri sendiri, keluarga dan sekolah.',
  'Bersedia melaksanakan praktik dengan sistem shift.',
  'Sanggup mentaati segala peraturan sekolah dan DU/DI.',
  'Saya tidak mengambil foto/video tanpa persetujuan dari pembimbing lapangan',
  'Tidak merokok, tidak memakai make-up, tidak meminum minuman keras, tidak memakai atau terlibat NARKOBA.',
  'Menaati dan menjaga etika, norma, serta tata krama yang berlaku selama melaksanakan Praktik Kerja Lapangan (PKL), baik di lingkungan perusahaan maupun di lingkungan tempat tinggal (kontrakan/kost).',
];

const font = (doc, kind = 'regular') => doc.font(FONT[kind]).fontSize(SIZE).fillColor(TEXT);

// Kotak pilihan uang saku; yang dipilih siswa diberi tanda silang supaya tetap terbaca setelah dicetak hitam-putih.
function checkbox(doc, x, y, checked) {
  doc.rect(x, y, 10, 10).lineWidth(0.8).strokeColor(TEXT).stroke();
  if (checked) doc.moveTo(x + 2, y + 2).lineTo(x + 8, y + 8).moveTo(x + 8, y + 2).lineTo(x + 2, y + 8).lineWidth(1.2).stroke();
}

// Surat pernyataan A4 terisi data siswa: identitas, delapan butir pernyataan, pilihan uang saku, lalu tempat tanda
// tangan orang tua/wali, siswa (di atas materai 10.000), dan guru pembimbing. Tanggal dibiarkan kosong untuk ditulis
// saat ditandatangani.
export function renderStatementPdf({ company, peserta }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN }, info: { Title: `Surat pernyataan PKL ${peserta.nama}`, Author: company.name } });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    const left = MARGIN + INDENT;
    const width = doc.page.width - MARGIN * 2 - INDENT;
    const para = (text, options = {}) => {
      font(doc).text(text, left, doc.y, { width, align: 'justify', lineGap: GAP, ...options });
      doc.moveDown(0.6);
    };

    font(doc, 'bold').fontSize(12).text('SURAT PERNYATAAN', left, doc.y, { width, align: 'center', underline: true });
    doc.moveDown(0.6);
    para('Yang bertanda tangan dibawah ini :');
    const fields = [
      ['Nama', peserta.nama],
      ['Tempat, tanggal lahir', [peserta.tempatLahir, peserta.tanggalLahir].filter(Boolean).join(', ')],
      ['Asal Universitas/Sekolah', peserta.sekolah],
      ['Nama Orang tua', peserta.namaOrangTua],
      ['Pekerjaan', peserta.pekerjaanOrangTua],
      ['Alamat', peserta.alamat],
    ];
    for (const [label, value] of fields) {
      const y = doc.y;
      font(doc).text(label, left, y, { width: 160 });
      doc.text(`: ${value ?? ''}`, left + 160, y, { width: width - 160, lineGap: GAP });
      doc.moveDown(0.6);
    }
    para('Dengan sungguh-sungguh dan penuh kesadaran :');
    font(doc, 'bold').fontSize(12).text('MENYATAKAN', left, doc.y, { width, align: 'center', underline: true });
    doc.moveDown(0.6);
    font(doc).text('Bahwa selama mengikuti Praktik Kerja Lapangan :', MARGIN + 18, doc.y, { width: width + INDENT - 18, lineGap: GAP });
    doc.moveDown(0.6);
    // Butir bernomor: nomor 36pt dan isi 54pt dari tepi kiri, seperti template.
    POINTS.forEach((point, i) => {
      const y = doc.y;
      font(doc).text(`${i + 1}.`, MARGIN + 36, y, { width: 18 });
      doc.text(point, MARGIN + 54, y, { width: doc.page.width - MARGIN * 2 - 54, align: 'justify', lineGap: GAP });
    });
    doc.moveDown(0.6);
    para('Apabila saya tidak menaati hal tersebut diatas dan dikeluarkan dari DU/DI selama Praktik Kerja Lapangan, maka saya sanggup menerima sanksi.');
    para('Surat pernyataan ini saya buat dengan sebenarnya, dan diketahui oleh orang tua murid. Demikian surat pernyataan ini saya buat, agar dapat dipergunakan sebagaimana mestinya.');

    // Tabel pilihan uang saku: kalimat pengantar, dua pilihan berdampingan, lalu alasan (lebar kolom 292 dan 243pt).
    // Tabel mulai di tepi margin (tidak menjorok), seperti template.
    const pad = 6;
    const tableLeft = MARGIN;
    const tableWidth = 534.75;
    let y = doc.y;
    const intro = 'Selama menjalankan PKLdengan periode yang tertera saya dapat memenuhi kebutuhan saya dan saya tidak memerlukan uang saku dari perusahaan';
    font(doc);
    const introH = Math.max(26.25, doc.heightOfString(intro, { width: tableWidth - pad * 2, lineGap: GAP }) + pad * 2);
    doc.rect(tableLeft, y, tableWidth, introH).lineWidth(0.8).strokeColor(TEXT).stroke();
    doc.text(intro, tableLeft + pad, y + pad, { width: tableWidth - pad * 2, align: 'center', lineGap: GAP });
    y += introH;
    const colA = 291.75;
    const optionH = 26.25;
    [
      [tableLeft, colA, [['bold', 'YA'], ['regular', ' saya membutuhkan uang saku']], peserta.butuhUangSaku === true],
      [tableLeft + colA, tableWidth - colA, [['regular', 'Saya '], ['bold', 'TIDAK'], ['regular', ' membutuhkan uang saku']], peserta.butuhUangSaku === false],
    ].forEach(([x, w, parts, checked]) => {
      doc.rect(x, y, w, optionH).lineWidth(0.8).strokeColor(TEXT).stroke();
      const textWidth = parts.reduce((sum, [kind, part]) => sum + font(doc, kind).widthOfString(part), 0);
      let tx = x + (w - textWidth - 16) / 2;
      checkbox(doc, tx, y + 8, checked);
      tx += 16;
      for (const [kind, part] of parts) {
        font(doc, kind).text(part, tx, y + 8, { lineBreak: false });
        tx += doc.widthOfString(part);
      }
    });
    y += optionH;
    const reason = `Alasan: ${peserta.alasanUangSaku || ''}`;
    font(doc);
    const reasonH = Math.max(30, doc.heightOfString(reason, { width: tableWidth - pad * 2, lineGap: GAP }) + pad * 2);
    doc.rect(tableLeft, y, tableWidth, reasonH).lineWidth(0.8).strokeColor(TEXT).stroke();
    doc.text(reason, tableLeft + pad, y + pad, { width: tableWidth - pad * 2, align: 'justify', lineGap: GAP });
    y += reasonH + 14;

    // Tanda tangan: tanggal ditulis tangan saat penandatanganan. Batas bawah dilonggarkan supaya blok tanda tangan dan
    // kode formulir tidak memicu halaman baru.
    doc.page.margins.bottom = 0;
    const col = width / 2;
    font(doc).text(`${company.kota ?? ''}, …………………….`, left + col, y, { width: col, align: 'center' });
    y += 22;
    doc.text('Orang tua/Wali Murid', left, y, { width: col, align: 'center' });
    doc.text('Yang membuat pernyataan', left + col, y, { width: col, align: 'center' });
    font(doc, 'italic').fillColor(MATERAI).text('Materai 10.000', left + col, y + 26, { width: col, align: 'center' });
    y += 58;
    font(doc).text(`(  ${peserta.namaOrangTua || '                              '}  )`, left, y, { width: col, align: 'center' });
    doc.text(`(  ${peserta.nama}  )`, left + col, y, { width: col, align: 'center' });
    y += 22;
    doc.text('Guru Pembimbing', left, y, { width, align: 'center' });
    y += 54;
    doc.text('(                                        )', left, y, { width, align: 'center' });
    if (company.formCode) font(doc).fontSize(9).text(company.formCode, left, y + 2, { width, align: 'right', lineBreak: false });
    doc.end();
  });
}
