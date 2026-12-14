import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

const pointCategorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true, required: true },
    displayOrder: { type: Number, default: 0, required: true },
  },
  { timestamps: true },
);

pointCategorySchema.index({ name: 1 }, { unique: true });
pointCategorySchema.index({ displayOrder: 1 });

export type PointCategoryDocument = InferSchemaType<typeof pointCategorySchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PointCategory: Model<PointCategoryDocument> =
  mongoose.models.PointCategory ||
  mongoose.model<PointCategoryDocument>('PointCategory', pointCategorySchema);
