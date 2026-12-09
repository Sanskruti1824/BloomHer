import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 60,
  },
  displayName: { type: String, trim: true, maxlength: 60, default: '' },
  dateOfBirth: { type: Date, default: null },
  healthGoal: { type: String, enum: ['cycle-awareness', 'symptom-understanding', 'care-preparation', 'general-wellness'], default: 'general-wellness' },
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
    unique: true,
    maxlength: 254,
  },
  passwordHash: {
    type: String,
    required: true,
    select: false,
  },
  tokenVersion: {
    type: Number,
    default: 0,
    select: false,
  },
  deletionInProgress: { type: Boolean, default: false, select: false },
  privacyConsentAt: {
    type: Date,
    required: true,
    select: false,
  },
}, {
  timestamps: true,
  versionKey: false,
});

userSchema.methods.comparePassword = function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

export const User = mongoose.model('User', userSchema);
