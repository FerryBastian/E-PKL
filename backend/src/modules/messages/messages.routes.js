import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { success, successList } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as schema from './messages.schema.js';
import * as service from './messages.service.js';

// Chat instansi dengan HRD: instansi lewat /my/messages (satu percakapan milik instansinya), HRD lewat /institution-messages.
export const institutionMessagesRouter = Router();
institutionMessagesRouter.use(authenticate, authorize('pemohon'));
institutionMessagesRouter.get('/', asyncHandler(async (req, res) => success(res, await service.mine(req.user))));
institutionMessagesRouter.post('/', validate({ body: schema.messageBody }),
  asyncHandler(async (req, res) => success(res, await service.send(req.body.isi, req.user), 'Pesan terkirim.', 201)));

export const staffMessagesRouter = Router();
staffMessagesRouter.use(authenticate, authorize('admin', 'hrd'));
const byId = { params: schema.idParams };
staffMessagesRouter.get('/', validate({ query: schema.listThreadsQuery }), asyncHandler(async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery);
  return successList(res, items, meta);
}));
staffMessagesRouter.get('/:id', validate(byId), asyncHandler(async (req, res) => success(res, await service.get(req.params.id, req.user))));
staffMessagesRouter.post('/:id/replies', validate({ ...byId, body: schema.messageBody }),
  asyncHandler(async (req, res) => success(res, await service.reply(req.params.id, req.body.isi, req.user), 'Balasan terkirim.', 201)));
staffMessagesRouter.post('/:id/handled', validate(byId),
  asyncHandler(async (req, res) => success(res, await service.markHandled(req.params.id, req.user), 'Percakapan ditandai ditangani.')));
