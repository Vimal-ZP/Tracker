import type { Response, NextFunction } from 'express';
import type { AuthedRequest } from '../middleware/auth.js';
import { ok } from '../utils/response.js';
import {
  categoryBodySchema,
  categoryPatchSchema,
  correctionSchema,
  createEntrySchema,
  entryQuerySchema,
  summaryQuerySchema,
} from '../validators/performance.js';
import * as performance from '../services/performance/performanceService.js';
import { buildAppraisalWorkbook } from '../services/performance/performanceExport.js';

export async function listCategories(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const includeInactive = req.query.includeInactive === 'true';
    if (includeInactive && req.user!.role !== 'SUPER_ADMIN') {
      return ok(res, await performance.listCategories(false));
    }
    return ok(res, await performance.listCategories(includeInactive));
  } catch (err) {
    next(err);
  }
}

export async function createCategory(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const body = categoryBodySchema.parse(req.body);
    const created = await performance.createCategory(req.user!, body);
    return ok(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function patchCategory(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const body = categoryPatchSchema.parse(req.body);
    const updated = await performance.updateCategory(req.user!, String(req.params.id), body);
    return ok(res, updated);
  } catch (err) {
    next(err);
  }
}

export async function listEmployees(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const q = String(req.query.q || '').trim();
    return ok(res, await performance.listScopeEmployees(req.user!, q));
  } catch (err) {
    next(err);
  }
}

export async function createEntry(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const body = createEntrySchema.parse(req.body);
    const created = await performance.createEntry(req.user!, body);
    return ok(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function listEntries(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const query = entryQuerySchema.parse(req.query);
    return ok(res, await performance.listEntries(req.user!, query));
  } catch (err) {
    next(err);
  }
}

export async function getEntry(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    return ok(res, await performance.getEntry(req.user!, String(req.params.id)));
  } catch (err) {
    next(err);
  }
}

export async function correctEntry(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const body = correctionSchema.parse(req.body);
    const updated = await performance.correctEntry(req.user!, String(req.params.id), body);
    return ok(res, updated);
  } catch (err) {
    next(err);
  }
}

export async function summary(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const query = summaryQuerySchema.parse(req.query);
    return ok(res, await performance.getSummary(req.user!, query));
  } catch (err) {
    next(err);
  }
}

export async function exportSummary(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const query = summaryQuerySchema.parse(req.query);
    const data = await performance.getSummary(req.user!, query);
    const { buffer, filename } = await buildAppraisalWorkbook(data);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(buffer);
  } catch (err) {
    next(err);
  }
}
