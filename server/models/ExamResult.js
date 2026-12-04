const mongoose = require('mongoose');

const subjectMarkSchema = new mongoose.Schema({
  subjectName: {
    type: String,
    required: true,
    trim: true
  },
  obtainedMarks: {
    type: Number,
    required: true,
    min: 0
  },
  maxMarks: {
    type: Number,
    required: true,
    default: 100
  },
  passingMarks: {
    type: Number,
    default: 40
  },
  percentage: {
    type: Number,
    default: 0
  },
  grade: {
    type: String,
    default: 'F'
  },
  status: {
    type: String,
    enum: ['Pass', 'Fail'],
    default: 'Pass'
  },
  remarks: {
    type: String,
    default: ''
  }
});

const examResultSchema = new mongoose.Schema({
  exam: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Exam',
    required: true
  },
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  class: {
    type: String,
    required: true,
    trim: true
  },
  marks: [subjectMarkSchema],
  totalObtained: {
    type: Number,
    default: 0
  },
  totalMax: {
    type: Number,
    default: 0
  },
  percentage: {
    type: Number,
    default: 0
  },
  grade: {
    type: String,
    default: 'F'
  },
  sgpa: {
    type: Number,
    default: 0
  },
  resultStatus: {
    type: String,
    enum: ['Pass', 'Fail'],
    default: 'Pass'
  },
  remarks: {
    type: String,
    default: ''
  },
  enteredBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

examResultSchema.index({ exam: 1, student: 1 }, { unique: true });

module.exports = mongoose.model('ExamResult', examResultSchema);
