const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const FeeStructure = require('../models/FeeStructure');
const FeeRecord = require('../models/FeeRecord');
const User = require('../models/User');

const MERCHANT_UPI_ID = process.env.UPI_ID || '9602234812@fam';

const generateReceiptNo = () => {
  const yr = new Date().getFullYear();
  const rnd = Math.floor(100000 + Math.random() * 900000);
  return `RCPT-${yr}-${rnd}`;
};

const generateOrderRef = () => {
  const ts = Date.now().toString(36).toUpperCase();
  const rnd = Math.floor(1000 + Math.random() * 9000);
  return `YPI-${ts}-${rnd}`;
};

const createEmailTransporter = () => {
  if (!process.env.EMAIL_HOST || !process.env.EMAIL_USER || !process.env.EMAIL_PASS) return null;
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT) || 587,
    secure: false,
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
};

const saveScreenshotLocal = (fileObj) => {
  if (!fileObj) return '';
  const baseUploads = process.env.VERCEL ? '/tmp/uploads' : path.join(__dirname, '..', 'uploads');
  const dir = path.join(baseUploads, 'payments');
  fs.mkdirSync(dir, { recursive: true });
  const ext = path.extname(fileObj.name || '.png') || '.png';
  const name = `upi_${Date.now()}_${Math.floor(Math.random() * 10000)}${ext}`;
  fs.writeFileSync(path.join(dir, name), fileObj.data);
  return `/uploads/payments/${name}`;
};

const dispatchAdminAutoApprovedEmail = async ({ student, paymentReq, approvedBySource }) => {
  try {
    const transporter = createEmailTransporter();
    const adminEmail = process.env.EMAIL_USER;
    if (!transporter || !adminEmail || !student) return;

    await transporter.sendMail({
      from: `"Presentify Auto-Pay Ledger" <${adminEmail}>`,
      to: adminEmail,
      subject: `✅ Auto-Approved ₹${paymentReq.amount.toLocaleString('en-IN')} Fee • ${student.name} (${paymentReq.receiptNo})`,
      html: `
        <div style="font-family: Inter, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #d1fae5; border-radius: 14px; overflow: hidden;">
          <div style="background: #17b88b; color: #ffffff; padding: 18px 24px;">
            <div style="font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; opacity: 0.9;">Presentify YouPI-PG • Verified Transaction Notice</div>
            <h2 style="margin: 6px 0 0; font-size: 20px;">₹${paymentReq.amount.toLocaleString('en-IN')} Payment Automatically Verified</h2>
          </div>
          <div style="padding: 22px; background: #ffffff; color: #0f172a; font-size: 14px;">
            <p style="margin-top: 0; color: #475569;">
              Presentify automatically matched an incoming bank/UPI alert in Gmail and credited this student&apos;s fee ledger. No manual action is required.
            </p>
            <table style="width: 100%; border-collapse: collapse; margin: 14px 0;">
              <tr><td style="padding: 7px 0; color: #64748b;">Student</td><td style="padding: 7px 0; font-weight: 700;">${student.name} (#${student.profile?.uniqueId || 'N/A'} • ${student.class || 'N/A'})</td></tr>
              <tr><td style="padding: 7px 0; color: #64748b;">Payment Title</td><td style="padding: 7px 0; font-weight: 600;">${paymentReq.title}</td></tr>
              <tr><td style="padding: 7px 0; color: #64748b;">Official Receipt</td><td style="padding: 7px 0; font-family: monospace; font-weight: 700; color: #17b88b;">${paymentReq.receiptNo}</td></tr>
              <tr><td style="padding: 7px 0; color: #64748b;">Bank UTR / Ref</td><td style="padding: 7px 0; font-family: monospace; font-weight: 700;">${paymentReq.utr || paymentReq.orderRef}</td></tr>
              <tr><td style="padding: 7px 0; color: #64748b;">Verified Via</td><td style="padding: 7px 0;">${approvedBySource || paymentReq.verificationSource || 'GMAIL_IMAP'}</td></tr>
              <tr><td style="padding: 7px 0; color: #64748b;">Amount Paid</td><td style="padding: 7px 0; font-size: 18px; font-weight: 800; color: #17b88b;">₹${paymentReq.amount.toLocaleString('en-IN')}</td></tr>
            </table>
          </div>
        </div>
      `,
    });
  } catch (err) {
    console.warn('Admin auto-approved email warning:', err.message);
  }
};

const dispatchAdminUpiVerificationEmail = async () => false;

