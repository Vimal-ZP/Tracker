import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { WorkType } from '../src/models/WorkType.js';
import { WorkStatus } from '../src/models/WorkStatus.js';
import type { Role } from '../src/models/User.js';

let mongo: MongoMemoryServer;

export async function startTestDb() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}

export async function stopTestDb() {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}

export async function clearDb() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

export function app() {
  return createApp();
}

export function auth(role: Role = 'BASIC', extras: Record<string, string> = {}) {
  return {
    Authorization: 'Bearer DEV',
    'X-Dev-Role': role,
    'X-Dev-Email': extras.email || `${role.toLowerCase()}@worksphere.test`,
    'X-Dev-Name': extras.name || `Test ${role}`,
    ...extras,
  };
}

export async function seedCatalog() {
  const type = await WorkType.create({ name: 'Task', isActive: true, displayOrder: 1 });
  const status = await WorkStatus.create({
    name: 'In Progress',
    isActive: true,
    displayOrder: 1,
  });
  return { type, status };
}

export async function asUser(role: Role) {
  const agent = request(app());
  const me = await agent.get('/api/v1/me').set(auth(role));
  return { agent, me: me.body.data, headers: auth(role) };
}
