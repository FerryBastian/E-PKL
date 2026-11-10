import { createRequire } from 'node:module';
import PDFDocument from 'pdfkit';

const require = createRequire(import.meta.url);
const fonts = {
  regular: require.resolve('@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff'),
  semibold: require.resolve('@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff'),
};

const NAVY = '#203B68';
const TEXT = '#172B4D';
const MUTED = '#405675';
const LINE = '#8A97AB';
const SIZE = 10.5;

// Tabel bergaris dengan baris judul (mengikuti template surat klien). Kolom "No" sempit, sisanya dibagi rata kecuali
// kolom terakhir yang berisi teks panjang (pelanggaran) mendapat ruang lebih.
function drawTable(doc, { columns, rows }, left, width) {
  const noWidth = 32;
  const rest = columns.length - 1;
  const wide = rest > 1 && /pelanggaran/i.test(columns.at(-1));
  const unit = (width - noWidth) / (rest + (wide ? 1 : 0));
  const widths = [noWidth, ...columns.slice(1).map((_, i) => (wide && i === rest - 1 ? unit * 2 : unit))];
  const pad = 5;
  const drawRow = (cells, bold) => {
    doc.font(bold ? 'semibold' : 'regular').fontSize(SIZE).fillColor(TEXT);
    const height = Math.max(...cells.map((cell, i) => doc.heightOfString(String(cell ?? ''), { width: widths[i] - pad * 2 }))) + pad * 2;
    if (doc.y + height > doc.page.height - doc.page.margins.bottom) doc.addPage();
    const top = doc.y;
    let x = left;
    cells.forEach((cell, i) => {
      doc.rect(x, top, widths[i], height).lineWidth(0.6).strokeColor(LINE).stroke();
      doc.text(String(cell ?? ''), x + pad, top + pad, { width: widths[i] - pad * 2, align: i === 0 || bold ? 'center' : 'left' });
      x += widths[i];
    });
    doc.y = top + height;
  };
  drawRow(columns.map((c) => c.toUpperCase()), true);
  for (const row of rows) drawRow(row, false);
  doc.x = left;
}

// Isian "Label : nilai" berjajar (surat keterangan).
function drawFields(doc, fields, left, width) {
  const indent = 24;
  const labelWidth = 110;
  for (const [label, value] of fields) {
    const y = doc.y;
    doc.font('regular').fontSize(SIZE).fillColor(TEXT).text(label, left + indent, y, { width: labelWidth });
    doc.text(`: ${value ?? ''}`, left + indent + labelWidth, y, { width: width - indent - labelWidth });
    doc.moveDown(0.2);
  }
  doc.x = left;
}

// Gambar kop yang rusak dilewati (kop teks dipakai) supaya surat tetap terbit.
function openImage(doc, buffer) {
  try {
    return doc.openImage(buffer);
  } catch {
    return null;
  }
}

// Surat resmi A4: kop perusahaan, tanggal di kanan, nomor dan perihal (atau judul di tengah untuk surat keterangan),
// tujuan "Kepada ... Di tempat", isi, lalu "Hormat Kami" dengan nama perusahaan dan penanda tangan.
export function renderLetterPdf({ company, nomor, tanggal, perihal, title = null, kepada = null, paragraphs }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margins: { top: 56, bottom: 64, left: 64, right: 64 }, info: { Title: perihal, Author: company.name } });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.registerFont('regular', fonts.regular);
    doc.registerFont('semibold', fonts.semibold);
    const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const left = doc.page.margins.left;

    // Kop gambar perusahaan (template klien) selebar area tulis; tanpa gambar, kop teks nama dan alamat bergaris bawah.
    const kop = company.kop ? openImage(doc, company.kop) : null;
    if (kop) {
      const top = doc.page.margins.top - 24;
      const height = (width / kop.width) * kop.height;
      doc.image(kop, left, top, { width });
      doc.y = top + height + 18;
    } else {
      doc.font('semibold').fontSize(15).fillColor(NAVY).text(company.name, { width });
      doc.font('regular').fontSize(9.5).fillColor(MUTED).text(company.address, { width });
      doc.moveDown(0.6);
      doc.moveTo(left, doc.y).lineTo(left + width, doc.y).lineWidth(1.2).strokeColor(NAVY).stroke();
      doc.moveDown(1.2);
    }

    doc.fillColor(TEXT).fontSize(SIZE).font('regular');
    const top = doc.y;
    doc.text(`${company.city}, ${tanggal}`, left, top, { width, align: 'right' });
    if (title) {
      doc.moveDown(1.4);
      doc.font('semibold').fontSize(12).text(title, left, doc.y, { width, align: 'center', underline: true });
      doc.font('regular').fontSize(SIZE).text(`Nomor: ${nomor}`, left, doc.y + 2, { width, align: 'center' });
      doc.moveDown(1.4);
    } else {
      doc.y = top;
      // Kolom nomor dan perihal dibatasi supaya tidak menimpa tanggal di kanan.
      for (const [label, value] of [['Nomor', nomor], ['Perihal', perihal]]) {
        const y = doc.y;
        doc.text(label, left, y, { width: 60 });
        doc.text(`: ${value}`, left + 60, y, { width: width - 60 - 190 });
      }
      doc.moveDown(1.6);
    }

    if (kepada) {
      doc.font('regular').text('Kepada', left, doc.y, { width });
      for (const line of kepada) doc.text(line, { width });
      doc.text('Di tempat', { width });
      doc.moveDown(1);
    }

    for (const paragraph of paragraphs) {
      if (typeof paragraph === 'string') {
        doc.font('regular').fontSize(SIZE).fillColor(TEXT).text(paragraph, left, doc.y, { width, align: 'justify', lineGap: 2.5 });
      } else if (paragraph.table) {
        drawTable(doc, paragraph.table, left, width);
      } else if (paragraph.fields) {
        drawFields(doc, paragraph.fields, left, width);
      } else if (paragraph.list) {
        // Daftar bernomor, mis. kompetensi di surat keterangan PKL.
        paragraph.list.forEach((item, i) => {
          const y = doc.y;
          doc.font('regular').fontSize(SIZE).fillColor(TEXT).text(`${i + 1}.`, left + 14, y, { width: 22 });
          doc.text(item, left + 36, y, { width: width - 36, lineGap: 2.5 });
          doc.moveDown(0.15);
        });
      }
      doc.moveDown(0.7);
    }

    doc.moveDown(0.6);
    // Blok tanda tangan (Hormat Kami sampai jabatan) setinggi sekitar 101pt; dipindah ke halaman baru hanya bila tidak muat.
    if (doc.y + 106 > doc.page.height - doc.page.margins.bottom) doc.addPage();
    const signX = left + width - 230;
    doc.font('regular').fillColor(TEXT).fontSize(SIZE).text('Hormat Kami,', signX, doc.y, { width: 230 });
    doc.font('semibold').text(company.name.toUpperCase(), signX, doc.y, { width: 230 });
    doc.moveDown(3.5);
    doc.font('semibold').text(company.signerName, signX, doc.y, { width: 230, underline: true });
    doc.font('regular').text(company.signerTitle, signX, doc.y, { width: 230 });

    doc.end();
  });
}
