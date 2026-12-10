import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import {
  startTestDb,
  stopTestDb,
  clearDb,
  app,
  auth,
  seedCatalog,
} from './helpers.js';
import { WorkLog } from '../src/models/WorkLog.js';
import { User } from '../src/models/User.js';
import { currentBusinessDate, parseDateOnly } from '../src/utils/dates.js';

describe('Work logs — permissions and immutability', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearDb();
  });

  it('health endpoint works without auth', async () => {
    const res = await request(app()).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('BASIC user can submit own current-day work log', async () => {
    const { type, status } = await seedCatalog();
    const res = await request(app())
      .post('/api/v1/work-logs')
      .set(auth('BASIC'))
      .send({
        workTypeId: type._id.toString(),
        statusId: status._id.toString(),
        description: 'Implemented API integration',
        estimatedEffortHours: 2,
        actualEffortHours: 1.5,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.description).toBe('Implemented API integration');
    expect(res.body.data.estimatedEffortHours).toBe(2);
    expect(res.body.data.actualEffortHours).toBe(1.5);
    expect(res.body.data.employeeId.email).toContain('basic@');
  });

  it('rejects client-supplied employeeId and workDate', async () => {
    const { type, status } = await seedCatalog();
    const res = await request(app())
      .post('/api/v1/work-logs')
      .set(auth('BASIC'))
      .send({
        workTypeId: type._id.toString(),
        statusId: status._id.toString(),
        description: 'Should fail',
        estimatedEffortHours: 1,
        actualEffortHours: 1,
        employeeId: '507f1f77bcf86cd799439011',
        workDate: '2020-01-01',
      });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('allows multiple entries for the same day', async () => {
    const { type, status } = await seedCatalog();
    const headers = auth('BASIC');
    for (const desc of ['Morning standup notes', 'Feature work']) {
      const res = await request(app())
        .post('/api/v1/work-logs')
        .set(headers)
        .send({
          workTypeId: type._id.toString(),
          statusId: status._id.toString(),
          description: desc,
          estimatedEffortHours: 1,
          actualEffortHours: 1,
        });
      expect(res.status).toBe(201);
    }
    const list = await request(app()).get('/api/v1/work-logs').set(headers);
    expect(list.body.data).toHaveLength(2);
  });

  it('BASIC user can view all employees work logs', async () => {
    const { type, status } = await seedCatalog();
    await request(app())
      .post('/api/v1/work-logs')
      .set(auth('ADMIN', { 'X-Dev-Email': 'admin@worksphere.test', 'X-Dev-Name': 'Admin' }))
      .send({
        workTypeId: type._id.toString(),
        statusId: status._id.toString(),
        description: 'Admin entry',
        estimatedEffortHours: 1,
        actualEffortHours: 1,
      });

    const list = await request(app()).get('/api/v1/work-logs').set(auth('BASIC'));
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBeGreaterThanOrEqual(1);
    expect(list.body.data.some((i: { description: string }) => i.description === 'Admin entry')).toBe(
      true,
    );
  });

  it('rejects PUT/PATCH/DELETE for work logs (immutable)', async () => {
    const { type, status } = await seedCatalog();
    const create = await request(app())
      .post('/api/v1/work-logs')
      .set(auth('BASIC'))
      .send({
        workTypeId: type._id.toString(),
        statusId: status._id.toString(),
        description: 'Immutable entry',
        estimatedEffortHours: 1,
        actualEffortHours: 1,
      });
    const id = create.body.data._id;
    const headers = auth('SUPER_ADMIN');

    for (const method of ['put', 'patch', 'delete'] as const) {
      const res = await request(app())[method](`/api/v1/work-logs/${id}`).set(headers).send({
        description: 'hacked',
      });
      expect(res.status).toBe(405);
      expect(res.body.error.code).toBe('IMMUTABLE');
    }

    const still = await WorkLog.findById(id);
    expect(still?.description).toBe('Immutable entry');
  });

  it('model layer blocks updates and deletes', async () => {
    const { type, status } = await seedCatalog();
    const user = await User.create({
      entraTenantId: 't',
      entraObjectId: 'o',
      displayName: 'U',
      email: 'u@test.com',
      role: 'BASIC',
      isActive: true,
    });
    const log = await WorkLog.create({
      employeeId: user._id,
      workDate: parseDateOnly(currentBusinessDate()),
      workTypeId: type._id,
      statusId: status._id,
      description: 'locked',
      estimatedEffortHours: 1,
      actualEffortHours: 1,
      submittedAt: new Date(),
    });

    await expect(WorkLog.updateOne({ _id: log._id }, { $set: { description: 'nope' } })).rejects.toThrow(
      /immutable/i,
    );
    await expect(WorkLog.deleteOne({ _id: log._id })).rejects.toThrow(/immutable/i);
  });

  it('inactive users are denied', async () => {
    await request(app()).get('/api/v1/me').set(auth('BASIC'));
    await User.updateOne({ email: 'basic@worksphere.test' }, { isActive: false });
    const res = await request(app()).get('/api/v1/me').set(auth('BASIC'));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_INACTIVE');
  });

  it('Super Admin-only settings reject BASIC', async () => {
    const res = await request(app()).get('/api/v1/settings').set(auth('BASIC'));
    expect(res.status).toBe(403);
  });

  it('BASIC cannot assign roles', async () => {
    const me = await request(app()).get('/api/v1/me').set(auth('ADMIN'));
    const res = await request(app())
      .patch(`/api/v1/employees/${me.body.data.id}/role`)
      .set(auth('BASIC'))
      .send({ role: 'SUPER_ADMIN' });
    expect(res.status).toBe(403);
  });

  it('requires description when no ADO work item', async () => {
    const { type, status } = await seedCatalog();
    const res = await request(app())
      .post('/api/v1/work-logs')
      .set(auth('BASIC'))
      .send({
        workTypeId: type._id.toString(),
        statusId: status._id.toString(),
        description: '',
        estimatedEffortHours: 1,
        actualEffortHours: 1,
      });
    expect(res.status).toBe(400);
  });

  it('ADO search fails gracefully when not configured', async () => {
    const res = await request(app())
      .get('/api/v1/integrations/azure-devops/work-items/search')
      .query({ q: '123' })
      .set(auth('BASIC'));
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.meta.adoError).toBeTruthy();
  });

  it('reports and export are available to BASIC', async () => {
    const { type, status } = await seedCatalog();
    await request(app())
      .post('/api/v1/work-logs')
      .set(auth('BASIC'))
      .send({
        workTypeId: type._id.toString(),
        statusId: status._id.toString(),
        description: 'Reportable',
        estimatedEffortHours: 2,
        actualEffortHours: 3,
      });

    const daily = await request(app()).get('/api/v1/reports/daily').set(auth('BASIC'));
    expect(daily.status).toBe(200);
    expect(daily.body.data.summary.entryCount).toBeGreaterThanOrEqual(1);

    const exported = await request(app())
      .get('/api/v1/reports/export')
      .query({ period: 'daily' })
      .set(auth('BASIC'));
    expect(exported.status).toBe(200);
    expect(exported.headers['content-type']).toContain(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
  });
});
