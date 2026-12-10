import { Router } from 'express';
import { authenticate, requireRoles } from '../middleware/auth.js';
import * as health from '../controllers/healthController.js';
import * as me from '../controllers/meController.js';
import * as workLogs from '../controllers/workLogController.js';
import * as employees from '../controllers/employeeController.js';
import * as catalog from '../controllers/catalogController.js';
import * as reports from '../controllers/reportController.js';
import * as ado from '../controllers/adoController.js';
import * as settings from '../controllers/settingsController.js';

export const apiRouter = Router();

apiRouter.get('/health', health.health);
apiRouter.get('/ready', health.ready);

apiRouter.use(authenticate);

apiRouter.get('/me', me.getMe);

apiRouter.post('/work-logs', workLogs.createWorkLog);
apiRouter.get('/work-logs', workLogs.listWorkLogs);
apiRouter.get('/work-logs/:id', workLogs.getWorkLog);
apiRouter.put('/work-logs/:id', workLogs.rejectMutation);
apiRouter.patch('/work-logs/:id', workLogs.rejectMutation);
apiRouter.delete('/work-logs/:id', workLogs.rejectMutation);

apiRouter.get('/employees', employees.listEmployees);
apiRouter.get('/employees/:id', employees.getEmployee);
apiRouter.patch(
  '/employees/:id/role',
  requireRoles('SUPER_ADMIN'),
  employees.patchEmployeeRole,
);
apiRouter.patch(
  '/employees/:id/status',
  requireRoles('SUPER_ADMIN', 'ADMIN'),
  employees.patchEmployeeStatus,
);

apiRouter.get('/work-types', catalog.listWorkTypes);
apiRouter.post('/work-types', requireRoles('SUPER_ADMIN'), catalog.createWorkType);
apiRouter.patch('/work-types/:id', requireRoles('SUPER_ADMIN'), catalog.patchWorkType);

apiRouter.get('/work-statuses', catalog.listWorkStatuses);
apiRouter.post('/work-statuses', requireRoles('SUPER_ADMIN'), catalog.createWorkStatus);
apiRouter.patch('/work-statuses/:id', requireRoles('SUPER_ADMIN'), catalog.patchWorkStatus);

apiRouter.get('/reports/daily', reports.dailyReport);
apiRouter.get('/reports/weekly', reports.weeklyReport);
apiRouter.get('/reports/monthly', reports.monthlyReport);
apiRouter.get('/reports/export', reports.exportReport);
apiRouter.get('/dashboard', reports.dashboard);

apiRouter.get('/integrations/azure-devops/health', requireRoles('SUPER_ADMIN', 'ADMIN'), ado.adoHealth);
apiRouter.get('/integrations/azure-devops/projects', ado.adoProjects);
apiRouter.get('/integrations/azure-devops/work-items/search', ado.searchWorkItems);
apiRouter.get('/integrations/azure-devops/work-items/:id', ado.getWorkItem);

apiRouter.get('/settings', requireRoles('SUPER_ADMIN'), settings.getAppSettings);
apiRouter.patch('/settings', requireRoles('SUPER_ADMIN'), settings.patchAppSettings);
