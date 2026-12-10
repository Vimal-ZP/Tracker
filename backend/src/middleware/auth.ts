import type { NextFunction, Request, Response } from 'express';
import { validateAccessToken } from '../services/auth/tokenValidation.js';
import { resolveUserFromIdentity } from '../services/auth/userProvisioning.js';
import type { Role, UserDocument } from '../models/User.js';
import { AppError } from '../utils/errors.js';

export type AuthedRequest = Request & {
  user?: UserDocument;
};

export async function authenticate(req: AuthedRequest, _res: Response, next: NextFunction) {
  try {
    const identity = await validateAccessToken(req.headers.authorization, req.headers as never);
    const user = await resolveUserFromIdentity(identity);
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRoles(...roles: Role[]) {
  return (req: AuthedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'You do not have permission for this action.'));
    }
    next();
  };
}
