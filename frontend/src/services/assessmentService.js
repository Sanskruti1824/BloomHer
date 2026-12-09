import { api } from './api.js';

export async function fetchAssessments() {
  const { data } = await api.get('/assessments');
  return data.data.assessments;
}

export async function createAssessment(answers) {
  const { data } = await api.post('/assessments', answers);
  return data.data.assessment;
}

export async function fetchAssessment(id) {
  const { data } = await api.get(`/assessments/${id}`);
  return data.data.assessment;
}

export async function deleteAssessment(id) {
  const { data } = await api.delete(`/assessments/${id}`);
  return data.data;
}
