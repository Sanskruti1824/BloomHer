import mongoose from 'mongoose';
import { Notification } from '../models/Notification.js';
import { NotificationPreferences } from '../models/NotificationPreferences.js';
import { reconcilePeriodReminders, runNotificationsForUser } from '../services/notificationScheduler.js';

const ID_PATTERN = /^[a-f\d]{24}$/i;
const DEFAULT_PREFERENCES = {
  periodRemindersEnabled: true, periodReminderDays: [2],
  symptomRemindersEnabled: false, checkInRemindersEnabled: false,
  reminderTime: '09:00', timeZone: 'UTC',
};

function notificationView(item) {
  return {
    id: item.id,
    type: item.type,
    title: item.title,
    message: item.message,
    scheduledFor: item.scheduledFor,
    read: Boolean(item.readAt),
    readAt: item.readAt,
    createdAt: item.createdAt,
  };
}

export async function listNotifications(request, response) {
  await runNotificationsForUser(request.user._id);
  const now = new Date();
  const query = { user: request.user._id, dismissedAt: null, scheduledFor: { $lte: now } };
  const [items, unreadCount] = await Promise.all([
    Notification.find(query).sort({ scheduledFor: -1, _id: -1 }).limit(100),
    Notification.countDocuments({ ...query, readAt: null }),
  ]);
  return response.status(200).json({ success: true, data: { notifications: items.map(notificationView), unreadCount } });
}

export async function markNotificationRead(request, response) {
  if (!ID_PATTERN.test(request.params.id) || !mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ success: false, error: { message: 'Notification ID is invalid.' } });
  }
  const item = await Notification.findOneAndUpdate(
    { _id: request.params.id, user: request.user._id, dismissedAt: null },
    { $set: { readAt: new Date() } }, { new: true },
  );
  if (!item) return response.status(404).json({ success: false, error: { message: 'Notification not found.' } });
  return response.status(200).json({ success: true, data: { notification: notificationView(item) } });
}

export async function markAllNotificationsRead(request, response) {
  await Notification.updateMany(
    { user: request.user._id, dismissedAt: null, readAt: null, scheduledFor: { $lte: new Date() } },
    { $set: { readAt: new Date() } },
  );
  return response.status(200).json({ success: true, data: { message: 'All notifications have been marked as read.' } });
}

export async function deleteNotification(request, response) {
  if (!ID_PATTERN.test(request.params.id) || !mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ success: false, error: { message: 'Notification ID is invalid.' } });
  }
  const item = await Notification.findOneAndUpdate(
    { _id: request.params.id, user: request.user._id, dismissedAt: null },
    { $set: { dismissedAt: new Date() } }, { new: true },
  );
  if (!item) return response.status(404).json({ success: false, error: { message: 'Notification not found.' } });
  return response.status(200).json({ success: true, data: { id: item.id } });
}

export async function getNotificationPreferences(request, response) {
  let preferences;
  try {
    preferences = await NotificationPreferences.findOneAndUpdate(
      { user: request.user._id }, { $setOnInsert: { user: request.user._id, ...DEFAULT_PREFERENCES } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
  } catch (error) {
    if (error?.code !== 11000) throw error;
    preferences = await NotificationPreferences.findOne({ user: request.user._id });
  }
  return response.status(200).json({ success: true, data: { preferences: {
    periodRemindersEnabled: preferences.periodRemindersEnabled,
    periodReminderDays: preferences.periodReminderDays,
    symptomRemindersEnabled: preferences.symptomRemindersEnabled,
    checkInRemindersEnabled: preferences.checkInRemindersEnabled,
    reminderTime: preferences.reminderTime,
    timeZone: preferences.timeZone,
  } } });
}

export async function updateNotificationPreferences(request, response) {
  const fields = {
    periodRemindersEnabled: request.body.periodRemindersEnabled,
    periodReminderDays: request.body.periodReminderDays,
    symptomRemindersEnabled: request.body.symptomRemindersEnabled,
    checkInRemindersEnabled: request.body.checkInRemindersEnabled,
    reminderTime: request.body.reminderTime,
    timeZone: request.body.timeZone,
  };
  const preferences = await NotificationPreferences.findOneAndUpdate(
    { user: request.user._id }, { $set: fields, $setOnInsert: { user: request.user._id } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  await reconcilePeriodReminders(request.user._id);
  await runNotificationsForUser(request.user._id);
  return response.status(200).json({ success: true, data: { preferences: {
    periodRemindersEnabled: preferences.periodRemindersEnabled,
    periodReminderDays: preferences.periodReminderDays,
    symptomRemindersEnabled: preferences.symptomRemindersEnabled,
    checkInRemindersEnabled: preferences.checkInRemindersEnabled,
    reminderTime: preferences.reminderTime,
    timeZone: preferences.timeZone,
  } } });
}