const dispatchPayerRequestEmail = async ({
  payUrl,
  upiIntentUrl,
  paymentReq,
  student,
  payerEmail,
}) => {
  try {
    const transporter = createEmailTransporter();
    const sender = process.env.EMAIL_USER;
    if (!transporter || !sender || !payerEmail) return false;

    await transporter.sendMail({
      from: `"Presentify Pay Gateway" <${sender}>`,
      to: payerEmail,
      subject: `UPI Payment Request: ₹${Number(paymentReq.amount).toLocaleString('en-IN')} for ${student.name} (${paymentReq.title})`,
      html: `
        <div style="font-family: Inter, Arial, sans-serif; max-width: 580px; margin: 0 auto; border: 1px solid #d1fae5; border-radius: 14px; overflow: hidden;">
          <div style="background: #17b88b; color: #ffffff; padding: 20px 24px;">
            <div style="font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; opacity: 0.9;">Presentify Campus • Fee Payment Request</div>
            <h2 style="margin: 6px 0 0; font-size: 22px;">₹${Number(paymentReq.amount).toLocaleString('en-IN')} Payment Request</h2>
          </div>
          <div style="padding: 24px; background: #ffffff; color: #0f172a; font-size: 14px;">
            <p style="margin-top: 0; color: #475569;">
              <strong>${student.name}</strong> (${student.class || 'Student'} • Sem ${paymentReq.semester || 1}) requested you to pay their college fee via UPI:
            </p>
            <table style="width: 100%; border-collapse: collapse; margin: 14px 0;">
              <tr><td style="padding: 6px 0; color: #64748b;">Purpose</td><td style="padding: 6px 0; font-weight: 700;">${paymentReq.title}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Gateway</td><td style="padding: 6px 0; font-weight: 700;">Presentify Official UPI</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Reference Code</td><td style="padding: 6px 0; font-family: monospace;">${paymentReq.orderRef}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Exact Amount</td><td style="padding: 6px 0; font-size: 18px; font-weight: 800; color: #17b88b;">₹${Number(paymentReq.amount).toLocaleString('en-IN')}</td></tr>
            </table>
            <div style="margin-top: 20px;">
              <a href="${payUrl}" style="display: inline-block; background: #17b88b; color: #ffffff; text-decoration: none; padding: 12px 22px; border-radius: 10px; font-weight: 700; font-size: 14px; margin-right: 10px;">
                Open Live QR &amp; Pay Now
              </a>
              <a href="${upiIntentUrl}" style="display: inline-block; border: 1px solid #17b88b; color: #17b88b; text-decoration: none; padding: 11px 18px; border-radius: 10px; font-weight: 700; font-size: 14px;">
                Tap to Open UPI App (Mobile)
              </a>
            </div>
            <p style="margin-top: 18px; font-size: 12px; color: #64748b;">
              As soon as you pay, Presentify automatically detects the bank/UPI alert and marks the student&apos;s fee Paid with an official receipt.
            </p>
          </div>
        </div>
      `,
    });
    return true;
  } catch (err) {
    console.warn('Payer request email warning:', err.message);
    return false;
  }
};

const dispatchStudentReceiptEmail = async ({ student, paymentReq, approved }) => {
  try {
    const transporter = createEmailTransporter();
    if (!transporter || !student?.email) return;
    if (/@presentify\.edu$/i.test(student.email)) return;

    await transporter.sendMail({
      from: `"Presentify Fee Desk" <${process.env.EMAIL_USER}>`,
      to: student.email,
      subject: approved
        ? `✅ Payment Approved — Receipt ${paymentReq.receiptNo} (₹${paymentReq.amount})`
        : `❌ UPI Payment Claim Rejected (UTR: ${paymentReq.utr || paymentReq.orderRef})`,
      html: approved
        ? `
          <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #17b88b; margin-top: 0;">Payment Confirmed &amp; Approved!</h2>
            <p>Dear ${student.name},</p>
            <p>Your UPI payment of <strong>₹${paymentReq.amount.toLocaleString('en-IN')}</strong> (Ref: <code>${paymentReq.utr || paymentReq.orderRef}</code>) has been verified automatically.</p>
            <p><strong>Official Receipt No:</strong> ${paymentReq.receiptNo}</p>
            <p>You can print or download your official fee receipt anytime from the Presentify Student Portal → Semester Fees.</p>
          </div>
        `
        : `
          <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #fecdd3; border-radius: 12px;">
            <h2 style="color: #e11d48; margin-top: 0;">Payment Verification Declined</h2>
            <p>Dear ${student.name},</p>
            <p>Your UPI payment of ₹${paymentReq.amount.toLocaleString('en-IN')} could not be verified.</p>
          </div>
        `,
    });
  } catch (err) {
    console.warn('Student receipt email warning:', err.message);
  }
};

