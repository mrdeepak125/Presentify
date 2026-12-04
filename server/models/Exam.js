const mongoose = require('mongoose');

const examSubjectSchema = new mongoose.Schema({
  subjectName: {
    type: String,
    required: true,
    trim: true
  },
  subjectCode: {
    type: String,
    default: '',
    trim: true
  },
  maxMarks: {
    type: Number,
    required: true,
    default: 100
  },
  passingMarks: {
    type: Number,
    required: true,
    default: 40
  },
  examDate: {
    type: Date,
    default: null
  }
});

const examSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  examType: {
    type: String,
    enum: ['Midterm', 'Final', 'Internal', 'Quiz', 'Practical'],
    default: 'Midterm'
  },
  class: {
    type: String,
    required: true,
    trim: true
  },
  semester: {
    type: Number,
    default: 1
  },
  department: {
    type: String,
    default: 'Computer Science',
    trim: true
  },
  academicYear: {
    type: String,
    default: '2026-27'
  },
  startDate: {
    type: Date,
    required: true
  },
  endDate: {
    type: Date,
    required: true
  },
  status: {
    type: String,
    enum: ['scheduled', 'ongoing', 'published'],
    default: 'scheduled'
  },
  subjects: [examSubjectSchema],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

examSchema.index({ class: 1, status: 1 });

module.exports = mongoose.model('Exam', examSchema);
