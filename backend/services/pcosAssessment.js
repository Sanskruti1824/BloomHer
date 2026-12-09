const DAY_MS = 24 * 60 * 60 * 1000;
const YEAR_DAYS = 366;

const guideline = {
  name: 'International Evidence-based Guideline for PMOS (formerly PCOS)',
  organization: 'Monash University / International PCOS Network',
  url: 'https://www.monash.edu/medicine/mchri/pcos/guideline',
};

function utcDate(date) {
  return new Date(`${date.toISOString().slice(0, 10)}T00:00:00.000Z`);
}

export function buildHealthDataContext(cycles, symptomLogs, now = new Date()) {
  const start = utcDate(new Date(now.getTime() - YEAR_DAYS * DAY_MS));
  const latest = utcDate(now);
  const recentCycles = cycles
    .filter((cycle) => cycle.periodStartDate >= start && cycle.periodStartDate <= latest)
    .sort((a, b) => a.periodStartDate - b.periodStartDate);
  const intervalDays = [];
  for (let i = 1; i < recentCycles.length; i += 1) {
    intervalDays.push(Math.round((recentCycles[i].periodStartDate - recentCycles[i - 1].periodStartDate) / DAY_MS));
  }
  const recentLogs = symptomLogs.filter((log) => log.date >= start && log.date <= latest);
  const symptomDays = (name) => recentLogs.filter((log) => log.symptoms.some((item) => item.name === name)).length;

  return {
    cycle: {
      recordsInLastYear: recentCycles.length,
      observedIntervals: intervalDays.length,
      intervalDays,
      outOfRangeIntervals: 0,
    },
    symptoms: {
      logsInLastYear: recentLogs.length,
      acneDays: symptomDays('Acne'),
      scalpHairThinningDays: symptomDays('Hair thinning'),
    },
  };
}