async function approveAndApplyPaymentRequest(
  paymentReq,
  reviewerId = null,
  remarks = '',
  extra = {}
) {
  const PaymentRequest = require('../models/PaymentRequest');
  const receiptNo = generateReceiptNo();
  const txRef = extra.utr || paymentReq.utr || paymentReq.orderRef || `UPI-${Date.now().toString().slice(-6)}`;

  // Atomic lock: physically prevents two concurrent serverless/poll processes from crediting the same PaymentRequest twice
  const claimedReq = await PaymentRequest.findOneAndUpdate(
    {
      _id: paymentReq._id,
      status: { $in: ['awaiting_payment', 'pending_verification'] },
    },
    {
      $set: {
        status: 'approved',
        receiptNo,
        utr: txRef,
        payerUpi: extra.senderVpa || paymentReq.payerUpi || '',
        verificationSource: extra.verificationSource || paymentReq.verificationSource || 'MANUAL_ADMIN',
        matchedObservation: extra.matchedObservation || paymentReq.matchedObservation || null,
        reviewedBy: reviewerId || null,
        reviewRemarks: remarks || 'Auto-verified via Official UPI Gateway',
        reviewedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!claimedReq) {
    const current = await PaymentRequest.findById(paymentReq._id);
    return { alreadyProcessed: true, paymentReq: current || paymentReq };
  }

  const ledgerCredit = Number(claimedReq.requestedAmount > 0 ? claimedReq.requestedAmount : claimedReq.amount);
  const tx = {
    receiptNo,
    amount: ledgerCredit,
    method: 'UPI',
    transactionRef: txRef,
    paidAt: new Date(),
    recordedBy: reviewerId || claimedReq.student,
    note: claimedReq.paymentType === 'advance'
      ? `Advance Fee via UPI (Presentify Official UPI)${claimedReq.note ? ' - ' + claimedReq.note : ''}`
      : `UPI Verified (Presentify Official UPI)${claimedReq.note ? ' - ' + claimedReq.note : ''}`,
  };

  let feeRecord = null;
  if (claimedReq.feeRecord) {
    feeRecord = await FeeRecord.findById(claimedReq.feeRecord);
  }

  if (feeRecord) {
    const alreadyInLedger = feeRecord.payments.some(
      (p) => p.transactionRef && p.transactionRef === txRef && txRef.length > 0
    );
    if (!alreadyInLedger) {
      const applyAmt = Math.min(ledgerCredit, Number(feeRecord.pendingAmount || ledgerCredit));
      tx.amount = applyAmt;
      feeRecord.payments.push(tx);
      feeRecord.paidAmount += applyAmt;
      feeRecord.pendingAmount = Math.max(0, feeRecord.totalAmount - feeRecord.paidAmount);
      feeRecord.status = feeRecord.pendingAmount === 0 ? 'paid' : 'partial';
      await feeRecord.save();
    }
  } else {
    const student = await User.findById(claimedReq.student).lean();
    const advTag = student?.profile?.uniqueId || String(claimedReq.student).slice(-6);
    const advStruct = await FeeStructure.create({
      title: claimedReq.title || `Advance Fee Deposit (Sem ${claimedReq.semester || student?.semester || 1})`,
      semester: claimedReq.semester || student?.semester || 1,
      class: `Advance-${advTag}`,
      academicYear: '2026-27',
      tuitionFee: ledgerCredit,
      totalAmount: ledgerCredit,
      dueDate: new Date(),
      description: 'Auto-verified advance UPI deposit via Presentify Official UPI',
      createdBy: reviewerId || claimedReq.student,
    });

    feeRecord = await FeeRecord.create({
      student: claimedReq.student,
      feeStructure: advStruct._id,
      class: claimedReq.class || student?.class || '',
      semester: claimedReq.semester || student?.semester || 1,
      baseAmount: ledgerCredit,
      totalAmount: ledgerCredit,
      paidAmount: ledgerCredit,
      pendingAmount: 0,
      dueDate: new Date(),
      status: 'paid',
      payments: [tx],
    });
    claimedReq.feeStructure = advStruct._id;
    claimedReq.feeRecord = feeRecord._id;
    await claimedReq.save();
  }

  const studentDoc = await User.findById(claimedReq.student)
    .select('name email class semester profile')
    .lean();
  setImmediate(() => {
    dispatchStudentReceiptEmail({ student: studentDoc, paymentReq: claimedReq, approved: true });
    if (extra.verificationSource === 'GMAIL_IMAP' || extra.verificationSource === 'OBSERVER_WEBHOOK') {
      dispatchAdminAutoApprovedEmail({
        student: studentDoc,
        paymentReq: claimedReq,
        approvedBySource: extra.verificationSource,
      });
    }
  });

  return { alreadyProcessed: false, paymentReq: claimedReq, feeRecord, receipt: tx };
}

module.exports = {
  MERCHANT_UPI_ID,
  generateReceiptNo,
  generateOrderRef,
  saveScreenshotLocal,
  dispatchAdminAutoApprovedEmail,
  dispatchAdminUpiVerificationEmail,
  dispatchPayerRequestEmail,
  dispatchStudentReceiptEmail,
  approveAndApplyPaymentRequest,
};
