const mongoose = require('mongoose');

const paymentObservationSchema = new mongoose.Schema({
  source: {
    type: String,
    enum: ['GMAIL_IMAP', 'OBSERVER_WEBHOOK', 'BANK_SMS'],
    default: 'GMAIL_IMAP',
  },
  fingerprint: {
    type: String,
    required: true,
    unique: true,
  },
  gmailUid: {
    type: Number,
    default: null,
  },
  utr: {
    type: String,
    default: '',
    trim: true,
  },
  amount: {
    type: Number,
    required: true,
    min: 0.01,
  },
  amountPaise: {
    type: Number,
    required: true,
    min: 1,
  },
  sender: {
    type: String,
    default: '',
    trim: true,
  },
  subject: {
    type: String,
    default: '',
    trim: true,
  },
  senderVpa: {
    type: String,
    default: '',
    trim: true,
  },
  payeeVpa: {
    type: String,
    default: '',
    trim: true,
  },
  orderRef: {
    type: String,
    default: '',
    trim: true,
  },
  rawSnippet: {
    type: String,
    default: '',
  },
  observedAt: {
    type: Date,
    default: Date.now,
  },
  attributionStatus: {
    type: String,
    enum: ['UNATTRIBUTED', 'ATTRIBUTED', 'DUPLICATE_IGNORED', 'AMBIGUOUS', 'EXPIRED'],
    default: 'UNATTRIBUTED',
  },
  attributedPaymentRequest: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PaymentRequest',
    default: null,
  },
}, {
  timestamps: true,
});

paymentObservationSchema.index({ utr: 1 });
paymentObservationSchema.index(
  { utr: 1 },
  {
    name: 'uniq_attributed_utr',
    unique: true,
    partialFilterExpression: {
      attributionStatus: 'ATTRIBUTED',
      utr: { $gt: '' },
    },
  }
);
paymentObservationSchema.index({ amountPaise: 1, attributionStatus: 1 });
paymentObservationSchema.index({ observedAt: -1 });

module.exports = mongoose.model('PaymentObservation', paymentObservationSchema);
