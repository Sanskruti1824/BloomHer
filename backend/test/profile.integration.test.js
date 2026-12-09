import 'dotenv/config';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in backend/.env before running profile integration tests.');
const testDatabaseName = `bloomher_profile_test_${process.pid}`;
const testMongoUri = new URL(process.env.MONGODB_URI); testMongoUri.pathname = `/${testDatabaseName}`; process.env.MONGODB_URI = testMongoUri.toString();

const { app } = await import('../server.js');
const { connectDatabase, disconnectDatabase } = await import('../config/database.js');
const { User } = await import('../models/User.js');
const { Cycle } = await import('../models/Cycle.js');
const { SymptomLog } = await import('../models/SymptomLog.js');
const { PcosAssessment } = await import('../models/PcosAssessment.js');
const { AIConversation } = await import('../models/AIConversation.js');
const { AIChatMessage } = await import('../models/AIChatMessage.js');
let server; let baseUrl;

before(async () => {
  if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32) throw new Error('Set JWT_SECRET to at least 32 characters in backend/.env before running profile tests.');
  await connectDatabase(process.env.MONGODB_URI); server = app.listen(0);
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
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : await response.text();
  const setCookie = response.headers.get('set-cookie') || '';
  const token = setCookie.match(/herhealth_session=([^;]+)/)?.[1];
  return { response, data, cookie: token ? `herhealth_session=${token}` : cookie, setCookie };
}

async function register(email, name = 'Profile Person') {
  const result = await request('/api/auth/register', { method: 'POST', body: { name, email, password: 'SpringGarden!2026', privacyConsent: true } });
  assert.equal(result.response.status, 201);
  return { id: result.data.data.user.id, cookie: result.cookie };
}

function utcDate(daysAgo) { const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - daysAgo); return d; }

