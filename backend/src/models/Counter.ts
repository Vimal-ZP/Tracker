import mongoose, { Schema, type Model } from 'mongoose';

const counterSchema = new Schema({
  key: { type: String, required: true, unique: true },
  seq: { type: Number, required: true, default: 0 },
});

export const Counter: Model<{ key: string; seq: number }> =
  mongoose.models.Counter || mongoose.model('Counter', counterSchema);
