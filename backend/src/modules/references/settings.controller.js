import { success } from '../../utils/api-response.js';
import * as service from './settings.service.js';

export const list = async (req, res) => success(res, await service.list());
export const update = async (req, res) => success(res, await service.update(req.params.key, req.body.value, req.user), 'Parameter disimpan.');
export const uploadRules = async (req, res) => success(res, await service.uploadRules());
