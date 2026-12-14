import { AppError } from '../../utils/errors.js';
import type { Role, UserDocument } from '../../models/User.js';

export function awardScopeFilter(role: Role): Record<string, unknown> {
  if (role === 'SUPER_ADMIN') return { isActive: true };
  if (role === 'ADMIN') return { isActive: true, role: { $in: ['ADMIN', 'BASIC'] } };
  return { _id: null };
}

export function assertCanAward(actor: UserDocument, target: UserDocument): void {
  if (actor.role === 'SUPER_ADMIN') {
    if (!target.isActive) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Points can only be recorded for an active employee.');
    }
    return;
  }
  if (actor.role === 'ADMIN') {
    const allowed = target.isActive && (target.role === 'ADMIN' || target.role === 'BASIC');
    if (!allowed) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'You can record points only for an active Admin or Basic employee.',
      );
    }
    return;
  }
  throw new AppError(403, 'FORBIDDEN', 'You do not have permission for this action.');
}

export function assertCanView(actor: UserDocument, target: UserDocument): void {
  if (actor.role === 'SUPER_ADMIN') return;
  if (actor.role === 'ADMIN') {
    const allowed = target.isActive && (target.role === 'ADMIN' || target.role === 'BASIC');
    if (!allowed) {
      throw new AppError(403, 'FORBIDDEN', 'This employee is outside your appraisal scope.');
    }
    return;
  }
  throw new AppError(403, 'FORBIDDEN', 'You do not have permission for this action.');
}
