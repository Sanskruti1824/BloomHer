import 'dotenv/config';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in backend/.env before running cycle integration tests.');

const testDatabaseName = `herhealth_cycle_test_${process.pid}`;
const testMongoUri = new URL(process.env.MONGODB_URI);
testMongoUri.pathname = `/${testDatabaseName}`;
process.env.MONGODB_URI = testMongoUri.toString();

const { app } = await import('../server.js');
const { connectDatabase, disconnectDatabase } = await import('../config/database.js');
let server;
let baseUrl;

before(async () => {
  if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32) {
    throw new Error('Set JWT_SECRET to at least 32 characters in backend/.env before running cycle integration tests.');
  }
  await connectDatabase(process.env.MONGODB_URI);
  server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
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
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  const setCookie = response.headers.get('set-cookie') || '';
  const token = setCookie.match(/herhealth_session=([^;]+)/)?.[1];
  return { response, data, cookie: token ? `herhealth_session=${token}` : cookie };
}

async function registerUser(name, email) {
  const result = await request('/api/auth/register', {
    method: 'POST',
    body: { name, email, password: 'SpringGarden!2026', privacyConsent: true },
  });
  assert.equal(result.response.status, 201);
  return { user: result.data.data.user, cookie: result.cookie };
}

async function createPeriod(cookie, periodStartDate, periodEndDate) {
  return request('/api/cycles', { method: 'POST', cookie, body: { periodStartDate, periodEndDate } });
}

