import { success, successList } from '../../utils/api-response.js';
import * as service from './requests.service.js';

export const list = async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery, req.user);
  successList(res, items, meta);
};
export const groups = async (req, res) => {
  const { items, meta } = await service.groups(req.validatedQuery, req.user);
  successList(res, items, meta);
};
export const get = async (req, res) => success(res, await service.get(req.params.id, req.user));
export const create = async (req, res) => success(res, await service.create(req.body, req.user), 'Draft pengajuan disimpan.', 201);
export const update = async (req, res) => success(res, await service.update(req.params.id, req.body, req.user), 'Pengajuan disimpan.');
export const remove = async (req, res) => {
  await service.remove(req.params.id, req.user);
  success(res, null, 'Draft pengajuan dihapus.');
};
export const submit = async (req, res) => success(res, await service.submit(req.params.id, req.user), 'Pengajuan dikirim ke HRD.');
export const review = async (req, res) => {
  const messages = { disetujui: 'Pengajuan disetujui.', perlu_revisi: 'Pengajuan dikembalikan untuk direvisi.', ditolak: 'Pengajuan ditolak.' };
  success(res, await service.review(req.params.id, req.body, req.user), messages[req.body.keputusan]);
};
export const publish = async (req, res) => success(res, await service.publish(req.params.id, req.body, req.user), 'Program PKL dibuka di portal.');
export const close = async (req, res) => success(res, await service.close(req.params.id, req.body, req.user), 'Pendaftaran program PKL ditutup.');
