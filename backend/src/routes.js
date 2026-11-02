import { Router } from 'express';
import { applicantsRouter, interviewsRouter } from './modules/applications/applicants.routes.js';
import applicationsRoutes from './modules/applications/applications.routes.js';
import dbisRoutes from './modules/dbis/dbis.routes.js';
import lettersRoutes from './modules/letters/letters.routes.js';
import orientationsRoutes from './modules/orientations/orientations.routes.js';
import reportsRoutes from './modules/reports/reports.routes.js';
import { extensionsRouter, participantFormRouter, participantsRouter } from './modules/participants/participants.routes.js';
import auditRoutes from './modules/audit/audit.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import filesRoutes from './modules/files/files.routes.js';
import healthRoutes from './modules/health/health.routes.js';
import publicRoutes from './modules/public/public.routes.js';
import notificationsRoutes from './modules/notifications/notifications.routes.js';
import { divisionsRouter, majorsRouter, workshopsRouter } from './modules/references/references.routes.js';
import settingsRoutes from './modules/references/settings.routes.js';
import { mouRouter, proposalsRouter, schoolsRouter } from './modules/schools/schools.routes.js';
import requestsRoutes from './modules/requests/requests.routes.js';
import studentPortalRoutes from './modules/student-portal/student-portal.routes.js';
import usersRoutes, { schoolAccountsRouter } from './modules/users/users.routes.js';

const router = Router();
// Daftar mount juga dibaca scripts/openapi.js untuk menyusun dokumentasi API.
export const mounts = [
  ['/health', healthRoutes],
  ['/auth', authRoutes],
  ['/files', filesRoutes],
  ['/settings', settingsRoutes],
  ['/users', usersRoutes],
  ['/school-accounts', schoolAccountsRouter],
  ['/divisions', divisionsRouter],
  ['/workshops', workshopsRouter],
  ['/majors', majorsRouter],
  ['/schools', schoolsRouter],
  ['/mou', mouRouter],
  ['/mou-proposals', proposalsRouter],
  ['/requests', requestsRoutes],
  ['/applications', applicationsRoutes],
  ['/application-students', applicantsRouter],
  ['/interviews', interviewsRouter],
  ['/letters', lettersRoutes],
  ['/participants', participantsRouter],
  ['/extension-requests', extensionsRouter],
  ['/orientations', orientationsRoutes],
  ['/dbis', dbisRoutes],
  ['/reports', reportsRoutes],
  ['/public/participant-form', participantFormRouter],
  ['/public', publicRoutes],
  ['/notifications', notificationsRoutes],
  ['/audit-logs', auditRoutes],
  ['/dashboard', dashboardRoutes],
  ['/my', studentPortalRoutes],
];
for (const [path, mounted] of mounts) router.use(path, mounted);
export default router;
