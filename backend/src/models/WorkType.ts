import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

const workTypeSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true, required: true },
    displayOrder: { type: Number, default: 0, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

workTypeSchema.index({ isActive: 1, displayOrder: 1 });

export type WorkTypeDocument = InferSchemaType<typeof workTypeSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const WorkType: Model<WorkTypeDocument> =
  mongoose.models.WorkType || mongoose.model<WorkTypeDocument>('WorkType', workTypeSchema);
