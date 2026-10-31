import { success, successList } from '../../utils/api-response.js';
import * as service from './users.service.js';

export const list = async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery);
  successList(res, items, meta);
};
export const create = async (req, res) => success(res, await service.create(req.body, req.user), 'Akun dibuat. Tautan untuk membuat kata sandi dikirim ke email pengguna.', 201);
export const update = async (req, res) => success(res, await service.update(req.params.id, req.body, req.user), 'Akun disimpan.');
export const resendPasswordLink = async (req, res) => {
  await service.resendPasswordLink(req.params.id, req.user);
  success(res, null, 'Tautan baru dikirim ke email pengguna.');
};

export const listPendingSchoolAccounts = async (req, res) => success(res, await service.listPendingSchoolAccounts());
export const approveSchoolAccount = async (req, res) => {
  await service.approveSchoolAccount(req.params.id, req.user);
  success(res, null, 'Akun sekolah disetujui. Pengguna diberi tahu lewat email.');
};
export const rejectSchoolAccount = async (req, res) => {
  await service.rejectSchoolAccount(req.params.id, req.body.alasan, req.user);
  success(res, null, 'Akun sekolah ditolak. Pengguna diberi tahu lewat email.');
};
