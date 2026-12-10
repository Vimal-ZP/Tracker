import type { Response, NextFunction } from 'express';
import type { AuthedRequest } from '../middleware/auth.js';
import { reportQuerySchema } from '../validators/common.js';
import * as reportService from '../services/reports/reportService.js';
import { buildWorkbook } from '../services/exports/excelExport.js';
import { ok } from '../utils/response.js';
import { AppError } from '../utils/errors.js';

function filtersFromQuery(
  range: { from: string; to: string },
  query: { employeeId?: string; statusId?: string; workTypeId?: string; workItemId?: number },
) {
  return {
    from: range.from,
    to: range.to,
    employeeId: query.employeeId,
    statusId: query.statusId,
    workTypeId: query.workTypeId,
    workItemId: query.workItemId,
  };
}

export async function dailyReport(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const query = reportQuerySchema.parse(req.query);
    const range = await reportService.resolveDailyRange(query.date);
    const report = await reportService.buildReport(filtersFromQuery(range, query));
    return ok(res, { ...report, periodType: 'daily' });
  } catch (err) {
    next(err);
  }
}

export async function weeklyReport(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const query = reportQuerySchema.parse(req.query);
    const range = await reportService.resolveWeeklyRange({ date: query.date, week: query.week });
    const report = await reportService.buildReport(filtersFromQuery(range, query));
    return ok(res, { ...report, periodType: 'weekly' });
  } catch (err) {
    next(err);
  }
}

export async function monthlyReport(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const query = reportQuerySchema.parse(req.query);
    const range = await reportService.resolveMonthlyRange({
      year: query.year,
      month: query.month,
      date: query.date,
    });
    const report = await reportService.buildReport(filtersFromQuery(range, query));
    return ok(res, { ...report, periodType: 'monthly' });
  } catch (err) {
    next(err);
  }
}

export async function exportReport(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const query = reportQuerySchema.parse(req.query);
    const period = query.period || 'daily';
    let range: { from: string; to: string };
    if (period === 'weekly') {
      range = await reportService.resolveWeeklyRange({ date: query.date, week: query.week });
    } else if (period === 'monthly') {
      range = await reportService.resolveMonthlyRange({
        year: query.year,
        month: query.month,
        date: query.date,
      });
    } else if (period === 'daily') {
      range = await reportService.resolveDailyRange(query.date);
    } else {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid report period.');
    }

    if (query.from && query.to) {
      range = { from: query.from, to: query.to };
    }

    const report = await reportService.buildReport(filtersFromQuery(range, query));
    const { buffer, filename } = await buildWorkbook(report, { period });
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(buffer);
  } catch (err) {
    next(err);
  }
}

export async function dashboard(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const query = reportQuerySchema.parse(req.query);
    let range: { from: string; to: string };
    if (query.from && query.to) {
      range = { from: query.from, to: query.to };
    } else {
      range = await reportService.resolveWeeklyRange({ date: query.date });
    }
    const data = await reportService.dashboardMetrics(filtersFromQuery(range, query));
    return ok(res, data);
  } catch (err) {
    next(err);
  }
}
