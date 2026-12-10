import mongoose from 'mongoose';
import { WorkLog } from '../models/WorkLog.js';
import { WorkType } from '../models/WorkType.js';
import { WorkStatus } from '../models/WorkStatus.js';
import type { UserDocument } from '../models/User.js';
import { AppError } from '../utils/errors.js';
import { currentBusinessDate, parseDateOnly } from '../utils/dates.js';
import { getBusinessTimezone, getMaxEffortHours } from './settingsService.js';
import { getWorkItem } from './azure-devops/client.js';

export type CreateWorkLogInput = {
  workTypeId: string;
  statusId: string;
  description?: string;
  eta?: string | null;
  estimatedEffortHours: number;
  actualEffortHours: number;
  releaseDate?: string | null;
  ado?: { workItemId?: number };
  idempotencyKey?: string;
};

export async function createWorkLog(user: UserDocument, input: CreateWorkLogInput) {
  const timezone = await getBusinessTimezone();
  const maxEffort = await getMaxEffortHours();
  const workDateStr = currentBusinessDate(timezone);

  if (input.estimatedEffortHours > maxEffort || input.actualEffortHours > maxEffort) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Effort hours cannot exceed ${maxEffort} per entry.`,
    );
  }

  const workType = await WorkType.findById(input.workTypeId);
  if (!workType || !workType.isActive) {
    throw new AppError(400, 'INVALID_WORK_TYPE', 'Work type is invalid or inactive.');
  }
  const status = await WorkStatus.findById(input.statusId);
  if (!status || !status.isActive) {
    throw new AppError(400, 'INVALID_STATUS', 'Work status is invalid or inactive.');
  }

  let ado:
    | {
        organization?: string;
        projectId?: string;
        projectName?: string;
        workItemId?: number;
        title?: string;
        workItemType?: string;
        state?: string;
        url?: string;
        snapshotFetchedAt?: Date;
      }
    | undefined;

  const workItemId = input.ado?.workItemId;
  const description = (input.description || '').trim();

  if (workItemId) {
    try {
      const item = await getWorkItem(workItemId);
      ado = {
        organization: item.organization,
        projectName: item.projectName,
        workItemId: item.workItemId,
        title: item.title,
        workItemType: item.workItemType,
        state: item.state,
        url: item.url,
        snapshotFetchedAt: new Date(item.snapshotFetchedAt),
      };
    } catch (err) {
      // Do not silently associate a false work item
      if (err instanceof AppError) throw err;
      throw new AppError(502, 'ADO_ERROR', 'Failed to resolve Azure DevOps work item.');
    }
  } else if (!description) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Provide an Azure DevOps work item or a description for non-ADO work.',
    );
  }

  if (input.idempotencyKey) {
    const existing = await WorkLog.findOne({
      employeeId: user._id,
      idempotencyKey: input.idempotencyKey,
    });
    if (existing) return existing;
  }

  const doc = await WorkLog.create({
    employeeId: user._id,
    workDate: parseDateOnly(workDateStr),
    workTypeId: workType._id,
    statusId: status._id,
    ado,
    description,
    eta: input.eta ? parseDateOnly(input.eta) : undefined,
    estimatedEffortHours: input.estimatedEffortHours,
    actualEffortHours: input.actualEffortHours,
    releaseDate: input.releaseDate ? parseDateOnly(input.releaseDate) : undefined,
    submittedAt: new Date(),
    idempotencyKey: input.idempotencyKey,
  });

  return doc;
}

export async function listWorkLogs(query: {
  from?: string;
  to?: string;
  employeeId?: string;
  statusId?: string;
  workTypeId?: string;
  workItemId?: number;
  q?: string;
  page: number;
  limit: number;
  sort: string;
  order: 'asc' | 'desc';
}) {
  const filter: Record<string, unknown> = {};

  if (query.from || query.to) {
    filter.workDate = {};
    if (query.from) (filter.workDate as Record<string, Date>).$gte = parseDateOnly(query.from);
    if (query.to) (filter.workDate as Record<string, Date>).$lte = parseDateOnly(query.to);
  }
  if (query.employeeId) {
    if (!mongoose.isValidObjectId(query.employeeId)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid employeeId.');
    }
    filter.employeeId = query.employeeId;
  }
  if (query.statusId) filter.statusId = query.statusId;
  if (query.workTypeId) filter.workTypeId = query.workTypeId;
  if (query.workItemId) filter['ado.workItemId'] = query.workItemId;
  if (query.q) {
    filter.$or = [
      { description: { $regex: query.q, $options: 'i' } },
      { 'ado.title': { $regex: query.q, $options: 'i' } },
    ];
  }

  const sortMap: Record<string, string> = {
    workDate: 'workDate',
    employee: 'employeeId',
    status: 'statusId',
    estimatedEffortHours: 'estimatedEffortHours',
    actualEffortHours: 'actualEffortHours',
  };
  const sortField = sortMap[query.sort] || 'workDate';
  const sortDir = query.order === 'asc' ? 1 : -1;

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    WorkLog.find(filter)
      .sort({ [sortField]: sortDir, _id: -1 })
      .skip(skip)
      .limit(query.limit)
      .populate('employeeId', 'displayName email role isActive')
      .populate('workTypeId', 'name')
      .populate('statusId', 'name')
      .lean(),
    WorkLog.countDocuments(filter),
  ]);

  return {
    items,
    page: query.page,
    limit: query.limit,
    total,
    totalPages: Math.ceil(total / query.limit) || 1,
  };
}

export async function getWorkLogById(id: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(404, 'NOT_FOUND', 'Work log not found.');
  }
  const item = await WorkLog.findById(id)
    .populate('employeeId', 'displayName email role isActive')
    .populate('workTypeId', 'name')
    .populate('statusId', 'name')
    .lean();
  if (!item) throw new AppError(404, 'NOT_FOUND', 'Work log not found.');
  return item;
}
