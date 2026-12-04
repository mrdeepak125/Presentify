const mongoose = require('mongoose');

const salaryPaymentSchema = new mongoose.Schema({
  receiptNo: {
    type: String,
    required: true
  },
  amount: {
    type: Number,
    required: true,
    min: 1
  },
  method: {
    type: String,
    enum: ['Bank Transfer', 'UPI', 'NEFT/IMPS', 'Cheque', 'Cash'],
    default: 'Bank Transfer'
  },
  transactionRef: {
    type: String,
    default: ''
  },
  paidAt: {
    type: Date,
    default: Date.now
  },
  note: {
    type: String,
    default: ''
  },
  paidBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
});

const teacherSalarySchema = new mongoose.Schema({
  teacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  month: {
    type: String,
    required: true,
    trim: true // e.g., '2026-12'
  },
  baseSalary: {
    type: Number,
    required: true,
    min: 0
  },
  allowances: {
    type: Number,
    default: 0,
    min: 0
  },
  bonus: {
    type: Number,
    default: 0,
    min: 0
  },
  deductions: {
    type: Number,
    default: 0,
    min: 0
  },
  netSalary: {
    type: Number,
    required: true,
    min: 0
  },
  paidAmount: {
    type: Number,
    default: 0,
    min: 0
  },
  pendingAmount: {
    type: Number,
    required: true,
    min: 0
  },
  status: {
    type: String,
    enum: ['pending', 'partial', 'paid'],
    default: 'pending'
  },
  payments: [salaryPaymentSchema],
  notes: {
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

teacherSalarySchema.index({ teacher: 1, month: 1 }, { unique: true });
teacherSalarySchema.index({ month: -1, status: 1 });

module.exports = mongoose.model('TeacherSalary', teacherSalarySchema);
