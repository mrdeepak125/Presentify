const mongoose = require('mongoose');

const periodSchema = new mongoose.Schema({
  periodNumber: {
    type: Number,
    default: 1
  },
  startTime: {
    type: String,
    required: true
  },
  endTime: {
    type: String,
    required: true
  },
  subject: {
    type: String,
    required: true,
    trim: true
  },
  room: {
    type: String,
    default: 'Room 101',
    trim: true
  },
  teacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
});

const daySchema = new mongoose.Schema({
  day: {
    type: String,
    enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    required: true
  },
  periods: [periodSchema]
});

const timetableSchema = new mongoose.Schema({
  class: {
    type: String,
    required: true,
    trim: true
  },
  semester: {
    type: Number,
    default: null
  },
  section: {
    type: String,
    default: '',
    trim: true
  },
  days: [daySchema],
  effectiveFrom: {
    type: Date,
    required: true
  },
  effectiveTo: {
    type: Date,
    required: true
  },
  generatedByAI: {
    type: Boolean,
    default: false
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

timetableSchema.index({ class: 1, effectiveFrom: 1, effectiveTo: 1 });

module.exports = mongoose.model('Timetable', timetableSchema);
