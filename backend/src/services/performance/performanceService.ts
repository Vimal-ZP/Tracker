import mongoose from 'mongoose';
import { PointCategory } from '../../models/PointCategory.js';
import { PointEntry } from '../../models/PointEntry.js';
import { PointCorrection } from '../../models/PointCorrection.js';
import { Counter } from '../../models/Counter.js';
import { User, type UserDocument } from '../../models/User.js';
import { AppError } from '../../utils/errors.js';
import { currentBusinessDate, formatBusinessDate, monthRange, parseDateOnly } from '../../utils/dates.js';
import { getBusinessTimezone, getSettings } from '../settingsService.js';
import { recordAudit } from '../audit.js';
import { awardScopeFilter, assertCanAward, assertCanView } from './performanceScope.js';
import {
  DEFAULT_CATEGORIES,
  formatMagnitude,
  formatNet,
  formatRecordedAt,
  formatSigned,
  hundredthsToNumber,
  isLateEntry,
  quarterRange,
  toHundredths,
  type PointDirection,
} from './performanceMath.js';

type Actor = UserDocument;

async function nextPublicId(): Promise<string> {
  const counter = await Counter.findOneAndUpdate(
    { key: 'performancePoint' },
    { $inc: { seq: 1 } },
    { upsert: true, new: true },
  );
  return `PP-${String(counter.seq).padStart(4, '0')}`;
}

export async function ensureCategories() {
  const count = await PointCategory.countDocuments();
  if (count > 0) return;
  await PointCategory.insertMany(
    DEFAULT_CATEGORIES.map((name, index) => ({
      name,
      isActive: true,
      displayOrder: index + 1,
    })),
  );
}

export async function listCategories(includeInactive: boolean) {
  await ensureCategories();
  const filter = includeInactive ? {} : { isActive: true };
  return PointCategory.find(filter).sort({ displayOrder: 1, name: 1 }).lean();
}

export async function createCategory(
  actor: Actor,
  input: { name: string; isActive?: boolean; displayOrder?: number },
) {
  const existing = await PointCategory.findOne({ name: input.name });
  if (existing) throw new AppError(409, 'CONFLICT', 'A category with that name already exists.');
  const created = await PointCategory.create({
    name: input.name,
    isActive: input.isActive ?? true,
    displayOrder: input.displayOrder ?? 100,
  });
  await recordAudit({
    actorUserId: actor._id,
    action: 'POINT_CATEGORY_CREATED',
    entityType: 'PointCategory',
    entityId: created._id,
    metadata: { name: created.name },
  });
  return created;
}

export async function updateCategory(
  actor: Actor,
  id: string,
  patch: { name?: string; isActive?: boolean; displayOrder?: number },
) {
  if (!mongoose.isValidObjectId(id)) throw new AppError(404, 'NOT_FOUND', 'Category not found.');
  const category = await PointCategory.findById(id);
  if (!category) throw new AppError(404, 'NOT_FOUND', 'Category not found.');
  if (patch.name && patch.name !== category.name) {
    const clash = await PointCategory.findOne({ name: patch.name, _id: { $ne: category._id } });
    if (clash) throw new AppError(409, 'CONFLICT', 'A category with that name already exists.');
    category.name = patch.name;
  }
  if (patch.isActive != null) category.isActive = patch.isActive;
  if (patch.displayOrder != null) category.displayOrder = patch.displayOrder;
  await category.save();
  await recordAudit({
    actorUserId: actor._id,
    action: 'POINT_CATEGORY_UPDATED',
    entityType: 'PointCategory',
    entityId: category._id,
    metadata: patch,
  });
  return category;
}

async function pointLimits() {
  const settings = await getSettings();
  return {
    min: settings.appraisalPointMin ?? 0.1,
    max: settings.appraisalPointMax ?? 10,
  };
}

async function loadEmployee(id: string): Promise<UserDocument> {
  if (!mongoose.isValidObjectId(id)) throw new AppError(404, 'NOT_FOUND', 'Employee not found.');
  const user = await User.findById(id);
  if (!user) throw new AppError(404, 'NOT_FOUND', 'Employee not found.');
  return user;
}

export async function listScopeEmployees(actor: Actor, q: string) {
  const filter: Record<string, unknown> = { ...awardScopeFilter(actor.role) };
  if (q) {
    filter.$or = [
      { displayName: { $regex: q, $options: 'i' } },
      { email: { $regex: q, $options: 'i' } },
    ];
  }
  return User.find(filter).sort({ displayName: 1 }).select('displayName email role isActive').lean();
}

function dateOnlyString(value: Date): string {
  return formatBusinessDate(value, 'UTC');
}

type PopulatedUser = { _id: mongoose.Types.ObjectId; displayName: string; email?: string; role?: string };

