import 'dotenv/config';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in backend/.env before running assessment integration tests.');
const testDatabaseName = `herhealth_assessment_test_${process.pid}`;
const testMongoUri = new URL(process.env.MONGODB_URI);
testMongoUri.pathname = `/${testDatabaseName}`;
process.env.MONGODB_URI = testMongoUri.toString();
const { app } = await import('../server.js');
const { connectDatabase, disconnectDatabase } = await import('../config/database.js');
let server; let baseUrl;

before(async () => {
  if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32) throw new Error('Set JWT_SECRET to at least 32 characters in backend/.env before running assessment integration tests.');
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
  const data=await response.json();const setCookie=response.headers.get('set-cookie')||'';const token=setCookie.match(/herhealth_session=([^;]+)/)?.[1];
  return {response,data,cookie:token?`herhealth_session=${token}`:cookie};
}
async function register(name,email){const result=await request('/api/auth/register',{method:'POST',body:{name,email,password:'SpringGarden!2026',privacyConsent:true}});assert.equal(result.response.status,201);return result.cookie;}
const completeAnswers={consentGiven:true,ageYears:25,yearsSinceMenarche:'over-3',menstrualPattern:'irregular',averageCycleLengthDays:45,periodsPerYear:7,missedPeriodOver90Days:'yes',excessFacialHair:'yes',acneSeverity:'moderate',scalpHairThinning:'no',familyHistory:'yes',existingDiagnosis:'no',hormonalContraception:'no',activityPattern:'some-days',sleepPattern:'variable'};
function dateFromNow(daysAgo){const date=new Date();date.setUTCHours(0,0,0,0);date.setUTCDate(date.getUTCDate()-daysAgo);return date.toISOString().slice(0,10);}

test('assessments validate, use only the owner’s tracker data, preserve history, and handle insufficient information',async()=>{
  assert.equal((await request('/api/assessments',{method:'POST',body:completeAnswers})).response.status,401);
  const owner=await register('Assessment Owner','assessment-owner@example.test');
  const other=await register('Other Owner','assessment-other@example.test');

  for(const days of [300,250,210]) {
    const start=dateFromNow(days);const end=dateFromNow(days-4);
    const cycle=await request('/api/cycles',{method:'POST',cookie:owner,body:{periodStartDate:start,periodEndDate:end}});
    assert.equal(cycle.response.status,201);
  }
  const otherCycle=await request('/api/cycles',{method:'POST',cookie:other,body:{periodStartDate:dateFromNow(270),periodEndDate:dateFromNow(266)}});
  assert.equal(otherCycle.response.status,201);
  const symptom=await request('/api/symptoms',{method:'POST',cookie:owner,body:{date:dateFromNow(30),symptoms:[{name:'Acne',severity:'Moderate'},{name:'Hair thinning',severity:'Mild'}]}});
  assert.equal(symptom.response.status,201);
  await request('/api/symptoms',{method:'POST',cookie:other,body:{date:dateFromNow(30),symptoms:[{name:'Acne',severity:'Severe'}]}});

  const invalidAge=await request('/api/assessments',{method:'POST',cookie:owner,body:{...completeAnswers,ageYears:12}});
  assert.equal(invalidAge.response.status,400);assert.ok(invalidAge.data.error.fields.ageYears);
  const invalidOption=await request('/api/assessments',{method:'POST',cookie:owner,body:{...completeAnswers,acneSeverity:'very severe'}});
  assert.equal(invalidOption.response.status,400);assert.ok(invalidOption.data.error.fields.acneSeverity);
  const noConsent=await request('/api/assessments',{method:'POST',cookie:owner,body:{...completeAnswers,consentGiven:false}});
  assert.equal(noConsent.response.status,400);assert.ok(noConsent.data.error.fields.consentGiven);

  const created=await request('/api/assessments',{method:'POST',cookie:owner,body:{...completeAnswers,userId:'000000000000000000000000'}});
  assert.equal(created.response.status,201);const assessment=created.data.data.assessment;
  assert.equal(assessment.answers.ageYears,25);
  assert.equal(assessment.followUpRecommended,true);
  assert.equal(assessment.dataContext.cycle.recordsInLastYear,3);
  assert.equal(assessment.dataContext.cycle.observedIntervals,2);
  assert.equal(assessment.dataContext.cycle.outOfRangeIntervals,2);
  assert.equal(assessment.dataContext.symptoms.logsInLastYear,1);
  assert.equal(assessment.dataContext.symptoms.acneDays,1);
  assert.equal(assessment.dataContext.symptoms.scalpHairThinningDays,1);
  assert.ok(assessment.findings.some(f=>f.key==='facial-hair'));
  assert.ok(assessment.findings.some(f=>f.key==='tracked-symptoms'));
  assert.match(assessment.summary,/not a risk category or diagnosis/i);
  assert.equal('riskScore' in assessment,false);

  const ownerHistory=await request('/api/assessments',{cookie:owner});
  assert.equal(ownerHistory.response.status,200);assert.equal(ownerHistory.data.data.assessments.length,1);
  const ownDetail=await request(`/api/assessments/${assessment.id}`,{cookie:owner});assert.equal(ownDetail.response.status,200);
  assert.equal((await request(`/api/assessments/${assessment.id}`,{cookie:other})).response.status,404);
  assert.equal((await request(`/api/assessments/${assessment.id}`,{method:'DELETE',cookie:other})).response.status,404);
  assert.equal((await request('/api/assessments',{cookie:other})).data.data.assessments.length,0);
  const otherAssessment=await request('/api/assessments',{method:'POST',cookie:other,body:completeAnswers});
  assert.equal(otherAssessment.response.status,201);
  assert.equal(otherAssessment.data.data.assessment.dataContext.cycle.recordsInLastYear,1);
  assert.equal(otherAssessment.data.data.assessment.dataContext.symptoms.logsInLastYear,1);

  const insufficientAnswers={...completeAnswers,menstrualPattern:'not-sure',averageCycleLengthDays:null,periodsPerYear:null,missedPeriodOver90Days:'unsure',excessFacialHair:'unsure',acneSeverity:'unsure',scalpHairThinning:'unsure',familyHistory:'unsure',existingDiagnosis:'unsure'};
  const noDataUser=await register('No Tracker Data','assessment-empty@example.test');
  const limited=await request('/api/assessments',{method:'POST',cookie:noDataUser,body:insufficientAnswers});
  assert.equal(limited.response.status,201);assert.equal(limited.data.data.assessment.informationSufficient,false);
  assert.equal(limited.data.data.assessment.summary.includes('not enough information'),true);
  assert.equal(limited.data.data.assessment.dataContext.cycle.recordsInLastYear,0);
  assert.equal(limited.data.data.assessment.dataContext.symptoms.logsInLastYear,0);
  assert.ok(limited.data.data.assessment.limitations.some(text=>text.includes('missing tracking data')));

  const deleted=await request(`/api/assessments/${assessment.id}`,{method:'DELETE',cookie:owner});assert.equal(deleted.response.status,200);
  assert.equal((await request(`/api/assessments/${assessment.id}`,{cookie:owner})).response.status,404);
  assert.equal((await request('/api/assessments',{cookie:owner})).data.data.assessments.length,0);
});
