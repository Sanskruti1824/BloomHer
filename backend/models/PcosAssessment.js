import mongoose from 'mongoose';

const answersSchema = new mongoose.Schema({
  ageYears: { type: Number, required: true, min: 15, max: 55 },
  yearsSinceMenarche: { type: String, required: true, enum: ['under-1', '1-to-3', 'over-3', 'unsure'] },
  menstrualPattern: { type: String, required: true, enum: ['regular', 'irregular', 'no-periods', 'not-sure', 'hormonal-contraception'] },
  averageCycleLengthDays: { type: Number, min: 10, max: 120, default: null },
  periodsPerYear: { type: Number, min: 0, max: 20, default: null },
  missedPeriodOver90Days: { type: String, required: true, enum: ['yes', 'no', 'unsure'] },
  excessFacialHair: { type: String, required: true, enum: ['yes', 'no', 'unsure'] },
  acneSeverity: { type: String, required: true, enum: ['none', 'mild', 'moderate', 'severe', 'unsure'] },
  scalpHairThinning: { type: String, required: true, enum: ['yes', 'no', 'unsure'] },
  familyHistory: { type: String, required: true, enum: ['yes', 'no', 'unsure'] },
  existingDiagnosis: { type: String, required: true, enum: ['yes', 'no', 'unsure'] },
  hormonalContraception: { type: String, required: true, enum: ['yes', 'no', 'unsure'] },
  activityPattern: { type: String, required: true, enum: ['most-days', 'some-days', 'rarely', 'prefer-not-to-say'] },
  sleepPattern: { type: String, required: true, enum: ['restful', 'variable', 'often-poor', 'prefer-not-to-say'] },
}, { _id: false });

const cycleContextSchema = new mongoose.Schema({
  recordsInLastYear: { type: Number, default: 0 },
  observedIntervals: { type: Number, default: 0 },
  outOfRangeIntervals: { type: Number, default: 0 },
  intervalDays: { type: [Number], default: [] },
}, { _id: false });

const symptomContextSchema = new mongoose.Schema({
  logsInLastYear: { type: Number, default: 0 },
  acneDays: { type: Number, default: 0 },
  scalpHairThinningDays: { type: Number, default: 0 },
}, { _id: false });

const findingSchema = new mongoose.Schema({
  key: { type: String, required: true },
  title: { type: String, required: true },
  detail: { type: String, required: true },
  source: { type: String, required: true },
}, { _id: false });

const assessmentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  consentGivenAt: { type: Date, required: true },
  consentVersion: { type: String, required: true, default: 'assessment-consent-v1' },
  answers: { type: answersSchema, required: true },
  dataContext: {
    cycle: { type: cycleContextSchema, required: true },
    symptoms: { type: symptomContextSchema, required: true },
  },
  findings: { type: [findingSchema], default: [] },
  followUpRecommended: { type: Boolean, required: true },
  informationSufficient: { type: Boolean, required: true },
  interpretationVersion: { type: String, required: true, default: 'education-rules-v1' },
}, { timestamps: true, versionKey: false });

assessmentSchema.index({ user: 1, createdAt: -1 });
export const PcosAssessment = mongoose.model('PcosAssessment', assessmentSchema);
