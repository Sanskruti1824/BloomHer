import { api } from './api.js';

export async function fetchAIStatus() {
  const { data } = await api.get('/ai/status');
  return data.data;
}

export async function fetchAIConversations() {
  const { data } = await api.get('/ai/conversations');
  return data.data.conversations;
}

export async function fetchAIConversation(id) {
  const { data } = await api.get(`/ai/conversations/${id}`);
  return data.data;
}

export async function sendAIMessage(payload) {
  const { data } = await api.post('/ai/chat', payload);
  return data.data;
}

export async function deleteAIConversation(id) {
  await api.delete(`/ai/conversations/${id}`);
}