function presentEntry(
  entry: {
    _id: mongoose.Types.ObjectId;
    publicId: string;
    employeeId: PopulatedUser | mongoose.Types.ObjectId;
    direction: PointDirection;
    originalMagnitudeHundredths: number;
    currentMagnitudeHundredths: number;
    categoryName: string;
    currentCategoryId: mongoose.Types.ObjectId;
    currentCategoryName: string;
    effectiveDate: Date;
    reason: string;
    supportingComments?: string;
    recordedBy: PopulatedUser | mongoose.Types.ObjectId;
    recordedAt: Date;
    reversed: boolean;
  },
  timeZone: string,
  corrections: Array<{
    _id: mongoose.Types.ObjectId;
    type: string;
    previousMagnitudeHundredths: number;
    newMagnitudeHundredths: number;
    previousCategoryName: string;
    newCategoryName: string;
    reason: string;
    correctedAt: Date;
    correctedBy: PopulatedUser | mongoose.Types.ObjectId;
  }> = [],
) {
  const employee = entry.employeeId as PopulatedUser;
  const recorder = entry.recordedBy as PopulatedUser;
  const effectiveDate = dateOnlyString(entry.effectiveDate);
  const corrected = corrections.length > 0 || entry.reversed || entry.currentMagnitudeHundredths !== entry.originalMagnitudeHundredths || entry.currentCategoryName !== entry.categoryName;
  return {
    id: entry._id,
    publicId: entry.publicId,
    employee: {
      id: employee._id || entry.employeeId,
      displayName: employee.displayName || '',
      email: employee.email || '',
      role: employee.role,
    },
    direction: entry.direction,
    points: hundredthsToNumber(entry.currentMagnitudeHundredths),
    pointsLabel: formatSigned(entry.currentMagnitudeHundredths, entry.direction),
    originalPoints: hundredthsToNumber(entry.originalMagnitudeHundredths),
    originalPointsLabel: formatSigned(entry.originalMagnitudeHundredths, entry.direction),
    category: { id: entry.currentCategoryId, name: entry.currentCategoryName },
    originalCategoryName: entry.categoryName,
    effectiveDate,
    reason: entry.reason,
    supportingComments: entry.supportingComments || '',
    recordedBy: {
      id: recorder._id || entry.recordedBy,
      displayName: recorder.displayName || '',
    },
    recordedAt: entry.recordedAt,
    recordedLabel: formatRecordedAt(entry.recordedAt, timeZone),
    late: isLateEntry(effectiveDate, entry.recordedAt, timeZone),
    corrected,
    reversed: entry.reversed,
    corrections: corrections.map((item) => {
      const by = item.correctedBy as PopulatedUser;
      return {
        id: item._id,
        type: item.type,
        previousPointsLabel: formatSigned(item.previousMagnitudeHundredths, entry.direction),
        newPointsLabel: formatSigned(item.newMagnitudeHundredths, entry.direction),
        previousCategoryName: item.previousCategoryName,
        newCategoryName: item.newCategoryName,
        reason: item.reason,
        correctedAt: item.correctedAt,
        correctedLabel: formatRecordedAt(item.correctedAt, timeZone),
        correctedBy: { id: by._id || item.correctedBy, displayName: by.displayName || '' },
      };
    }),
  };
}

async function scopeEmployeeIds(actor: Actor): Promise<mongoose.Types.ObjectId[] | null> {
  if (actor.role === 'SUPER_ADMIN') return null;
  const people = await User.find(awardScopeFilter(actor.role)).select('_id').lean();
  return people.map((person) => person._id);
}

export async function createEntry(
  actor: Actor,
  input: {
    employeeId: string;
    direction: PointDirection;
    points: number;
    categoryId: string;
    effectiveDate: string;
    reason: string;
    supportingComments?: string;
  },
) {
  const target = await loadEmployee(input.employeeId);
  assertCanAward(actor, target);
  const limits = await pointLimits();
  let hundredths: number;
  try {
    hundredths = toHundredths(input.points, limits.min, limits.max);
  } catch (err) {
    throw new AppError(400, 'VALIDATION_ERROR', (err as Error).message);
  }
  const category = await PointCategory.findById(input.categoryId);
  if (!category || !category.isActive) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Choose an active category.');
  }
  const tz = await getBusinessTimezone();
  const today = currentBusinessDate(tz);
  if (input.effectiveDate > today) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Future effective dates are not allowed.');
  }
  const recordedAt = new Date();
  const entry = await PointEntry.create({
    publicId: await nextPublicId(),
    employeeId: target._id,
    direction: input.direction,
    originalMagnitudeHundredths: hundredths,
    currentMagnitudeHundredths: hundredths,
    categoryId: category._id,
    categoryName: category.name,
    currentCategoryId: category._id,
    currentCategoryName: category.name,
    effectiveDate: parseDateOnly(input.effectiveDate),
    reason: input.reason,
    supportingComments: input.supportingComments || '',
    recordedBy: actor._id,
    recordedAt,
    reversed: false,
  });
  await recordAudit({
    actorUserId: actor._id,
    action: 'POINT_ENTRY_RECORDED',
    entityType: 'PointEntry',
    entityId: entry._id,
    metadata: {
      publicId: entry.publicId,
      employeeId: String(target._id),
      direction: input.direction,
      points: hundredthsToNumber(hundredths),
      effectiveDate: input.effectiveDate,
    },
  });
  const populated = await PointEntry.findById(entry._id)
    .populate('employeeId', 'displayName email role')
    .populate('recordedBy', 'displayName');
  return presentEntry(populated as never, tz);
}

