const mongoose = require('mongoose');

const paymentTxSchema = new mongoose.Schema({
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
    enum: ['UPI', 'Card', 'NetBanking', 'Cash', 'Bank Transfer', 'Online Portal'],
    default: 'UPI'
  },
  transactionRef: {
    type: String,
    default: ''
  },
  paidAt: {
    type: Date,
    default: Date.now
  },
  recordedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  note: {
    type: String,
    default: ''
  }
});

const feeRecordSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  feeStructure: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'FeeStructure',
    required: true
  },
  class: {
    type: String,
    default: '',
    trim: true
  },
  semester: {
    type: Number,
    default: 1
  },
  baseAmount: {
    type: Number,
    default: null
  },
  discount: {
    type: Number,
    default: 0,
    min: 0
  },
  discountReason: {
    type: String,
    default: '',
    trim: true
  },
  fineAmount: {
    type: Number,
    default: 0,
    min: 0
  },
  totalAmount: {
    type: Number,
    required: true
  },
  paidAmount: {
    type: Number,
    default: 0
  },
  pendingAmount: {
    type: Number,
    required: true
  },
  dueDate: {
    type: Date,
    required: true
  },
  status: {
    type: String,
    enum: ['paid', 'partial', 'pending', 'overdue'],
    default: 'pending'
  },
  payments: [paymentTxSchema]
}, {
  timestamps: true
});

feeRecordSchema.index({ student: 1, feeStructure: 1 }, { unique: true });
feeRecordSchema.index({ status: 1 });

module.exports = mongoose.model('FeeRecord', feeRecordSchema);
