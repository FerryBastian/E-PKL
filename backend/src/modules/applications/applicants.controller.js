import { success, successList } from '../../utils/api-response.js';
import * as service from './applicants.service.js';

export const list = async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery);
  successList(res, items, meta);
};
export const groups = async (req, res) => {
  const { items, meta } = await service.groups(req.validatedQuery);
  successList(res, items, meta);
};
export const schoolGroups = async (req, res) => {
  const { items, meta } = await service.schoolGroups(req.validatedQuery);
  successList(res, items, meta);
};
const bulkMessage = (done, verb) => `${done.berhasil.length} calon peserta PKL ${verb}${done.gagal.length ? `, ${done.gagal.length} gagal` : ''}.`;
export const bulkSchedule = async (req, res) => {
  const done = await service.bulkSchedule(req.body, req.user);
  success(res, done, bulkMessage(done, 'dijadwalkan interview dan diundang lewat email'));
};
export const bulkReject = async (req, res) => {
  const done = await service.bulkReject(req.body, req.user);
  success(res, done, bulkMessage(done, 'ditolak dan diberi tahu lewat email'));
};
export const get = async (req, res) => success(res, await service.get(req.params.id));
export const schedule = async (req, res) => success(res, await service.scheduleInterview(req.params.id, req.body, req.user), 'Jadwal interview disimpan dan undangan dikirim.', 201);
export const attendance = async (req, res) => success(res, await service.recordAttendance(req.params.id, req.body, req.user), 'Kehadiran interview dicatat.');
export const accept = async (req, res) => {
  const result = await service.accept(req.params.id, req.body, req.user);
  success(res, result, `Calon peserta PKL diterima sebagai ${result.accepted.participant.kodePeserta}. Surat balasan ${result.accepted.letter.nomor} dikirim.`);
};
export const reject = async (req, res) => success(res, await service.reject(req.params.id, req.body, req.user), 'Calon peserta PKL ditolak dan diberi tahu lewat email.');