test('advanced profile fields, health summary, export, password security, ownership, and safe account deletion', async (t) => {
  assert.equal((await request('/api/profile')).response.status, 401, 'profile requires authentication');
  assert.equal((await request('/api/profile/export')).response.status, 401, 'export requires authentication');
  const first = await register('profile-first@example.test', 'First Profile');
  const second = await register('profile-second@example.test', 'Second Profile');

  await Cycle.create({ user: first.id, periodStartDate: utcDate(95), periodEndDate: utcDate(92) });
  await Cycle.create({ user: first.id, periodStartDate: utcDate(65), periodEndDate: utcDate(62) });
  await Cycle.create({ user: first.id, periodStartDate: utcDate(35), periodEndDate: utcDate(32) });
  await Cycle.create({ user: second.id, periodStartDate: utcDate(20), periodEndDate: utcDate(16) });
  await SymptomLog.create({ user: first.id, date: utcDate(0), symptoms: [{ name: 'Acne', severity: 'Mild' }] });
  const firstConversation = await AIConversation.create({ user: first.id, title: 'First private conversation' });
  await AIChatMessage.create({ user: first.id, conversation: firstConversation._id, role: 'user', content: 'A private chat question.' });
  const secondConversation = await AIConversation.create({ user: second.id, title: 'Second private conversation' });
  await AIChatMessage.create({ user: second.id, conversation: secondConversation._id, role: 'user', content: 'Delete me with my account.' });
  await PcosAssessment.create({
    user: first.id, consentGivenAt: new Date(),
    answers: { ageYears: 25, yearsSinceMenarche: 'over-3', menstrualPattern: 'irregular', averageCycleLengthDays: 45, periodsPerYear: 7, missedPeriodOver90Days: 'yes', excessFacialHair: 'yes', acneSeverity: 'moderate', scalpHairThinning: 'no', familyHistory: 'yes', existingDiagnosis: 'no', hormonalContraception: 'no', activityPattern: 'some-days', sleepPattern: 'variable' },
    dataContext: { cycle: { recordsInLastYear: 3, observedIntervals: 2, outOfRangeIntervals: 1, intervalDays: [30, 45] }, symptoms: { logsInLastYear: 1, acneDays: 1, scalpHairThinningDays: 0 } },
    findings: [{ key: 'cycle-pattern', title: 'Menstrual pattern to discuss', detail: 'A cycle pattern was reported.', source: 'your questionnaire answers' }],
    followUpRecommended: true, informationSufficient: true,
  });

  const badBirthDate = new Date(); badBirthDate.setUTCDate(badBirthDate.getUTCDate() + 1);
  const invalid = await request('/api/profile', { method: 'PUT', cookie: first.cookie, body: { dateOfBirth: badBirthDate.toISOString().slice(0, 10) } });
  assert.equal(invalid.response.status, 400, 'future date of birth is rejected');
  const invalidGoal = await request('/api/profile', { method: 'PUT', cookie: first.cookie, body: { healthGoal: 'diagnose-me' } });
  assert.equal(invalidGoal.response.status, 400);

  const birthDate = '1994-06-10';
  const update = await request('/api/profile', { method: 'PUT', cookie: first.cookie, body: {
    name: 'First Updated', displayName: 'Bloom', dateOfBirth: birthDate, healthGoal: 'care-preparation', email: 'attacker@example.test', userId: second.id,
  } });
  assert.equal(update.response.status, 200);
  assert.equal(update.data.data.user.email, 'profile-first@example.test', 'email remains immutable without verification');
  assert.equal(update.data.data.user.name, 'First Updated');
  assert.equal(update.data.data.age, new Date().getUTCFullYear() - 1994 - (new Date().toISOString().slice(5, 10) < '06-10' ? 1 : 0));

  const persisted = await request('/api/profile', { cookie: first.cookie });
  assert.equal(persisted.data.data.user.displayName, 'Bloom');
  assert.equal(persisted.data.data.user.healthGoal, 'care-preparation');
  assert.equal(persisted.data.data.user.dateOfBirth.slice(0, 10), birthDate);
  assert.equal(persisted.data.data.healthProfile.cycle.recordedPeriods, 3);
  assert.equal(persisted.data.data.healthProfile.cycle.averageCycleLengthDays, 30);
  assert.equal(persisted.data.data.healthProfile.symptomActivity.logsInLastSevenDays, 1);
  assert.match(persisted.data.data.healthProfile.screening.summary, /healthcare professional/i);

  const otherProfile = await request('/api/profile', { cookie: second.cookie });
  assert.equal(otherProfile.data.data.user.name, 'Second Profile');
  assert.equal(otherProfile.data.data.healthProfile.cycle.recordedPeriods, 1);

  const invalidPassword = await request('/api/profile/password', { method: 'POST', cookie: first.cookie, body: { currentPassword: 'wrong-current-password', newPassword: 'NewSpringPass!2026' } });
  assert.equal(invalidPassword.response.status, 401);
  const shortPassword = await request('/api/profile/password', { method: 'POST', cookie: first.cookie, body: { currentPassword: 'SpringGarden!2026', newPassword: 'short' } });
  assert.equal(shortPassword.response.status, 400);
  const changedPassword = await request('/api/profile/password', { method: 'POST', cookie: first.cookie, body: { currentPassword: 'SpringGarden!2026', newPassword: 'NewSpringPass!2026' } });
  assert.equal(changedPassword.response.status, 200);
  assert.match(changedPassword.setCookie, /Expires=Thu, 01 Jan 1970/i);
  assert.equal((await request('/api/profile', { cookie: first.cookie })).response.status, 401, 'password change revokes the previous session');
  assert.equal((await request('/api/auth/login', { method: 'POST', body: { email: 'profile-first@example.test', password: 'SpringGarden!2026' } })).response.status, 401);
  const newLogin = await request('/api/auth/login', { method: 'POST', body: { email: 'profile-first@example.test', password: 'NewSpringPass!2026' } });
  assert.equal(newLogin.response.status, 200);

  const exported = await request('/api/profile/export', { cookie: newLogin.cookie });
  assert.equal(exported.response.status, 200);
  assert.match(exported.response.headers.get('content-disposition'), /bloomher-health-data\.json/);
  assert.equal(exported.data.cycles.length, 3);
  assert.equal(exported.data.symptoms.length, 1);
  assert.equal(exported.data.assessments.length, 1);
  assert.equal(exported.data.conversations.length, 1);
  assert.equal(exported.data.conversations[0].messages[0].content, 'A private chat question.');
  assert.equal('passwordHash' in exported.data.account, false);
  assert.equal(exported.data.cycles.some((cycle) => cycle.user === second.id), false);

  const wrongConfirmation = await request('/api/profile/account', { method: 'DELETE', cookie: second.cookie, body: { currentPassword: 'SpringGarden!2026', confirmation: 'DELETE' } });
  assert.equal(wrongConfirmation.response.status, 400);
  assert.ok(await User.findById(second.id));
  const deletion = await request('/api/profile/account', { method: 'DELETE', cookie: second.cookie, body: { currentPassword: 'SpringGarden!2026', confirmation: 'DELETE MY ACCOUNT' } });
  assert.equal(deletion.response.status, 200, deletion.data?.error?.message);
  t.diagnostic('account deletion removed the account and its associated records');
  assert.equal(await User.findById(second.id), null);
  assert.equal(await Cycle.countDocuments({ user: second.id }), 0);
  assert.equal(await PcosAssessment.countDocuments({ user: second.id }), 0);
  assert.equal(await AIChatMessage.countDocuments({ user: second.id }), 0);
  assert.equal(await AIConversation.countDocuments({ user: second.id }), 0);
  assert.ok(await User.findById(first.id), 'deletion must not affect another account');
  assert.equal((await request('/api/profile', { cookie: second.cookie })).response.status, 401);
});
