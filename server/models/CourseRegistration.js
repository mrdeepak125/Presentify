const mongoose = require('mongoose');

const courseRegistrationSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  semester: {
    type: Number,
    required: true
  },
  class: {
    type: String,
    default: '',
    trim: true
  },
  academicYear: {
    type: String,
    default: '2026-27'
  },
  courses: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course'
  }],
  totalCredits: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['registered', 'approved', 'locked'],
    default: 'registered'
  }
}, {
  timestamps: true
});

courseRegistrationSchema.index({ student: 1, semester: 1 }, { unique: true });

module.exports = mongoose.model('CourseRegistration', courseRegistrationSchema);
