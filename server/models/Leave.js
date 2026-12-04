const mongoose = require('mongoose');

const leaveSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  applicantRole: {
    type: String,
    enum: ['student', 'teacher'],
    default: 'student'
  },
  class: {
    type: String,
    default: '',
    trim: true
  },
  leaveType: {
    type: String,
    enum: ['Medical', 'Personal', 'Academic/OD', 'Family', 'Casual', 'Other'],
    default: 'Personal'
  },
  startDate: {
    type: Date,
    required: true
  },
  endDate: {
    type: Date,
    required: true
  },
  totalDays: {
    type: Number,
    default: 1
  },
  reason: {
    type: String,
    required: true,
    trim: true
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  reviewRemarks: {
    type: String,
    default: '',
    trim: true
  },
  reviewedAt: {
    type: Date,
    default: null
  },
  attendanceSynced: {
    type: Boolean,
    default: false
  },
  syncedCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

leaveSchema.index({ student: 1, status: 1 });
leaveSchema.index({ class: 1, status: 1 });
leaveSchema.index({ applicantRole: 1, status: 1 });

module.exports = mongoose.model('Leave', leaveSchema);
