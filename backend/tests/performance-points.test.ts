import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { startTestDb, stopTestDb, clearDb, app, auth } from './helpers.js';
import { User } from '../src/models/User.js';
import { PointCategory } from '../src/models/PointCategory.js';
import { PointEntry } from '../src/models/PointEntry.js';
import { WorkLog } from '../src/models/WorkLog.js';
import { quarterRange, toHundredths } from '../src/services/performance/performanceMath.js';

async function categoryId(name = 'Process and Compliance') {
  const res = await request(app()).get('/api/v1/performance/categories').set(auth('SUPER_ADMIN'));
  const match = res.body.data.find((item: { name: string }) => item.name === name);
  return match._id as string;
}

describe('Performance points', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearDb();
  });

  it('uses calendar quarters', () => {
    expect(quarterRange(2026, 1)).toEqual({ from: '2026-01-01', to: '2026-03-31', label: 'Q1 2026' });
    expect(quarterRange(2026, 4).from).toBe('2026-10-01');
    expect(quarterRange(2026, 4).to).toBe('2026-12-31');
  });

  it('accepts 0.1 to 10 with two decimal places', () => {
    expect(toHundredths(0.1)).toBe(10);
    expect(toHundredths(0.25)).toBe(25);
    expect(toHundredths(10)).toBe(1000);
    expect(() => toHundredths(0.05)).toThrow(/between/);
    expect(() => toHundredths(10.01)).toThrow(/between/);
    expect(() => toHundredths(1.255)).toThrow(/decimal/);
  });

  it('hides the module from Basic users', async () => {
    const res = await request(app()).get('/api/v1/performance/entries').set(auth('BASIC'));
    expect(res.status).toBe(403);
    const exported = await request(app())
      .get('/api/v1/performance/export')
      .query({ employeeId: '507f1f77bcf86cd799439011', period: 'month', year: 2026, month: 11 })
      .set(auth('BASIC'));
    expect(exported.status).toBe(403);
  });

  it('lets an Admin record points for an active Admin and Basic user, not a Super Admin', async () => {
    const category = await categoryId();
    const basic = await request(app()).get('/api/v1/me').set(auth('BASIC', { email: 'basic.points@worksphere.test', name: 'Priya Sharma' }));
    const otherAdmin = await request(app()).get('/api/v1/me').set(auth('ADMIN', { email: 'other.admin@worksphere.test', name: 'Other Admin' }));
    const superAdmin = await request(app()).get('/api/v1/me').set(auth('SUPER_ADMIN'));

    const headers = auth('ADMIN', { email: 'reviewer.admin@worksphere.test', name: 'Reviewer Admin' });
    const payload = {
      direction: 'NEGATIVE',
      points: 1,
      categoryId: category,
      effectiveDate: '2026-11-18',
      reason: 'Deployed to staging without the agreed QA sign-off.',
    };

    const forBasic = await request(app())
      .post('/api/v1/performance/entries')
      .set(headers)
      .send({ ...payload, employeeId: basic.body.data.id });
    expect(forBasic.status).toBe(201);
    expect(forBasic.body.data.pointsLabel).toBe('-1.0');
    expect(forBasic.body.data.publicId).toMatch(/^PP-/);

    const forAdmin = await request(app())
      .post('/api/v1/performance/entries')
      .set(headers)
      .send({ ...payload, employeeId: otherAdmin.body.data.id, direction: 'POSITIVE', points: 0.25 });
    expect(forAdmin.status).toBe(201);

    const forSuper = await request(app())
      .post('/api/v1/performance/entries')
      .set(headers)
      .send({ ...payload, employeeId: superAdmin.body.data.id });
    expect(forSuper.status).toBe(403);
  });

  it('rejects future dates, missing fields, and inactive employees', async () => {
    const category = await categoryId();
    const basic = await request(app()).get('/api/v1/me').set(auth('BASIC', { email: 'inactive.points@worksphere.test' }));
    await User.updateOne({ email: 'inactive.points@worksphere.test' }, { isActive: false });
    const headers = auth('SUPER_ADMIN');

    const future = await request(app())
      .post('/api/v1/performance/entries')
      .set(headers)
      .send({
        employeeId: basic.body.data.id,
        direction: 'POSITIVE',
        points: 1,
        categoryId: category,
        effectiveDate: '2099-01-01',
        reason: 'This date is in the future and must be rejected.',
      });
    expect(future.status).toBe(400);

    const inactive = await request(app())
      .post('/api/v1/performance/entries')
      .set(headers)
      .send({
        employeeId: basic.body.data.id,
        direction: 'POSITIVE',
        points: 1,
        categoryId: category,
        effectiveDate: '2026-11-01',
        reason: 'Inactive employees cannot receive new points.',
      });
    expect(inactive.status).toBe(400);

    const thin = await request(app())
      .post('/api/v1/performance/entries')
      .set(headers)
      .send({
        employeeId: basic.body.data.id,
        direction: 'POSITIVE',
        points: 1,
        categoryId: category,
        effectiveDate: '2026-11-01',
        reason: 'short',
      });
    expect(thin.status).toBe(400);
  });

  it('groups a late entry by effective date and keeps the recorded time', async () => {
    const category = await categoryId('Collaboration and Teamwork');
    const basic = await request(app()).get('/api/v1/me').set(auth('BASIC', { email: 'late.points@worksphere.test', name: 'Priya Sharma' }));
    const created = await request(app())
      .post('/api/v1/performance/entries')
      .set(auth('SUPER_ADMIN', { name: 'Vimalumar Vijayakumar' }))
      .send({
        employeeId: basic.body.data.id,
        direction: 'POSITIVE',
        points: 1.5,
        categoryId: category,
        effectiveDate: '2026-11-28',
        reason: 'Unblocked the ledger reconciliation job for Arjun before month close.',
      });
    expect(created.status).toBe(201);
    await PointEntry.updateOne({ _id: created.body.data.id }, { recordedAt: new Date('2026-12-02T05:12:00.000Z') });

    const summary = await request(app())
      .get('/api/v1/performance/summary')
      .query({ employeeId: basic.body.data.id, period: 'month', year: 2026, month: 11 })
      .set(auth('SUPER_ADMIN'));
    expect(summary.status).toBe(200);
    expect(summary.body.data.positivePoints).toBe(1.5);
    expect(summary.body.data.netPoints).toBe(1.5);
    expect(summary.body.data.entries[0].late).toBe(true);
    expect(summary.body.data.entries[0].effectiveDate).toBe('2026-11-28');

    const december = await request(app())
      .get('/api/v1/performance/summary')
      .query({ employeeId: basic.body.data.id, period: 'month', year: 2026, month: 12 })
      .set(auth('SUPER_ADMIN'));
    expect(december.body.data.entries).toHaveLength(0);
  });

  it('adjusts and reverses without overwriting the original', async () => {
    const category = await categoryId('Delivery and Commitment');
    const basic = await request(app()).get('/api/v1/me').set(auth('BASIC', { email: 'correct.points@worksphere.test', name: 'Priya Sharma' }));
    const created = await request(app())
      .post('/api/v1/performance/entries')
      .set(auth('ADMIN', { email: 'daniel.points@worksphere.test', name: 'Daniel Osel' }))
      .send({
        employeeId: basic.body.data.id,
        direction: 'NEGATIVE',
        points: 1,
        categoryId: category,
        effectiveDate: '2026-11-18',
        reason: 'Export milestone slipped one sprint without an early flag.',
      });

    const adjusted = await request(app())
      .post(`/api/v1/performance/entries/${created.body.data.id}/corrections`)
      .set(auth('SUPER_ADMIN', { name: 'Vimalumar Vijayakumar' }))
      .send({
        type: 'adjust',
        points: 0.5,
        categoryId: category,
        reason: 'Reviewed with Daniel. The concern stands and the severity is reduced.',
      });
    expect(adjusted.status).toBe(200);
    expect(adjusted.body.data.points).toBe(0.5);
    expect(adjusted.body.data.originalPoints).toBe(1);
    expect(adjusted.body.data.corrected).toBe(true);
    expect(adjusted.body.data.corrections).toHaveLength(1);

    const summary = await request(app())
      .get('/api/v1/performance/summary')
      .query({ employeeId: basic.body.data.id, period: 'quarter', year: 2026, quarter: 4 })
      .set(auth('SUPER_ADMIN'));
    expect(summary.body.data.negativePoints).toBe(0.5);
    expect(summary.body.data.netLabel).toBe('-0.5');
    expect(summary.body.data.period.from).toBe('2026-10-01');
    expect(summary.body.data.period.to).toBe('2026-12-31');

    const reversed = await request(app())
      .post(`/api/v1/performance/entries/${created.body.data.id}/corrections`)
      .set(auth('SUPER_ADMIN'))
      .send({
        type: 'reverse',
        reason: 'The original concern was recorded against the wrong sprint.',
      });
    expect(reversed.status).toBe(200);
    expect(reversed.body.data.reversed).toBe(true);
    expect(reversed.body.data.points).toBe(0);
    expect(reversed.body.data.originalPoints).toBe(1);

    const again = await request(app())
      .post(`/api/v1/performance/entries/${created.body.data.id}/corrections`)
      .set(auth('SUPER_ADMIN'))
      .send({
        type: 'adjust',
        points: 0.25,
        categoryId: category,
        reason: 'A reversed entry must stay reversed.',
      });
    expect(again.status).toBe(400);
  });

  it('keeps a deactivated category name on historical entries', async () => {
    const category = await categoryId('Other');
    const basic = await request(app()).get('/api/v1/me').set(auth('BASIC', { email: 'history.points@worksphere.test' }));
    await request(app())
      .post('/api/v1/performance/entries')
      .set(auth('SUPER_ADMIN'))
      .send({
        employeeId: basic.body.data.id,
        direction: 'POSITIVE',
        points: 1,
        categoryId: category,
        effectiveDate: '2026-11-02',
        reason: 'Shared a payments walkthrough that unblocked the squad.',
      });
    await request(app())
      .patch(`/api/v1/performance/categories/${category}`)
      .set(auth('SUPER_ADMIN'))
      .send({ name: 'Other (retired)', isActive: false });

    const summary = await request(app())
      .get('/api/v1/performance/summary')
      .query({ employeeId: basic.body.data.id, period: 'month', year: 2026, month: 11 })
      .set(auth('ADMIN', { email: 'reader.admin@worksphere.test' }));
    expect(summary.status).toBe(200);
    expect(summary.body.data.entries[0].category.name).toBe('Other');

    const active = await request(app()).get('/api/v1/performance/categories').set(auth('ADMIN'));
    expect(active.body.data.some((item: { name: string }) => item.name === 'Other (retired)')).toBe(false);

    const logs = await WorkLog.countDocuments();
    const categories = await PointCategory.countDocuments();
    expect(logs).toBe(0);
    expect(categories).toBe(10);
  });

  it('exports an Excel summary only inside scope', async () => {
    const category = await categoryId();
    const basic = await request(app()).get('/api/v1/me').set(auth('BASIC', { email: 'export.points@worksphere.test', name: 'Priya Sharma' }));
    await request(app())
      .post('/api/v1/performance/entries')
      .set(auth('SUPER_ADMIN'))
      .send({
        employeeId: basic.body.data.id,
        direction: 'POSITIVE',
        points: 2,
        categoryId: category,
        effectiveDate: '2026-11-11',
        reason: 'Customer confirmed the invoice export matched their ledger.',
      });
    const res = await request(app())
      .get('/api/v1/performance/export')
      .query({ employeeId: basic.body.data.id, period: 'month', year: 2026, month: 11 })
      .set(auth('ADMIN', { email: 'export.admin@worksphere.test' }))
      .buffer(true)
      .parse((parser, callback) => {
        const chunks: Buffer[] = [];
        parser.on('data', (chunk: Buffer) => chunks.push(chunk));
        parser.on('end', () => callback(null, Buffer.concat(chunks)));
      });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('spreadsheetml');
    expect(res.body.length).toBeGreaterThan(100);
  });
});
