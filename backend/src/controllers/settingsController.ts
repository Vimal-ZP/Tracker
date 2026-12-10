import type { Response, NextFunction } from 'express';
import type { AuthedRequest } from '../middleware/auth.js';
import { getSettings, updateSettings } from '../services/settingsService.js';
import { settingsPatchSchema } from '../validators/common.js';
import { ok } from '../utils/response.js';
import { recordAudit } from '../services/audit.js';
import { isDevAuthEnabled } from '../config/env.js';

export async function getAppSettings(_req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const settings = await getSettings();
    return ok(res, {
      businessTimezone: settings.businessTimezone,
      weekStart: settings.weekStart,
      maxEffortHours: settings.maxEffortHours,
      azdoOrganizationUrl: settings.azdoOrganizationUrl,
      azdoProjects: settings.azdoProjects,
      azdoAuthMode: settings.azdoAuthMode,
      authMode: isDevAuthEnabled() ? 'dev' : 'entra',
      // Never expose PAT/secrets
    });
  } catch (err) {
    next(err);
  }
}

export async function patchAppSettings(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const body = settingsPatchSchema.parse(req.body);
    const settings = await updateSettings(body);
    await recordAudit({
      actorUserId: req.user!._id,
      action: 'SETTINGS_UPDATED',
      entityType: 'AppSettings',
      entityId: settings._id,
      metadata: body,
    });
    return ok(res, {
      businessTimezone: settings.businessTimezone,
      weekStart: settings.weekStart,
      maxEffortHours: settings.maxEffortHours,
      azdoOrganizationUrl: settings.azdoOrganizationUrl,
      azdoProjects: settings.azdoProjects,
      azdoAuthMode: settings.azdoAuthMode,
    });
  } catch (err) {
    next(err);
  }
}
