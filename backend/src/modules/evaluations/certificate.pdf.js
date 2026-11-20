import PDFDocument from 'pdfkit';

// Huruf template sertifikat klien berjenis Arial; dipakai Helvetica bawaan PDF (2026-11-12). Template hanya memakai
// tebal dan biasa, jadi "semibold" ikut tebal.
const fonts = { regular: 'Helvetica', semibold: 'Helvetica-Bold', bold: 'Helvetica-Bold' };
const TEXT = '#222222';
const MUTED = '#555555';
const LINE = '#333333';
// Warna aksen mengikuti tema perusahaan: biru seperti template sertifikat DTECH, merah anggur untuk BMI (warna.md bagian 7).
const ACCENTS = {
  biru: { strong: '#1A9BD7', soft: '#A9D8F0' },
  merah: { strong: '#A31D35', soft: '#E7B3BC' },
};

// Sertifikat PKL dua halaman A4 mendatar, mengikuti template klien (review butir 11, 18, 19), termasuk istilahnya:
// "PRAKTEK KERJA INDUSTRI" di depan dan "PRAKTIK KERJA INDUSTRI" di daftar nilai, persis seperti template.
// - depan: kop dengan logo, judul, nomor, nama dan instansi peserta, periode, predikat, tanggal, lalu tanda tangan
//   penanda tangan sertifikat dengan cap di atasnya dan kode formulir;
// - belakang: daftar nilai berisi tabel kompetensi/sub kompetensi dan tabel unsur kepribadian (angka dan predikat huruf,
//   masing-masing dengan rata-rata), lalu penanggung jawab dari Divisi.
// Gambar logo, cap, dan tanda tangan berupa Buffer; yang belum diunggah dibiarkan kosong.
// `preview`: pratinjau HRD sebelum terbit. Nomor belum ada, dan kedua halaman diberi tanda air PRATINJAU supaya
// berkasnya tidak bisa dipakai sebagai sertifikat.
export function renderCertificatePdf({ company, nomor, tanggal, peserta, kompetensi, kepribadian, predikat, penanggungJawab, tandaTanganPenanggungJawab = null, preview = false }) {
  return new Promise((resolve, reject) => {
    const title = `${preview ? 'Pratinjau sertifikat' : 'Sertifikat'} PKL ${peserta.nama}`;
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0, info: { Title: title, Author: company.name } });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.registerFont('regular', fonts.regular);
    doc.registerFont('semibold', fonts.semibold);
    doc.registerFont('bold', fonts.bold);
    const accent = ACCENTS[company.tema] ?? ACCENTS.biru;
    drawFront(doc, { company, nomor: preview ? '(diberikan saat sertifikat terbit)' : nomor, tanggal, peserta, predikat, accent });
    if (preview) watermark(doc);
    doc.addPage({ size: 'A4', layout: 'landscape', margin: 0 });
    drawBack(doc, { company, peserta, kompetensi, kepribadian, penanggungJawab, tandaTanganPenanggungJawab });
    if (preview) watermark(doc);
    doc.end();
  });
}

// Tanda air miring di tengah halaman, digambar paling akhir supaya tidak tertutup tabel atau gambar.
function watermark(doc) {
  const { width: W, height: H } = doc.page;
  doc.save().rotate(-24, { origin: [W / 2, H / 2] });
  doc.font('bold').fontSize(120).fillColor('#000000').fillOpacity(0.08);
  doc.text('PRATINJAU', 0, H / 2 - 60, { width: W, align: 'center', lineBreak: false });
  doc.restore();
}

const image = (doc, buffer, x, y, options) => {
  if (!buffer) return;
  try {
    doc.image(buffer, x, y, options);
  } catch {
    // Gambar rusak tidak menggagalkan sertifikat; tempatnya dibiarkan kosong.
  }
};

