import type { Response, NextFunction } from 'express';
import type { AuthedRequest } from '../middleware/auth.js';
import { WorkType } from '../models/WorkType.js';
import { WorkStatus } from '../models/WorkStatus.js';
import {
  workTypeBodySchema,
  workTypePatchSchema,
  workStatusBodySchema,
  workStatusPatchSchema,
} from '../validators/common.js';
import { ok } from '../utils/response.js';
import { AppError } from '../utils/errors.js';
import { recordAudit } from '../services/audit.js';

export async function listWorkTypes(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const includeInactive = String(req.query.includeInactive || '') === 'true';
    const filter = includeInactive ? {} : { isActive: true };
    const items = await WorkType.find(filter).sort({ displayOrder: 1, name: 1 }).lean();
    return ok(res, items);
  } catch (err) {
    next(err);
  }
}

export async function createWorkType(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const body = workTypeBodySchema.parse(req.body);
    const created = await WorkType.create({ ...body, createdBy: req.user!._id });
    await recordAudit({
      actorUserId: req.user!._id,
      action: 'WORK_TYPE_CREATED',
      entityType: 'WorkType',
      entityId: created._id,
      metadata: { name: created.name },
    });
    return ok(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function patchWorkType(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const body = workTypePatchSchema.parse(req.body);
    const item = await WorkType.findById(req.params.id);
    if (!item) throw new AppError(404, 'NOT_FOUND', 'Work type not found.');
    Object.assign(item, body);
    await item.save();
    await recordAudit({
      actorUserId: req.user!._id,
      action: 'WORK_TYPE_UPDATED',
      entityType: 'WorkType',
      entityId: item._id,
      metadata: body,
    });
    return ok(res, item);
  } catch (err) {
    next(err);
  }
}

export async function listWorkStatuses(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const includeInactive = String(req.query.includeInactive || '') === 'true';
    const filter = includeInactive ? {} : { isActive: true };
    const items = await WorkStatus.find(filter).sort({ displayOrder: 1, name: 1 }).lean();
    return ok(res, items);
  } catch (err) {
    next(err);
  }
}

export async function createWorkStatus(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const body = workStatusBodySchema.parse(req.body);
    const created = await WorkStatus.create({ ...body, createdBy: req.user!._id });
    await recordAudit({
      actorUserId: req.user!._id,
      action: 'WORK_STATUS_CREATED',
      entityType: 'WorkStatus',
      entityId: created._id,
      metadata: { name: created.name },
    });
    return ok(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function patchWorkStatus(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const body = workStatusPatchSchema.parse(req.body);
    const item = await WorkStatus.findById(req.params.id);
    if (!item) throw new AppError(404, 'NOT_FOUND', 'Work status not found.');
    Object.assign(item, body);
    await item.save();
    await recordAudit({
      actorUserId: req.user!._id,
      action: 'WORK_STATUS_UPDATED',
      entityType: 'WorkStatus',
      entityId: item._id,
      metadata: body,
    });
    return ok(res, item);
  } catch (err) {
    next(err);
  }
}
