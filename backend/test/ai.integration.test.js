import 'dotenv/config';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in backend/.env before running AI integration tests.');
const testDatabaseName = `bloomher_ai_test_${process.pid}`;
const testMongoUri = new URL(process.env.MONGODB_URI); testMongoUri.pathname = `/${testDatabaseName}`; process.env.MONGODB_URI = testMongoUri.toString();
const priorApiKey = process.env.OPENAI_API_KEY;
delete process.env.OPENAI_API_KEY;

const { app } = await import('../server.js');
const { connectDatabase, disconnectDatabase } = await import('../config/database.js');
const { Cycle } = await import('../models/Cycle.js');
const { SymptomLog } = await import('../models/SymptomLog.js');
const { AIConversation } = await import('../models/AIConversation.js');
const { AIChatMessage } = await import('../models/AIChatMessage.js');
const { classifyAIProviderError, setAIModelCheckerForTests, setAIProviderForTests } = await import('../services/aiAssistant.js');
let server; let baseUrl;

before(async () => {
  if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32) throw new Error('Set JWT_SECRET to at least 32 characters in backend/.env before running AI tests.');
  await connectDatabase(process.env.MONGODB_URI); server = app.listen(0);
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  setAIProviderForTests(null);
  setAIModelCheckerForTests(null);
  if (priorApiKey !== undefined) process.env.OPENAI_API_KEY = priorApiKey;
  if (server) await new Promise((resolve) => server.close(resolve));
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await disconnectDatabase();
});

