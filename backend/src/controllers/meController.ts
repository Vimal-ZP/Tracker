import type { Response, NextFunction } from 'express';
import type { AuthedRequest } from '../middleware/auth.js';
import { ok } from '../utils/response.js';
import { isDevAuthEnabled } from '../config/env.js';
import { currentBusinessDate } from '../utils/dates.js';
import { getBusinessTimezone } from '../services/settingsService.js';

export async function getMe(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const tz = await getBusinessTimezone();
    return ok(res, {
      id: req.user!._id,
      displayName: req.user!.displayName,
      email: req.user!.email,
      role: req.user!.role,
      isActive: req.user!.isActive,
      businessDate: currentBusinessDate(tz),
      businessTimezone: tz,
      authMode: isDevAuthEnabled() ? 'dev' : 'entra',
    });
  } catch (err) {
    next(err);
  }
}
