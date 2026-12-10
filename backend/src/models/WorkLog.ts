import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

const adoSchema = new Schema(
  {
    organization: { type: String, trim: true },
    projectId: { type: String, trim: true },
    projectName: { type: String, trim: true },
    workItemId: { type: Number },
    title: { type: String, trim: true },
    workItemType: { type: String, trim: true },
    state: { type: String, trim: true },
    url: { type: String, trim: true },
    snapshotFetchedAt: { type: Date },
  },
  { _id: false },
);

const workLogSchema = new Schema(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    workDate: { type: Date, required: true, immutable: true },
    workTypeId: { type: Schema.Types.ObjectId, ref: 'WorkType', required: true, immutable: true },
    statusId: { type: Schema.Types.ObjectId, ref: 'WorkStatus', required: true, immutable: true },
    ado: { type: adoSchema, immutable: true },
    description: { type: String, default: '', trim: true, immutable: true },
    eta: { type: Date, immutable: true },
    estimatedEffortHours: { type: Number, required: true, immutable: true },
    actualEffortHours: { type: Number, required: true, immutable: true },
    releaseDate: { type: Date, immutable: true },
    submittedAt: { type: Date, required: true, default: Date.now, immutable: true },
    idempotencyKey: { type: String, trim: true, immutable: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

workLogSchema.index({ workDate: -1, employeeId: 1 });
workLogSchema.index({ employeeId: 1, workDate: -1 });
workLogSchema.index({ statusId: 1, workDate: -1 });
workLogSchema.index({ workTypeId: 1, workDate: -1 });
workLogSchema.index({ 'ado.workItemId': 1 });
workLogSchema.index(
  { employeeId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);

// Block updates/deletes at the model layer (service tests also assert no routes).
workLogSchema.pre(['updateOne', 'findOneAndUpdate', 'updateMany'], function () {
  throw new Error('WorkLog records are immutable');
});
workLogSchema.pre(['deleteOne', 'findOneAndDelete', 'deleteMany'], function () {
  throw new Error('WorkLog records are immutable');
});

export type WorkLogDocument = InferSchemaType<typeof workLogSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const WorkLog: Model<WorkLogDocument> =
  mongoose.models.WorkLog || mongoose.model<WorkLogDocument>('WorkLog', workLogSchema);