test('cycle records validate dates, calculate estimates, and stay isolated to their owner', async () => {
  const firstStart = { periodStartDate: '2025-10-01', periodEndDate: '2025-10-05' };
  const unauthenticatedCreate = await request('/api/cycles', { method: 'POST', body: firstStart });
  assert.equal(unauthenticatedCreate.response.status, 401);

  const firstAccount = await registerUser('Cycle Owner', 'cycle-owner@example.test');
  const firstPeriod = await createPeriod(firstAccount.cookie, firstStart.periodStartDate, firstStart.periodEndDate);
  assert.equal(firstPeriod.response.status, 201);
  const firstId = firstPeriod.data.data.cycle.id;
  assert.equal(firstPeriod.data.data.cycle.periodDurationDays, 5);
  assert.equal(firstPeriod.data.data.cycle.cycleLengthDays, null);

  const onePeriodHistory = await request('/api/cycles', { cookie: firstAccount.cookie });
  assert.equal(onePeriodHistory.response.status, 200);
  assert.equal(onePeriodHistory.data.data.summary.averageCycleLengthDays, null);
  assert.equal(onePeriodHistory.data.data.summary.nextPeriodDate, null);

  const invalidCalendarDate = await createPeriod(firstAccount.cookie, '2025-02-30', '2025-03-03');
  assert.equal(invalidCalendarDate.response.status, 400);
  assert.ok(invalidCalendarDate.data.error.fields.periodStartDate);

  const endBeforeStart = await createPeriod(firstAccount.cookie, '2026-01-05', '2026-01-04');
  assert.equal(endBeforeStart.response.status, 400);
  assert.ok(endBeforeStart.data.error.fields.periodEndDate);

  const overlappingPeriod = await createPeriod(firstAccount.cookie, '2025-10-04', '2025-10-07');
  assert.equal(overlappingPeriod.response.status, 409);

  const secondPeriod = await createPeriod(firstAccount.cookie, '2025-10-29', '2025-11-02');
  assert.equal(secondPeriod.response.status, 201);
  assert.equal(secondPeriod.data.data.cycle.cycleLengthDays, 28);
  const twoPeriodHistory = await request('/api/cycles', { cookie: firstAccount.cookie });
  assert.equal(twoPeriodHistory.data.data.summary.averageCycleLengthDays, null, 'one interval is not enough for a personal average');
  assert.equal(twoPeriodHistory.data.data.summary.nextPeriodDate, null);

  const thirdPeriod = await createPeriod(firstAccount.cookie, '2025-11-25', '2025-11-29');
  assert.equal(thirdPeriod.response.status, 201);
  const thirdId = thirdPeriod.data.data.cycle.id;
  assert.equal(thirdPeriod.data.data.cycle.cycleLengthDays, 27);

  const fullHistory = await request('/api/cycles', { cookie: firstAccount.cookie });
  assert.equal(fullHistory.response.status, 200);
  assert.deepEqual(fullHistory.data.data.cycles.map((cycle) => cycle.id), [firstId, secondPeriod.data.data.cycle.id, thirdId]);
  assert.deepEqual(fullHistory.data.data.cycles.map((cycle) => cycle.cycleLengthDays), [null, 28, 27]);
  assert.equal(fullHistory.data.data.summary.cycleIntervalsCount, 2);
  assert.equal(fullHistory.data.data.summary.averageCycleLengthDays, 27.5);
  assert.equal(fullHistory.data.data.summary.nextPeriodDate, '2025-12-23');
  assert.equal(fullHistory.data.data.summary.nextPeriodIsEstimate, true);

  const ownRecord = await request(`/api/cycles/${firstId}`, { cookie: firstAccount.cookie });
  assert.equal(ownRecord.response.status, 200);
  assert.equal(ownRecord.data.data.cycle.id, firstId);

  const updatedOwnRecord = await request(`/api/cycles/${secondPeriod.data.data.cycle.id}`, {
    method: 'PUT',
    cookie: firstAccount.cookie,
    body: { periodStartDate: '2025-10-29', periodEndDate: '2025-11-03' },
  });
  assert.equal(updatedOwnRecord.response.status, 200);
  assert.equal(updatedOwnRecord.data.data.cycle.periodDurationDays, 6);

  const secondAccount = await registerUser('Another Owner', 'cycle-other@example.test');
  const otherPeriod = await createPeriod(secondAccount.cookie, '2025-12-01', '2025-12-03');
  assert.equal(otherPeriod.response.status, 201);
  const otherId = otherPeriod.data.data.cycle.id;
  const secondAccountHistory = await request('/api/cycles', { cookie: secondAccount.cookie });
  assert.deepEqual(secondAccountHistory.data.data.cycles.map((cycle) => cycle.id), [otherId]);
  assert.equal(secondAccountHistory.data.data.summary.nextPeriodDate, null);

  const cannotReadOther = await request(`/api/cycles/${firstId}`, { cookie: secondAccount.cookie });
  assert.equal(cannotReadOther.response.status, 404);
  const cannotUpdateOther = await request(`/api/cycles/${firstId}`, {
    method: 'PUT', cookie: secondAccount.cookie, body: firstStart,
  });
  assert.equal(cannotUpdateOther.response.status, 404);
  const cannotDeleteOther = await request(`/api/cycles/${firstId}`, { method: 'DELETE', cookie: secondAccount.cookie });
  assert.equal(cannotDeleteOther.response.status, 404);
  const cannotReadOtherOwnersRecord = await request(`/api/cycles/${otherId}`, { cookie: firstAccount.cookie });
  assert.equal(cannotReadOtherOwnersRecord.response.status, 404);

  const invalidId = await request('/api/cycles/not-an-object-id', { cookie: firstAccount.cookie });
  assert.equal(invalidId.response.status, 400);

  const deletedOwnRecord = await request(`/api/cycles/${thirdId}`, { method: 'DELETE', cookie: firstAccount.cookie });
  assert.equal(deletedOwnRecord.response.status, 200);
  const deletedRecordCheck = await request(`/api/cycles/${thirdId}`, { cookie: firstAccount.cookie });
  assert.equal(deletedRecordCheck.response.status, 404);
  const reducedHistory = await request('/api/cycles', { cookie: firstAccount.cookie });
  assert.equal(reducedHistory.data.data.cycles.length, 2);
  assert.equal(reducedHistory.data.data.summary.averageCycleLengthDays, null);
  assert.equal(reducedHistory.data.data.summary.nextPeriodDate, null, 'prediction must disappear when fewer than two intervals remain');
});
