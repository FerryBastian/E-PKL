import PDFDocument from 'pdfkit';

// Tampilan mengikuti dokumen "SURAT PKL" klien (permintaan pengguna 2026-11-12): A4, margin 72pt, Times New Roman 11pt
// hitam, kop gambar di kepala halaman, tanggal rata kanan di baris sendiri, lalu Nomor dan Perihal. Times bawaan PDF
// (Times-Roman) dipakai sebagai Times New Roman, jadi tidak perlu berkas huruf.
const FONT = { regular: 'Times-Roman', bold: 'Times-Bold' };
const TEXT = '#000000';
const SIZE = 11;
const GAP = 2.5;
const MARGIN = 72;
// Blok "Hormat Kami" mulai 288pt dari tepi kiri area tulis, seperti template.
const SIGN_INDENT = 288;

const font = (doc, bold = false) => doc.font(bold ? FONT.bold : FONT.regular).fontSize(SIZE).fillColor(TEXT);
const blank = (doc, lines = 1) => doc.moveDown(lines);

// Tabel bergaris tipis hitam dengan judul kolom tebal di tengah, persis judul di template. `widths` (pt) dari template
// diskalakan ke lebar area tulis; tanpa itu kolom "NO" sempit dan sisanya dibagi rata.
function drawTable(doc, { columns, rows, widths }, left, width) {
  const scale = widths ? width / widths.reduce((a, b) => a + b, 0) : 1;
  const cols = widths ? widths.map((w) => w * scale) : [40, ...columns.slice(1).map(() => (width - 40) / (columns.length - 1))];
  const pad = 5;
  const drawRow = (cells, bold) => {
    font(doc, bold);
    const height = Math.max(...cells.map((cell, i) => doc.heightOfString(String(cell ?? ''), { width: cols[i] - pad * 2, lineGap: GAP }))) + pad * 2;
    if (doc.y + height > doc.page.height - doc.page.margins.bottom) doc.addPage();
    const top = doc.y;
    let x = left;
    cells.forEach((cell, i) => {
      doc.rect(x, top, cols[i], height).lineWidth(0.75).strokeColor(TEXT).stroke();
      font(doc, bold).text(String(cell ?? ''), x + pad, top + pad, { width: cols[i] - pad * 2, align: 'center', lineGap: GAP });
      x += cols[i];
    });
    doc.y = top + height;
  };
  drawRow(columns, true);
  for (const row of rows) drawRow(row, false);
  doc.x = left;
}

// Isian "Label : nilai" berjajar (surat keterangan).
function drawFields(doc, fields, left, width) {
  const labelWidth = 130;
  for (const [label, value] of fields) {
    const y = doc.y;
    font(doc).text(label, left, y, { width: labelWidth, lineGap: GAP });
    doc.text(`: ${value ?? ''}`, left + labelWidth, y, { width: width - labelWidth, lineGap: GAP });
  }
  doc.x = left;
}

// Kalimat dengan bagian tebal (mis. periode di surat permohonan), rata kiri-kanan seperti template.
// Lebar dan perataan hanya diberikan pada bagian pertama; bagian lanjutan cukup `continued` supaya tetap satu paragraf.
// Bagian kosong (mis. predikat yang belum ada) dilewati, karena teks kosong tidak memajukan baris.
function drawRuns(doc, allRuns, left, width) {
  const runs = allRuns.filter(([text], i) => i === 0 || text);
  runs.forEach(([text, bold], i) => {
    const continued = i < runs.length - 1;
    if (i === 0) font(doc, bold).text(text, left, doc.y, { width, align: 'justify', lineGap: GAP, continued });
    else font(doc, bold).text(text, { continued });
  });
  doc.x = left;
}

// Gambar yang rusak dilewati (kop teks dipakai, tempat tanda tangan dibiarkan kosong) supaya surat tetap terbit.
function openImage(doc, buffer) {
  if (!buffer) return null;
  try {
    return doc.openImage(buffer);
  } catch {
    return null;
  }
}