export async function listEntries(
  actor: Actor,
  query: {
    employeeId?: string;
    from?: string;
    to?: string;
    direction?: PointDirection;
    categoryId?: string;
    recordedByMe?: string;
    limit?: number;
  },
) {
  const tz = await getBusinessTimezone();
  const filter: Record<string, unknown> = {};
  if (query.employeeId) {
    const target = await loadEmployee(query.employeeId);
    assertCanView(actor, target);
    filter.employeeId = target._id;
  } else {
    const ids = await scopeEmployeeIds(actor);
    if (ids) filter.employeeId = { $in: ids };
  }
  if (query.direction) filter.direction = query.direction;
  if (query.categoryId) filter.currentCategoryId = query.categoryId;
  if (query.recordedByMe === 'true') filter.recordedBy = actor._id;
  if (query.from || query.to) {
    const range: Record<string, Date> = {};
    if (query.from) range.$gte = parseDateOnly(query.from);
    if (query.to) range.$lte = parseDateOnly(query.to);
    filter.effectiveDate = range;
  }
  const items = await PointEntry.find(filter)
    .sort({ recordedAt: -1 })
    .limit(query.limit ?? 50)
    .populate('employeeId', 'displayName email role')
    .populate('recordedBy', 'displayName')
    .lean();
  return items.map((item) => presentEntry(item as never, tz));
}

export async function getEntry(actor: Actor, id: string) {
  if (!mongoose.isValidObjectId(id)) throw new AppError(404, 'NOT_FOUND', 'Point entry not found.');
  const entry = await PointEntry.findById(id)
    .populate('employeeId', 'displayName email role isActive')
    .populate('recordedBy', 'displayName');
  if (!entry) throw new AppError(404, 'NOT_FOUND', 'Point entry not found.');
  const employee = await loadEmployee(String((entry.employeeId as { _id: mongoose.Types.ObjectId })._id));
  assertCanView(actor, employee);
  const corrections = await PointCorrection.find({ entryId: entry._id })
    .sort({ correctedAt: 1 })
    .populate('correctedBy', 'displayName')
    .lean();
  const tz = await getBusinessTimezone();
  return presentEntry(entry as never, tz, corrections as never);
}

export async function correctEntry(
  actor: Actor,
  id: string,
  input: { type: 'adjust' | 'reverse'; points?: number; categoryId?: string; reason: string },
) {
  if (!mongoose.isValidObjectId(id)) throw new AppError(404, 'NOT_FOUND', 'Point entry not found.');
  const entry = await PointEntry.findById(id);
  if (!entry) throw new AppError(404, 'NOT_FOUND', 'Point entry not found.');
  const employee = await loadEmployee(String(entry.employeeId));
  assertCanView(actor, employee);
  if (entry.reversed) {
    throw new AppError(400, 'VALIDATION_ERROR', 'A reversed entry cannot be corrected again.');
  }
  const previousMagnitude = entry.currentMagnitudeHundredths;
  const previousCategoryId = entry.currentCategoryId;
  const previousCategoryName = entry.currentCategoryName;
  let newMagnitude = 0;
  let newCategoryId = entry.currentCategoryId;
  let newCategoryName = entry.currentCategoryName;

  if (input.type === 'reverse') {
    newMagnitude = 0;
    entry.currentMagnitudeHundredths = 0;
    entry.reversed = true;
  } else {
    const limits = await pointLimits();
    try {
      newMagnitude = toHundredths(input.points!, limits.min, limits.max);
    } catch (err) {
      throw new AppError(400, 'VALIDATION_ERROR', (err as Error).message);
    }
    const category = await PointCategory.findById(input.categoryId);
    if (!category) throw new AppError(400, 'VALIDATION_ERROR', 'Choose a category.');
    const sameCategory = String(category._id) === String(entry.currentCategoryId);
    if (!category.isActive && !sameCategory) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Choose an active category.');
    }
    newCategoryId = category._id;
    newCategoryName = category.name;
    entry.currentMagnitudeHundredths = newMagnitude;
    entry.currentCategoryId = category._id;
    entry.currentCategoryName = category.name;
  }

  const correctedAt = new Date();
  const correction = await PointCorrection.create({
    entryId: entry._id,
    type: input.type,
    previousMagnitudeHundredths: previousMagnitude,
    previousCategoryId,
    previousCategoryName,
    newMagnitudeHundredths: newMagnitude,
    newCategoryId,
    newCategoryName,
    reason: input.reason,
    correctedBy: actor._id,
    correctedAt,
  });
  await entry.save();
  await recordAudit({
    actorUserId: actor._id,
    action: input.type === 'reverse' ? 'POINT_ENTRY_REVERSED' : 'POINT_ENTRY_ADJUSTED',
    entityType: 'PointEntry',
    entityId: entry._id,
    metadata: {
      correctionId: String(correction._id),
      publicId: entry.publicId,
      reason: input.reason,
    },
  });
  return getEntry(actor, id);
}

