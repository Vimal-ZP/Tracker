import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { isAppError } from '../utils/errors.js';
import { fail } from '../utils/response.js';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (res.headersSent) {
    return;
  }

  if (err instanceof ZodError) {
    return fail(
      res,
      400,
      'VALIDATION_ERROR',
      'The request contains invalid fields.',
      err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    );
  }

  if (isAppError(err)) {
    return fail(res, err.status, err.code, err.message, err.details);
  }

  console.error('[error]', err);
  return fail(res, 500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
}
