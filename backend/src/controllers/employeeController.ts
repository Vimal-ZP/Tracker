import type { Response, NextFunction } from 'express';
import type { AuthedRequest } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { employeeRoleSchema, employeeStatusSchema } from '../validators/common.js';
import { ok } from '../utils/response.js';
import { AppError } from '../utils/errors.js';
import { recordAudit } from '../services/audit.js';
import mongoose from 'mongoose';

export async function listEmployees(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const q = String(req.query.q || '').trim();
    const filter: Record<string, unknown> = {};
    if (q) {
      filter.$or = [
        { displayName: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } },
      ];
    }
    const items = await User.find(filter).sort({ displayName: 1 }).lean();
    return ok(res, items);
  } catch (err) {
    next(err);
  }
}

export async function getEmployee(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError(404, 'NOT_FOUND', 'Employee not found.');
    }
    const item = await User.findById(req.params.id).lean();
    if (!item) throw new AppError(404, 'NOT_FOUND', 'Employee not found.');
    return ok(res, item);
  } catch (err) {
    next(err);
  }
}

export async function patchEmployeeRole(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const body = employeeRoleSchema.parse(req.body);
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError(404, 'NOT_FOUND', 'Employee not found.');
    const previous = user.role;
    user.role = body.role;
    await user.save();
    await recordAudit({
      actorUserId: req.user!._id,
      action: 'USER_ROLE_CHANGED',
      entityType: 'User',
      entityId: user._id,
      metadata: { previous, next: body.role },
    });
    return ok(res, user);
  } catch (err) {
    next(err);
  }
}

export async function patchEmployeeStatus(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const body = employeeStatusSchema.parse(req.body);
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError(404, 'NOT_FOUND', 'Employee not found.');
    if (String(user._id) === String(req.user!._id) && body.isActive === false) {
      throw new AppError(400, 'VALIDATION_ERROR', 'You cannot deactivate your own account.');
    }
    const previous = user.isActive;
    user.isActive = body.isActive;
    await user.save();
    await recordAudit({
      actorUserId: req.user!._id,
      action: body.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entityType: 'User',
      entityId: user._id,
      metadata: { previous, next: body.isActive },
    });
    return ok(res, user);
  } catch (err) {
    next(err);
  }
}
