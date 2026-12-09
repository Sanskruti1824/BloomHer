import mongoose from 'mongoose';
import { Cycle } from '../models/Cycle.js';
import { PcosAssessment } from '../models/PcosAssessment.js';
import { SymptomLog } from '../models/SymptomLog.js';
import { createAssessmentSnapshot, presentAssessment } from '../services/pcosAssessment.js';

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
function validId(id) { return OBJECT_ID_PATTERN.test(id) && mongoose.isValidObjectId(id); }
function notFound(res) { return res.status(404).json({ success: false, error: { message: 'Assessment not found.' } }); }

export async function createAssessment(req, res) {
  const userId = req.user._id;
  const cutoff = new Date();
  cutoff.setUTCHours(0, 0, 0, 0);
  cutoff.setUTCDate(cutoff.getUTCDate() - 366);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const [cycles, symptomLogs] = await Promise.all([
    Cycle.find({ user: userId, periodStartDate: { $gte: cutoff, $lte: today } }).select('periodStartDate periodEndDate').lean(),
    SymptomLog.find({ user: userId, date: { $gte: cutoff, $lte: today } }).select('date symptoms').lean(),
  ]);
  const snapshot = createAssessmentSnapshot(req.body, cycles, symptomLogs);
  const assessment = await PcosAssessment.create({
    user: userId,
    consentGivenAt: new Date(),
    answers: snapshot.answers,
    dataContext: snapshot.dataContext,
    findings: snapshot.findings,
    followUpRecommended: snapshot.followUpRecommended,
    informationSufficient: snapshot.informationSufficient,
    interpretationVersion: snapshot.interpretationVersion,
  });
  return res.status(201).json({ success: true, data: { assessment: { ...presentAssessment(assessment), summary: snapshot.interpretation.summary, limitations: snapshot.interpretation.limitations, guideline: snapshot.interpretation.guideline } } });
}

export async function listAssessments(req, res) {
  const assessments = await PcosAssessment.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
  return res.status(200).json({ success: true, data: { assessments: assessments.map(presentAssessment) } });
}

export async function getAssessment(req, res) {
  if (!validId(req.params.id)) return res.status(400).json({ success: false, error: { message: 'Assessment ID is invalid.' } });
  const assessment = await PcosAssessment.findOne({ _id: req.params.id, user: req.user._id });
  if (!assessment) return notFound(res);
  return res.status(200).json({ success: true, data: { assessment: presentAssessment(assessment) } });
}

export async function deleteAssessment(req, res) {
  if (!validId(req.params.id)) return res.status(400).json({ success: false, error: { message: 'Assessment ID is invalid.' } });
  const assessment = await PcosAssessment.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!assessment) return notFound(res);
  return res.status(200).json({ success: true, data: { id: assessment.id, message: 'Assessment deleted.' } });
}
