import type { Response, NextFunction } from 'express';
import type { AuthedRequest } from '../middleware/auth.js';
import { getSettings, updateSettings } from '../services/settingsService.js';
import { settingsPatchSchema } from '../validators/common.js';
import { ok } from '../utils/response.js';
import { AppError } from '../utils/errors.js';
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
      appraisalPointMin: settings.appraisalPointMin ?? 0.1,
      appraisalPointMax: settings.appraisalPointMax ?? 10,
      appraisalQuarterMode: settings.appraisalQuarterMode || 'calendar',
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
    const current = await getSettings();
    const min = body.appraisalPointMin ?? current.appraisalPointMin ?? 0.1;
    const max = body.appraisalPointMax ?? current.appraisalPointMax ?? 10;
    if (min > max) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'The minimum point value cannot be greater than the maximum.',
      );
    }
    for (const value of [body.appraisalPointMin, body.appraisalPointMax]) {
      if (value == null) continue;
      const scaled = value * 100;
      if (Math.abs(scaled - Math.round(scaled)) > 1e-6) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Point limits accept at most two decimal places.',
        );
      }
    }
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
      appraisalPointMin: settings.appraisalPointMin ?? 0.1,
      appraisalPointMax: settings.appraisalPointMax ?? 10,
      appraisalQuarterMode: settings.appraisalQuarterMode || 'calendar',
    });
  } catch (err) {
    next(err);
  }
}