function drawFront(doc, { company, nomor, tanggal, peserta, predikat, accent }) {
  const { width: W, height: H } = doc.page;
  // Hiasan template: dua lengkung tipis di kanan dan bingkai di tepi kiri, di belakang teks.
  doc.save().lineWidth(1.2).strokeColor(accent.soft);
  doc.circle(W + 40, 260, 330).stroke();
  doc.circle(W + 40, 260, 370).stroke();
  doc.rect(-2, 236, 96, 132).stroke();
  doc.restore();

  // Kop: logo, nama perusahaan, alamat, dan kontak, lalu garis aksen selebar halaman.
  const textX = company.logo ? 150 : 64;
  image(doc, company.logo, 64, 40, { fit: [70, 70], align: 'center', valign: 'center' });
  doc.font('bold').fontSize(20).fillColor(TEXT).text(company.name.toUpperCase(), textX, 48, { width: W - textX - 64 });
  doc.font('regular').fontSize(9.5).fillColor(MUTED).text(company.address, textX, doc.y + 4, { width: W - textX - 64 });
  const kontak = [company.phone && `Telp. ${company.phone}`, company.email && `Email: ${company.email}`].filter(Boolean).join(' | ');
  if (kontak) doc.text(kontak, textX, doc.y + 2, { width: W - textX - 64 });
  doc.moveTo(30, 132).lineTo(W - 30, 132).lineWidth(2.5).strokeColor(accent.strong).stroke();

  const x = 168;
  const w = 470;
  doc.font('bold').fontSize(40).fillColor(accent.strong).text('SERTIFIKAT', x, 170, { width: w, lineGap: -6 });
  doc.font('bold').fontSize(16).fillColor(MUTED).text('PRAKTEK KERJA INDUSTRI', x, doc.y, { width: w });
  doc.font('semibold').fontSize(10).fillColor(TEXT).text(`No: ${nomor}`, x, doc.y + 2, { width: w });

  doc.font('regular').fontSize(11).fillColor(MUTED).text('Diberikan kepada:', x, doc.y + 24, { width: w });
  doc.font('bold').fontSize(20).fillColor(accent.strong).text(peserta.nama.toUpperCase(), x, doc.y + 2, { width: w });
  doc.font('semibold').fontSize(11).fillColor(TEXT).text(peserta.sekolah.toUpperCase(), x, doc.y, { width: w });

  doc.font('regular').fontSize(10.5).fillColor(MUTED);
  doc.text(`telah melaksanakan Praktek Kerja Industri di ${company.name.toUpperCase()}`, x, doc.y + 22, { width: w });
  const periodY = doc.y + 2;
  doc.text('dari tanggal', x, periodY);
  doc.font('semibold').fillColor(TEXT).text(peserta.mulai, x + 62, periodY);
  doc.font('regular').fillColor(MUTED).text('s.d.', x + 190, periodY);
  doc.font('semibold').fillColor(TEXT).text(peserta.selesai, x + 214, periodY);
  const predY = doc.y + 2;
  doc.font('regular').fillColor(MUTED).text('dengan predikat', x, predY);
  doc.font('bold').fillColor(TEXT).text((predikat ?? '-').toUpperCase(), x + 80, predY);

  doc.font('regular').fontSize(10.5).fillColor(TEXT).text(`${company.city}, ${tanggal}`, x, 480);

  // Tanda tangan, garis, nama, dan jabatan. Tanpa cap sejak 2026-11-20 (keputusan klien; sebelumnya review butir 18).
  const signX = 560;
  // Tanda tangan menyentuh garis seperti di template klien (2026-11-20).
  image(doc, company.signature, signX + 20, 396, { fit: [180, 96], align: 'center', valign: 'bottom' });
  doc.moveTo(signX, 492).lineTo(signX + 200, 492).lineWidth(0.8).strokeColor(LINE).stroke();
  doc.font('bold').fontSize(11).fillColor(TEXT).text(company.signerName, signX, 497, { width: 240 });
  doc.font('regular').fontSize(10).fillColor(MUTED).text(company.signerTitle, signX, doc.y, { width: 240 });
  if (company.formCode) {
    // Latar putih supaya lengkung hiasan tidak menimpa kode formulir.
    doc.font('regular').fontSize(8);
    const codeWidth = doc.widthOfString(company.formCode);
    doc.rect(W - 30 - codeWidth - 4, H - 36, codeWidth + 8, 13).fill('#FFFFFF');
    doc.fillColor(MUTED).text(company.formCode, W - 220, H - 34, { width: 190, align: 'right' });
  }
}

