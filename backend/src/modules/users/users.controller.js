import { sentOrHeld } from '../../utils/delivery.js';
import { success, successList } from '../../utils/api-response.js';
import * as service from './users.service.js';

export const list = async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery, req.user);
  successList(res, items, meta);
};
export const create = async (req, res) => success(res, await service.create(req.body, req.user), `Akun dibuat. ${sentOrHeld('Tautan untuk membuat kata sandi dikirim ke email pengguna.', 'Tautan untuk membuat kata sandi ditahan karena pengiriman email sedang dimatikan.')}`, 201);
export const update = async (req, res) => success(res, await service.update(req.params.id, req.body, req.user), 'Akun disimpan.');
export const resendPasswordLink = async (req, res) => {
  await service.resendPasswordLink(req.params.id, req.user);
  success(res, null, sentOrHeld('Tautan baru dikirim ke email pengguna.', 'Tautan baru dibuat, tetapi ditahan karena pengiriman email sedang dimatikan.'));
};
export const remove = async (req, res) => {
  await service.remove(req.params.id, req.user);
  success(res, null, 'Akun dihapus permanen.');
};
