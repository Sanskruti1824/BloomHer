import mongoose from 'mongoose';
import { Cycle } from '../models/Cycle.js';
import { calculateCycleHistory } from '../services/cycleCalculations.js';
import { parseDateOnly } from '../utils/dateOnly.js';
import { reconcilePeriodReminders } from '../services/notificationScheduler.js';

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

function sendNotFound(response) {
  return response.status(404).json({ success: false, error: { message: 'Cycle record not found.' } });
}

function validRecordId(id) {
  return OBJECT_ID_PATTERN.test(id) && mongoose.isValidObjectId(id);
}

function parsedDates(body) {
  return {
    periodStartDate: parseDateOnly(body.periodStartDate),
    periodEndDate: parseDateOnly(body.periodEndDate),
  };
}

async function findOverlap(userId, periodStartDate, periodEndDate, excludeId) {
  return Cycle.findOne({
    user: userId,
    periodStartDate: { $lte: periodEndDate },
    periodEndDate: { $gte: periodStartDate },
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  }).select('_id');
}

function sendOverlap(response) {
  return response.status(409).json({
    success: false,
    error: { message: 'These dates overlap another period record. Review your history and try again.' },
  });
}

async function getUserHistory(userId) {
  const records = await Cycle.find({ user: userId }).sort({ periodStartDate: 1, _id: 1 });
  return calculateCycleHistory(records);
}

export async function createCycle(request, response) {
  const { periodStartDate, periodEndDate } = parsedDates(request.body);
  const overlap = await findOverlap(request.user._id, periodStartDate, periodEndDate);
  if (overlap) return sendOverlap(response);

  const cycle = await Cycle.create({
    user: request.user._id,
    periodStartDate,
    periodEndDate,
  });
  const history = await getUserHistory(request.user._id);
  const savedCycle = history.cycles.find((item) => item.id === cycle.id);
  await reconcilePeriodReminders(request.user._id);
  return response.status(201).json({ success: true, data: { cycle: savedCycle } });
}

export async function listCycles(request, response) {
  const history = await getUserHistory(request.user._id);
  return response.status(200).json({ success: true, data: history });
}

export async function getCycle(request, response) {
  if (!validRecordId(request.params.id)) {
    return response.status(400).json({ success: false, error: { message: 'Cycle record ID is invalid.' } });
  }

  const history = await getUserHistory(request.user._id);
  const cycle = history.cycles.find((item) => item.id === request.params.id);
  if (!cycle) return sendNotFound(response);
  return response.status(200).json({ success: true, data: { cycle } });
}

export async function updateCycle(request, response) {
  if (!validRecordId(request.params.id)) {
    return response.status(400).json({ success: false, error: { message: 'Cycle record ID is invalid.' } });
  }

  const cycle = await Cycle.findOne({ _id: request.params.id, user: request.user._id });
  if (!cycle) return sendNotFound(response);

  const { periodStartDate, periodEndDate } = parsedDates(request.body);
  const overlap = await findOverlap(request.user._id, periodStartDate, periodEndDate, cycle._id);
  if (overlap) return sendOverlap(response);

  cycle.periodStartDate = periodStartDate;
  cycle.periodEndDate = periodEndDate;
  await cycle.save();

  const history = await getUserHistory(request.user._id);
  const updatedCycle = history.cycles.find((item) => item.id === cycle.id);
  await reconcilePeriodReminders(request.user._id);
  return response.status(200).json({ success: true, data: { cycle: updatedCycle } });
}

export async function deleteCycle(request, response) {
  if (!validRecordId(request.params.id)) {
    return response.status(400).json({ success: false, error: { message: 'Cycle record ID is invalid.' } });
  }

  const cycle = await Cycle.findOneAndDelete({ _id: request.params.id, user: request.user._id });
  if (!cycle) return sendNotFound(response);
  await reconcilePeriodReminders(request.user._id);
  return response.status(200).json({ success: true, data: { id: cycle.id, message: 'Period record deleted.' } });
}
