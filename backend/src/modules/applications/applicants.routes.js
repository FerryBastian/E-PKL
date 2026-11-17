import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/async-handler.js';
import * as controller from './applicants.controller.js';
import * as schema from './applicants.schema.js';

const byId = { params: schema.idParams };

export const applicantsRouter = Router();
applicantsRouter.use(authenticate, authorize('admin', 'hrd'));
applicantsRouter.get('/', validate({ query: schema.listApplicantsQuery }), asyncHandler(controller.list));
// Rute tanpa :id didaftarkan lebih dulu supaya `groups` dan `bulk` tidak terbaca sebagai id.
applicantsRouter.get('/groups', validate({ query: schema.groupsQuery }), asyncHandler(controller.groups));
applicantsRouter.get('/schools', validate({ query: schema.groupsQuery }), asyncHandler(controller.schoolGroups));
applicantsRouter.post('/bulk/interviews', validate({ body: schema.bulkScheduleBody }), asyncHandler(controller.bulkSchedule));
applicantsRouter.post('/bulk/reject', validate({ body: schema.bulkRejectBody }), asyncHandler(controller.bulkReject));
applicantsRouter.get('/:id', validate(byId), asyncHandler(controller.get));
applicantsRouter.post('/:id/interviews', validate({ ...byId, body: schema.scheduleBody }), asyncHandler(controller.schedule));
applicantsRouter.post('/:id/accept', validate({ ...byId, body: schema.acceptBody }), asyncHandler(controller.accept));
applicantsRouter.post('/:id/reject', validate({ ...byId, body: schema.rejectBody }), asyncHandler(controller.reject));

export const interviewsRouter = Router();
interviewsRouter.use(authenticate, authorize('admin', 'hrd'));
interviewsRouter.patch('/:id', validate({ ...byId, body: schema.attendanceBody }), asyncHandler(controller.attendance));
