import { api } from './api.js';

export async function fetchNotifications() {
  const { data } = await api.get('/notifications');
  return data.data;
}

export async function markNotificationRead(id) {
  const { data } = await api.patch(`/notifications/${id}/read`);
  return data.data.notification;
}

export async function markAllNotificationsRead() {
  await api.patch('/notifications/read-all');
}

export async function deleteNotification(id) {
  await api.delete(`/notifications/${id}`);
}

export async function fetchNotificationPreferences() {
  const { data } = await api.get('/notifications/preferences');
  return data.data.preferences;
}

export async function saveNotificationPreferences(preferences) {
  const { data } = await api.put('/notifications/preferences', preferences);
  return data.data.preferences;
}
