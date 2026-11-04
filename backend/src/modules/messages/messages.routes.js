import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { singleFile } from '../../middleware/upload.js';
import { validate } from '../../middleware/validate.js';
import { noContent, success, successList } from '../../utils/api-response.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as schema from './messages.schema.js';
import * as service from './messages.service.js';

const HEARTBEAT_MS = 25000;

// Stream SSE: mengabarkan id percakapan yang berubah dan sinyal mengetik. Komentar berkala menjaga koneksi tetap hidup di proxy
// dan tunnel.
function stream(req, res) {
  const unsubscribe = service.subscribe(req.user, (event) => res.write(`data: ${JSON.stringify(event)}\n\n`));
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write(': tersambung\n\n');
  const heartbeat = setInterval(() => res.write(': hidup\n\n'), HEARTBEAT_MS);
  res.on('close', () => {
    clearInterval(heartbeat);
    unsubscribe();
  });
}

// Chat instansi dengan HRD: instansi lewat /my/messages (satu percakapan milik instansinya), HRD lewat /institution-messages.
export const institutionMessagesRouter = Router();
institutionMessagesRouter.use(authenticate, authorize('pemohon'));
institutionMessagesRouter.get('/stream', stream);
institutionMessagesRouter.get('/unread', asyncHandler(async (req, res) => success(res, await service.unread(req.user))));
institutionMessagesRouter.get('/', asyncHandler(async (req, res) => success(res, await service.mine(req.user))));
institutionMessagesRouter.post('/', singleFile('file'), validate({ body: schema.messageBody }),
  asyncHandler(async (req, res) => success(res, await service.send(req.body.isi, req.user, req.file), 'Pesan terkirim.', 201)));
institutionMessagesRouter.post('/typing', validate({ body: schema.typingBody }), asyncHandler(async (req, res) => {
  await service.signalMyTyping(req.user, req.body.active);
  noContent(res);
}));
institutionMessagesRouter.delete('/:id', validate({ params: schema.idParams }),
  asyncHandler(async (req, res) => success(res, await service.removeMessage(req.params.id, req.user), 'Pesan dihapus.')));

export const staffMessagesRouter = Router();
staffMessagesRouter.use(authenticate, authorize('admin', 'hrd'));
const byId = { params: schema.idParams };
staffMessagesRouter.get('/', validate({ query: schema.listThreadsQuery }), asyncHandler(async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery);
  return successList(res, items, meta);
}));
staffMessagesRouter.get('/stream', stream);
staffMessagesRouter.get('/unread', asyncHandler(async (req, res) => success(res, await service.unread(req.user))));
staffMessagesRouter.get('/:id', validate(byId), asyncHandler(async (req, res) => success(res, await service.get(req.params.id, req.user))));
staffMessagesRouter.post('/:id/replies', singleFile('file'), validate({ ...byId, body: schema.messageBody }),
  asyncHandler(async (req, res) => success(res, await service.reply(req.params.id, req.body.isi, req.user, req.file), 'Balasan terkirim.', 201)));
staffMessagesRouter.post('/:id/typing', validate({ ...byId, body: schema.typingBody }), asyncHandler(async (req, res) => {
  await service.signalThreadTyping(req.params.id, req.user, req.body.active);
  noContent(res);
}));
staffMessagesRouter.delete('/messages/:id', validate(byId),
  asyncHandler(async (req, res) => success(res, await service.removeMessage(req.params.id, req.user), 'Pesan dihapus.')));
staffMessagesRouter.post('/:id/handled', validate(byId),
  asyncHandler(async (req, res) => success(res, await service.markHandled(req.params.id, req.user), 'Percakapan ditandai ditangani.')));
