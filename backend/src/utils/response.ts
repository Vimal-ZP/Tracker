import type { Response } from 'express';

export function ok<T>(res: Response, data: T, status = 200, meta: Record<string, unknown> = {}) {
  const requestId = (res.locals.requestId as string) || undefined;
  return res.status(status).json({
    success: true,
    data,
    meta: { requestId, ...meta },
  });
}

export function fail(
  res: Response,
  status: number,
  code: string,
  message: string,
  details: unknown[] = [],
) {
  const requestId = (res.locals.requestId as string) || undefined;
  return res.status(status).json({
    success: false,
    error: { code, message, details },
    meta: { requestId },
  });
}