function drawBack(doc, { company, peserta, kompetensi, kepribadian, penanggungJawab, tandaTanganPenanggungJawab }) {
  const { width: W } = doc.page;
  const left = 48;
  const width = W - left * 2;
  doc.font('bold').fontSize(16).fillColor(TEXT).text('DAFTAR NILAI PRAKTIK KERJA INDUSTRI', left, 36, { width, align: 'center' });
  doc.text(company.name.toUpperCase(), left, doc.y, { width, align: 'center' });

  // Identitas peserta: dua kolom seperti template; isian biasa, hanya NISN yang tebal (template klien 2026-11-20).
  const infoY = doc.y + 18;
  const info = (label, value, x, y, labelWidth, font = 'regular') => {
    doc.font('regular').fontSize(9.5).fillColor(TEXT).text(label, x, y, { width: labelWidth });
    doc.text(':', x + labelWidth, y);
    doc.font(font).text(value || '-', x + labelWidth + 8, y, { width: 300 });
  };
  info('NAMA', peserta.nama.toUpperCase(), left, infoY, 32);
  info('NISN', peserta.nisnNim, left, infoY + 15, 32, 'bold');
  info('KOMPETENSI KEAHLIAN', (peserta.kompetensiKeahlian ?? '').toUpperCase(), left + 400, infoY, 118);
  info('SEKOLAH', peserta.sekolah, left + 400, infoY + 15, 118);

  // Kedua tabel menyambung dalam satu bingkai tebal seperti template; garis tebal juga di bawah kepala tabel dan di atas
  // baris RATA-RATA.
  const rows = kompetensi.rows.length + (kepribadian ? kepribadian.rows.length : 0);
  const rowH = rows > 18 ? 15 : 17;
  const top = infoY + 42;
  let y = table(doc, { y: top, left, width, rowH, judul: 'KOMPETENSI/SUB KOMPETENSI', group: kompetensi, nilaiHeader: true });
  if (kepribadian) y = table(doc, { y, left, width, rowH, judul: 'UNSUR KEPRIBADIAN', group: kepribadian, nilaiHeader: false });
  doc.rect(left, top, width, y - top).lineWidth(THICK).strokeColor(LINE).stroke();

  const signX = W - left - 200;
  const signY = Math.min(y + 18, doc.page.height - 98);
  doc.font('regular').fontSize(9.5).fillColor(TEXT).text('PENANGGUNG JAWAB', signX, signY, { width: 200, align: 'center' });
  // Tanda tangan Divisi di ruang antara label dan nama (2026-11-20).
  image(doc, tandaTanganPenanggungJawab, signX + 25, signY + 13, { fit: [150, 42], align: 'center', valign: 'bottom' });
  doc.font('bold').fontSize(10).text((penanggungJawab ?? '').toUpperCase(), signX, signY + 58, { width: 200, align: 'center' });
}

// Tabel nilai: NO | nama | ANGKA | PREDIKAT, diakhiri baris RATA-RATA. Tabel kompetensi punya kepala dua baris (NILAI di
// atas ANGKA dan PREDIKAT), tabel kepribadian satu baris, seperti template.
const THIN = 0.6;
const THICK = 1.5;
function table(doc, { y, left, width, rowH, judul, group, nilaiHeader }) {
  const cols = [38, width - 38 - 244, 122, 122];
  const xs = cols.reduce((acc, w, i) => [...acc, acc[i] + w], [left]);
  const rule = (lineY) => doc.moveTo(left, lineY).lineTo(left + width, lineY).lineWidth(THICK).strokeColor(LINE).stroke();
  const top0 = y;
  const cell = (text, i, rowY, { font = 'regular', align = 'center', h = rowH, span = 1 } = {}) => {
    const w = cols.slice(i, i + span).reduce((a, b) => a + b, 0);
    doc.rect(xs[i], rowY, w, h).lineWidth(THIN).strokeColor(LINE).stroke();
    doc.font(font).fontSize(9).fillColor(TEXT).text(String(text ?? ''), xs[i] + 6, rowY + (h - 9) / 2 - 1, { width: w - 12, align, lineBreak: false, ellipsis: true });
  };
  if (nilaiHeader) {
    cell('NO', 0, y, { font: 'semibold', h: rowH * 2 });
    cell(judul, 1, y, { font: 'semibold', h: rowH * 2 });
    cell('NILAI', 2, y, { font: 'semibold', span: 2 });
    cell('ANGKA', 2, y + rowH, { font: 'semibold' });
    cell('PREDIKAT', 3, y + rowH, { font: 'semibold' });
    y += rowH * 2;
  } else {
    cell('NO', 0, y, { font: 'semibold' });
    cell(judul, 1, y, { font: 'semibold' });
    cell('ANGKA', 2, y, { font: 'semibold' });
    cell('PREDIKAT', 3, y, { font: 'semibold' });
    y += rowH;
  }
  const headerEnd = y;
  group.rows.forEach((row, i) => {
    cell(i + 1, 0, y);
    cell(row.nama, 1, y, { align: 'left' });
    cell(row.nilai, 2, y);
    cell(row.huruf, 3, y);
    y += rowH;
  });
  cell('RATA-RATA', 0, y, { font: 'semibold', align: 'right', span: 2 });
  cell(group.rata, 2, y);
  cell(group.huruf, 3, y);
  rule(top0);
  rule(headerEnd);
  rule(y);
  return y + rowH;
}
