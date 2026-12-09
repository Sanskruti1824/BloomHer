import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['period', 'symptom', 'check-in'], required: true },
  eventKey: { type: String, required: true },
  title: { type: String, required: true, maxlength: 120 },
  message: { type: String, required: true, maxlength: 400 },
  scheduledFor: { type: Date, required: true },
  readAt: { type: Date, default: null },
  dismissedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

notificationSchema.index({ user: 1, eventKey: 1 }, { unique: true });
notificationSchema.index({ user: 1, scheduledFor: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
