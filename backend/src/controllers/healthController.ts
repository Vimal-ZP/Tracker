import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { ok, fail } from '../utils/response.js';
import { isDevAuthEnabled } from '../config/env.js';

export function health(_req: Request, res: Response) {
  return ok(res, {
    status: 'ok',
    service: 'worksphere-api',
    authMode: isDevAuthEnabled() ? 'dev' : 'entra',
  });
}

export function ready(_req: Request, res: Response) {
  const dbReady = mongoose.connection.readyState === 1;
  if (!dbReady) {
    return fail(res, 503, 'NOT_READY', 'Database is not connected.');
  }
  return ok(res, { status: 'ready', database: 'connected' });
}
