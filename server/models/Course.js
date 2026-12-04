const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema({
  code: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  department: {
    type: String,
    default: 'Computer Science',
    trim: true
  },
  semester: {
    type: Number,
    required: true,
    min: 1,
    max: 12
  },
  credits: {
    type: Number,
    default: 4,
    min: 1,
    max: 10
  },
  type: {
    type: String,
    enum: ['Core', 'Elective', 'Lab', 'Project'],
    default: 'Core'
  },
  weeklyLectures: {
    type: Number,
    default: 4,
    min: 1,
    max: 15
  },
  assignedTeacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  sections: {
    type: [String],
    default: []
  },
  maxSeats: {
    type: Number,
    default: 60
  },
  description: {
    type: String,
    default: '',
    trim: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

courseSchema.index({ semester: 1, department: 1 });

module.exports = mongoose.model('Course', courseSchema);
