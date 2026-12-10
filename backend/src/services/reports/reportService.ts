import { WorkLog } from '../../models/WorkLog.js';
import { parseDateOnly, startOfWeek, endOfWeek, monthRange, currentBusinessDate } from '../../utils/dates.js';
import { getBusinessTimezone } from '../settingsService.js';
import { AppError } from '../../utils/errors.js';

export type ReportFilters = {
  from: string;
  to: string;
  employeeId?: string;
  statusId?: string;
  workTypeId?: string;
  workItemId?: number;
};

function buildFilter(filters: ReportFilters) {
  const filter: Record<string, unknown> = {
    workDate: {
      $gte: parseDateOnly(filters.from),
      $lte: parseDateOnly(filters.to),
    },
  };
  if (filters.employeeId) filter.employeeId = filters.employeeId;
  if (filters.statusId) filter.statusId = filters.statusId;
  if (filters.workTypeId) filter.workTypeId = filters.workTypeId;
  if (filters.workItemId) filter['ado.workItemId'] = filters.workItemId;
  return filter;
}

export async function resolveDailyRange(date?: string) {
  const tz = await getBusinessTimezone();
  const d = date || currentBusinessDate(tz);
  return { from: d, to: d, period: 'daily' as const };
}

export async function resolveWeeklyRange(opts: { date?: string; week?: string }) {
  const tz = await getBusinessTimezone();
  const anchor = opts.date || currentBusinessDate(tz);
  const from = startOfWeek(anchor);
  const to = endOfWeek(anchor);
  return { from, to, period: 'weekly' as const };
}

export async function resolveMonthlyRange(opts: { year?: number; month?: number; date?: string }) {
  const tz = await getBusinessTimezone();
  let year = opts.year;
  let month = opts.month;
  if (!year || !month) {
    const d = opts.date || currentBusinessDate(tz);
    const [y, m] = d.split('-').map(Number);
    year = year || y;
    month = month || m;
  }
  if (!year || !month) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid month.');
  return { ...monthRange(year, month), period: 'monthly' as const, year, month };
}

export async function buildReport(filters: ReportFilters) {
  const filter = buildFilter(filters);
  const items = await WorkLog.find(filter)
    .sort({ workDate: 1, submittedAt: 1 })
    .populate('employeeId', 'displayName email')
    .populate('workTypeId', 'name')
    .populate('statusId', 'name')
    .lean();

  const totalEstimated = items.reduce((s, i) => s + (i.estimatedEffortHours || 0), 0);
  const totalActual = items.reduce((s, i) => s + (i.actualEffortHours || 0), 0);

  type Agg = { key: string; label: string; entries: number; estimated: number; actual: number };
  const byEmployee = new Map<string, Agg>();
  const byType = new Map<string, Agg>();
  const byStatus = new Map<string, Agg>();

  for (const item of items) {
    const emp = item.employeeId as unknown as { _id: { toString(): string }; displayName?: string; email?: string };
    const type = item.workTypeId as unknown as { _id: { toString(): string }; name?: string };
    const status = item.statusId as unknown as { _id: { toString(): string }; name?: string };

    const bump = (map: Map<string, Agg>, key: string, label: string) => {
      const cur = map.get(key) || { key, label, entries: 0, estimated: 0, actual: 0 };
      cur.entries += 1;
      cur.estimated += item.estimatedEffortHours || 0;
      cur.actual += item.actualEffortHours || 0;
      map.set(key, cur);
    };

    if (emp?._id) bump(byEmployee, emp._id.toString(), emp.displayName || emp.email || 'Unknown');
    if (type?._id) bump(byType, type._id.toString(), type.name || 'Unknown');
    if (status?._id) bump(byStatus, status._id.toString(), status.name || 'Unknown');
  }

  return {
    period: { from: filters.from, to: filters.to },
    summary: {
      entryCount: items.length,
      totalEstimatedEffort: totalEstimated,
      totalActualEffort: totalActual,
      effortVariance: totalActual - totalEstimated,
    },
    byEmployee: [...byEmployee.values()],
    byType: [...byType.values()],
    byStatus: [...byStatus.values()],
    items,
  };
}

export async function dashboardMetrics(filters: ReportFilters) {
  const report = await buildReport(filters);
  const recent = [...report.items].reverse().slice(0, 10);
  return {
    ...report.summary,
    byStatus: report.byStatus,
    byType: report.byType,
    byEmployee: report.byEmployee,
    recent,
    period: report.period,
  };
}
