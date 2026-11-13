import { noContent, success, successList } from '../../utils/api-response.js';
import * as proposals from './mou-proposals.service.js';
import * as mou from './mou.service.js';
import * as schools from './schools.service.js';

const list = (fn) => async (req, res) => {
  const { items, meta } = await fn(req.validatedQuery);
  successList(res, items, meta);
};

export const listSchools = list(schools.list);
export const getSchool = async (req, res) => success(res, await schools.get(req.params.id));
export const createSchool = async (req, res) => success(res, await schools.create(req.body, req.user), 'Sekolah ditambahkan.', 201);
export const updateSchool = async (req, res) => success(res, await schools.update(req.params.id, req.body, req.user), 'Data sekolah disimpan.');
export const removeSchool = async (req, res) => {
  await schools.remove(req.params.id, req.user);
  noContent(res);
};

export const listSchoolMou = async (req, res) => success(res, await mou.listBySchool(req.params.id));
export const createMou = async (req, res) => success(res, await mou.create(req.params.id, req.body, req.user), 'MOU diunggah sebagai draft.', 201);
export const updateMou = async (req, res) => success(res, await mou.update(req.params.id, req.body, req.user), 'Data MOU disimpan.');
export const validateMou = async (req, res) => {
  const result = await mou.validate(req.params.id, req.user);
  success(res, result, result.status === 'aktif' ? 'MOU divalidasi dan aktif.' : 'MOU divalidasi. Masa berlakunya sudah lewat, jadi tercatat Kedaluwarsa.');
};
export const rejectMou = async (req, res) => success(res, await mou.reject(req.params.id, req.body.alasan, req.user), 'MOU ditolak. Instansi diberi tahu alasannya.');
export const pendingMou = async (req, res) => {
  const { items, meta } = await mou.listPending(req.validatedQuery);
  return successList(res, items, meta);
};
export const archiveMou = async (req, res) => success(res, await mou.archive(req.params.id, req.body.alasan, req.user), 'MOU diarsipkan.');
export const expiringMou = async (req, res) => success(res, await mou.expiring(req.validatedQuery.days));

export const listProposals = list(proposals.list);
export const getProposal = async (req, res) => success(res, await proposals.get(req.params.id));
export const createProposal = async (req, res) => success(res, await proposals.create(req.body, req.user), 'Proposal MOU dibuat.', 201);
export const updateProposal = async (req, res) => success(res, await proposals.update(req.params.id, req.body, req.user), 'Proposal disimpan.');
export const addProposalNote = async (req, res) => success(res, await proposals.addNote(req.params.id, req.body.catatan, req.user), 'Catatan ditambahkan.', 201);
export const transitionProposal = async (req, res) => success(res, await proposals.transition(req.params.id, req.body, req.user), 'Status proposal diperbarui.');
