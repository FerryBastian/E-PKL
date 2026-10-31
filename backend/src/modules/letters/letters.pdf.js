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

// Surat resmi A4: kop perusahaan, nomor/tanggal/perihal, tujuan, paragraf isi (dengan satu tabel opsional), dan blok tanda tangan.
// `paragraphs` berisi string atau { table: [[label, nilai], ...] }.
export function renderLetterPdf({ company, nomor, tanggal, perihal, kepada, paragraphs }) {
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

    doc.font('semibold').fontSize(15).fillColor(NAVY).text(company.name, { width });
    doc.font('regular').fontSize(9.5).fillColor(MUTED).text(company.address, { width });
    doc.moveDown(0.6);
    doc.moveTo(left, doc.y).lineTo(left + width, doc.y).lineWidth(1.2).strokeColor(NAVY).stroke();
    doc.moveDown(1.2);

    // Tanggal di kanan baris pertama; kolom nomor dan perihal dibatasi supaya tidak menimpanya.
    doc.fillColor(TEXT).fontSize(10.5).font('regular');
    const top = doc.y;
    doc.text(`${company.city}, ${tanggal}`, left, top, { width, align: 'right' });
    doc.y = top;
    for (const [label, value] of [['Nomor', nomor], ['Perihal', perihal]]) {
      const y = doc.y;
      doc.text(label, left, y, { width: 60 });
      doc.text(`: ${value}`, left + 60, y, { width: width - 60 - 190 });
    }
    doc.moveDown(1.6);

    doc.font('regular').text('Kepada Yth.', left, doc.y, { width });
    for (const line of kepada) doc.font('semibold').text(line, { width });
    doc.font('regular').text('di tempat', { width });
    doc.moveDown(1);

    for (const paragraph of paragraphs) {
      if (typeof paragraph === 'string') {
        doc.font('regular').fontSize(10.5).fillColor(TEXT).text(paragraph, left, doc.y, { width, align: 'justify', lineGap: 2.5 });
        doc.moveDown(0.8);
        continue;
      }
      for (const [label, value] of paragraph.table) {
        const y = doc.y;
        doc.font('regular').fillColor(MUTED).text(label, left + 18, y, { width: 120 });
        doc.font('semibold').fillColor(TEXT).text(value, left + 140, y, { width: width - 140 });
        doc.moveDown(0.25);
      }
      doc.moveDown(0.8);
    }

    doc.moveDown(1);
    const signX = left + width - 220;
    doc.font('regular').fillColor(TEXT).text('Hormat kami,', signX, doc.y, { width: 220 });
    doc.text(company.name, signX, doc.y, { width: 220 });
    doc.moveDown(3.5);
    doc.font('semibold').text(company.signerName, signX, doc.y, { width: 220 });
    doc.font('regular').text(company.signerTitle, signX, doc.y, { width: 220 });

    doc.end();
  });
}
