import { successList } from '../../utils/api-response.js';
import * as service from './audit.service.js';

export const list = async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery);
  successList(res, items, meta);
};
