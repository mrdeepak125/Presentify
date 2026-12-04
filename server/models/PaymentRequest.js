const mongoose = require('mongoose');

const paymentRequestSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  feeRecord: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'FeeRecord',
    default: null
  },
  feeStructure: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'FeeStructure',
    default: null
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
  paymentType: {
    type: String,
    enum: ['regular', 'advance'],
    default: 'regular'
  },
  title: {
    type: String,
    default: 'Semester Fee Payment',
    trim: true
  },
  orderRef: {
    type: String,
    default: '',
    trim: true
  },
  requestedAmount: {
    type: Number,
    default: 0
  },
  amount: {
    type: Number,
    required: true,
    min: 1
  },
  amountPaise: {
    type: Number,
    default: 0
  },
  upiId: {
    type: String,
    default: '9602234812@fam',
    trim: true
  },
  utr: {
    type: String,
    default: '',
    trim: true
  },
  expectedPayerUpi: {
    type: String,
    default: '',
    trim: true,
    lowercase: true
  },
  payerEmail: {
    type: String,
    default: '',
    trim: true,
    lowercase: true
  },
  payerUpi: {
    type: String,
    default: '',
    trim: true
  },
  screenshotUrl: {
    type: String,
    default: ''
  },
  note: {
    type: String,
    default: '',
    trim: true
  },
  status: {
    type: String,
    enum: ['awaiting_payment', 'pending_verification', 'approved', 'rejected', 'expired', 'cancelled'],
    default: 'pending_verification'
  },
  expiresAt: {
    type: Date,
    default: null
  },
  verificationSource: {
    type: String,
    default: ''
  },
  matchedObservation: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PaymentObservation',
    default: null
  },
  approvalToken: {
    type: String,
    required: true
  },
  receiptNo: {
    type: String,
    default: ''
  },
  emailNotified: {
    type: Boolean,
    default: false
  },
  reviewRemarks: {
    type: String,
    default: ''
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  reviewedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

paymentRequestSchema.index({ student: 1, status: 1 });
paymentRequestSchema.index({ status: 1, createdAt: -1 });
paymentRequestSchema.index({ approvalToken: 1 });
paymentRequestSchema.index({ orderRef: 1 });
paymentRequestSchema.index({ amountPaise: 1, status: 1 });
paymentRequestSchema.index(
  { amountPaise: 1 },
  {
    name: 'uniq_active_amount_paise',
    unique: true,
    partialFilterExpression: { status: 'awaiting_payment', amountPaise: { $gt: 0 } },
  }
);

module.exports = mongoose.model('PaymentRequest', paymentRequestSchema);
