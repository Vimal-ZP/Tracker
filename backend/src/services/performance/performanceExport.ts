import ExcelJS from 'exceljs';
import { asExcelText } from '../exports/excelExport.js';
import type { getSummary } from './performanceService.js';

type Summary = Awaited<ReturnType<typeof getSummary>>;

export async function buildAppraisalWorkbook(summary: Summary): Promise<{ buffer: Buffer; filename: string }> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'WorkSphere';
  wb.created = new Date();

  const overview = wb.addWorksheet('Summary');
  overview.addRow(['Employee', asExcelText(summary.employee.displayName)]);
  overview.addRow(['Email', asExcelText(summary.employee.email)]);
  overview.addRow(['Period', summary.period.label]);
  overview.addRow(['From', summary.period.from]);
  overview.addRow(['To', summary.period.to]);
  overview.addRow(['Positive points', summary.positivePoints]);
  overview.addRow(['Negative points', summary.negativePoints]);
  overview.addRow(['Net points', summary.netPoints]);
  overview.addRow(['Positive entries', summary.positiveCount]);
  overview.addRow(['Negative entries', summary.negativeCount]);
  overview.addRow([]);
  overview.addRow(['Category', 'Direction', 'Points']);
  for (const row of summary.byCategory) {
    overview.addRow([asExcelText(row.name), row.direction, row.points]);
  }

  const detail = wb.addWorksheet('Entries');
  detail.columns = [
    { header: 'Entry', key: 'id', width: 12 },
    { header: 'Effective date', key: 'effectiveDate', width: 16 },
    { header: 'Direction', key: 'direction', width: 12 },
    { header: 'Current points', key: 'points', width: 16 },
    { header: 'Original points', key: 'original', width: 16 },
    { header: 'Category', key: 'category', width: 32 },
    { header: 'Reason', key: 'reason', width: 48 },
    { header: 'Supporting comments', key: 'comments', width: 36 },
    { header: 'Reviewer', key: 'reviewer', width: 24 },
    { header: 'Recorded at', key: 'recordedAt', width: 24 },
    { header: 'Late entry', key: 'late', width: 12 },
    { header: 'Reversed', key: 'reversed', width: 12 },
  ];
  for (const entry of summary.entries) {
    detail.addRow({
      id: entry.publicId,
      effectiveDate: entry.effectiveDate,
      direction: entry.direction,
      points: entry.points,
      original: entry.originalPoints,
      category: asExcelText(entry.category.name),
      reason: asExcelText(entry.reason),
      comments: asExcelText(entry.supportingComments),
      reviewer: asExcelText(entry.recordedBy.displayName),
      recordedAt: entry.recordedAt instanceof Date ? entry.recordedAt.toISOString() : String(entry.recordedAt),
      late: entry.late ? 'Yes' : 'No',
      reversed: entry.reversed ? 'Yes' : 'No',
    });
  }

  const safeName = summary.employee.displayName.replace(/[^\w.-]+/g, '-').slice(0, 40);
  const filename = `worksphere-points-${safeName}-${summary.period.from}.xlsx`;
  const buffer = Buffer.from(await wb.xlsx.writeBuffer());
  return { buffer, filename };
}
