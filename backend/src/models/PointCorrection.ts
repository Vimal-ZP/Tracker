import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

const pointCorrectionSchema = new Schema(
  {
    entryId: { type: Schema.Types.ObjectId, ref: 'PointEntry', required: true },
    type: { type: String, enum: ['adjust', 'reverse'], required: true },
    previousMagnitudeHundredths: { type: Number, required: true },
    previousCategoryId: { type: Schema.Types.ObjectId, ref: 'PointCategory', required: true },
    previousCategoryName: { type: String, required: true },
    newMagnitudeHundredths: { type: Number, required: true },
    newCategoryId: { type: Schema.Types.ObjectId, ref: 'PointCategory', required: true },
    newCategoryName: { type: String, required: true },
    reason: { type: String, required: true },
    correctedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    correctedAt: { type: Date, required: true },
  },
  { timestamps: false },
);

pointCorrectionSchema.index({ entryId: 1, correctedAt: 1 });

export type PointCorrectionDocument = InferSchemaType<typeof pointCorrectionSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PointCorrection: Model<PointCorrectionDocument> =
  mongoose.models.PointCorrection ||
  mongoose.model<PointCorrectionDocument>('PointCorrection', pointCorrectionSchema);