// Blok tanda tangan: "Hormat Kami," dan nama perusahaan, empat baris kosong, lalu nama penanda tangan tebal bergaris
// bawah dan jabatannya. Tanda tangan dan logo/cap diletakkan di belakang teks pada posisi template (tanda tangan 10,5pt
// di bawah "Hormat Kami", logo 9,75pt di bawah baris nama perusahaan).
function drawSignature(doc, company, left) {
  const x = left + SIGN_INDENT;
  const width = doc.page.width - MARGIN - x;
  font(doc);
  const line = doc.currentLineHeight(true) + GAP;
  if (doc.y + line * 8 + 24 > doc.page.height - doc.page.margins.bottom) doc.addPage();
  const top = doc.y;
  // Tanda tangan klien berlatar putih tidak transparan, jadi logo digambar sesudahnya supaya tidak tertutup (sama
  // dengan urutan di template).
  const signature = openImage(doc, company.signature);
  if (signature) doc.image(signature, left + 237.75, top + 10.5, { fit: [185, 119] });
  const stamp = openImage(doc, company.stamp);
  if (stamp) doc.image(stamp, left + 219, top + line * 2 + 9.75, { fit: [204, 55] });
  font(doc).text('Hormat Kami,', x, top, { width, lineGap: GAP });
  doc.text(company.name.toUpperCase(), x, doc.y, { width, lineGap: GAP });
  doc.y += line * 4;
  font(doc, true).text(company.signerName, x, doc.y, { width, underline: true, lineGap: GAP });
  font(doc).text(company.signerTitle, x, doc.y, { width, lineGap: GAP });
}

// Surat resmi A4: kop perusahaan, tanggal di kanan, nomor dan perihal (tidak ada di surat keterangan), tujuan
// "Kepada ... Di tempat", isi, lalu "Hormat Kami" dengan nama perusahaan dan penanda tangan.
export function renderLetterPdf({ company, nomor, tanggal, perihal, showNumber = true, kepada = null, paragraphs }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN }, info: { Title: perihal, Author: company.name } });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    const width = doc.page.width - MARGIN * 2;
    const left = MARGIN;

    // Kop gambar di kepala halaman (36pt dari atas, selebar area tulis seperti template); tanpa gambar, kop teks nama dan
    // alamat bergaris bawah.
    const kop = openImage(doc, company.kop);
    if (kop) {
      const height = (width / kop.width) * kop.height;
      doc.image(kop, left, 36, { width });
      doc.y = Math.max(MARGIN, 36 + height + 14);
    } else {
      doc.font(FONT.bold).fontSize(15).fillColor(TEXT).text(company.name.toUpperCase(), left, 40, { width, align: 'center' });
      doc.font(FONT.regular).fontSize(10).text(company.address, { width, align: 'center' });
      doc.moveDown(0.4);
      doc.moveTo(left, doc.y).lineTo(left + width, doc.y).lineWidth(1.2).strokeColor(TEXT).stroke();
      doc.moveDown(1.2);
    }

    font(doc).text(`${company.city}, ${tanggal}`, left, doc.y, { width, align: 'right', lineGap: GAP });
    doc.moveDown(0.3);
    // Surat keterangan di template tidak punya baris Nomor dan Perihal; nomornya tetap tercatat di sistem.
    if (showNumber) {
      for (const [label, value] of [['Nomor', nomor], ['Perihal', perihal]]) {
        const y = doc.y;
        font(doc).text(label, left, y, { width: 50, lineGap: GAP });
        doc.text(`: ${value}`, left + 50, y, { width: width - 50, lineGap: GAP });
      }
    }
    blank(doc);

    if (kepada) {
      font(doc).text('Kepada', left, doc.y, { width, lineGap: GAP });
      for (const line of kepada) doc.text(line, { width, lineGap: GAP });
      doc.text('Di tempat', { width, lineGap: GAP });
      blank(doc);
    }

    paragraphs.forEach((paragraph) => {
      if (typeof paragraph === 'string') {
        font(doc).text(paragraph, left, doc.y, { width, align: 'justify', lineGap: GAP });
      } else if (paragraph.runs) {
        drawRuns(doc, paragraph.runs, left, width);
      } else if (paragraph.table) {
        drawTable(doc, paragraph.table, left, width);
      } else if (paragraph.fields) {
        drawFields(doc, paragraph.fields, left, width);
      } else if (paragraph.list) {
        // Daftar bernomor (kompetensi di surat keterangan): nomor 54pt dan isi 72pt dari tepi kiri, seperti template.
        paragraph.list.forEach((item, i) => {
          const y = doc.y;
          font(doc).text(`${i + 1}.`, left + 54, y, { width: 18 });
          // Baris kosong (kompetensi belum dinilai) tetap memakan satu baris seperti template.
          doc.text(item || ' ', left + 72, y, { width: width - 72, lineGap: GAP });
        });
        doc.x = left;
      }
      doc.moveDown(0.6);
    });

    doc.moveDown(0.6);
    drawSignature(doc, company, left);
    doc.end();
  });
}
