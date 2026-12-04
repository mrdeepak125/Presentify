const express = require('express');
const crypto = require('crypto');
const FeeStructure = require('../models/FeeStructure');
const FeeRecord = require('../models/FeeRecord');
const PaymentRequest = require('../models/PaymentRequest');
const PaymentObservation = require('../models/PaymentObservation');
const User = require('../models/User');
const auth = require('../middleware/auth');
const {
  buildClassRegex,
  syncFeeRecordsForStudent,
  syncMissingFeeRecords
} = require('../utils/feeSync');
const {
  MERCHANT_UPI_ID,
  generateReceiptNo,
  generateOrderRef,
  saveScreenshotLocal,
  dispatchAdminUpiVerificationEmail,
  dispatchPayerRequestEmail,
  dispatchStudentReceiptEmail,
  approveAndApplyPaymentRequest
} = require('../services/feeApproval');
const {
  parsePaymentEmail,
  recordAndReconcileObservation,
  tryMatchManualClaimWithObservations,
  testAndSaveObserverCredentials,
  syncGmailInboxOnce,
  getObserverStatus
} = require('../services/youpiEmailObserver');

const router = express.Router();

let lastGlobalSyncAt = 0;

const resolveBaseClientUrl = (req, clientOrigin = '') => {
  const explicitOrigin = String(clientOrigin || '').trim();
  if (/^https?:\/\//i.test(explicitOrigin)) {
    return explicitOrigin.replace(/\/+$/, '');
  }
  const reqOrigin = String(req.get('origin') || '').trim();
  if (/^https?:\/\//i.test(reqOrigin)) {
    return reqOrigin.replace(/\/+$/, '');
  }
  const forwardedProto = String(req.get('x-forwarded-proto') || '').split(',')[0].trim();
  const proto = forwardedProto || (process.env.VERCEL ? 'https' : req.protocol || 'http');
  const host = String(req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  return `${proto}://${host}`.replace(/\/+$/, '');
};

const buildUpiIntentUrl = (amount, title, orderRef) =>
  `upi://pay?pa=${MERCHANT_UPI_ID}&pn=${encodeURIComponent('Presentify Campus')}&am=${Number(amount).toFixed(2)}&cu=INR&tr=${encodeURIComponent(orderRef)}&tn=${encodeURIComponent(`${title || 'Campus Fee'} (${orderRef})`)}`;

const PUBLIC_GATEWAY_LABEL = 'Presentify Official UPI';

const sanitizePaymentRequest = (pr, { includeIntent = false } = {}) => {
  if (!pr) return null;
  const obj = typeof pr.toObject === 'function' ? pr.toObject() : { ...pr };
  return {
    ...obj,
    upiId: PUBLIC_GATEWAY_LABEL,
    ...(includeIntent && obj.orderRef
      ? { upiIntentUrl: buildUpiIntentUrl(obj.amount, obj.title, obj.orderRef) }
      : {}),
  };
};

// Prevent concurrent students paying identical amounts from colliding in Gmail inbox matching.
// Always assigns a distinct non-zero paise verification tag (+₹0.01 to +₹1.99, never .00)
// backed by a MongoDB partial unique index so two live sessions NEVER share the same amountPaise.
const allocateUniquePayableAmount = async (requestedAmount) => {
  const basePaise = Math.round(Number(requestedAmount) * 100);
  const now = new Date();
  await PaymentRequest.updateMany(
    { status: 'awaiting_payment', expiresAt: { $ne: null, $lt: now } },
    { $set: { status: 'expired' } }
  );

  const activeWithSameRange = await PaymentRequest.find({
    status: 'awaiting_payment',
    amountPaise: { $gte: basePaise + 1, $lte: basePaise + 199 },
  })
    .select('amountPaise')
    .lean();

  const usedSet = new Set(activeWithSameRange.map((r) => r.amountPaise));
  const offsets = Array.from({ length: 99 }, (_, i) => i + 1);
  for (let i = offsets.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [offsets[i], offsets[j]] = [offsets[j], offsets[i]];
  }
  for (let i = 100; i <= 199; i += 1) {
    offsets.push(i);
  }

  for (const offset of offsets) {
    const candidate = basePaise + offset;
    if (!usedSet.has(candidate)) {
      return {
        payableAmount: Number((candidate / 100).toFixed(2)),
        amountPaise: candidate,
        adjusted: true,
      };
    }
  }
  const fallback = basePaise + Math.floor(Math.random() * 99) + 1;
  return { payableAmount: Number((fallback / 100).toFixed(2)), amountPaise: fallback, adjusted: true };
};

const roundMoney = (val) => Math.round((Number(val) || 0) * 100) / 100;

const formatFeeRecordsWithSummary = (records) => {
  const now = new Date();
  const enriched = records.map((r) => {
    const obj = typeof r.toObject === 'function' ? r.toObject() : { ...r };
    obj.totalAmount = roundMoney(obj.totalAmount);
    obj.paidAmount = roundMoney(obj.paidAmount);
    obj.pendingAmount = roundMoney(obj.pendingAmount);
    if (obj.pendingAmount > 0 && new Date(obj.dueDate) < now && obj.status !== 'paid') {
      obj.status = 'overdue';
    }
    return obj;
  });

  const totalBilled = roundMoney(enriched.reduce((sum, r) => sum + (r.totalAmount || 0), 0));
  const totalCollected = roundMoney(enriched.reduce((sum, r) => sum + (r.paidAmount || 0), 0));
  const totalPending = roundMoney(enriched.reduce((sum, r) => sum + (r.pendingAmount || 0), 0));

  return {
    records: enriched,
    summary: {
      totalRecords: enriched.length,
      totalBilled,
      totalCollected,
      totalPaid: totalCollected,
      totalPending,
      collectionRate: totalBilled > 0 ? Number(((totalCollected / totalBilled) * 100).toFixed(1)) : 0,
      paidCount: enriched.filter((r) => r.status === 'paid').length,
      partialCount: enriched.filter((r) => r.status === 'partial').length,
      overdueCount: enriched.filter((r) => r.status === 'overdue').length,
    },
  };
};

// Role-aware fee overview
router.get('/', auth, async (req, res) => {
  try {
    if (req.userRole === 'student') {
      await syncFeeRecordsForStudent(req.user);
    } else if (req.userRole === 'admin' && Date.now() - lastGlobalSyncAt > 60000) {
      await syncMissingFeeRecords();
      lastGlobalSyncAt = Date.now();
    }

    const query = req.userRole === 'student' ? { student: req.userId } : {};
    const records = await FeeRecord.find(query)
      .populate('student', 'name email class department semester profile.uniqueId profile.mobileNo')
      .populate('feeStructure', 'title semester tuitionFee labFee libraryFee examFee miscFee academicYear description')
      .sort({ semester: 1, dueDate: 1 })
      .lean();

    res.json({ ...formatFeeRecordsWithSummary(records), upiId: PUBLIC_GATEWAY_LABEL });
  } catch (error) {
    console.error('Error fetching fee overview:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get fee structures (excluding per-student Advance deposits)
router.get('/structures', auth, async (req, res) => {
  try {
    const { class: className, semester } = req.query;
    const query = { class: { $not: /^Advance-/i } };
    if (className) query.class = buildClassRegex(className);
    if (semester) query.semester = Number(semester);

    const structures = await FeeStructure.find(query)
      .populate('createdBy', 'name')
      .sort({ semester: 1, createdAt: -1 })
      .lean();

    res.json(structures);
  } catch (error) {
    console.error('Error fetching fee structures:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Create semester fee structure & auto-assign ledgers to matching students
router.post('/structures', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const {
      title,
      semester,
      class: className,
      academicYear,
      tuitionFee = 0,
      labFee = 0,
      libraryFee = 0,
      examFee = 0,
      miscFee = 0,
      dueDate,
      description
    } = req.body;

    if (!title || !semester || !className || !dueDate) {
      return res.status(400).json({ message: 'Title, semester, class, and due date are required' });
    }

    const totalAmount =
      Number(tuitionFee || 0) +
      Number(labFee || 0) +
      Number(libraryFee || 0) +
      Number(examFee || 0) +
      Number(miscFee || 0);

    const structure = new FeeStructure({
      title: title.trim(),
      semester: Number(semester),
      class: className.trim(),
      academicYear: academicYear || '2026-27',
      tuitionFee: Number(tuitionFee || 0),
      labFee: Number(labFee || 0),
      libraryFee: Number(libraryFee || 0),
      examFee: Number(examFee || 0),
      miscFee: Number(miscFee || 0),
      totalAmount,
      dueDate: new Date(dueDate),
      description: description || '',
      createdBy: req.userId
    });

    await structure.save();
    const assignedCount = await syncMissingFeeRecords(structure._id);
    lastGlobalSyncAt = Date.now();

    res.status(201).json({
      structure,
      assignedCount
    });
  } catch (error) {
    console.error('Error creating fee structure:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Re-sync missing students for a fee structure
router.post('/structures/:id/sync', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const assignedCount = await syncMissingFeeRecords(req.params.id);
    lastGlobalSyncAt = Date.now();
    res.json({ message: `Synced ${assignedCount} new student ledger(s)`, assignedCount });
  } catch (error) {
    console.error('Error syncing fee structure:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: View all student fee records + summary analytics + pending UPI requests
router.get('/records', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    if (req.query.sync === '1' || Date.now() - lastGlobalSyncAt > 60000) {
      await syncMissingFeeRecords();
      lastGlobalSyncAt = Date.now();
    }

    const { status, class: className, semester } = req.query;
    const query = {};
    if (className) query.class = buildClassRegex(className);
    if (semester) query.semester = Number(semester);

    const [records, upiRequests, recentObservations] = await Promise.all([
      FeeRecord.find(query)
        .populate('student', 'name email class department semester profile.uniqueId profile.mobileNo')
        .populate('feeStructure', 'title semester tuitionFee labFee libraryFee examFee miscFee academicYear description')
        .sort({ dueDate: 1, createdAt: -1 })
        .lean(),
      PaymentRequest.find()
        .populate('student', 'name email class profile.uniqueId')
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      PaymentObservation.find()
        .sort({ observedAt: -1 })
        .limit(20)
        .lean()
    ]);

    const formatted = formatFeeRecordsWithSummary(records);
    if (status) {
      formatted.records = formatted.records.filter((r) => r.status === status);
    }

    res.json({
      ...formatted,
      upiId: PUBLIC_GATEWAY_LABEL,
      upiRequests: upiRequests.map((r) => sanitizePaymentRequest(r)),
      recentObservations,
      observerStatus: getObserverStatus()
    });
  } catch (error) {
    console.error('Error fetching fee records:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Apply concession/discount or late fine on a student's fee record
router.patch('/records/:id/adjust', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const { discount = 0, discountReason = '', fineAmount = 0, dueDate } = req.body || {};
    const record = await FeeRecord.findById(req.params.id);
    if (!record) return res.status(404).json({ message: 'Fee record not found' });

    const base = record.baseAmount !== null && record.baseAmount !== undefined
      ? record.baseAmount
      : record.totalAmount + (record.discount || 0) - (record.fineAmount || 0);

    const cleanDiscount = Math.max(0, Number(discount) || 0);
    const cleanFine = Math.max(0, Number(fineAmount) || 0);
    const newTotal = Math.max(record.paidAmount, Math.max(0, base - cleanDiscount + cleanFine));

    record.baseAmount = base;
    record.discount = cleanDiscount;
    record.discountReason = String(discountReason || '').trim();
    record.fineAmount = cleanFine;
    record.totalAmount = newTotal;
    record.pendingAmount = Math.max(0, newTotal - record.paidAmount);
    if (dueDate) record.dueDate = new Date(dueDate);
    record.status = record.pendingAmount === 0
      ? 'paid'
      : record.paidAmount > 0
      ? 'partial'
      : new Date(record.dueDate) < new Date()
      ? 'overdue'
      : 'pending';

    await record.save();
    res.json({ message: 'Fee adjustment saved', record });
  } catch (error) {
    console.error('Error adjusting fee record:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Student: View own fee ledgers, history, receipts, and pending UPI verifications
router.get('/my', auth, auth.requireRole('student'), async (req, res) => {
  try {
    await syncFeeRecordsForStudent(req.user);

    const [records, upiRequests] = await Promise.all([
      FeeRecord.find({ student: req.userId })
        .populate('student', 'name email class department semester profile.uniqueId profile.mobileNo')
        .populate('feeStructure', 'title semester tuitionFee labFee libraryFee examFee miscFee academicYear description')
        .sort({ semester: 1, dueDate: 1 })
        .lean(),
      PaymentRequest.find({ student: req.userId })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean()
    ]);

    res.json({
      ...formatFeeRecordsWithSummary(records),
      upiId: PUBLIC_GATEWAY_LABEL,
      upiRequests: upiRequests.map((r) =>
        sanitizePaymentRequest(r, { includeIntent: r.status === 'awaiting_payment' })
      ),
      observerStatus: getObserverStatus()
    });
  } catch (error) {
    console.error('Error fetching student fees:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Observer status & manual Admin Gmail sync endpoint
router.get('/observer-status', auth, (req, res) => {
  res.json(getObserverStatus());
});

router.post('/sync-gmail', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const syncResult = await syncGmailInboxOnce({ manual: true });
    res.json({ message: 'Gmail inbox scanned', syncResult, observerStatus: getObserverStatus() });
  } catch (error) {
    res.status(500).json({ message: 'Failed to scan Gmail inbox' });
  }
});

// Admin: Connect & save dedicated Gmail + 16-letter App Password for YouPI IMAP Observer
router.post('/observer-config', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const { email, appPassword } = req.body || {};
    const result = await testAndSaveObserverCredentials({ email, appPassword });
    res.json({
      message: 'Auto-verification mailbox connected!',
      ...result
    });
  } catch (error) {
    res.status(400).json({
      message: error.message || 'Could not authenticate Gmail IMAP — verify 2FA & App Password'
    });
  }
});

// YouPI-PG SMS/Notification Android Observer webhook (for external SMS forwarder / APK)
router.post('/observer-webhook', async (req, res) => {
  try {
    const secret = req.headers['x-observer-secret'] || req.body?.secret || '';
    if (!secret || secret !== process.env.JWT_SECRET) {
      return res.status(401).json({ message: 'Invalid observer secret' });
    }
    const { text = '', subject = '', sender = '', utr = '', amount, date } = req.body || {};
    let obsData = null;
    if (amount && Number(amount) > 0) {
      const amtNum = Number(amount);
      obsData = {
        source: 'OBSERVER_WEBHOOK',
        fingerprint: `WEBHOOK:${utr || 'NOUTR'}:${Math.round(amtNum * 100)}:${Date.now()}`,
        utr: String(utr || '').trim(),
        amount: amtNum,
        amountPaise: Math.round(amtNum * 100),
        sender: String(sender || 'SMS_OBSERVER'),
        subject: String(subject || ''),
        rawSnippet: String(text || '').slice(0, 320),
        observedAt: date ? new Date(date) : new Date(),
      };
    } else if (text || subject) {
      obsData = parsePaymentEmail({
        from: sender,
        subject,
        text,
        date,
        merchantUpiId: MERCHANT_UPI_ID,
      });
      if (obsData) obsData.source = 'OBSERVER_WEBHOOK';
    }

    if (!obsData) {
      return res.status(400).json({ message: 'No valid payment credit observation found in payload' });
    }

    const result = await recordAndReconcileObservation(obsData);
    res.json({ message: 'Observation processed', ...result });
  } catch (error) {
    console.error('Observer webhook error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// YouPI-PG Stage 1: Create live awaiting_payment session BEFORE showing QR (Zero-UTR Auto-Approve + Shareable Pay Link)
router.post('/upi-session', auth, auth.requireRole('student'), async (req, res) => {
  try {
    const {
      feeRecordId = '',
      amount,
      paymentType = 'regular',
      title = '',
      semester,
      expectedPayerUpi = '',
      payerEmail = '',
      clientOrigin = ''
    } = req.body || {};

    const requestedAmt = Number(amount);
    if (!requestedAmt || requestedAmt <= 0) {
      return res.status(400).json({ message: 'Valid payment amount is required' });
    }

    let feeRecord = null;
    if (feeRecordId) {
      feeRecord = await FeeRecord.findById(feeRecordId).populate('feeStructure', 'title semester');
      if (!feeRecord) return res.status(404).json({ message: 'Fee ledger not found' });
      if (feeRecord.student.toString() !== req.userId) {
        return res.status(403).json({ message: 'Not authorized for this fee record' });
      }
      if (paymentType !== 'advance' && requestedAmt > feeRecord.pendingAmount) {
        return res.status(400).json({ message: `Amount cannot exceed pending balance (₹${feeRecord.pendingAmount})` });
      }
    }

    // Cancel older awaiting_payment sessions for this student before allocating a fresh unique paise tag
    await PaymentRequest.updateMany(
      { student: req.userId, status: 'awaiting_payment' },
      { $set: { status: 'expired' } }
    );

    const orderRef = generateOrderRef();
    const approvalToken = crypto.randomBytes(24).toString('hex');
    const resolvedTitle = title.trim() ||
      feeRecord?.feeStructure?.title ||
      (paymentType === 'advance'
        ? `Advance Fee Deposit (Sem ${semester || req.user.semester || 1})`
        : `Semester ${semester || req.user.semester || 1} Fee`);

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    const cleanExpectedVpa = String(expectedPayerUpi || '').trim().toLowerCase();
    const cleanPayerEmail = String(payerEmail || '').trim().toLowerCase();

    let paymentReq = null;
    let payableAmount = requestedAmt;
    let adjusted = true;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const alloc = await allocateUniquePayableAmount(requestedAmt);
      payableAmount = alloc.payableAmount;
      adjusted = alloc.adjusted;
      try {
        paymentReq = await PaymentRequest.create({
          student: req.userId,
          feeRecord: feeRecord?._id || null,
          feeStructure: feeRecord?.feeStructure?._id || null,
          class: req.user.class || feeRecord?.class || '',
          semester: Number(semester || feeRecord?.semester || req.user.semester || 1),
          paymentType: feeRecord ? 'regular' : 'advance',
          title: resolvedTitle,
          orderRef,
          requestedAmount: requestedAmt,
          amount: alloc.payableAmount,
          amountPaise: alloc.amountPaise,
          upiId: MERCHANT_UPI_ID,
          utr: '',
          expectedPayerUpi: cleanExpectedVpa,
          payerEmail: cleanPayerEmail,
          status: 'awaiting_payment',
          expiresAt,
          approvalToken
        });
        break;
      } catch (dupErr) {
        if (dupErr && dupErr.code === 11000 && attempt < 7) {
          continue;
        }
        throw dupErr;
      }
    }

    const baseClient = resolveBaseClientUrl(req, clientOrigin);
    const shareUrl = `${baseClient}/pay/${orderRef}`;
    const upiIntentUrl = buildUpiIntentUrl(payableAmount, resolvedTitle, orderRef);

    if (cleanPayerEmail && cleanPayerEmail.includes('@')) {
      const student = await User.findById(req.userId).select('name class semester').lean();
      setImmediate(() => {
        dispatchPayerRequestEmail({ payUrl: shareUrl, upiIntentUrl, paymentReq, student, payerEmail: cleanPayerEmail });
      });
    }

    res.status(201).json({
      message: adjusted
        ? `Concurrent session detected — pay exact ₹${payableAmount.toFixed(2)} for unique instant match!`
        : 'Live UPI auto-verify session started! Scan or share payment link.',
      paymentRequest: sanitizePaymentRequest(paymentReq, { includeIntent: true }),
      upiId: PUBLIC_GATEWAY_LABEL,
      upiIntentUrl,
      shareUrl,
      adjustedForCollision: adjusted,
      observerStatus: getObserverStatus()
    });
  } catch (error) {
    console.error('Error creating UPI session:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Send or update Friend / Parent Payer Request (Payer UPI attribution + Payment Request Email)
router.post('/upi-requests/:id/notify-payer', auth, auth.requireRole('student'), async (req, res) => {
  try {
    const { expectedPayerUpi = '', payerEmail = '', clientOrigin = '' } = req.body || {};
    const pr = await PaymentRequest.findById(req.params.id);
    if (!pr) return res.status(404).json({ message: 'Payment session not found' });
    if (pr.student.toString() !== req.userId) return res.status(403).json({ message: 'Forbidden' });
    if (pr.status !== 'awaiting_payment') {
      return res.status(400).json({ message: `Session is ${pr.status}` });
    }

    if (expectedPayerUpi !== undefined) pr.expectedPayerUpi = String(expectedPayerUpi || '').trim().toLowerCase();
    if (payerEmail !== undefined) pr.payerEmail = String(payerEmail || '').trim().toLowerCase();
    await pr.save();

    const baseClient = resolveBaseClientUrl(req, clientOrigin);
    const shareUrl = `${baseClient}/pay/${pr.orderRef}`;
    const upiIntentUrl = buildUpiIntentUrl(pr.amount, pr.title, pr.orderRef);

    let emailed = false;
    if (pr.payerEmail && pr.payerEmail.includes('@')) {
      const student = await User.findById(req.userId).select('name class semester').lean();
      emailed = await dispatchPayerRequestEmail({
        payUrl: shareUrl,
        upiIntentUrl,
        paymentReq: pr,
        student,
        payerEmail: pr.payerEmail,
      });
    }

    res.json({
      message: emailed
        ? `Payment request email & UPI link sent to ${pr.payerEmail}!`
        : 'Payer UPI attribution & shareable payment link updated!',
      paymentRequest: sanitizePaymentRequest(pr, { includeIntent: true }),
      shareUrl,
      emailed,
    });
  } catch (error) {
    console.error('Error notifying payer:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Public Login-Free Shareable Payment Link Read (for Friend / Parents opening /pay/:orderRef)
router.get('/pay-link/:orderRef', async (req, res) => {
  try {
    const cleanRef = String(req.params.orderRef || '').trim().toUpperCase();
    let pr = await PaymentRequest.findOne({ orderRef: cleanRef })
      .populate('student', 'name class semester profile.uniqueId')
      .lean();
    if (!pr) return res.status(404).json({ message: 'Payment link not found or expired' });

    if (pr.status === 'awaiting_payment' && pr.expiresAt && new Date(pr.expiresAt) < new Date()) {
      await PaymentRequest.updateOne({ _id: pr._id }, { $set: { status: 'expired' } });
      pr.status = 'expired';
    } else if (pr.status === 'awaiting_payment') {
      if (req.query.sync === '1') {
        await syncGmailInboxOnce().catch(() => {});
        pr = await PaymentRequest.findOne({ orderRef: cleanRef })
          .populate('student', 'name class semester profile.uniqueId')
          .lean();
      } else {
        syncGmailInboxOnce().catch(() => {});
      }
    }

    res.json({
      orderRef: pr.orderRef,
      title: pr.title,
      amount: pr.amount,
      requestedAmount: pr.requestedAmount || pr.amount,
      upiId: PUBLIC_GATEWAY_LABEL,
      upiIntentUrl: buildUpiIntentUrl(pr.amount, pr.title, pr.orderRef),
      status: pr.status,
      expiresAt: pr.expiresAt,
      receiptNo: pr.receiptNo || '',
      utr: pr.utr || '',
      expectedPayerUpi: pr.expectedPayerUpi || '',
      studentName: pr.student?.name || 'Student',
      studentId: pr.student?.profile?.uniqueId || '',
      class: pr.class || pr.student?.class || '',
      semester: pr.semester,
      reviewRemarks: pr.reviewRemarks || '',
    });
  } catch (error) {
    console.error('Public pay-link error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Public Check-Now trigger from Friend / Parent on /pay/:orderRef
router.post('/pay-link/:orderRef/check', async (req, res) => {
  try {
    await syncGmailInboxOnce().catch(() => {});
    const cleanRef = String(req.params.orderRef || '').trim().toUpperCase();
    const pr = await PaymentRequest.findOne({ orderRef: cleanRef })
      .populate('student', 'name class semester profile.uniqueId')
      .lean();
    if (!pr) return res.status(404).json({ message: 'Payment link not found' });
    res.json({ paymentRequest: sanitizePaymentRequest(pr, { includeIntent: true }) });
  } catch {
    res.status(500).json({ message: 'Failed to check payment status' });
  }
});

// Student: Cancel an active awaiting_payment session explicitly so its unique amount releases immediately
router.post('/upi-requests/:id/cancel', auth, auth.requireRole('student'), async (req, res) => {
  try {
    const updated = await PaymentRequest.findOneAndUpdate(
      { _id: req.params.id, student: req.userId, status: 'awaiting_payment' },
      { $set: { status: 'cancelled' } },
      { new: true }
    );
    if (!updated) {
      return res.json({ cancelled: false, message: 'Session already finished or closed' });
    }
    res.json({ cancelled: true, paymentRequest: sanitizePaymentRequest(updated) });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Trigger immediate Gmail IMAP scan & check specific PaymentRequest status
router.post('/upi-requests/:id/check-email', auth, async (req, res) => {
  try {
    const syncResult = await syncGmailInboxOnce();
    const pr = await PaymentRequest.findById(req.params.id).lean();
    if (!pr) return res.status(404).json({ message: 'Payment request not found' });
    if (req.userRole === 'student' && pr.student.toString() !== req.userId) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    res.json({
      paymentRequest: sanitizePaymentRequest(pr, { includeIntent: true }),
      syncResult,
      observerStatus: getObserverStatus()
    });
  } catch (error) {
    console.error('Error checking email for UPI request:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Optional API endpoint: Matches an explicit UTR ONLY against verified real bank/UPI emails read from Gmail
router.patch('/upi-requests/:id/claim-utr', auth, auth.requireRole('student'), async (req, res) => {
  try {
    const { utr = '', payerUpi = '', note = '' } = req.body || {};
    const cleanUtr = String(utr || '').trim();
    if (!cleanUtr || cleanUtr.length < 4) {
      return res.status(400).json({ message: 'Valid UTR / UPI Reference Number is required' });
    }

    const paymentReq = await PaymentRequest.findById(req.params.id);
    if (!paymentReq) return res.status(404).json({ message: 'Payment session not found' });
    if (paymentReq.student.toString() !== req.userId) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    if (paymentReq.status === 'approved') {
      return res.json({ message: 'Already approved!', paymentRequest: paymentReq, autoApproved: true });
    }

    const prevStatus = paymentReq.status;
    paymentReq.utr = cleanUtr;
    if (payerUpi) paymentReq.payerUpi = String(payerUpi).trim();
    if (note) paymentReq.note = String(note).trim();

    const autoMatch = await tryMatchManualClaimWithObservations(paymentReq).catch(() => null);
    if (!autoMatch) {
      // Revert without creating fake pending claim — strictly requires real bank/UPI email in Gmail
      paymentReq.utr = '';
      paymentReq.status = prevStatus;
      return res.status(400).json({
        message: 'UTR not found in verified bank/UPI alerts yet. Please wait a few seconds after paying and retry.',
        autoApproved: false,
      });
    }

    return res.json({
      message: `Auto-verified from Gmail bank/UPI alert! Receipt ${autoMatch.receipt?.receiptNo} generated.`,
      paymentRequest: autoMatch.paymentReq,
      receipt: autoMatch.receipt,
      autoApproved: true,
    });
  } catch (error) {
    console.error('Claim UTR error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Direct UTR submit: Strictly auto-verifies ONLY if matching real bank/UPI email exists in Gmail
router.post('/upi-submit', auth, auth.requireRole('student'), async (req, res) => {
  try {
    const {
      feeRecordId = '',
      amount,
      utr,
      payerUpi = '',
      note = '',
      paymentType = 'regular',
      title = '',
      semester
    } = req.body || {};

    const payAmount = Number(amount);
    const cleanUtr = String(utr || '').trim();
    if (!payAmount || payAmount <= 0) {
      return res.status(400).json({ message: 'Valid payment amount is required' });
    }
    if (!cleanUtr || cleanUtr.length < 4) {
      return res.status(400).json({ message: 'Valid UTR / UPI Transaction Reference ID is required' });
    }

    let feeRecord = null;
    if (feeRecordId) {
      feeRecord = await FeeRecord.findById(feeRecordId).populate('feeStructure', 'title semester');
      if (!feeRecord) return res.status(404).json({ message: 'Fee ledger not found' });
      if (feeRecord.student.toString() !== req.userId) {
        return res.status(403).json({ message: 'Not authorized for this fee record' });
      }
      if (paymentType !== 'advance' && payAmount > feeRecord.pendingAmount) {
        return res.status(400).json({ message: `Amount cannot exceed pending balance (₹${feeRecord.pendingAmount})` });
      }
    }

    const orderRef = generateOrderRef();
    const approvalToken = crypto.randomBytes(24).toString('hex');
    const resolvedTitle = title.trim() ||
      feeRecord?.feeStructure?.title ||
      (paymentType === 'advance'
        ? `Advance Fee Deposit (Sem ${semester || req.user.semester || 1})`
        : `Semester ${semester || req.user.semester || 1} Fee`);

    const tempClaim = new PaymentRequest({
      student: req.userId,
      feeRecord: feeRecord?._id || null,
      feeStructure: feeRecord?.feeStructure?._id || null,
      class: req.user.class || feeRecord?.class || '',
      semester: Number(semester || feeRecord?.semester || req.user.semester || 1),
      paymentType: feeRecord ? 'regular' : 'advance',
      title: resolvedTitle,
      orderRef,
      amount: payAmount,
      amountPaise: Math.round(payAmount * 100),
      upiId: MERCHANT_UPI_ID,
      utr: cleanUtr,
      payerUpi: String(payerUpi || '').trim(),
      note: String(note || '').trim(),
      status: 'awaiting_payment',
      approvalToken
    });

    const autoMatch = await tryMatchManualClaimWithObservations(tempClaim).catch(() => null);
    if (!autoMatch) {
      return res.status(400).json({
        message: 'No matching bank/UPI email alert found in Gmail for this amount & UTR. Only real UPI payments verified by Gmail can be approved.',
        autoApproved: false,
      });
    }

    res.status(201).json({
      message: `Auto-verified via Gmail Inbox! Official Receipt ${autoMatch.receipt?.receiptNo} generated.`,
      paymentRequest: sanitizePaymentRequest(autoMatch.paymentReq),
      receipt: autoMatch.receipt,
      autoApproved: true,
      upiId: PUBLIC_GATEWAY_LABEL
    });
  } catch (error) {
    console.error('Error submitting UPI payment:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Student: Poll live status of a UPI session/claim (triggers Gmail auto-check while active)
router.get('/upi-requests/:id/status', auth, async (req, res) => {
  try {
    let pr = await PaymentRequest.findById(req.params.id);
    if (!pr) return res.status(404).json({ message: 'Payment request not found' });
    if (req.userRole === 'student' && pr.student.toString() !== req.userId) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    if (pr.status === 'awaiting_payment' && pr.expiresAt && new Date(pr.expiresAt) < new Date()) {
      pr.status = 'expired';
      await pr.save();
    } else if (pr.status === 'awaiting_payment' || pr.status === 'pending_verification') {
      if (req.query.sync === '1') {
        await syncGmailInboxOnce().catch(() => {});
        pr = await PaymentRequest.findById(req.params.id);
      } else {
        syncGmailInboxOnce().catch(() => {});
      }
    }
    res.json(sanitizePaymentRequest(pr, { includeIntent: true }));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Public signed-token endpoint clicked directly from Admin's Gmail verification email
router.get('/email-verify', async (req, res) => {
  try {
    const { token, action } = req.query;
    if (!token || !['approve', 'reject'].includes(action)) {
      return res.status(400).send('<h2>Invalid verification link.</h2>');
    }

    const paymentReq = await PaymentRequest.findOne({ approvalToken: token });
    if (!paymentReq) {
      return res.status(404).send('<h2>Payment request not found or expired.</h2>');
    }

    if (paymentReq.status !== 'pending_verification') {
      return res.send(`
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 60px auto; padding: 28px; border: 1px solid #e2e8f0; border-radius: 14px; text-align: center;">
          <h2>Already Processed</h2>
          <p>This payment (UTR: <strong>${paymentReq.utr}</strong>) is already <strong>${paymentReq.status.toUpperCase()}</strong>.</p>
          ${paymentReq.receiptNo ? `<p>Receipt: <strong>${paymentReq.receiptNo}</strong></p>` : ''}
        </div>
      `);
    }

    if (action === 'approve') {
      const result = await approveAndApplyPaymentRequest(
        paymentReq,
        null,
        'Approved via Email Confirmation Link'
      );
      return res.send(`
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 60px auto; padding: 28px; border: 2px solid #17b88b; border-radius: 14px; text-align: center;">
          <div style="font-size: 40px;">✅</div>
          <h2 style="color: #17b88b;">Payment Approved &amp; Recorded!</h2>
          <p>Amount: <strong>₹${paymentReq.amount.toLocaleString('en-IN')}</strong></p>
          <p>UTR: <code>${paymentReq.utr}</code></p>
          <p>Receipt Generated: <strong>${result.receipt?.receiptNo || paymentReq.receiptNo}</strong></p>
          <p style="color: #64748b; font-size: 13px;">Student ledger has been updated automatically and confirmation email sent.</p>
        </div>
      `);
    }

    paymentReq.status = 'rejected';
    paymentReq.reviewRemarks = 'Declined via Email Confirmation Link';
    paymentReq.reviewedAt = new Date();
    await paymentReq.save();

    const studentDoc = await User.findById(paymentReq.student).select('name email').lean();
    setImmediate(() => {
      dispatchStudentReceiptEmail({ student: studentDoc, paymentReq, approved: false });
    });

    return res.send(`
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 60px auto; padding: 28px; border: 2px solid #f43f5e; border-radius: 14px; text-align: center;">
        <div style="font-size: 40px;">❌</div>
        <h2 style="color: #e11d48;">Payment Claim Rejected</h2>
        <p>UTR: <code>${paymentReq.utr}</code> (₹${paymentReq.amount.toLocaleString('en-IN')}) has been marked rejected.</p>
      </div>
    `);
  } catch (error) {
    console.error('Email verify error:', error);
    res.status(500).send('<h2>Server error verifying payment.</h2>');
  }
});

// Admin: Approve or Reject UPI Payment Request inside Admin Dashboard
router.patch('/upi-requests/:id/review', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const { action, remarks = '' } = req.body || {};
    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ message: 'Action must be approve or reject' });
    }

    const paymentReq = await PaymentRequest.findById(req.params.id);
    if (!paymentReq) return res.status(404).json({ message: 'Payment request not found' });

    if (paymentReq.status === 'approved' || paymentReq.status === 'rejected') {
      return res.status(400).json({ message: `Request is already ${paymentReq.status}` });
    }

    if (action === 'approve') {
      const result = await approveAndApplyPaymentRequest(
        paymentReq,
        req.userId,
        remarks || 'Approved by Admin'
      );
      return res.json({
        message: `Payment approved! Receipt ${result.receipt?.receiptNo} generated.`,
        paymentRequest: result.paymentReq,
        receipt: result.receipt
      });
    }

    paymentReq.status = 'rejected';
    paymentReq.reviewedBy = req.userId;
    paymentReq.reviewRemarks = remarks || 'Payment could not be verified';
    paymentReq.reviewedAt = new Date();
    await paymentReq.save();

    const studentDoc = await User.findById(paymentReq.student).select('name email').lean();
    setImmediate(() => {
      dispatchStudentReceiptEmail({ student: studentDoc, paymentReq, approved: false });
    });

    res.json({ message: 'UPI payment request rejected', paymentRequest: paymentReq });
  } catch (error) {
    console.error('Error reviewing UPI payment request:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Direct Record Payment (Admin recording Cash/Offline/Manual OR direct payment)
router.post('/records/:id/pay', auth, async (req, res) => {
  try {
    const { amount, method, transactionRef, note } = req.body;
    const record = await FeeRecord.findById(req.params.id)
      .populate('student', 'name email class department semester profile.uniqueId profile.mobileNo')
      .populate('feeStructure', 'title semester tuitionFee labFee libraryFee examFee miscFee academicYear');

    if (!record) return res.status(404).json({ message: 'Fee record not found' });

    if (req.userRole === 'student' && record.student._id.toString() !== req.userId) {
      return res.status(403).json({ message: 'Not authorized to pay another student\'s fee' });
    }
    if (req.userRole === 'teacher') {
      return res.status(403).json({ message: 'Teachers cannot record fee payments' });
    }

    const payAmount = Number(amount);
    if (!payAmount || payAmount <= 0) {
      return res.status(400).json({ message: 'Payment amount must be greater than zero' });
    }
    if (payAmount > record.pendingAmount) {
      return res.status(400).json({ message: `Payment cannot exceed pending amount (${record.pendingAmount})` });
    }

    const tx = {
      receiptNo: generateReceiptNo(),
      amount: payAmount,
      method: method || 'UPI',
      transactionRef: transactionRef || `TXN-${Date.now().toString().slice(-6)}`,
      paidAt: new Date(),
      recordedBy: req.userId,
      note: note || ''
    };

    record.payments.push(tx);
    record.paidAmount += payAmount;
    record.pendingAmount = Math.max(0, record.totalAmount - record.paidAmount);
    record.status = record.pendingAmount === 0 ? 'paid' : 'partial';

    await record.save();

    res.json({
      message: 'Payment recorded successfully',
      receipt: tx,
      record
    });
  } catch (error) {
    console.error('Error recording payment:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete fee structure (Admin)
router.delete('/structures/:id', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    await FeeRecord.deleteMany({ feeStructure: req.params.id });
    await FeeStructure.findByIdAndDelete(req.params.id);
    res.json({ message: 'Fee structure deleted' });
  } catch (error) {
    console.error('Error deleting fee structure:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
