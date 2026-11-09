import { success, successList } from '../../utils/api-response.js';
import { formatDateLong, today } from '../../utils/dates.js';
import * as extensions from './extensions.service.js';
import * as service from './participants.service.js';
import { participantsWorkbook } from './participants.xlsx.js';

export const list = async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery, req.user);
  successList(res, items, meta);
};
// Nama berkas memuat kode perusahaan aktif dan tanggal unduh, mis. master-data-pkl-dtech-2026-11-09.xlsx.
export const exportXlsx = async (req, res) => {
  const { rows, filters } = await service.exportRows(req.validatedQuery, req.user);
  const date = today();
  const company = req.company?.namaSingkat ?? '';
  const buffer = await participantsWorkbook(rows, { judul: `Master Data PKL${company ? ` ${company}` : ''}, diunduh ${formatDateLong(date)}`, filters });
  res.set({
    'Cache-Control': 'private, no-store',
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="master-data-pkl-${req.company?.kode ?? 'semua'}-${date}.xlsx"`,
  });
  res.send(buffer);
};
export const stages = async (req, res) => success(res, await service.stages(req.validatedQuery, req.user));
export const groups = async (req, res) => {
  const { items, meta } = await service.groups(req.validatedQuery, req.user);
  successList(res, items, meta);
};
export const get = async (req, res) => success(res, await service.get(req.params.id, req.user));
export const update = async (req, res) => success(res, await service.update(req.params.id, req.body, req.user), 'Data peserta disimpan.');
export const verifyDocument = async (req, res) => success(
  res, await service.verifyDocument(req.params.id, req.params.type, req.body, req.user),
  req.body.status === 'terverifikasi' ? 'Dokumen diverifikasi.' : 'Dokumen ditolak.',
);
export const markDataComplete = async (req, res) => success(res, await service.markDataComplete(req.params.id, req.user), 'Status peserta menjadi Data Lengkap.');
export const resendDataLink = async (req, res) => {
  await service.resendDataLink(req.params.id, req.user);
  success(res, null, 'Tautan data diri baru dikirim ke email peserta.');
};
export const getForm = async (req, res) => success(res, await service.getForm(req.params.token));
export const submitForm = async (req, res) => {
  const uploads = Object.fromEntries(Object.entries(req.files ?? {}).map(([type, list]) => [type, list[0]]));
  const result = await service.submitForm(req.params.token, req.body, uploads);
  success(res, result, 'Data diri terkirim. HRD akan memverifikasi data dan dokumen Anda.');
};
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
