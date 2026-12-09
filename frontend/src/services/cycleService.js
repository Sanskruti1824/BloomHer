import { api } from './api.js';

export async function fetchCycles() {
  const { data } = await api.get('/cycles');
  return data.data;
}

export async function createCycle(record) {
  const { data } = await api.post('/cycles', record);
  return data.data.cycle;
}

export async function updateCycle(id, record) {
  const { data } = await api.put(`/cycles/${id}`, record);
  return data.data.cycle;
}

export async function deleteCycle(id) {
  const { data } = await api.delete(`/cycles/${id}`);
  return data.data;
}
