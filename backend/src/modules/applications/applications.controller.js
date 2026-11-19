import { success, successList } from '../../utils/api-response.js';
import * as service from './applications.service.js';

export const list = async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery, req.user);
  successList(res, items, meta);
};
export const get = async (req, res) => success(res, await service.get(req.params.id, req.user));
export const createBySchool = async (req, res) => {
  const application = await service.createBySchool(req.body, req.user);
  // Tanpa email bukti (sejak 2026-11-18); nomor registrasinya tampil di sini dan di Pengajuan PKL.
  success(res, application, `Pengajuan ${application.noRegistrasi} terkirim. Pantau status setiap siswa di Pengajuan PKL.`, 201);
};
export const statusByToken = async (req, res) => success(res, await service.statusByToken(req.params.token));
export const certificateByToken = async (req, res) => {
  const { file, absolutePath } = await service.certificateByToken(req.params.token);
  res.set({ 'Content-Type': file.mime, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.originalName)}`, 'Cache-Control': 'private, no-store' });
  res.sendFile(absolutePath);
};
