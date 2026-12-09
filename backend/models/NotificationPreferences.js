import mongoose from 'mongoose';

const preferencesSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  periodRemindersEnabled: { type: Boolean, default: true },
  periodReminderDays: { type: [Number], default: [2], validate: {
    validator: (days) => Array.isArray(days) && days.every((day) => [1, 2, 3, 5].includes(day)) && new Set(days).size === days.length,
    message: 'Choose one or more valid period reminder lead times.',
  } },
  symptomRemindersEnabled: { type: Boolean, default: false },
  checkInRemindersEnabled: { type: Boolean, default: false },
  reminderTime: { type: String, default: '09:00', match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  timeZone: { type: String, default: 'UTC', maxlength: 64 },
}, { timestamps: true, versionKey: false });

export const NotificationPreferences = mongoose.model('NotificationPreferences', preferencesSchema);
