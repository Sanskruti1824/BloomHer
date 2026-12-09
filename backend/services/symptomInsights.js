import { dateToDateOnly, parseDateOnly } from '../utils/dateOnly.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function defaultRange() {
  const end = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
  return {
    from: dateToDateOnly(new Date(end.getTime() - 29 * DAY_MS)),
    to: dateToDateOnly(end),
  };
}

export function getInsightDateRange(query = {}) {
  const defaults = defaultRange();
  let from = query.from || defaults.from;
  let to = query.to || defaults.to;
  if (query.from && !query.to) to = defaults.to;
  if (!query.from && query.to) from = dateToDateOnly(new Date(new Date(`${query.to}T00:00:00.000Z`).getTime() - 29 * DAY_MS));
  return { from, to, fromDate: parseDateOnly(from), toDate: parseDateOnly(to) };
}

export function buildSymptomInsights(logs, from, to) {
  const symptomCounts = new Map();
  const severityDistribution = { Mild: 0, Moderate: 0, Severe: 0 };
  const dailyCounts = new Map();
  let totalSymptoms = 0;

  for (const log of logs) {
    const date = dateToDateOnly(log.date);
    dailyCounts.set(date, (dailyCounts.get(date) || 0) + 1);
    for (const symptom of log.symptoms) {
      totalSymptoms += 1;
      symptomCounts.set(symptom.name, (symptomCounts.get(symptom.name) || 0) + 1);
      severityDistribution[symptom.severity] += 1;
    }
  }

  const symptomFrequencies = [...symptomCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const dailyFrequency = [...dailyCounts.entries()]
    .map(([date, logDays]) => ({ date, logDays }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    from,
    to,
    totalLogDays: logs.length,
    totalSymptoms,
    symptomFrequencies,
    severityDistribution,
    dailyFrequency,
  };
}
