import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

export const ROLES = ['SUPER_ADMIN', 'ADMIN', 'BASIC'] as const;
export type Role = (typeof ROLES)[number];

const userSchema = new Schema(
  {
    entraTenantId: { type: String, required: true, trim: true },
    entraObjectId: { type: String, required: true, trim: true },
    displayName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    role: { type: String, enum: ROLES, default: 'BASIC', required: true },
    isActive: { type: Boolean, default: true, required: true },
  },
  { timestamps: true },
);

userSchema.index({ entraTenantId: 1, entraObjectId: 1 }, { unique: true });
userSchema.index({ email: 1 });
userSchema.index({ displayName: 1 });

export type UserDocument = InferSchemaType<typeof userSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const User: Model<UserDocument> =
  mongoose.models.User || mongoose.model<UserDocument>('User', userSchema);
