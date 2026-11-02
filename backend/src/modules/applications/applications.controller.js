import { success, successList } from '../../utils/api-response.js';
import * as service from './applications.service.js';

export const list = async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery, req.user);
  successList(res, items, meta);
};
export const get = async (req, res) => success(res, await service.get(req.params.id, req.user));
export const createBySchool = async (req, res) => {
  const application = await service.createBySchool(req.body, req.user);
  success(res, application, `Pengajuan ${application.noRegistrasi} terkirim. Bukti penerimaan dikirim ke ${application.contactEmail}.`, 201);
};
export const statusByToken = async (req, res) => success(res, await service.statusByToken(req.params.token));
