import { Router } from 'express';
import { applicantsRouter, interviewsRouter } from './modules/applications/applicants.routes.js';
import applicationsRoutes from './modules/applications/applications.routes.js';
import dbisRoutes from './modules/dbis/dbis.routes.js';
import jobMappingsRoutes from './modules/employees/employees.routes.js';
import lettersRoutes from './modules/letters/letters.routes.js';
import orientationsRoutes from './modules/orientations/orientations.routes.js';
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
import institutionsRoutes from './modules/institutions/institutions.routes.js';
import evaluationsRoutes from './modules/evaluations/evaluations.routes.js';
import attendanceRoutes from './modules/attendance/attendance.routes.js';
import placementChangesRoutes, { anomaliesRouter } from './modules/placement-changes/placement-changes.routes.js';
import nurturingsRoutes from './modules/nurturings/nurturings.routes.js';
import companiesRoutes from './modules/companies/companies.routes.js';
import studentMonitoringRoutes from './modules/student-monitoring/student-monitoring.routes.js';
import { institutionMessagesRouter, staffMessagesRouter } from './modules/messages/messages.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import inboxRoutes from './modules/notifications/inbox.routes.js';
import studentsRoutes from './modules/students/students.routes.js';

const router = Router();
// Daftar mount juga dibaca scripts/openapi.js untuk menyusun dokumentasi API.
export const mounts = [
  ['/health', healthRoutes],
  ['/auth', authRoutes],
  ['/files', filesRoutes],
  ['/settings', settingsRoutes],
  ['/users', usersRoutes],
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
  ['/job-mappings', jobMappingsRoutes],
  ['/public/participant-form', participantFormRouter],
  ['/public', publicRoutes],
  ['/notifications', notificationsRoutes],
  ['/audit-logs', auditRoutes],
  ['/dashboard', dashboardRoutes],
  ['/evaluations', evaluationsRoutes],
  ['/attendance', attendanceRoutes],
  ['/placement-changes', placementChangesRoutes],
  ['/placement-anomalies', anomaliesRouter],
  ['/nurturings', nurturingsRoutes],
  ['/companies', companiesRoutes],
  ['/institution-messages', staffMessagesRouter],
  // Harus sebelum '/my' supaya tidak tertangkap router identitas instansi.
  ['/my/students', studentMonitoringRoutes],
  ['/my/messages', institutionMessagesRouter],
  ['/my/notifications', inboxRoutes],
  ['/my/mahasiswa', studentsRoutes],
  ['/my', institutionsRoutes],
];
for (const [path, mounted] of mounts) router.use(path, mounted);
export default router;
