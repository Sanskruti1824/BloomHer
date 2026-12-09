import { dateToDateOnly } from '../utils/dateOnly.js';

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
const MINIMUM_INTERVALS_FOR_AVERAGE = 2;

function daysBetween(earlier, later) {
  return Math.round((later.getTime() - earlier.getTime()) / MILLISECONDS_PER_DAY);
}

export function calculateCycleHistory(records) {
  const ordered = [...records].sort((a, b) => a.periodStartDate.getTime() - b.periodStartDate.getTime());
  const cycles = ordered.map((record, index) => {
    const previous = ordered[index - 1];
    const cycleLengthDays = previous ? daysBetween(previous.periodStartDate, record.periodStartDate) : null;
    return {
      id: record.id ?? record._id.toString(),
      periodStartDate: dateToDateOnly(record.periodStartDate),
      periodEndDate: dateToDateOnly(record.periodEndDate),
      periodDurationDays: daysBetween(record.periodStartDate, record.periodEndDate) + 1,
      cycleLengthDays: cycleLengthDays > 0 ? cycleLengthDays : null,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  });

  const intervals = cycles.map((cycle) => cycle.cycleLengthDays).filter((length) => Number.isInteger(length) && length > 0);
  const hasEnoughHistory = intervals.length >= MINIMUM_INTERVALS_FOR_AVERAGE;
  const averageExact = hasEnoughHistory
    ? intervals.reduce((total, length) => total + length, 0) / intervals.length
    : null;
  const averageCycleLengthDays = averageExact === null ? null : Math.round(averageExact * 10) / 10;
  const mostRecent = ordered.at(-1);
  const nextPeriodDate = averageExact !== null && mostRecent
    ? dateToDateOnly(new Date(mostRecent.periodStartDate.getTime() + Math.round(averageExact) * MILLISECONDS_PER_DAY))
    : null;

  return {
    cycles,
    summary: {
      averageCycleLengthDays,
      cycleIntervalsCount: intervals.length,
      nextPeriodDate,
      nextPeriodIsEstimate: nextPeriodDate !== null,
    },
  };
}
