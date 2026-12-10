import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

const appSettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    businessTimezone: { type: String, required: true, default: 'Asia/Kolkata' },
    weekStart: { type: String, enum: ['monday', 'sunday'], default: 'monday' },
    maxEffortHours: { type: Number, default: 24 },
    azdoOrganizationUrl: { type: String, default: '' },
    azdoProjects: { type: [String], default: [] },
    azdoAuthMode: { type: String, enum: ['pat', 'entra'], default: 'pat' },
  },
  { timestamps: true },
);

export type AppSettingsDocument = InferSchemaType<typeof appSettingsSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const AppSettings: Model<AppSettingsDocument> =
  mongoose.models.AppSettings ||
  mongoose.model<AppSettingsDocument>('AppSettings', appSettingsSchema);
