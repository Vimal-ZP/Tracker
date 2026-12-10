import type { Response, NextFunction } from 'express';
import type { AuthedRequest } from '../middleware/auth.js';
import { createWorkLogSchema, listWorkLogsSchema } from '../validators/workLog.js';
import * as workLogService from '../services/workLogService.js';
import { ok } from '../utils/response.js';
import { AppError } from '../utils/errors.js';

export async function createWorkLog(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const body = createWorkLogSchema.parse(req.body);
    const created = await workLogService.createWorkLog(req.user!, body);
    const populated = await workLogService.getWorkLogById(String(created._id));
    return ok(res, populated, 201);
  } catch (err) {
    next(err);
  }
}

export async function listWorkLogs(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const query = listWorkLogsSchema.parse(req.query);
    const result = await workLogService.listWorkLogs(query);
    return ok(res, result.items, 200, {
      page: result.page,
      limit: result.limit,
      total: result.total,
      totalPages: result.totalPages,
    });
  } catch (err) {
    next(err);
  }
}

export async function getWorkLog(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const item = await workLogService.getWorkLogById(id);
    return ok(res, item);
  } catch (err) {
    next(err);
  }
}

export async function rejectMutation(_req: AuthedRequest, _res: Response, next: NextFunction) {
  next(
    new AppError(
      405,
      'IMMUTABLE',
      'Work log entries cannot be edited or deleted. Corrections require a future audited workflow.',
    ),
  );
}
