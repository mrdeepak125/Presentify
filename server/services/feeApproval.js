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
              <tr><td style="padding: 6px 0; color: #64748b;">Official UPI ID</td><td style="padding: 6px 0; font-family: monospace; font-weight: 700;">${paymentReq.upiId}</td></tr>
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
  if (paymentReq.status === 'approved') {
    return { alreadyProcessed: true, paymentReq };
  }

  const receiptNo = generateReceiptNo();
  const txRef = extra.utr || paymentReq.utr || paymentReq.orderRef || `UPI-${Date.now().toString().slice(-6)}`;
  const ledgerCredit = Number(paymentReq.requestedAmount > 0 ? paymentReq.requestedAmount : paymentReq.amount);
  const tx = {
    receiptNo,
    amount: ledgerCredit,
    method: 'UPI',
    transactionRef: txRef,
    paidAt: new Date(),
    recordedBy: reviewerId || paymentReq.student,
    note: paymentReq.paymentType === 'advance'
      ? `Advance Fee via UPI (${paymentReq.upiId})${paymentReq.note ? ' - ' + paymentReq.note : ''}`
      : `UPI Verified (${paymentReq.upiId})${paymentReq.note ? ' - ' + paymentReq.note : ''}`,
  };

  let feeRecord = null;
  if (paymentReq.feeRecord) {
    feeRecord = await FeeRecord.findById(paymentReq.feeRecord);
  }

  if (feeRecord) {
    const applyAmt = Math.min(ledgerCredit, Number(feeRecord.pendingAmount || ledgerCredit));
    tx.amount = applyAmt;
    feeRecord.payments.push(tx);
    feeRecord.paidAmount += applyAmt;
    feeRecord.pendingAmount = Math.max(0, feeRecord.totalAmount - feeRecord.paidAmount);
    feeRecord.status = feeRecord.pendingAmount === 0 ? 'paid' : 'partial';
    await feeRecord.save();
  } else {
    const student = await User.findById(paymentReq.student).lean();
    const advTag = student?.profile?.uniqueId || String(paymentReq.student).slice(-6);
    const advStruct = await FeeStructure.create({
      title: paymentReq.title || `Advance Fee Deposit (Sem ${paymentReq.semester || student?.semester || 1})`,
      semester: paymentReq.semester || student?.semester || 1,
      class: `Advance-${advTag}`,
      academicYear: '2026-27',
      tuitionFee: ledgerCredit,
      totalAmount: ledgerCredit,
      dueDate: new Date(),
      description: `Auto-verified advance UPI deposit via ${paymentReq.upiId}`,
      createdBy: reviewerId || paymentReq.student,
    });

    feeRecord = await FeeRecord.create({
      student: paymentReq.student,
      feeStructure: advStruct._id,
      class: paymentReq.class || student?.class || '',
      semester: paymentReq.semester || student?.semester || 1,
      baseAmount: ledgerCredit,
      totalAmount: ledgerCredit,
      paidAmount: ledgerCredit,
      pendingAmount: 0,
      dueDate: new Date(),
      status: 'paid',
      payments: [tx],
    });
    paymentReq.feeStructure = advStruct._id;
    paymentReq.feeRecord = feeRecord._id;
  }

  if (extra.utr && !paymentReq.utr) paymentReq.utr = extra.utr;
  if (extra.senderVpa && !paymentReq.payerUpi) paymentReq.payerUpi = extra.senderVpa;
  if (extra.verificationSource) paymentReq.verificationSource = extra.verificationSource;
  if (extra.matchedObservation) paymentReq.matchedObservation = extra.matchedObservation;

  paymentReq.status = 'approved';
  paymentReq.receiptNo = receiptNo;
  paymentReq.reviewedBy = reviewerId;
  paymentReq.reviewRemarks = remarks || 'Auto-verified via YouPI Gmail Reader';
  paymentReq.reviewedAt = new Date();
  await paymentReq.save();

  const studentDoc = await User.findById(paymentReq.student)
    .select('name email class semester profile')
    .lean();
  setImmediate(() => {
    dispatchStudentReceiptEmail({ student: studentDoc, paymentReq, approved: true });
    if (extra.verificationSource === 'GMAIL_IMAP' || extra.verificationSource === 'OBSERVER_WEBHOOK') {
      dispatchAdminAutoApprovedEmail({
        student: studentDoc,
        paymentReq,
        approvedBySource: extra.verificationSource,
      });
    }
  });

  return { alreadyProcessed: false, paymentReq, feeRecord, receipt: tx };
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
