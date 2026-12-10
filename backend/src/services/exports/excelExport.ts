import ExcelJS from 'exceljs';
import { isoWeekLabel } from '../../utils/dates.js';
import type { buildReport } from '../reports/reportService.js';

type ReportResult = Awaited<ReturnType<typeof buildReport>>;

/** Prevent spreadsheet formula injection. */
export function asExcelText(value: unknown): string {
  const str = value == null ? '' : String(value);
  if (/^[=+\-@]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function formatDate(value: unknown): string {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export async function buildWorkbook(
  report: ReportResult,
  meta: { period: 'daily' | 'weekly' | 'monthly'; generatedAt?: Date },
): Promise<{ buffer: Buffer; filename: string }> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'WorkSphere';
  wb.created = meta.generatedAt || new Date();

  const detail = wb.addWorksheet('Detail');
  detail.columns = [
    { header: 'Work Date', key: 'workDate', width: 12 },
    { header: 'Employee Name', key: 'employeeName', width: 22 },
    { header: 'Employee Email', key: 'employeeEmail', width: 28 },
    { header: 'Ticket / Work Item ID', key: 'ticket', width: 16 },
    { header: 'Work Item Title', key: 'title', width: 36 },
    { header: 'Type', key: 'type', width: 16 },
    { header: 'ETA', key: 'eta', width: 12 },
    { header: 'Estimated Effort', key: 'estimated', width: 16 },
    { header: 'Actual Effort', key: 'actual', width: 14 },
    { header: 'Status', key: 'status', width: 16 },
    { header: 'Release Date', key: 'releaseDate', width: 14 },
    { header: 'Comments', key: 'comments', width: 40 },
  ];

  for (const item of report.items) {
    const emp = item.employeeId as unknown as { displayName?: string; email?: string };
    const type = item.workTypeId as unknown as { name?: string };
    const status = item.statusId as unknown as { name?: string };
    const ado = item.ado as { workItemId?: number; title?: string } | undefined;
    detail.addRow({
      workDate: formatDate(item.workDate),
      employeeName: asExcelText(emp?.displayName),
      employeeEmail: asExcelText(emp?.email),
      ticket: ado?.workItemId ?? '',
      title: asExcelText(ado?.title),
      type: asExcelText(type?.name),
      eta: formatDate(item.eta),
      estimated: item.estimatedEffortHours,
      actual: item.actualEffortHours,
      status: asExcelText(status?.name),
      releaseDate: formatDate(item.releaseDate),
      comments: asExcelText(item.description),
    });
  }

  // Force text format on user-controlled columns
  ['B', 'C', 'E', 'F', 'J', 'L'].forEach((col) => {
    detail.getColumn(col).eachCell({ includeEmpty: false }, (cell, rowNumber) => {
      if (rowNumber === 1) return;
      cell.numFmt = '@';
    });
  });

  const summary = wb.addWorksheet('Summary');
  summary.addRow(['Report period', `${report.period.from} to ${report.period.to}`]);
  summary.addRow(['Generated at', (meta.generatedAt || new Date()).toISOString()]);
  summary.addRow(['Entry count', report.summary.entryCount]);
  summary.addRow(['Total estimated effort (hours)', report.summary.totalEstimatedEffort]);
  summary.addRow(['Total actual effort (hours)', report.summary.totalActualEffort]);
  summary.addRow(['Effort variance (hours)', report.summary.effortVariance]);
  summary.addRow([]);
  summary.addRow(['By Employee', 'Entries', 'Estimated', 'Actual']);
  for (const row of report.byEmployee) {
    summary.addRow([asExcelText(row.label), row.entries, row.estimated, row.actual]);
  }
  summary.addRow([]);
  summary.addRow(['By Type', 'Entries', 'Estimated', 'Actual']);
  for (const row of report.byType) {
    summary.addRow([asExcelText(row.label), row.entries, row.estimated, row.actual]);
  }
  summary.addRow([]);
  summary.addRow(['By Status', 'Entries', 'Estimated', 'Actual']);
  for (const row of report.byStatus) {
    summary.addRow([asExcelText(row.label), row.entries, row.estimated, row.actual]);
  }

  let filename = `work-tracker-${meta.period}-${report.period.from}.xlsx`;
  if (meta.period === 'weekly') {
    filename = `work-tracker-weekly-${isoWeekLabel(report.period.from)}.xlsx`;
  } else if (meta.period === 'monthly') {
    filename = `work-tracker-monthly-${report.period.from.slice(0, 7)}.xlsx`;
  } else {
    filename = `work-tracker-daily-${report.period.from}.xlsx`;
  }

  const buffer = Buffer.from(await wb.xlsx.writeBuffer());
  return { buffer, filename };
}
