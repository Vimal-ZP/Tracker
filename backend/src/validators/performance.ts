import { z } from 'zod';
import { objectIdSchema } from './common.js';

export const categoryBodySchema = z.object({
  name: z.string().trim().min(1).max(80),
  isActive: z.boolean().optional(),
  displayOrder: z.number().int().optional(),
});

export const categoryPatchSchema = categoryBodySchema.partial();

export const createEntrySchema = z.object({
  employeeId: objectIdSchema,
  direction: z.enum(['POSITIVE', 'NEGATIVE']),
  points: z.number().positive(),
  categoryId: objectIdSchema,
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
  reason: z.string().trim().min(10).max(2000),
  supportingComments: z.string().trim().max(2000).optional(),
});

export const correctionSchema = z
  .object({
    type: z.enum(['adjust', 'reverse']),
    points: z.number().positive().optional(),
    categoryId: objectIdSchema.optional(),
    reason: z.string().trim().min(10).max(2000),
  })
  .superRefine((value, ctx) => {
    if (value.type === 'adjust' && (value.points == null || !value.categoryId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'An adjustment needs a new value and a category.',
        path: ['points'],
      });
    }
  });

export const entryQuerySchema = z.object({
  employeeId: objectIdSchema.optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  direction: z.enum(['POSITIVE', 'NEGATIVE']).optional(),
  categoryId: objectIdSchema.optional(),
  recordedByMe: z.enum(['true', 'false']).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const summaryQuerySchema = z.object({
  employeeId: objectIdSchema,
  period: z.enum(['month', 'quarter']),
  year: z.coerce.number().int().min(2000).max(2100),
  month: z.coerce.number().int().min(1).max(12).optional(),
  quarter: z.coerce.number().int().min(1).max(4).optional(),
  direction: z.enum(['POSITIVE', 'NEGATIVE']).optional(),
  categoryId: objectIdSchema.optional(),
});
