const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  subject: {
    type: String,
    required: [true, 'Subject is required'],
    trim: true
  },
  class: {
    type: String,
    trim: true,
    default: ''
  },
  periodNumber: {
    type: Number,
    default: null
  },
  startTime: {
    type: String,
    default: ''
  },
  endTime: {
    type: String,
    default: ''
  },
  status: {
    type: String,
    enum: ['present', 'absent', 'leave'],
    required: true
  },
  source: {
    type: String,
    enum: ['manual', 'leave_sync'],
    default: 'manual'
  },
  markedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

attendanceSchema.index({ student: 1, date: 1, subject: 1, periodNumber: 1 }, { unique: true });
attendanceSchema.index({ class: 1, date: -1 });
attendanceSchema.index({ subject: 1, periodNumber: 1 });

module.exports = mongoose.model('Attendance', attendanceSchema);
