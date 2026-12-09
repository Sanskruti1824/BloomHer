import 'dotenv/config';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in backend/.env before running symptom integration tests.');
const testDatabaseName = `herhealth_symptom_test_${process.pid}`;
const testMongoUri = new URL(process.env.MONGODB_URI);
testMongoUri.pathname = `/${testDatabaseName}`;
process.env.MONGODB_URI = testMongoUri.toString();
const { app } = await import('../server.js');
const { connectDatabase, disconnectDatabase } = await import('../config/database.js');
let server; let baseUrl;

before(async () => {
  if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32) throw new Error('Set JWT_SECRET to at least 32 characters in backend/.env before running symptom integration tests.');
  await connectDatabase(process.env.MONGODB_URI);
  server = app.listen(0);
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await disconnectDatabase();
});

async function request(path,{method='GET',body,cookie}={}) {
  const response=await fetch(`${baseUrl}${path}`,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const data=await response.json(); const raw=response.headers.get('set-cookie')||''; const token=raw.match(/herhealth_session=([^;]+)/)?.[1];
  return {response,data,cookie:token?`herhealth_session=${token}`:cookie};
}
async function register(name,email){const result=await request('/api/auth/register',{method:'POST',body:{name,email,password:'SpringGarden!2026',privacyConsent:true}});assert.equal(result.response.status,201);return result.cookie;}
const cramps={name:'Abdominal cramps',severity:'Moderate'};
const fatigue={name:'Fatigue',severity:'Severe'};

test('symptom logging validates data, scopes ownership, links safe cycle context, and builds real insights',async()=>{
  assert.equal((await request('/api/symptoms',{method:'POST',body:{date:'2026-01-03',symptoms:[cramps]}})).response.status,401);
  const owner=await register('Symptom Owner','symptom-owner@example.test');
  const other=await register('Other Owner','symptom-other@example.test');
  const ownCycle=await request('/api/cycles',{method:'POST',cookie:owner,body:{periodStartDate:'2026-01-02',periodEndDate:'2026-01-04'}});
  const otherCycle=await request('/api/cycles',{method:'POST',cookie:other,body:{periodStartDate:'2026-02-01',periodEndDate:'2026-02-05'}});
  const malicious={date:'2026-01-03',symptoms:[cramps,fatigue],notes:'A private note',userId:'000000000000000000000000',cycleId:otherCycle.data.data.cycle.id};
  const created=await request('/api/symptoms',{method:'POST',cookie:owner,body:malicious});
  assert.equal(created.response.status,201); const first=created.data.data.log;
  assert.equal(first.cycleContext.id,ownCycle.data.data.cycle.id); assert.deepEqual(first.symptoms,[cramps,fatigue]); assert.equal(first.notes,'A private note');
  assert.equal((await request('/api/symptoms',{method:'POST',cookie:owner,body:{...malicious,date:'2026-02-30'}})).response.status,400);
  assert.equal((await request('/api/symptoms',{method:'POST',cookie:owner,body:{date:'2026-01-05',symptoms:[{name:'Invented symptom',severity:'Mild'}]}})).response.status,400);
  assert.equal((await request('/api/symptoms',{method:'POST',cookie:owner,body:{date:'2026-01-05',symptoms:[{name:'Acne',severity:'Extreme'}]}})).response.status,400);
  const duplicate=await request('/api/symptoms',{method:'POST',cookie:owner,body:{date:'2026-01-03',symptoms:[{name:'Headache',severity:'Mild'}],notes:'Updated in place'}});
  assert.equal(duplicate.response.status,200); assert.equal(duplicate.data.data.updatedExisting,true); assert.equal(duplicate.data.data.log.id,first.id);
  const second=await request('/api/symptoms',{method:'POST',cookie:owner,body:{date:'2026-02-10',symptoms:[{name:'Acne',severity:'Mild'}],cycleId:otherCycle.data.data.cycle.id}});
  assert.equal(second.response.status,201); assert.equal(second.data.data.log.cycleContext,null);
  const list=await request('/api/symptoms',{cookie:owner}); assert.deepEqual(list.data.data.logs.map(x=>x.date),['2026-02-10','2026-01-03']);
  assert.equal((await request('/api/symptoms?from=2026-01-01&to=2026-01-31',{cookie:owner})).data.data.logs.length,1);
  assert.equal((await request(`/api/symptoms/${first.id}`,{cookie:other})).response.status,404);
  assert.equal((await request(`/api/symptoms/${first.id}`,{method:'PUT',cookie:other,body:{date:'2026-01-03',symptoms:[cramps]}})).response.status,404);
  assert.equal((await request(`/api/symptoms/${first.id}`,{method:'DELETE',cookie:other})).response.status,404);
  const update=await request(`/api/symptoms/${first.id}`,{method:'PUT',cookie:owner,body:{date:'2026-01-03',symptoms:[{name:'Headache',severity:'Severe'}],notes:'Changed'}});
  assert.equal(update.response.status,200); assert.equal(update.data.data.log.notes,'Changed');
  const insights=await request('/api/symptoms/insights?from=2026-01-01&to=2026-02-28',{cookie:owner});
  assert.equal(insights.response.status,200); assert.equal(insights.data.data.insights.totalLogDays,2); assert.equal(insights.data.data.insights.totalSymptoms,2);
  assert.deepEqual(insights.data.data.insights.symptomFrequencies,[{name:'Acne',count:1},{name:'Headache',count:1}]);
  assert.equal(insights.data.data.insights.severityDistribution.Severe,1);
  assert.equal((await request('/api/symptoms/insights?to=2026-02-28',{cookie:owner})).response.status,200);
  assert.equal((await request(`/api/symptoms/${first.id}`,{method:'DELETE',cookie:owner})).response.status,200);
  assert.equal((await request('/api/symptoms',{cookie:owner})).data.data.logs.length,1);
});
