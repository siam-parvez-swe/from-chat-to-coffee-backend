import mongoose from 'mongoose';
const { Schema } = mongoose;
export const Invitation = mongoose.model('Invitation', new Schema({
  tokenHash: { type: String, required: true, unique: true },
  recipientName: { type: String, required: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
}, { timestamps: true }));
export const Reply = mongoose.model('Reply', new Schema({
  invitationId: { type: Schema.Types.ObjectId, ref: 'Invitation', required: true, unique: true },
  status: { type: String, enum: ['ACCEPTED', 'MAYBE', 'DECLINED'], required: true },
  date: String, time: String, timezone: { type: String, default: 'Asia/Dhaka' },
  location: String, beverage: String, bill: String, message: String,
  idempotencyKey: { type: String, required: true },
  emailStatus: { type: String, enum: ['PENDING', 'SENT', 'FAILED'], default: 'PENDING', index: true },
  emailRetryCount: { type: Number, default: 0 },
  nextAttemptAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
}, { timestamps: true }));