async function request(path, { method = 'GET', body, cookie } = {}) {
  const response = await fetch(`${baseUrl}${path}`, { method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  const setCookie = response.headers.get('set-cookie') || '';
  const token = setCookie.match(/herhealth_session=([^;]+)/)?.[1];
  return { response, data, cookie: token ? `herhealth_session=${token}` : cookie };
}

async function register(email) {
  const result = await request('/api/auth/register', { method: 'POST', body: { name: 'Private User', email, password: 'SpringGarden!2026', privacyConsent: true } });
  assert.equal(result.response.status, 201);
  return { id: result.data.data.user.id, cookie: result.cookie };
}

test('AI configuration, authenticated chat, mocked provider, privacy context, history, isolation, errors, and rate limit', async () => {
  assert.equal((await request('/api/ai/status')).response.status, 401, 'AI endpoints require authentication');
  assert.equal((await request('/api/ai/chat', { method: 'POST', body: { message: 'Not signed in' } })).response.status, 401);
  const first = await register('ai-first@example.test');
  const second = await register('ai-second@example.test');
  const missingStatus = await request('/api/ai/status', { cookie: first.cookie });
  assert.equal(missingStatus.response.status, 200);
  assert.equal(missingStatus.data.data.configured, false);
  assert.match(missingStatus.data.data.message, /OPENAI_API_KEY/);
  assert.equal((await request('/api/ai/model-status')).response.status, 401, 'model availability checks require authentication');
  let modelCheckCalls = 0;
  setAIModelCheckerForTests(async (model) => { modelCheckCalls += 1; return { id: model }; });
  const missingModelCheck = await request('/api/ai/model-status', { cookie: first.cookie });
  assert.equal(missingModelCheck.response.status, 503);
  assert.equal(missingModelCheck.data.error.code, 'AI_NOT_CONFIGURED');
  assert.equal(modelCheckCalls, 0, 'unconfigured checks do not contact the provider');
  process.env.OPENAI_API_KEY = 'test-only-placeholder';
  const availableModel = await request('/api/ai/model-status', { cookie: first.cookie });
  assert.equal(availableModel.response.status, 200);
  assert.deepEqual(availableModel.data.data, { configured: true, available: true, model: 'gpt-6-luna', message: 'The configured model is available to this backend project.' });
  assert.equal(modelCheckCalls, 1);
  assert.equal(JSON.stringify(availableModel.data).includes('test-only-placeholder'), false, 'model status never returns credentials');
  setAIModelCheckerForTests(async () => { const error = new Error('secret-bearing provider detail'); error.status = 401; throw error; });
  const rejectedModel = await request('/api/ai/model-status', { cookie: first.cookie });
  assert.equal(rejectedModel.response.status, 503);
  assert.equal(rejectedModel.data.error.code, 'OPENAI_CREDENTIALS_INVALID');
  assert.doesNotMatch(JSON.stringify(rejectedModel.data), /secret-bearing|test-only-placeholder/);
  assert.equal(classifyAIProviderError({ status: 404 }).code, 'OPENAI_MODEL_UNAVAILABLE');
  assert.equal(classifyAIProviderError({ status: 403 }).code, 'OPENAI_PROJECT_FORBIDDEN');
  assert.equal(classifyAIProviderError({ status: 429, code: 'insufficient_quota' }).code, 'OPENAI_QUOTA_INSUFFICIENT');
  assert.equal(classifyAIProviderError({ status: 429, code: 'project_spend_limit_exceeded' }).code, 'OPENAI_QUOTA_INSUFFICIENT');
  assert.equal(classifyAIProviderError({ name: 'APIConnectionError', message: 'raw details with credentials' }).code, 'OPENAI_CONNECTION_ERROR');
  assert.equal(classifyAIProviderError({ name: 'APIConnectionTimeoutError' }).code, 'OPENAI_TIMEOUT');
  assert.equal(classifyAIProviderError({ status: 503 }).code, 'OPENAI_SERVICE_ERROR');
  assert.equal(classifyAIProviderError({ status: 500 }).code, 'OPENAI_SERVICE_ERROR');
  delete process.env.OPENAI_API_KEY;
  setAIModelCheckerForTests(null);
  const missingKey = await request('/api/ai/chat', { method: 'POST', cookie: first.cookie, body: { message: 'Can you explain cycle tracking?' } });
  assert.equal(missingKey.response.status, 503);
  assert.equal(missingKey.data.error.code, 'AI_NOT_CONFIGURED');
  assert.equal(await AIConversation.countDocuments({ user: first.id }), 0, 'no mock or fake response is saved when no provider is configured');

  const invalid = await request('/api/ai/chat', { method: 'POST', cookie: first.cookie, body: { message: '  ' } });
  assert.equal(invalid.response.status, 400);
  const longMessage = await request('/api/ai/chat', { method: 'POST', cookie: first.cookie, body: { message: 'x'.repeat(2001) } });
  assert.equal(longMessage.response.status, 400);
  const invalidConsent = await request('/api/ai/chat', { method: 'POST', cookie: first.cookie, body: { message: 'No implicit consent.', personalizedContext: 'false' } });
  assert.equal(invalidConsent.response.status, 400, 'string values cannot silently enable personalized health data sharing');

  const firstInput = [];
  setAIProviderForTests(async ({ instructions, input }) => {
    assert.match(instructions, /must not diagnose/i);
    firstInput.push(input);
    return { output_text: 'I can share general education and help you organize questions for a clinician.' };
  });
  const chat = await request('/api/ai/chat', { method: 'POST', cookie: first.cookie, body: { message: 'Why might my period timing vary?' } });
  assert.equal(chat.response.status, 200);
  assert.equal(chat.data.data.messages.length, 2);
  assert.equal(chat.data.data.personalizedContextUsed, false);
  assert.equal(firstInput[0].some((part) => JSON.stringify(part).includes('email')), false, 'provider prompt excludes account identity');
  assert.doesNotMatch(JSON.stringify(firstInput[0]), /loggedSymptomFrequency|averageCycleLengthDays|findingTitles/, 'health context remains absent when personalization is off');
  const conversationId = chat.data.data.conversation.id;
  const history = await request('/api/ai/conversations', { cookie: first.cookie });
  assert.equal(history.data.data.conversations.length, 1);
  const detail = await request(`/api/ai/conversations/${conversationId}`, { cookie: first.cookie });
  assert.equal(detail.response.status, 200);
  assert.equal(detail.data.data.messages.length, 2);
  const crossUser = await request(`/api/ai/conversations/${conversationId}`, { cookie: second.cookie });
  assert.equal(crossUser.response.status, 404);
  assert.equal((await request('/api/ai/conversations', { cookie: second.cookie })).data.data.conversations.length, 0);

  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const periodStart = new Date(today); periodStart.setUTCDate(periodStart.getUTCDate() - 30);
  const periodEnd = new Date(periodStart); periodEnd.setUTCDate(periodEnd.getUTCDate() + 3);
  await Cycle.create({ user: first.id, periodStartDate: periodStart, periodEndDate: periodEnd });
  await SymptomLog.create({ user: first.id, date: today, symptoms: [{ name: 'Acne', severity: 'Mild' }], notes: 'PRIVATE_NOTE_SHOULD_NOT_BE_SHARED' });
  let capturedPersonalizedInput;
  setAIProviderForTests(async ({ input }) => { capturedPersonalizedInput = input; return { output_text: 'Your saved summaries can help frame a discussion, but they do not identify a cause.' }; });
  const personalized = await request('/api/ai/chat', { method: 'POST', cookie: first.cookie, body: { message: 'What can my records tell me?', conversationId, personalizedContext: true } });
  assert.equal(personalized.response.status, 200);
  assert.equal(personalized.data.data.personalizedContextUsed, true);
  const serializedContext = JSON.stringify(capturedPersonalizedInput);
  assert.match(serializedContext, /logsInLast90Days/);
  assert.doesNotMatch(serializedContext, /PRIVATE_NOTE_SHOULD_NOT_BE_SHARED|ai-first@example\.test|SpringGarden/);
  assert.equal(serializedContext.includes('ai-second@example.test'), false);

  setAIProviderForTests(async () => { const error = new Error('provider is unavailable'); error.status = 500; throw error; });
  const beforeFailure = await AIChatMessage.countDocuments({ user: first.id, conversation: conversationId });
  const providerFailure = await request('/api/ai/chat', { method: 'POST', cookie: first.cookie, body: { message: 'Try again safely.', conversationId } });
  assert.equal(providerFailure.response.status, 502);
  assert.match(providerFailure.data.error.message, /not saved/i);
  assert.equal(await AIChatMessage.countDocuments({ user: first.id, conversation: conversationId }), beforeFailure);

  const crossDelete = await request(`/api/ai/conversations/${conversationId}`, { method: 'DELETE', cookie: second.cookie });
  assert.equal(crossDelete.response.status, 404);
  setAIProviderForTests(async () => ({ output_text: 'This response will be deleted.' }));
  const deletionChat = await request('/api/ai/chat', { method: 'POST', cookie: second.cookie, body: { message: 'Start my own chat.' } });
  assert.equal(deletionChat.response.status, 200);
  const deleteConversation = await request(`/api/ai/conversations/${deletionChat.data.data.conversation.id}`, { method: 'DELETE', cookie: second.cookie });
  assert.equal(deleteConversation.response.status, 200);
  assert.equal(await AIChatMessage.countDocuments({ conversation: deletionChat.data.data.conversation.id }), 0);

  setAIProviderForTests(async () => ({ output_text: 'One final safe response.' }));
  let rateLimited = false;
  for (let index = 0; index < 25; index += 1) {
    const limited = await request('/api/ai/chat', { method: 'POST', cookie: first.cookie, body: { message: `Rate check ${index}` } });
    if (limited.response.status === 429) { rateLimited = true; break; }
    assert.equal(limited.response.status, 200);
  }
  assert.equal(rateLimited, true, 'chat requests are rate limited');
});
