import { success, successList } from '../../utils/api-response.js';
import * as service from './applicants.service.js';

export const list = async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery);
  successList(res, items, meta);
};
export const get = async (req, res) => success(res, await service.get(req.params.id));
export const schedule = async (req, res) => success(res, await service.scheduleInterview(req.params.id, req.body, req.user), 'Jadwal interview disimpan dan undangan dikirim.', 201);
export const attendance = async (req, res) => success(res, await service.recordAttendance(req.params.id, req.body, req.user), 'Kehadiran interview dicatat.');
export const accept = async (req, res) => {
  const result = await service.accept(req.params.id, req.body, req.user);
  success(res, result, `Pelamar diterima sebagai ${result.accepted.participant.kodePeserta}. Surat balasan ${result.accepted.letter.nomor} dikirim.`);
};
export const reject = async (req, res) => success(res, await service.reject(req.params.id, req.body, req.user), 'Pelamar ditolak dan diberi tahu lewat email.');
