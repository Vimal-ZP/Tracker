import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

const workStatusSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true, required: true },
    displayOrder: { type: Number, default: 0, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

workStatusSchema.index({ isActive: 1, displayOrder: 1 });

export type WorkStatusDocument = InferSchemaType<typeof workStatusSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const WorkStatus: Model<WorkStatusDocument> =
  mongoose.models.WorkStatus ||
  mongoose.model<WorkStatusDocument>('WorkStatus', workStatusSchema);
