import { sentOrHeld } from '../../utils/delivery.js';
import { success, successList } from '../../utils/api-response.js';
import { formatDateLong, today } from '../../utils/dates.js';
import * as extensions from './extensions.service.js';
import * as service from './participants.service.js';
import { BERJALAN_COLUMNS, COLUMNS, DATA_DIRI, dataDiriColumns, participantsWorkbook } from './participants.xlsx.js';

export const list = async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery, req.user);
  successList(res, items, meta);
};
export const listDataDiri = async (req, res) => {
  const { items, meta } = await service.listDataDiri(req.validatedQuery, req.user);
  successList(res, items, meta);
};
// Nama berkas memuat kode perusahaan aktif dan tanggal unduh, mis. master-data-pkl-dtech-2026-11-09.xlsx. Dengan saringan
// periode, judul dan nama berkas memakai nama laporan klien, mis. "Data PKL Kunci periode Oktober 2026" dan pkl-kunci-2026-10.
export const exportXlsx = async (req, res) => {
  const { rows, filters, range } = await service.exportRows(req.validatedQuery, req.user);
  const date = today();
  const company = req.company?.namaSingkat ?? '';
  const { kategori, lingkup } = req.validatedQuery;
  const periode = range ? `pkl-${range.jenis === 'tahun' ? 'berjalan' : 'kunci'}-${req.validatedQuery.periode}-` : '';
  const suffix = `${company ? ` ${company}` : ''}${range ? `, ${range.judul}` : ''}, diunduh ${formatDateLong(date)}`;
  // Satu tab Data Diri PKL: judul dan nama berkas menyebut kategorinya, mis. data-diri-pkl-bpjs-dtech-2026-11-10.xlsx.
  // Halaman PKL Berjalan (`lingkup=berjalan`): kolom tab PKL Berjalan sheet klien, mis. pkl-berjalan-dtech-2026-11-11.xlsx.
  let buffer;
  // Semua data diri sekaligus (2026-11-13): satu sheet berisi semua kolom, sama dengan Master Data PKL.
  if (kategori === 'semua') {
    buffer = await participantsWorkbook(rows, { judul: `Data Diri PKL: Semua data${suffix}`, filters, columns: COLUMNS, sheetName: 'Semua data' });
  } else if (kategori) {
    buffer = await participantsWorkbook(rows, {
      judul: `Data Diri PKL: ${DATA_DIRI[kategori].label}${suffix}`, filters, columns: dataDiriColumns(kategori), sheetName: DATA_DIRI[kategori].label, frozen: 2,
    });
  } else if (lingkup === 'berjalan') {
    buffer = await participantsWorkbook(rows, { judul: `PKL Berjalan${suffix}`, filters, columns: BERJALAN_COLUMNS, sheetName: 'PKL Berjalan', frozen: 2 });
  } else {
    buffer = await participantsWorkbook(rows, {
      judul: `${range ? `Data ${range.judul}` : 'Master Data PKL'}${company ? ` ${company}` : ''}, diunduh ${formatDateLong(date)}`, filters,
    });
  }
  const name = kategori ? `data-diri-pkl-${kategori}` : lingkup === 'berjalan' ? 'pkl-berjalan' : 'master-data-pkl';
  res.set({
    'Cache-Control': 'private, no-store',
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="${name}-${req.company?.kode ?? 'semua'}-${periode}${date}.xlsx"`,
  });
  res.send(buffer);
};
export const stages = async (req, res) => success(res, await service.stages(req.validatedQuery, req.user));
export const get = async (req, res) => success(res, await service.get(req.params.id, req.user));
export const update = async (req, res) => success(res, await service.update(req.params.id, req.body, req.user), 'Data peserta disimpan.');
export const verifyDocument = async (req, res) => success(
  res, await service.verifyDocument(req.params.id, req.params.type, req.body, req.user),
  req.body.status === 'terverifikasi' ? 'Dokumen diverifikasi.' : 'Dokumen ditolak.',
);
export const markDataComplete = async (req, res) => success(res, await service.markDataComplete(req.params.id, req.user), 'Status peserta menjadi Data Lengkap.');
export const requestDataLink = async (req, res) => {
  const sent = await service.requestDataLink(req.params.id, req.user);
  const to = [sent.whatsapp && 'WhatsApp', sent.email && 'email'].filter(Boolean).join(' dan ');
  success(res, sent, to ? sentOrHeld(`Tautan data diri dikirim ke ${to} peserta.`, 'Tautan data diri dibuat, tetapi ditahan karena pengiriman email dan WhatsApp sedang dimatikan. Salin tautannya bila perlu diteruskan sendiri.') : 'Peserta belum punya email atau nomor HP. Salin tautannya lalu teruskan sendiri.');
};
export const getForm = async (req, res) => success(res, await service.getForm(req.params.token));
export const submitForm = async (req, res) => {
  const uploads = Object.fromEntries(Object.entries(req.files ?? {}).map(([type, list]) => [type, list[0]]));
  const result = await service.submitForm(req.params.token, req.body, uploads, req.bodyErrors ?? []);
  success(res, result, result.menungguSuratPernyataan
    ? 'Data diri tersimpan. Unggah scan surat pernyataan yang sudah ditandatangani lewat tautan ini supaya data Anda bisa diverifikasi HRD.'
    : 'Data diri terkirim. HRD akan memverifikasi data dan dokumen Anda.');
};

// PDF surat pernyataan, inline supaya bisa langsung dilihat di penampil berkas; tidak disimpan di cache.
const sendPdf = (res, { kodePeserta, buffer }) => {
  res.set({
    'Cache-Control': 'private, no-store',
    'Content-Type': 'application/pdf',
    'Content-Disposition': `inline; filename="Surat-pernyataan-${kodePeserta}.pdf"`,
  });
  res.send(buffer);
};
export const previewStatement = async (req, res) => sendPdf(res, await service.previewStatement(req.params.token, req.body));
export const statementForStaff = async (req, res) => sendPdf(res, await service.statementForStaff(req.params.id, req.user));
export const uploadDocument = async (req, res) => success(res, await service.uploadDocument(req.params.id, req.params.type, req.file, req.user), 'Dokumen diunggah dan langsung terverifikasi.');
export const setDbisActivation = async (req, res) => success(res, await service.setDbisActivation(req.params.id, req.body.status, req.user), 'Status akun DBIS disimpan.');
export const endParticipation = async (req, res) => success(res, await service.endParticipation(req.params.id, req.body, req.user), 'Status peserta diperbarui.');
export const listExtensions = async (req, res) => {
  const { items, meta } = await extensions.list(req.validatedQuery, req.user);
  successList(res, items, meta);
};
export const createExtension = async (req, res) => success(res, await extensions.create(req.body, req.user), 'Pengajuan perpanjangan dibuat.', 201);
export const approveExtension = async (req, res) => {
  const result = await extensions.approve(req.params.id, req.user);
  let message = 'Perpanjangan disetujui Divisi dan menunggu persetujuan HRD.';
  if (result.status === 'disetujui') {
    message = result.suratTertunda
      ? 'Perpanjangan disetujui dan tanggal selesai diperbarui. Surat perpanjangan belum terkirim karena sekolah belum punya email kontak. Isi email kontak di Sekolah dan MOU, lalu kirim suratnya dari menu Surat.'
      : 'Perpanjangan disetujui. Tanggal selesai diperbarui dan surat dikirim.';
  }
  success(res, result, message);
};
export const rejectExtension = async (req, res) => success(res, await extensions.reject(req.params.id, req.body.alasan, req.user), 'Perpanjangan ditolak.');
