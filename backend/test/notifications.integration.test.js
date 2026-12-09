import 'dotenv/config';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in backend/.env before running notification integration tests.');
const testDatabaseName = `bloomher_notification_test_${process.pid}`;
const testMongoUri = new URL(process.env.MONGODB_URI);
testMongoUri.pathname = `/${testDatabaseName}`;
process.env.MONGODB_URI = testMongoUri.toString();

const { app } = await import('../server.js');
const { connectDatabase, disconnectDatabase } = await import('../config/database.js');
const { Cycle } = await import('../models/Cycle.js');
const { Notification } = await import('../models/Notification.js');
const { NotificationPreferences } = await import('../models/NotificationPreferences.js');
let server; let baseUrl;

before(async () => {
  if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32) throw new Error('Set JWT_SECRET to at least 32 characters in backend/.env before running tests.');
  await connectDatabase(process.env.MONGODB_URI);
  server = app.listen(0);
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await disconnectDatabase();
});

async function request(path, { method = 'GET', body, cookie } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  const setCookie = response.headers.get('set-cookie') || '';
  const token = setCookie.match(/herhealth_session=([^;]+)/)?.[1];
  return { response, data, cookie: token ? `herhealth_session=${token}` : cookie };
}

async function register(email) {
  const result = await request('/api/auth/register', { method: 'POST', body: { name: 'Notification User', email, password: 'CherryBloom!2026', privacyConsent: true } });
  assert.equal(result.response.status, 201);
  return { id: result.data.data.user.id, cookie: result.cookie };
}

function dateOnly(date) { return date.toISOString().slice(0, 10); }
function plusDays(date, days) { const next = new Date(date); next.setUTCDate(next.getUTCDate() + days); return next; }

test('notification preferences, scheduled reminders, ownership, read state, deletion, and cycle reconciliation', async () => {
  const unauthorized = await request('/api/notifications');
  assert.equal(unauthorized.response.status, 401);

  const first = await register('notification-first@example.test');
  const second = await register('notification-second@example.test');
  const defaultSettings = await request('/api/notifications/preferences', { cookie: first.cookie });
  assert.equal(defaultSettings.response.status, 200);
  assert.deepEqual(defaultSettings.data.data.preferences.periodReminderDays, [2]);

  const invalid = await request('/api/notifications/preferences', { method: 'PUT', cookie: first.cookie, body: {
    periodRemindersEnabled: true, periodReminderDays: [4], symptomRemindersEnabled: true, checkInRemindersEnabled: false, reminderTime: '25:99', timeZone: 'No/SuchZone',
  } });
  assert.equal(invalid.response.status, 400);

  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  for (const offset of [-63, -33, -3]) {
    const start = plusDays(today, offset); const end = plusDays(start, 3);
    await Cycle.create({ user: first.id, periodStartDate: start, periodEndDate: end });
  }

  const reminderTime = '00:00';
  const settings = {
    periodRemindersEnabled: true, periodReminderDays: [3], symptomRemindersEnabled: true,
    checkInRemindersEnabled: true, reminderTime, timeZone: 'UTC',
  };
  const saved = await request('/api/notifications/preferences', { method: 'PUT', cookie: first.cookie, body: settings });
  assert.equal(saved.response.status, 200);
  assert.equal(saved.data.data.preferences.timeZone, 'UTC');
  const secondSave = await request('/api/notifications/preferences', { method: 'PUT', cookie: first.cookie, body: settings });
  assert.equal(secondSave.response.status, 200);

  const dailyCount = await Notification.countDocuments({ user: first.id, eventKey: `symptom:${dateOnly(today)}` });
  assert.equal(dailyCount, 1, 'repeated scheduler runs must not duplicate a daily reminder');
  const expectedEstimate = dateOnly(plusDays(today, 27));
  const periodReminder = await Notification.findOne({ user: first.id, eventKey: `period:${expectedEstimate}:3` });
  assert.ok(periodReminder, 'period reminder should be created when cycle history contains two complete intervals');
  assert.ok(periodReminder.message.includes('estimated'));
  assert.equal(await Notification.countDocuments({ user: first.id, type: 'period' }), 1, 'the same period event must not create duplicate reminders');

  const feed = await request('/api/notifications', { cookie: first.cookie });
  assert.equal(feed.response.status, 200);
  assert.ok(feed.data.data.notifications.some((n) => n.type === 'symptom'));
  assert.ok(feed.data.data.notifications.some((n) => n.type === 'check-in'));
  assert.equal(feed.data.data.notifications.some((n) => n.type === 'period'), false, 'future period reminders stay hidden until scheduled');
  const symptom = feed.data.data.notifications.find((n) => n.type === 'symptom');
  const crossRead = await request(`/api/notifications/${symptom.id}/read`, { method: 'PATCH', cookie: second.cookie });
  assert.equal(crossRead.response.status, 404, 'another account cannot mark this notification as read');
  const crossDelete = await request(`/api/notifications/${symptom.id}`, { method: 'DELETE', cookie: second.cookie });
  assert.equal(crossDelete.response.status, 404, 'another account cannot delete this notification');
  const isolatedFeed = await request('/api/notifications', { cookie: second.cookie });
  assert.equal(isolatedFeed.data.data.notifications.length, 0);

  const marked = await request(`/api/notifications/${symptom.id}/read`, { method: 'PATCH', cookie: first.cookie });
  assert.equal(marked.response.status, 200); assert.equal(marked.data.data.notification.read, true);
  const markedAll = await request('/api/notifications/read-all', { method: 'PATCH', cookie: first.cookie });
  assert.equal(markedAll.response.status, 200);
  const afterReadAll = await request('/api/notifications', { cookie: first.cookie });
  assert.equal(afterReadAll.data.data.unreadCount, 0);
  const itemToDelete = afterReadAll.data.data.notifications[0];
  const deleted = await request(`/api/notifications/${itemToDelete.id}`, { method: 'DELETE', cookie: first.cookie });
  assert.equal(deleted.response.status, 200);
  const feedAfterDelete = await request('/api/notifications', { cookie: first.cookie });
  assert.equal(feedAfterDelete.data.data.notifications.some((n) => n.id === itemToDelete.id), false);

  const lastCycle = await Cycle.findOne({ user: first.id }).sort({ periodStartDate: -1 });
  lastCycle.periodStartDate = plusDays(today, -1); lastCycle.periodEndDate = plusDays(today, 2); await lastCycle.save();
  await request('/api/notifications', { cookie: first.cookie });
  const oldReminder = await Notification.findOne({ user: first.id, eventKey: `period:${expectedEstimate}:3` });
  assert.equal(oldReminder, null, 'editing a cycle record removes stale future prediction reminders');
  const updatedReminder = await Notification.findOne({ user: first.id, eventKey: `period:${dateOnly(plusDays(today, 30))}:3` });
  assert.ok(updatedReminder, 'editing cycle history schedules the revised future estimate');

  const secondInvalid = await request('/api/notifications/preferences', { method: 'PUT', cookie: second.cookie, body: { ...settings, periodReminderDays: [3, 3] } });
  assert.equal(secondInvalid.response.status, 400);
  const secondSettings = await request('/api/notifications/preferences', { method: 'PUT', cookie: second.cookie, body: { ...settings, symptomRemindersEnabled: false, checkInRemindersEnabled: false } });
  assert.equal(secondSettings.response.status, 200);
  assert.equal(await Notification.countDocuments({ user: second.id, type: 'period' }), 0, 'insufficient cycle history must not create a prediction-based reminder');
  assert.equal(await NotificationPreferences.countDocuments({ user: first.id }), 1);
});
