import mongoose from 'mongoose';
import { SYMPTOM_NAMES, SYMPTOM_SEVERITIES } from '../utils/symptomOptions.js';

const symptomEntrySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    enum: SYMPTOM_NAMES,
  },
  severity: {
    type: String,
    required: true,
    enum: SYMPTOM_SEVERITIES,
  },
}, { _id: false });

const symptomLogSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  date: {
    type: Date,
    required: true,
  },
  symptoms: {
    type: [symptomEntrySchema],
    required: true,
    validate: [
      { validator: (items) => Array.isArray(items) && items.length > 0, message: 'Select at least one symptom.' },
      { validator: (items) => items.length <= SYMPTOM_NAMES.length, message: 'Too many symptoms were selected.' },
      { validator: (items) => new Set(items.map((item) => item.name)).size === items.length, message: 'Each symptom can only be recorded once per day.' },
    ],
  },
  notes: {
    type: String,
    trim: true,
    maxlength: 1000,
    default: '',
  },
  cycle: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Cycle',
    default: null,
  },
}, {
  timestamps: true,
  versionKey: false,
});

symptomLogSchema.index({ user: 1, date: 1 }, { unique: true });
symptomLogSchema.index({ user: 1, date: -1 });

export const SymptomLog = mongoose.model('SymptomLog', symptomLogSchema);
