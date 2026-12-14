import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

const pointEntrySchema = new Schema(
  {
    publicId: { type: String, required: true, unique: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    direction: { type: String, enum: ['POSITIVE', 'NEGATIVE'], required: true },
    originalMagnitudeHundredths: { type: Number, required: true },
    currentMagnitudeHundredths: { type: Number, required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'PointCategory', required: true },
    categoryName: { type: String, required: true },
    currentCategoryId: { type: Schema.Types.ObjectId, ref: 'PointCategory', required: true },
    currentCategoryName: { type: String, required: true },
    effectiveDate: { type: Date, required: true },
    reason: { type: String, required: true },
    supportingComments: { type: String, default: '' },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    recordedAt: { type: Date, required: true },
    reversed: { type: Boolean, default: false, required: true },
  },
  { timestamps: false },
);

pointEntrySchema.index({ employeeId: 1, effectiveDate: -1, recordedAt: -1 });
pointEntrySchema.index({ recordedBy: 1, recordedAt: -1 });

export type PointEntryDocument = InferSchemaType<typeof pointEntrySchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PointEntry: Model<PointEntryDocument> =
  mongoose.models.PointEntry || mongoose.model<PointEntryDocument>('PointEntry', pointEntrySchema);
