import mongoose from 'mongoose';

const cycleSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  periodStartDate: {
    type: Date,
    required: [true, 'Period start date is required.'],
  },
  periodEndDate: {
    type: Date,
    required: [true, 'Period end date is required.'],
    validate: {
      validator(value) {
        return !this.periodStartDate || value.getTime() >= this.periodStartDate.getTime();
      },
      message: 'Period end date cannot be earlier than the start date.',
    },
  },
}, {
  timestamps: true,
  versionKey: false,
});

cycleSchema.index({ user: 1, periodStartDate: 1 });

export const Cycle = mongoose.model('Cycle', cycleSchema);
