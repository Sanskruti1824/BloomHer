import 'dotenv/config';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in backend/.env before running auth integration tests.');

const testDatabaseName = `herhealth_auth_test_${process.pid}`;
const testMongoUri = new URL(process.env.MONGODB_URI);
testMongoUri.pathname = `/${testDatabaseName}`;
process.env.MONGODB_URI = testMongoUri.toString();

const { app } = await import('../server.js');
const { connectDatabase, disconnectDatabase } = await import('../config/database.js');
const { User } = await import('../models/User.js');
let server;
let baseUrl;

before(async () => {
  if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32) {
    throw new Error('Set JWT_SECRET to at least 32 characters in backend/.env before running auth integration tests.');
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
  return { response, data, setCookie, cookie: token ? `herhealth_session=${token}` : cookie };
}

test('registration, login, password validation, profile ownership, and logout', async () => {
  const noSession = await request('/api/profile');
  assert.equal(noSession.response.status, 401, 'profile must require authentication');

  const invalidRegistration = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Test User', email: 'first@example.test', password: 'short', privacyConsent: true },
  });
  assert.equal(invalidRegistration.response.status, 400);
  assert.ok(invalidRegistration.data.error.fields.password);

  const firstRegistration = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'First User', email: 'first@example.test', password: 'SpringGarden!2026', privacyConsent: true },
  });
  assert.equal(firstRegistration.response.status, 201);
  assert.match(firstRegistration.setCookie, /HttpOnly/i);
  assert.match(firstRegistration.setCookie, /SameSite=Lax/i);
  assert.ok(firstRegistration.cookie);
  assert.equal(firstRegistration.data.data.user.email, 'first@example.test');
  assert.equal('passwordHash' in firstRegistration.data.data.user, false);

  const firstId = firstRegistration.data.data.user.id;
  const storedFirstUser = await User.findById(firstId).select('+passwordHash');
  assert.match(storedFirstUser.passwordHash, /^\$2[aby]\$\d{2}\$/, 'stored password must be a bcrypt hash');
  assert.notEqual(storedFirstUser.passwordHash, 'SpringGarden!2026');
  const firstSession = await request('/api/auth/me', { cookie: firstRegistration.cookie });
  assert.equal(firstSession.response.status, 200);
  assert.equal(firstSession.data.data.user.id, firstId);

  const badLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'first@example.test', password: 'IncorrectPassword!2026' },
  });
  assert.equal(badLogin.response.status, 401);
  assert.equal(badLogin.data.error.message, 'Email or password is incorrect.');

  const validLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'first@example.test', password: 'SpringGarden!2026' },
  });
  assert.equal(validLogin.response.status, 200);
  assert.ok(validLogin.cookie);

  const secondRegistration = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Second User', email: 'second@example.test', password: 'SpringGarden!2026', privacyConsent: true },
  });
  assert.equal(secondRegistration.response.status, 201);
  const secondId = secondRegistration.data.data.user.id;
  assert.notEqual(secondId, firstId);

  const secondProfile = await request('/api/profile', { cookie: secondRegistration.cookie });
  assert.equal(secondProfile.response.status, 200);
  assert.equal(secondProfile.data.data.user.email, 'second@example.test');
  assert.equal(secondProfile.data.data.user.id, secondId);

  const changedSecond = await request('/api/profile', {
    method: 'PUT',
    cookie: secondRegistration.cookie,
    body: { name: 'Second Renamed', userId: firstId },
  });
  assert.equal(changedSecond.response.status, 200);
  assert.equal(changedSecond.data.data.user.id, secondId, 'profile updates must use the authenticated user, not a client-supplied ID');
  assert.equal(changedSecond.data.data.user.name, 'Second Renamed');

  const persistedSecondProfile = await request('/api/profile', { cookie: secondRegistration.cookie });
  assert.equal(persistedSecondProfile.response.status, 200);
  assert.equal(persistedSecondProfile.data.data.user.name, 'Second Renamed', 'saved profile changes must persist on a fresh read');

  const invalidProfile = await request('/api/profile', {
    method: 'PUT', cookie: secondRegistration.cookie, body: { name: 'x' },
  });
  assert.equal(invalidProfile.response.status, 400, 'profile name validation must reject names that are too short');

  const firstProfileAfterSecondUpdate = await request('/api/profile', { cookie: firstRegistration.cookie });
  assert.equal(firstProfileAfterSecondUpdate.data.data.user.email, 'first@example.test');
  assert.equal(firstProfileAfterSecondUpdate.data.data.user.name, 'First User');

  const loggedOut = await request('/api/auth/logout', { method: 'POST', cookie: firstRegistration.cookie });
  assert.equal(loggedOut.response.status, 200);
  assert.match(loggedOut.setCookie, /Expires=Thu, 01 Jan 1970/i);
  const revokedSession = await request('/api/auth/me', { cookie: firstRegistration.cookie });
  assert.equal(revokedSession.response.status, 401, 'logout must revoke a copied session token too');
  const afterLogout = await request('/api/auth/me');
  assert.equal(afterLogout.response.status, 401);
});
