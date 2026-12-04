const mongoose = require('mongoose');

const feeStructureSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  semester: {
    type: Number,
    required: true
  },
  class: {
    type: String,
    required: true,
    trim: true
  },
  academicYear: {
    type: String,
    default: '2026-27'
  },
  tuitionFee: {
    type: Number,
    default: 0,
    min: 0
  },
  labFee: {
    type: Number,
    default: 0,
    min: 0
  },
  libraryFee: {
    type: Number,
    default: 0,
    min: 0
  },
  examFee: {
    type: Number,
    default: 0,
    min: 0
  },
  miscFee: {
    type: Number,
    default: 0,
    min: 0
  },
  totalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  dueDate: {
    type: Date,
    required: true
  },
  description: {
    type: String,
    default: '',
    trim: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

feeStructureSchema.index({ class: 1, semester: 1 });

module.exports = mongoose.model('FeeStructure', feeStructureSchema);
