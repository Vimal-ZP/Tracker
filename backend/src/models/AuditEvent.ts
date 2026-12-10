import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

const auditEventSchema = new Schema(
  {
    actorUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true, trim: true },
    entityType: { type: String, required: true, trim: true },
    entityId: { type: Schema.Types.ObjectId },
    occurredAt: { type: Date, required: true, default: Date.now },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: false },
);

auditEventSchema.index({ occurredAt: -1 });
auditEventSchema.index({ entityType: 1, entityId: 1 });

export type AuditEventDocument = InferSchemaType<typeof auditEventSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const AuditEvent: Model<AuditEventDocument> =
  mongoose.models.AuditEvent ||
  mongoose.model<AuditEventDocument>('AuditEvent', auditEventSchema);
