import { z } from 'zod';
import { ROLES } from '../models/User.js';

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

export const workTypeBodySchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  isActive: z.boolean().optional(),
  displayOrder: z.number().int().optional(),
});

export const workTypePatchSchema = workTypeBodySchema.partial();

export const workStatusBodySchema = workTypeBodySchema;
export const workStatusPatchSchema = workTypePatchSchema;

export const employeeRoleSchema = z.object({
  role: z.enum(ROLES),
});

export const employeeStatusSchema = z.object({
  isActive: z.boolean(),
});

export const settingsPatchSchema = z.object({
  businessTimezone: z.string().min(1).optional(),
  weekStart: z.enum(['monday', 'sunday']).optional(),
  maxEffortHours: z.number().positive().max(168).optional(),
  azdoOrganizationUrl: z.string().url().or(z.literal('')).optional(),
  azdoProjects: z.array(z.string()).optional(),
  azdoAuthMode: z.enum(['pat', 'entra']).optional(),
  appraisalPointMin: z.number().positive().max(1000).optional(),
  appraisalPointMax: z.number().positive().max(1000).optional(),
  appraisalQuarterMode: z.enum(['calendar']).optional(),
});

export const reportQuerySchema = z.object({
  date: z.string().date().optional(),
  from: z.string().date().optional(),
  to: z.string().date().optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  week: z.string().optional(),
  employeeId: z.string().optional(),
  statusId: z.string().optional(),
  workTypeId: z.string().optional(),
  workItemId: z.coerce.number().int().positive().optional(),
  period: z.enum(['daily', 'weekly', 'monthly']).optional(),
});
