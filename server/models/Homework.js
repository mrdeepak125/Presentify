const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: ['submitted', 'graded'],
    default: 'submitted'
  },
  notes: {
    type: String,
    default: '',
    trim: true
  },
  driveLink: {
    type: String,
    default: '',
    trim: true
  },
  fileUrl: {
    type: String,
    default: ''
  },
  fileName: {
    type: String,
    default: ''
  },
  fileType: {
    type: String,
    default: ''
  },
  submittedAt: {
    type: Date,
    default: Date.now
  },
  score: {
    type: Number,
    default: null
  },
  feedback: {
    type: String,
    default: ''
  }
});

const homeworkSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true,
    trim: true
  },
  subject: {
    type: String,
    default: 'General',
    trim: true
  },
  dueDate: {
    type: Date,
    required: true
  },
  class: {
    type: String,
    required: true,
    trim: true
  },
  assignedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  submissions: [submissionSchema]
}, {
  timestamps: true
});

homeworkSchema.index({ class: 1, dueDate: 1 });

module.exports = mongoose.model('Homework', homeworkSchema);
