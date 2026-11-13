import { success, successList } from '../../utils/api-response.js';
import * as service from './references.service.js';

const list = (fn) => async (req, res) => {
  const { items, meta } = await fn(req.validatedQuery, req.user);
  successList(res, items, meta);
};

export const listDivisions = list(service.listDivisions);
export const createDivision = async (req, res) => success(res, await service.createDivision(req.body, req.user), 'Divisi ditambahkan.', 201);
export const updateDivision = async (req, res) => success(res, await service.updateDivision(req.params.id, req.body), 'Divisi disimpan.');

export const listWorkshops = list(service.listWorkshops);
export const createWorkshop = async (req, res) => success(res, await service.createWorkshop(req.body, req.user), 'Workshop ditambahkan.', 201);
export const updateWorkshop = async (req, res) => success(res, await service.updateWorkshop(req.params.id, req.body), 'Workshop disimpan.');

export const listMajors = list(service.listMajors);
export const createMajor = async (req, res) => success(res, await service.createMajor(req.body, req.user), 'Jurusan ditambahkan.', 201);
export const updateMajor = async (req, res) => success(res, await service.updateMajor(req.params.id, req.body, req.user), 'Jurusan disimpan.');
