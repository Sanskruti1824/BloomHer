import mongoose from 'mongoose';
import { Cycle } from '../models/Cycle.js';
import { SymptomLog } from '../models/SymptomLog.js';
import { buildSymptomInsights, getInsightDateRange } from '../services/symptomInsights.js';
import { dateToDateOnly, parseDateOnly } from '../utils/dateOnly.js';

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

function isValidId(id) {
  return OBJECT_ID_PATTERN.test(id) && mongoose.isValidObjectId(id);
}

function notFound(response) {
  return response.status(404).json({ success: false, error: { message: 'Symptom log not found.' } });
}

function logView(log) {
  let cycleContext = null;
  const relatedCycle = log.cycle;
  const logUserId = log.user?._id ?? log.user;
  if (relatedCycle && relatedCycle.user && logUserId && relatedCycle.user.toString() === logUserId.toString()) {
    cycleContext = {
      id: relatedCycle.id ?? relatedCycle._id.toString(),
      periodStartDate: dateToDateOnly(relatedCycle.periodStartDate),
      periodEndDate: dateToDateOnly(relatedCycle.periodEndDate),
    };
  }

  return {
    id: log.id ?? log._id.toString(),
    date: dateToDateOnly(log.date),
    symptoms: log.symptoms.map(({ name, severity }) => ({ name, severity })),
    notes: log.notes || '',
    cycleContext,
    createdAt: log.createdAt,
    updatedAt: log.updatedAt,
  };
}

function dateFilter(query) {
  const date = {};
  if (query.from) date.$gte = parseDateOnly(query.from);
  if (query.to) date.$lte = parseDateOnly(query.to);
  return Object.keys(date).length ? { date } : {};
}

async function getCycleForDate(userId, date) {
  const cycle = await Cycle.findOne({
    user: userId,
    periodStartDate: { $lte: date },
    periodEndDate: { $gte: date },
  }).sort({ periodStartDate: -1 }).select('_id');
  return cycle?._id ?? null;
}

function logValues(request, date, cycleId) {
  return {
    date,
    symptoms: request.body.symptoms,
    notes: request.body.notes?.trim() || '',
    cycle: cycleId,
  };
}

async function findOwnedLog(userId, id) {
  return SymptomLog.findOne({ _id: id, user: userId }).populate({
    path: 'cycle',
    select: 'user periodStartDate periodEndDate',
  });
}

export async function createOrSaveDailyLog(request, response) {
  const date = parseDateOnly(request.body.date);
  const cycleId = await getCycleForDate(request.user._id, date);
  const values = logValues(request, date, cycleId);
  const existing = await SymptomLog.findOne({ user: request.user._id, date });

  if (existing) {
    Object.assign(existing, values);
    await existing.save();
    await existing.populate({ path: 'cycle', select: 'user periodStartDate periodEndDate' });
    return response.status(200).json({ success: true, data: { log: logView(existing), updatedExisting: true } });
  }

  try {
    const log = await SymptomLog.create({ user: request.user._id, ...values });
    await log.populate({ path: 'cycle', select: 'user periodStartDate periodEndDate' });
    return response.status(201).json({ success: true, data: { log: logView(log), updatedExisting: false } });
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const log = await SymptomLog.findOneAndUpdate(
      { user: request.user._id, date },
      { $set: values },
      { new: true, runValidators: true },
    ).populate({ path: 'cycle', select: 'user periodStartDate periodEndDate' });
    if (!log) throw error;
    return response.status(200).json({ success: true, data: { log: logView(log), updatedExisting: true } });
  }
}

export async function listSymptomLogs(request, response) {
  const logs = await SymptomLog.find({ user: request.user._id, ...dateFilter(request.query) })
    .populate({ path: 'cycle', select: 'user periodStartDate periodEndDate' })
    .sort({ date: -1, _id: -1 });
  return response.status(200).json({ success: true, data: { logs: logs.map(logView) } });
}

export async function getSymptomLog(request, response) {
  if (!isValidId(request.params.id)) {
    return response.status(400).json({ success: false, error: { message: 'Symptom log ID is invalid.' } });
  }
  const log = await findOwnedLog(request.user._id, request.params.id);
  if (!log) return notFound(response);
  return response.status(200).json({ success: true, data: { log: logView(log) } });
}

export async function updateSymptomLog(request, response) {
  if (!isValidId(request.params.id)) {
    return response.status(400).json({ success: false, error: { message: 'Symptom log ID is invalid.' } });
  }
  const log = await findOwnedLog(request.user._id, request.params.id);
  if (!log) return notFound(response);

  const date = parseDateOnly(request.body.date);
  const existingDate = await SymptomLog.findOne({ user: request.user._id, date, _id: { $ne: log._id } }).select('_id');
  if (existingDate) {
    return response.status(409).json({ success: false, error: { message: 'A symptom log already exists for that date. Edit the existing daily log instead.' } });
  }

  const cycleId = await getCycleForDate(request.user._id, date);
  Object.assign(log, logValues(request, date, cycleId));
  await log.save();
  await log.populate({ path: 'cycle', select: 'user periodStartDate periodEndDate' });
  return response.status(200).json({ success: true, data: { log: logView(log) } });
}

export async function deleteSymptomLog(request, response) {
  if (!isValidId(request.params.id)) {
    return response.status(400).json({ success: false, error: { message: 'Symptom log ID is invalid.' } });
  }
  const log = await SymptomLog.findOneAndDelete({ _id: request.params.id, user: request.user._id });
  if (!log) return notFound(response);
  return response.status(200).json({ success: true, data: { id: log.id, message: 'Symptom log deleted.' } });
}

export async function getSymptomInsights(request, response) {
  const range = getInsightDateRange(request.query);
  const logs = await SymptomLog.find({
    user: request.user._id,
    date: { $gte: range.fromDate, $lte: range.toDate },
  }).select('date symptoms').sort({ date: 1 });
  const insights = buildSymptomInsights(logs, range.from, range.to);
  return response.status(200).json({ success: true, data: { insights } });
}