export function buildAssessmentInterpretation(answers, dataContext) {
  const findings = [];
  const cycleCriteria = answers.ageYears >= 18 && answers.yearsSinceMenarche !== 'under-1' && answers.yearsSinceMenarche !== 'unsure'
    ? answers.yearsSinceMenarche === '1-to-3' ? { short: 21, long: 45 } : { short: 21, long: 35 }
    : null;
  const cycleIntervals = dataContext.cycle.intervalDays;
  const outOfRangeIntervals = cycleCriteria
    ? cycleIntervals.filter((days) => days < cycleCriteria.short || days > cycleCriteria.long).length
    : 0;
  dataContext.cycle.outOfRangeIntervals = outOfRangeIntervals;

  const selfReportedCycleFeature = answers.menstrualPattern === 'irregular'
    || answers.menstrualPattern === 'no-periods'
    || (answers.yearsSinceMenarche !== 'under-1' && answers.missedPeriodOver90Days === 'yes')
    || (cycleCriteria && (answers.averageCycleLengthDays != null && (answers.averageCycleLengthDays < cycleCriteria.short || answers.averageCycleLengthDays > cycleCriteria.long)
      || answers.yearsSinceMenarche === 'over-3' && answers.periodsPerYear != null && answers.periodsPerYear < 8));
  const trackedCycleFeature = Boolean(cycleCriteria && outOfRangeIntervals > 0);

  if (selfReportedCycleFeature || trackedCycleFeature) {
    const sources = [];
    if (selfReportedCycleFeature) sources.push('your questionnaire answers');
    if (trackedCycleFeature) sources.push('your recorded cycle dates');
    findings.push({
      key: 'cycle-pattern',
      title: 'Menstrual pattern to discuss',
      detail: `Irregular or infrequent periods were reported or appear in ${sources.join(' and ')}. Cycle patterns can have many causes; this observation is not a diagnosis.`,
      source: sources.join(' + '),
    });
  }

  if (answers.excessFacialHair === 'yes') {
    findings.push({
      key: 'facial-hair',
      title: 'Unwanted facial hair reported',
      detail: 'Unwanted coarse facial hair is a symptom clinicians may assess as a sign of androgen excess. A clinician can consider your history and other possible causes.',
      source: 'your questionnaire answers',
    });
  }
  if (answers.acneSeverity === 'moderate' || answers.acneSeverity === 'severe') {
    findings.push({
      key: 'acne',
      title: 'Persistent or more noticeable acne reported',
      detail: 'Acne can have many causes and, on its own, is a relatively weak indicator of androgen excess. A clinician can assess it with your other symptoms.',
      source: 'your questionnaire answers',
    });
  }
  if (answers.scalpHairThinning === 'yes') {
    findings.push({
      key: 'scalp-hair',
      title: 'Scalp hair thinning reported',
      detail: 'Scalp hair thinning can have many causes and, on its own, is a relatively weak indicator of androgen excess. Consider discussing persistent or changing hair loss with a clinician.',
      source: 'your questionnaire answers',
    });
  }
  if (answers.familyHistory === 'yes') {
    findings.push({
      key: 'family-history',
      title: 'Family history noted',
      detail: 'You reported a family history of PCOS/PCOD. This is useful context for a healthcare professional, but does not establish a diagnosis.',
      source: 'your questionnaire answers',
    });
  }
  if (dataContext.symptoms.acneDays || dataContext.symptoms.scalpHairThinningDays) {
    findings.push({
      key: 'tracked-symptoms',
      title: 'Related symptoms in your log',
      detail: `In the last year, your symptom tracker includes acne on ${dataContext.symptoms.acneDays} logged day(s) and scalp hair thinning on ${dataContext.symptoms.scalpHairThinningDays} logged day(s). Logs reflect only what you chose to record.`,
      source: 'your symptom history from the last 12 months',
    });
  }

  if (answers.existingDiagnosis === 'yes') {
    findings.push({
      key: 'existing-diagnosis',
      title: 'Previously diagnosed PCOS/PCOD',
      detail: 'You reported a previous diagnosis. This questionnaire does not reassess or confirm it; follow-up should be guided by your healthcare professional.',
      source: 'your questionnaire answers',
    });
  }

  const coreAnswersKnown = answers.menstrualPattern !== 'not-sure'
    && answers.excessFacialHair !== 'unsure'
    && answers.acneSeverity !== 'unsure'
    && answers.scalpHairThinning !== 'unsure';
  const cycleContextLimited = dataContext.cycle.observedIntervals < 2;
  const adolescentContext = answers.ageYears < 18 || answers.yearsSinceMenarche === 'under-1' || answers.yearsSinceMenarche === '1-to-3';
  const informationSufficient = coreAnswersKnown;
  const followUpRecommended = answers.existingDiagnosis === 'yes'
    || selfReportedCycleFeature
    || trackedCycleFeature
    || answers.excessFacialHair === 'yes'
    || answers.acneSeverity === 'moderate'
    || answers.acneSeverity === 'severe'
    || answers.scalpHairThinning === 'yes';

  let summary;
  if (!informationSufficient) {
    summary = 'There is not enough information to summarize the key features. You can review the questions with a healthcare professional.';
  } else if (adolescentContext) {
    summary = 'Age and time since first period can change how menstrual patterns are interpreted. This tool does not apply adult cycle criteria; please discuss concerns with a healthcare professional.';
  } else if (followUpRecommended) {
    summary = 'Some of your reported features are among the things a healthcare professional may evaluate for PCOS/PCOD. This is not a risk category or diagnosis.';
  } else {
    summary = 'You did not report the main features highlighted in this questionnaire. This cannot rule out PCOS/PCOD or other health concerns.';
  }

  const limitations = [
    'This is an educational summary of self-reported answers and your own tracker entries. It is not a validated prediction model and does not diagnose or rule out PCOS/PCOD.',
    'No validated machine-learning model is integrated, so no model prediction, probability, or performance metric is shown. The visible findings are transparent summaries of your answers and records.',
    'Clinical assessment may include a detailed history, examination, laboratory testing and, when appropriate, imaging. Other causes of symptoms need to be considered by a clinician.',
    'Clinical diagnosis considers combinations of ovulatory or cycle dysfunction, clinical or laboratory signs of androgen excess, and ovarian morphology or AMH when appropriate. This questionnaire cannot evaluate the full clinical criteria or exclude other causes.',
  ];
  if (answers.hormonalContraception === 'yes') limitations.push('Hormonal contraception can affect menstrual patterns and hormone test interpretation; tell your clinician what you take. Do not stop medication based on this tool.');
  if (adolescentContext) limitations.push('Age and time since the first period affect how cycle patterns are interpreted. This tool provides observations only and does not assess adolescent or early post-menarche diagnostic criteria.');
  if (cycleContextLimited) limitations.push('Your cycle history has fewer than two recorded intervals in the last year. Tracked cycle patterns are therefore limited; missing logs do not mean cycles were regular.');
  if (!dataContext.symptoms.logsInLastYear) limitations.push('No symptom logs were available from the last 12 months. This is missing tracking data, not evidence that symptoms were absent.');

  return { findings, followUpRecommended, informationSufficient, summary, limitations, guideline };
}

export function createAssessmentSnapshot(answers, cycles, symptomLogs, now = new Date()) {
  const dataContext = buildHealthDataContext(cycles, symptomLogs, now);
  const interpretation = buildAssessmentInterpretation(answers, dataContext);
  return { answers, dataContext, findings: interpretation.findings, followUpRecommended: interpretation.followUpRecommended, informationSufficient: interpretation.informationSufficient, interpretationVersion: 'education-rules-v1', interpretation };
}

export function presentAssessment(assessment) {
  const plain = typeof assessment.toObject === 'function' ? assessment.toObject() : assessment;
  const interpretation = buildAssessmentInterpretation(plain.answers, structuredClone(plain.dataContext));
  return {
    id: assessment.id ?? assessment._id.toString(),
    answers: plain.answers,
    dataContext: plain.dataContext,
    findings: plain.findings,
    followUpRecommended: plain.followUpRecommended,
    informationSufficient: plain.informationSufficient,
    summary: interpretation.summary,
    limitations: interpretation.limitations,
    guideline: interpretation.guideline,
    interpretationVersion: plain.interpretationVersion,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
}
