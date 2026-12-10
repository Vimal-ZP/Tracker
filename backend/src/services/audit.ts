import { AuditEvent } from '../models/AuditEvent.js';
import type { Types } from 'mongoose';

export async function recordAudit(input: {
  actorUserId: Types.ObjectId;
  action: string;
  entityType: string;
  entityId?: Types.ObjectId;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await AuditEvent.create({
    actorUserId: input.actorUserId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    occurredAt: new Date(),
    metadata: input.metadata,
  });
}
