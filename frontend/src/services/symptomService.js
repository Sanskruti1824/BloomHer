import { api } from './api.js';

function filterParams(filter = {}) {
  return Object.fromEntries(Object.entries(filter).filter(([, value]) => value));
}

export async function fetchSymptomLogs(filter = {}) {
  const { data } = await api.get('/symptoms', { params: filterParams(filter) });
  return data.data.logs;
}

export async function fetchSymptomInsights(filter = {}) {
  const { data } = await api.get('/symptoms/insights', { params: filterParams(filter) });
  return data.data.insights;
}

export async function saveDailySymptoms(record) {
  const { data } = await api.post('/symptoms', record);
  return data.data;
}

export async function updateSymptomLog(id, record) {
  const { data } = await api.put(`/symptoms/${id}`, record);
  return data.data.log;
}

export async function deleteSymptomLog(id) {
  const { data } = await api.delete(`/symptoms/${id}`);
  return data.data;
}
