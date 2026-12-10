import type { Response, NextFunction } from 'express';
import type { AuthedRequest } from '../middleware/auth.js';
import * as ado from '../services/azure-devops/client.js';
import { ok } from '../utils/response.js';
import { AppError } from '../utils/errors.js';

export async function adoHealth(_req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const health = await ado.checkAdoHealth();
    return ok(res, health);
  } catch (err) {
    next(err);
  }
}

export async function adoProjects(_req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const projects = await ado.listAdoProjects();
    return ok(res, projects);
  } catch (err) {
    next(err);
  }
}

export async function getWorkItem(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Work item id must be a positive integer.');
    }
    const item = await ado.getWorkItem(id);
    return ok(res, item);
  } catch (err) {
    next(err);
  }
}

export async function searchWorkItems(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const q = String(req.query.q || '');
    const items = await ado.searchWorkItems(q);
    return ok(res, items);
  } catch (err) {
    // Graceful failure for UI: return empty with error meta when ADO unavailable
    if (err instanceof AppError && err.code.startsWith('ADO_')) {
      return ok(res, [], 200, { adoError: { code: err.code, message: err.message } });
    }
    next(err);
  }
}
