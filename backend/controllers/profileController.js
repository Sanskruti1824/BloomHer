import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Cycle } from '../models/Cycle.js';
import { SymptomLog } from '../models/SymptomLog.js';
import { PcosAssessment } from '../models/PcosAssessment.js';
import { Notification } from '../models/Notification.js';
import { NotificationPreferences } from '../models/NotificationPreferences.js';
import { AIConversation } from '../models/AIConversation.js';
import { AIChatMessage } from '../models/AIChatMessage.js';
import { calculateCycleHistory } from '../services/cycleCalculations.js';
import { presentAssessment } from '../services/pcosAssessment.js';
import { toPublicUser } from './authController.js';
import { AUTH_COOKIE_NAME, clearAuthCookieOptions } from '../utils/auth.js';

const SALT_ROUNDS = 12;
const HEALTH_GOALS = ['cycle-awareness', 'symptom-understanding', 'care-preparation', 'general-wellness'];
const ACCOUNT_DATA_MODELS = [Cycle, SymptomLog, PcosAssessment, Notification, NotificationPreferences, AIChatMessage, AIConversation];

function ageFromDateOfBirth(value) {
  if (!value) return null;
  const today = new Date();
  let age = today.getUTCFullYear() - value.getUTCFullYear();
  const beforeBirthday = today.getUTCMonth() < value.getUTCMonth()
    || (today.getUTCMonth() === value.getUTCMonth() && today.getUTCDate() < value.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

async function healthSummary(userId) {
  const [cycles, latestAssessment, recentLogs, recentCount] = await Promise.all([
    Cycle.find({ user: userId }).sort({ periodStartDate: 1 }),
    PcosAssessment.findOne({ user: userId }).sort({ createdAt: -1 }),
    SymptomLog.find({ user: userId }).sort({ date: -1 }).limit(5).select('date symptoms'),
    SymptomLog.countDocuments({ user: userId, date: { $gte: new Date(Date.now() - 7 * 86_400_000) } }),
  ]);
  const history = calculateCycleHistory(cycles);
  const periodDurations = history.cycles.map((cycle) => cycle.periodDurationDays).filter(Number.isFinite);
  const averagePeriodDurationDays = periodDurations.length
    ? Math.round(periodDurations.reduce((sum, days) => sum + days, 0) / periodDurations.length * 10) / 10
    : null;
  const lastPeriod = history.cycles.at(-1) ?? null;
  return {
    cycle: {
      averageCycleLengthDays: history.summary.averageCycleLengthDays,
      averagePeriodDurationDays,
      lastPeriodStartDate: lastPeriod?.periodStartDate ?? null,
      estimatedNextPeriodDate: history.summary.nextPeriodDate,
      estimateIsPrediction: history.summary.nextPeriodIsEstimate,
      recordedPeriods: history.cycles.length,
    },
    screening: latestAssessment ? {
      date: latestAssessment.createdAt,
      summary: presentAssessment(latestAssessment).summary,
    } : null,
    symptomActivity: {
      logsInLastSevenDays: recentCount,
      recentLogs: recentLogs.map((log) => ({
        date: log.date.toISOString().slice(0, 10),
        symptoms: log.symptoms.map(({ name }) => name),
      })),
    },
  };
}

function publicPreferences(preferences) {
  if (!preferences) return null;
  return {
    periodRemindersEnabled: preferences.periodRemindersEnabled,
    periodReminderDays: preferences.periodReminderDays,
    symptomRemindersEnabled: preferences.symptomRemindersEnabled,
    checkInRemindersEnabled: preferences.checkInRemindersEnabled,
    reminderTime: preferences.reminderTime,
    timeZone: preferences.timeZone,
  };
}

function profileUser(user) {
  return {
    ...toPublicUser(user),
    displayName: user.displayName || '',
    dateOfBirth: user.dateOfBirth || null,
    healthGoal: user.healthGoal || 'general-wellness',
  };
}

export async function getProfile(request, response) {
  const [health, preferences] = await Promise.all([
    healthSummary(request.user._id),
    NotificationPreferences.findOne({ user: request.user._id }),
  ]);
  return response.status(200).json({
    success: true,
    data: { user: profileUser(request.user), age: ageFromDateOfBirth(request.user.dateOfBirth), healthProfile: health, notificationPreferences: publicPreferences(preferences) },
  });
}

export async function updateProfile(request, response) {
  const { name, displayName, dateOfBirth, healthGoal } = request.body;
  if (name !== undefined) request.user.name = name;
  if (displayName !== undefined) request.user.displayName = displayName;
  if (dateOfBirth !== undefined) request.user.dateOfBirth = dateOfBirth || null;
  if (healthGoal !== undefined) request.user.healthGoal = healthGoal;
  await request.user.save();
  return response.status(200).json({ success: true, data: { user: profileUser(request.user), age: ageFromDateOfBirth(request.user.dateOfBirth) } });
}

export async function changePassword(request, response) {
  const user = await User.findById(request.user._id).select('+passwordHash +tokenVersion');
  if (!user || !(await user.comparePassword(request.body.currentPassword))) {
    return response.status(401).json({ success: false, error: { message: 'Your current password is incorrect.' } });
  }
  user.passwordHash = await bcrypt.hash(request.body.newPassword, SALT_ROUNDS);
  user.tokenVersion += 1;
  await user.save();
  response.clearCookie(AUTH_COOKIE_NAME, clearAuthCookieOptions());
  return response.status(200).json({ success: true, data: { message: 'Your password was changed. Please sign in again.' } });
}

export async function exportAccountData(request, response) {
  const userId = request.user._id;
  const [cycles, symptoms, assessments, notifications, preferences, conversations, chatMessages] = await Promise.all([
    Cycle.find({ user: userId }).sort({ periodStartDate: 1 }).lean(),
    SymptomLog.find({ user: userId }).sort({ date: 1 }).lean(),
    PcosAssessment.find({ user: userId }).sort({ createdAt: 1 }).lean(),
    Notification.find({ user: userId }).sort({ scheduledFor: 1 }).lean(),
    NotificationPreferences.findOne({ user: userId }).lean(),
    AIConversation.find({ user: userId }).sort({ createdAt: 1 }).lean(),
    AIChatMessage.find({ user: userId }).sort({ createdAt: 1 }).lean(),
  ]);
  const exportBody = {
    exportedAt: new Date().toISOString(),
    account: toPublicUser(request.user),
    profile: { dateOfBirth: request.user.dateOfBirth ?? null, age: ageFromDateOfBirth(request.user.dateOfBirth), healthGoal: request.user.healthGoal ?? 'general-wellness' },
    cycles,
    symptoms,
    assessments,
    notifications,
    notificationPreferences: preferences ? publicPreferences(preferences) : null,
    conversations: conversations.map((conversation) => ({ ...conversation, messages: chatMessages.filter((message) => message.conversation.toString() === conversation._id.toString()) })),
  };
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Content-Disposition', 'attachment; filename="bloomher-health-data.json"');
  return response.status(200).send(JSON.stringify(exportBody, null, 2));
}

export async function deleteAccount(request, response) {
  const confirmation = request.body.confirmation;
  const passwordUser = await User.findById(request.user._id).select('+passwordHash +privacyConsentAt +tokenVersion +deletionInProgress');
  if (!passwordUser || !(await passwordUser.comparePassword(request.body.currentPassword))) {
    return response.status(401).json({ success: false, error: { message: 'Your current password is incorrect.' } });
  }
  if (confirmation !== 'DELETE MY ACCOUNT') {
    return response.status(400).json({ success: false, error: { message: 'Type DELETE MY ACCOUNT to confirm account deletion.' } });
  }
  const userSnapshot = passwordUser.toObject();
  userSnapshot.deletionInProgress = false;

  const userId = request.user._id;
  const session = await mongoose.startSession();
  let unsupportedTransactions = false;
  try {
    await session.withTransaction(async () => {
      await Cycle.deleteMany({ user: userId }, { session });
      await SymptomLog.deleteMany({ user: userId }, { session });
      await PcosAssessment.deleteMany({ user: userId }, { session });
      await Notification.deleteMany({ user: userId }, { session });
      await NotificationPreferences.deleteMany({ user: userId }, { session });
      await AIChatMessage.deleteMany({ user: userId }, { session });
      await AIConversation.deleteMany({ user: userId }, { session });
      await User.deleteOne({ _id: userId }, { session });
    });
  } catch (error) {
    if (/transaction numbers are only allowed|does not support transactions|replica set/i.test(error?.message || '')) {
      unsupportedTransactions = true;
    } else {
      throw error;
    }
  } finally {
    await session.endSession();
  }

  if (unsupportedTransactions) {
    await User.updateOne({ _id: userId }, { $set: { deletionInProgress: true } });
    const snapshots = new Map();
    try {
      for (const Model of ACCOUNT_DATA_MODELS) snapshots.set(Model, await Model.find({ user: userId }).lean());
      for (const Model of ACCOUNT_DATA_MODELS) await Model.deleteMany({ user: userId });
      await User.deleteOne({ _id: userId });
    } catch {
      let restored = true;
      for (const [Model, documents] of snapshots) {
        if (!documents.length) continue;
        try {
          await Model.bulkWrite(documents.map((document) => ({ replaceOne: { filter: { _id: document._id }, replacement: document, upsert: true } })), { ordered: true });
        } catch { restored = false; }
      }
      userSnapshot.deletionInProgress = !restored;
      try { await User.bulkWrite([{ replaceOne: { filter: { _id: userId }, replacement: userSnapshot, upsert: true } }]); }
      catch { restored = false; }
      if (restored) {
        return response.status(503).json({ success: false, error: { message: 'Account deletion could not finish, so your profile and health records were restored. Please try again.' } });
      }
      return response.status(503).json({ success: false, error: { message: 'Account deletion could not finish. Account access is restricted while a safe retry is pending; retry deletion later to complete it.' } });
    }
  }

  response.clearCookie(AUTH_COOKIE_NAME, clearAuthCookieOptions());
  return response.status(200).json({ success: true, data: { message: 'Your account and associated health data have been deleted.' } });
}

export const profileValidation = { HEALTH_GOALS };
