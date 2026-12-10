import { z } from 'zod';

export const createWorkLogSchema = z
  .object({
    workTypeId: z.string().min(1),
    statusId: z.string().min(1),
    description: z.string().max(4000).optional().default(''),
    eta: z.string().date().optional().nullable(),
    estimatedEffortHours: z.number().min(0),
    actualEffortHours: z.number().min(0),
    releaseDate: z.string().date().optional().nullable(),
    ado: z
      .object({
        workItemId: z.number().int().positive().optional(),
      })
      .optional(),
    // Reject client attempts to override identity/date
    employeeId: z.never().optional(),
    workDate: z.never().optional(),
    idempotencyKey: z.string().min(8).max(128).optional(),
  })
  .strict();

export const listWorkLogsSchema = z.object({
  from: z.string().date().optional(),
  to: z.string().date().optional(),
  employeeId: z.string().optional(),
  statusId: z.string().optional(),
  workTypeId: z.string().optional(),
  workItemId: z.coerce.number().int().positive().optional(),
  q: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  sort: z
    .enum(['workDate', 'employee', 'status', 'estimatedEffortHours', 'actualEffortHours'])
    .default('workDate'),
  order: z.enum(['asc', 'desc']).default('desc'),
});