function periodRange(input: {
  period: 'month' | 'quarter';
  year: number;
  month?: number;
  quarter?: number;
}) {
  if (input.period === 'month') {
    if (!input.month) throw new AppError(400, 'VALIDATION_ERROR', 'A month is required.');
    const range = monthRange(input.year, input.month);
    const label = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
      parseDateOnly(range.from),
    );
    return { ...range, label };
  }
  if (!input.quarter) throw new AppError(400, 'VALIDATION_ERROR', 'A quarter is required.');
  return quarterRange(input.year, input.quarter);
}

export async function getSummary(
  actor: Actor,
  query: {
    employeeId: string;
    period: 'month' | 'quarter';
    year: number;
    month?: number;
    quarter?: number;
    direction?: PointDirection;
    categoryId?: string;
  },
) {
  const target = await loadEmployee(query.employeeId);
  assertCanView(actor, target);
  const range = periodRange(query);
  const filter: Record<string, unknown> = {
    employeeId: target._id,
    effectiveDate: { $gte: parseDateOnly(range.from), $lte: parseDateOnly(range.to) },
  };
  if (query.direction) filter.direction = query.direction;
  if (query.categoryId) filter.currentCategoryId = query.categoryId;
  const entries = await PointEntry.find(filter)
    .sort({ effectiveDate: -1, recordedAt: -1 })
    .populate('employeeId', 'displayName email role')
    .populate('recordedBy', 'displayName')
    .lean();
  const tz = await getBusinessTimezone();
  let positive = 0;
  let negative = 0;
  let positiveCount = 0;
  let negativeCount = 0;
  const byCategory = new Map<string, number>();
  for (const entry of entries) {
    const magnitude = entry.currentMagnitudeHundredths;
    if (magnitude <= 0) continue;
    const signed = entry.direction === 'NEGATIVE' ? -magnitude : magnitude;
    const bucket = byCategory.get(entry.currentCategoryName) || 0;
    byCategory.set(entry.currentCategoryName, bucket + signed);
    if (entry.direction === 'POSITIVE') {
      positive += magnitude;
      positiveCount += 1;
    } else {
      negative += magnitude;
      negativeCount += 1;
    }
  }
  return {
    employee: {
      id: target._id,
      displayName: target.displayName,
      email: target.email,
      role: target.role,
      isActive: target.isActive,
    },
    period: { kind: query.period, label: range.label, from: range.from, to: range.to, year: query.year, month: query.month, quarter: query.quarter },
    positivePoints: hundredthsToNumber(positive),
    negativePoints: hundredthsToNumber(negative),
    netPoints: hundredthsToNumber(positive - negative),
    positiveLabel: formatSigned(positive, 'POSITIVE'),
    negativeLabel: formatSigned(negative, 'NEGATIVE'),
    netLabel: formatNet(positive, negative),
    positiveCount,
    negativeCount,
    byCategory: [...byCategory.entries()]
      .map(([name, hundredths]) => ({
        name,
        points: hundredthsToNumber(Math.abs(hundredths)),
        label: formatSigned(Math.abs(hundredths), hundredths < 0 ? 'NEGATIVE' : 'POSITIVE'),
        direction: hundredths < 0 ? 'NEGATIVE' : 'POSITIVE',
      }))
      .sort((a, b) => Math.abs(b.points) - Math.abs(a.points) || a.name.localeCompare(b.name)),
    entries: entries.map((entry) => presentEntry(entry as never, tz)),
    quarterMode: 'calendar' as const,
  };
}

export function categoryShare(points: number, max: number): number {
  if (max <= 0) return 0;
  return Math.round((Math.abs(points) / max) * 100);
}

export { formatMagnitude };
