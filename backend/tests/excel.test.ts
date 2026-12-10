import { describe, it, expect } from 'vitest';
import { asExcelText } from '../src/services/exports/excelExport.js';

describe('Excel formula injection protection', () => {
  it('prefixes dangerous leading characters', () => {
    expect(asExcelText('=CMD()')).toBe("'=CMD()");
    expect(asExcelText('+1234')).toBe("'+1234");
    expect(asExcelText('-1+1')).toBe("'-1+1");
    expect(asExcelText('@SUM(A1)')).toBe("'@SUM(A1)");
  });

  it('leaves normal text alone', () => {
    expect(asExcelText('Implemented feature')).toBe('Implemented feature');
    expect(asExcelText('')).toBe('');
  });
});
