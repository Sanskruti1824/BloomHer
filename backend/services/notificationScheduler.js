import { Cycle } from '../models/Cycle.js';
import { Notification } from '../models/Notification.js';
import { NotificationPreferences } from '../models/NotificationPreferences.js';
import { calculateCycleHistory } from './cycleCalculations.js';

const DAY_MS = 86_400_000;
const pad = (value) => String(value).padStart(2, '0');

function zonedParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== 'literal').map(({ type, value }) => [type, value]));
}

function zonedDateTimeToUtc(dateOnly, time, timeZone) {
  const [year, month, day] = dateOnly.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  const guessParts = zonedParts(new Date(target), timeZone);
  const represented = Date.UTC(+guessParts.year, +guessParts.month - 1, +guessParts.day, +guessParts.hour, +guessParts.minute);
  return new Date(target - (represented - target));
}

function localDate(date, timeZone) {
  const p = zonedParts(date, timeZone);
  return `${p.year}-${p.month}-${p.day}`;
}

function plusDays(dateOnly, days) {
  const date = new Date(`${dateOnly}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function safeUpsert(userId, eventKey, values) {
  try {
    await Notification.updateOne({ user: userId, eventKey }, { $set: values, $setOnInsert: { user: userId, eventKey } }, { upsert: true });
  } catch (error) {
    if (error?.code !== 11000) throw error;
  }
}

export async function reconcilePeriodReminders(userId, now = new Date()) {
  const preferences = await NotificationPreferences.findOne({ user: userId });
  const cycles = await Cycle.find({ user: userId }).sort({ periodStartDate: 1 });
  const { summary } = calculateCycleHistory(cycles);
  const activeKeys = [];
  if (preferences?.periodRemindersEnabled && summary.nextPeriodDate && summary.cycleIntervalsCount >= 2) {
    for (const leadDays of preferences.periodReminderDays) {
      const reminderDate = plusDays(summary.nextPeriodDate, -leadDays);
      const scheduledFor = zonedDateTimeToUtc(reminderDate, preferences.reminderTime, preferences.timeZone);
      const eventKey = `period:${summary.nextPeriodDate}:${leadDays}`;
      activeKeys.push(eventKey);
      if (scheduledFor >= now) {
        await safeUpsert(userId, eventKey, {
          type: 'period', title: 'A gentle period reminder',
          message: `Your next period is estimated around ${summary.nextPeriodDate}. This is only a prediction based on your logged cycles.`,
          scheduledFor,
        });
      }
    }
  }
  await Notification.deleteMany({ user: userId, type: 'period', scheduledFor: { $gt: now }, ...(activeKeys.length ? { eventKey: { $nin: activeKeys } } : {}) });
  return { estimate: summary.nextPeriodDate, sufficientCycleHistory: summary.cycleIntervalsCount >= 2 };
}

async function createDailyReminders(preferences, now) {
  const userId = preferences.user;
  const p = zonedParts(now, preferences.timeZone);
  const currentTime = `${p.hour}:${p.minute}`;
  if (currentTime < preferences.reminderTime) return;
  const date = `${p.year}-${p.month}-${p.day}`;
  const scheduledFor = zonedDateTimeToUtc(date, preferences.reminderTime, preferences.timeZone);
  if (preferences.symptomRemindersEnabled) {
    await safeUpsert(userId, `symptom:${date}`, {
      type: 'symptom', title: 'A moment for your daily check-in',
      message: 'If it feels useful, take a moment to log how you are feeling today.', scheduledFor,
    });
  }
  if (preferences.checkInRemindersEnabled) {
    await safeUpsert(userId, `check-in:${date}`, {
      type: 'check-in', title: 'Your BloomHer check-in',
      message: 'Take a gentle moment to review your health notes and any questions for your care team.', scheduledFor,
    });
  }
}

export async function runNotificationScheduler(now = new Date()) {
  const preferences = await NotificationPreferences.find({
    $or: [
      { periodRemindersEnabled: true },
      { symptomRemindersEnabled: true },
      { checkInRemindersEnabled: true },
    ],
  }).select('user periodRemindersEnabled periodReminderDays symptomRemindersEnabled checkInRemindersEnabled reminderTime timeZone');
  for (const preference of preferences) {
    await reconcilePeriodReminders(preference.user, now);
    await createDailyReminders(preference, now);
  }
}

export async function runNotificationsForUser(userId, now = new Date()) {
  const preferences = await NotificationPreferences.findOne({ user: userId });
  if (!preferences) return;
  await reconcilePeriodReminders(userId, now);
  await createDailyReminders(preferences, now);
}

export function startNotificationScheduler() {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try { await runNotificationScheduler(); }
    catch (error) { console.error('Reminder scheduler could not complete this run.', error?.message || ''); }
    finally { running = false; }
  };
  void run();
  const timer = setInterval(run, 60_000);
  timer.unref?.();
  return () => clearInterval(timer);
}
