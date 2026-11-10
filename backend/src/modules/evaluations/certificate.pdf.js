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

// Sertifikat PKL A4 mendatar: kop perusahaan, nama peserta, keterangan periode dan penempatan, tabel nilai per aspek
// dengan nilai akhir, lalu blok tanda tangan. Warna dan huruf sama dengan surat resmi.
export function renderCertificatePdf({ company, nomor, tanggal, peserta, aspek, nilaiAkhir, predikat = null }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margins: { top: 48, bottom: 48, left: 64, right: 64 }, info: { Title: `Sertifikat PKL ${peserta.nama}`, Author: company.name } });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.registerFont('regular', fonts.regular);
    doc.registerFont('semibold', fonts.semibold);
    const { width: pageWidth, height: pageHeight } = doc.page;
    const left = doc.page.margins.left;
    const width = pageWidth - left - doc.page.margins.right;

    doc.rect(24, 24, pageWidth - 48, pageHeight - 48).lineWidth(2).strokeColor(NAVY).stroke();
    doc.font('semibold').fontSize(13).fillColor(NAVY).text(company.name, left, 56, { width, align: 'center' });
    doc.font('regular').fontSize(9).fillColor(MUTED).text(company.address, { width, align: 'center' });
    doc.moveDown(1.2);
    doc.font('semibold').fontSize(26).fillColor(NAVY).text('SERTIFIKAT PRAKTIK KERJA LAPANGAN', { width, align: 'center' });
    doc.font('regular').fontSize(10).fillColor(MUTED).text(`Nomor: ${nomor}`, { width, align: 'center' });
    doc.moveDown(1);
    doc.font('regular').fontSize(11).fillColor(TEXT).text('Diberikan kepada', { width, align: 'center' });
    doc.font('semibold').fontSize(22).fillColor(TEXT).text(peserta.nama, { width, align: 'center' });
    doc.font('regular').fontSize(11).fillColor(TEXT)
      .text(`${peserta.sekolah}${peserta.nisnNim ? `, NISN/NIM ${peserta.nisnNim}` : ''}`, { width, align: 'center' });
    doc.moveDown(0.6);
    doc.text(`telah melaksanakan Praktik Kerja Lapangan di ${company.name}, penempatan ${peserta.penempatan}, pada ${peserta.periode}, dengan hasil penilaian sebagai berikut:`, left + 60, doc.y, { width: width - 120, align: 'center', lineGap: 2 });
    doc.moveDown(0.8);

    const tableWidth = 360;
    const tableLeft = left + (width - tableWidth) / 2;
    for (const item of aspek) {
      const y = doc.y;
      doc.font('regular').fontSize(10.5).fillColor(TEXT).text(item.nama, tableLeft, y, { width: tableWidth - 60 });
      doc.text(String(item.nilai), tableLeft + tableWidth - 60, y, { width: 60, align: 'right' });
      doc.moveDown(0.2);
    }
    doc.moveTo(tableLeft, doc.y + 2).lineTo(tableLeft + tableWidth, doc.y + 2).lineWidth(0.8).strokeColor(MUTED).stroke();
    doc.moveDown(0.4);
    const y = doc.y;
    doc.font('semibold').fontSize(11.5).text('Nilai akhir', tableLeft, y, { width: tableWidth - 60 });
    doc.text(String(nilaiAkhir), tableLeft + tableWidth - 60, y, { width: 60, align: 'right' });
    if (predikat) {
      doc.moveDown(0.2);
      const py = doc.y;
      doc.text('Predikat', tableLeft, py, { width: tableWidth - 140 });
      doc.text(predikat, tableLeft + tableWidth - 140, py, { width: 140, align: 'right' });
    }

    const signX = left + width - 240;
    const signY = pageHeight - 170;
    doc.font('regular').fontSize(10.5).fillColor(TEXT).text(`${company.city}, ${tanggal}`, signX, signY, { width: 240 });
    doc.text(company.name, signX, doc.y, { width: 240 });
    doc.moveDown(3);
    doc.font('semibold').text(company.signerName, signX, doc.y, { width: 240 });
    doc.font('regular').text(company.signerTitle, signX, doc.y, { width: 240 });
    doc.end();
  });
}
