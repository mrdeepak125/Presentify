const fs = require('fs');
const path = require('path');
const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');
const PaymentObservation = require('../models/PaymentObservation');
const PaymentRequest = require('../models/PaymentRequest');
const { MERCHANT_UPI_ID, approveAndApplyPaymentRequest } = require('./feeApproval');

// Ported & adapted from youpi-pg/YouPI-PG packages/core/src/bank-sms-parser.js & bank-email-parser.js
const AUTHORIZED_SENDER_KEYWORDS = [
  'kotak', 'hdfc', 'sbi', 'icici', 'axis', 'paytm', 'fampay', 'trio',
  'yesbank', 'indusind', 'idfc', 'pnb', 'bob', 'canara', 'unionbank',
  'rbl', 'federal', 'phonepe', 'gpay', 'google', 'amazonpay', 'npci', 'bhim', 'razorpay',
];

function extractIntelligentAmount(text) {
  if (!text || typeof text !== 'string') return null;
  const normalized = text.replace(/\s+/g, ' ');
  const balancePattern =
    /(?:(?:avl|avail|available|tot|total|ledger|clear|curr|current|updated)(?:\s+(?:bal|balance|limit))?|bal|balance)\b[\s:=-]*(?:is\s+)?(?:(?:rs\.?|inr|₹)\s*)?\b\d[\d,]{0,15}(?:\.\d{1,2})?/gi;
  const sanitized = normalized.replace(balancePattern, ' ').trim();

  const buildResult = (raw) => {
    const clean = String(raw || '').replace(/,/g, '');
    const num = Number(clean);
    if (!Number.isFinite(num) || num <= 0 || num >= 10000000) return null;
    const amountPaise = Math.round(num * 100);
    if (amountPaise <= 0) return null;
    return { amount: amountPaise / 100, amountPaise };
  };

  const direct =
    sanitized.match(/(?:credited\s*(?:with|by|for)?|received|deposit(?:ed)?|payment\s+of)\s*[:=-]?\s*(?:(?:rs\b\.?|inr\b)|₹)?[\s:=-]*([\d,]+(?:\.\d{1,2})?)/i) ||
    sanitized.match(/(?:(?:rs\b\.?|inr\b)|₹)[\s:=-]*([\d,]+(?:\.\d{1,2})?)\s*(?:(?:has\s+been|is)\s+)?(?:credited|received|deposited|successful)/i);
  if (direct && (direct[1] || direct[2])) {
    const r = buildResult(direct[1] || direct[2]);
    if (r) return r;
  }

  const prefix = sanitized.match(/(?:(?:rs\b\.?|inr\b)|₹)[\s:=-]*([\d,]+(?:\.\d{1,2})?)/i);
  if (prefix && prefix[1]) {
    const r = buildResult(prefix[1]);
    if (r) return r;
  }

  const suffix = sanitized.match(/(?:^|[^\w.])([\d,]+(?:\.\d{1,2})?)[\s:=-]*(?:(?:rs\b\.?|inr\b)|₹)/i);
  if (suffix && suffix[1]) {
    const r = buildResult(suffix[1]);
    if (r) return r;
  }

  const proximity = sanitized.match(
    /(?:credited|received|deposit|cr|successful)[\s\w:]*?([\d,]+(?:\.\d{1,2})?)|([\d,]+(?:\.\d{1,2})?)[\s\w:]*?(?:credited|received|deposit|cr|successful)/i
  );
  if (proximity) {
    const r = buildResult(proximity[1] || proximity[2]);
    if (r) return r;
  }

  return null;
}

function parsePaymentEmail({ uid, accountEmail = '', from = '', subject = '', text = '', date = null, merchantUpiId = MERCHANT_UPI_ID }) {
  const combined = `${subject} ${text}`.replace(/\s+/g, ' ').trim();
  if (!combined) return null;

  // Never match Presentify's own outbound emails, forwarded receipts, or mail bounces
  if (
    /presentify\s+(?:upi\s+verification|pay\s+gateway|fee\s+desk|auto-pay\s+ledger|youpi-pg|student\s+portal)|verify\s+upi\s+payment|payment\s+automatically\s+verified|payment\s+approved\s+[—-]\s+receipt|payment\s+confirmed\s+&\s+approved|upi\s+payment\s+claim\s+rejected|delivery\s+status\s+notification|mailer-daemon/i.test(
      `${from} ${subject} ${combined.slice(0, 600)}`
    )
  ) {
    return null;
  }

  // Reject failed/declined alerts
  if (/\b(?:failed|declined|unsuccessful|reversed|cancelled|refund\s+initiated|expired)\b/i.test(combined)) {
    return null;
  }

  const creditKeywords = new RegExp(
    '\\b(?:credited|credit|received|deposit(?:ed)?|payment\\s+received|upi\\/cr' +
    '|transferred\\s+to\\s+(?:your\\s+)?(?:a\\/c|account|wallet)' +
    '|payment\\s+of\\s+(?:(?:rs\\b\\.?|inr\\b)\\s*)?[\\d,.]+\\s+(?:has\\s+been\\s+)?made\\s+to\\s+(?:your\\s+)?(?:a\\/c|account|wallet)' +
    '|added\\s+to\\s+(?:your\\s+)?(?:account|wallet))\\b',
    'i'
  );

  let isValidAlert = creditKeywords.test(combined);
  if (isValidAlert) {
    const debitIdx = combined.search(/\b(?:debited|withdrawn|deducted|spent|paid rs|sent rs)\b/i);
    const creditIdx = combined.search(/\b(?:credited|credit|received|deposit|deposited)\b/i);
    if (debitIdx !== -1 && (creditIdx === -1 || debitIdx < creditIdx)) {
      isValidAlert = false;
    }
  }

  // Also support verified Bank transfer confirmation emails targeting exact MERCHANT_UPI_ID
  // (e.g., Kotak811 "Payment of INR 1.00 successful ... UPI ID: 9602234812@fam ... UPI Reference Number: 670413088776")
  const normalizedMerchant = String(merchantUpiId || '').trim().toLowerCase();
  if (!isValidAlert && normalizedMerchant && combined.toLowerCase().includes(normalizedMerchant)) {
    const hasSuccessWord = /\b(?:successful|completed|settled|paid|made\s+a\s+upi\s+payment)\b/i.test(combined);
    const hasTrustedSenderOrRef =
      AUTHORIZED_SENDER_KEYWORDS.some((kw) => String(from).toLowerCase().includes(kw)) ||
      /\b\d{12}\b/.test(combined);
    if (hasSuccessWord && hasTrustedSenderOrRef) {
      isValidAlert = true;
    }
  }

  if (!isValidAlert) return null;

  const extracted = extractIntelligentAmount(combined);
  if (!extracted) return null;

  let utr = '';
  const priorityRefMatch = combined.match(
    /(?:upi\s*reference\s*(?:number|no\.?)|utr|rrn|ref\.?(?:\s*no\.?)?)[:\s#-]+([a-zA-Z0-9\-_]{6,35})/i
  );
  const secondaryRefMatch = combined.match(
    /(?:transaction\s*(?:id|ref\.?)|txn(?:\s*id)?|reference\s*(?:number|id))[:\s#-]+([a-zA-Z0-9\-_]{6,35})/i
  );
  if (priorityRefMatch && priorityRefMatch[1]) {
    utr = priorityRefMatch[1].trim();
  } else if (/\/CR\//i.test(combined)) {
    const upiCr = combined.match(/UPI\/CR\/([a-zA-Z0-9\-_]+)/i);
    if (upiCr && upiCr[1]) utr = upiCr[1].trim();
  } else {
    const d12 = combined.match(/\b(\d{12})\b/);
    if (d12 && d12[1]) {
      utr = d12[1].trim();
    } else if (secondaryRefMatch && secondaryRefMatch[1]) {
      utr = secondaryRefMatch[1].trim();
    }
  }

  let senderVpa = '';
  const senderMatch = combined.match(/(?:from|by|vpa)\s+([a-zA-Z0-9.\-_]{2,80}@[a-zA-Z0-9.\-_]{2,40})/i);
  if (senderMatch && senderMatch[1] && senderMatch[1].toLowerCase() !== normalizedMerchant) {
    senderVpa = senderMatch[1].trim().replace(/[.,;]+$/, '');
  }

  const orderMatch = combined.match(/\b(YPI-[A-Z0-9-]+)\b/i);
  const orderRef = orderMatch && orderMatch[1] ? orderMatch[1].toUpperCase() : '';

  const parsedDate = date ? new Date(date) : new Date();
  const observedAt = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

  const acctKey = String(accountEmail || 'default').toLowerCase().trim();
  return {
    source: 'GMAIL_IMAP',
    gmailUid: uid || null,
    fingerprint: uid ? `GMAIL:${acctKey}:${uid}` : `OBS:${utr || 'NOUTR'}:${extracted.amountPaise}:${observedAt.getTime()}`,
    utr,
    amount: extracted.amount,
    amountPaise: extracted.amountPaise,
    sender: String(from || '').slice(0, 160),
    subject: String(subject || '').slice(0, 200),
    senderVpa,
    payeeVpa: normalizedMerchant && combined.toLowerCase().includes(normalizedMerchant) ? merchantUpiId : '',
    orderRef,
    rawSnippet: combined.slice(0, 320),
    observedAt,
  };
}

async function expireStaleSessions() {
  await PaymentRequest.updateMany(
    {
      status: 'awaiting_payment',
      expiresAt: { $ne: null, $lt: new Date() },
    },
    { $set: { status: 'expired' } }
  );
}

/**
 * YouPI-PG Attribution Engine adapted for MongoDB:
 * Matches an incoming bank/UPI observation against active awaiting sessions or matching UTR claims.
 */
async function recordAndReconcileObservation(obsInput) {
  if (!obsInput || !obsInput.amountPaise) {
    return { attributed: false, reason: 'INVALID_OBSERVATION' };
  }

  // Tier 1: Deduplicate identical email/webhook fingerprint
  const existingByFp = await PaymentObservation.findOne({ fingerprint: obsInput.fingerprint });
  if (existingByFp) {
    return {
      attributed: existingByFp.attributionStatus === 'ATTRIBUTED',
      duplicate: true,
      observation: existingByFp,
    };
  }

  // Anti-replay: If this exact UTR was already used to approve another payment, ignore it
  if (obsInput.utr) {
    const consumedUtr = await PaymentObservation.findOne({
      utr: obsInput.utr,
      attributionStatus: 'ATTRIBUTED',
    }).lean();
    if (consumedUtr) {
      const dupObs = await PaymentObservation.create({
        ...obsInput,
        attributionStatus: 'DUPLICATE_IGNORED',
        attributedPaymentRequest: consumedUtr.attributedPaymentRequest,
      });
      return { attributed: false, duplicate: true, observation: dupObs };
    }
  }

  await expireStaleSessions();

  let savedObs;
  try {
    savedObs = await PaymentObservation.create({
      ...obsInput,
      attributionStatus: 'UNATTRIBUTED',
    });
  } catch (createErr) {
    // Concurrent Vercel lambda already ingested this exact fingerprint
    if (createErr && createErr.code === 11000) {
      const existing = await PaymentObservation.findOne({ fingerprint: obsInput.fingerprint });
      return {
        attributed: existing?.attributionStatus === 'ATTRIBUTED',
        duplicate: true,
        observation: existing,
      };
    }
    throw createErr;
  }

  // STRICT: Only match live awaiting/pending sessions — NEVER match expired/old sessions or payments sent BEFORE QR was generated!
  const candidates = await PaymentRequest.find({
    amountPaise: obsInput.amountPaise,
    status: { $in: ['awaiting_payment', 'pending_verification'] },
  }).sort({ createdAt: -1 });

  if (candidates.length === 0) {
    return { attributed: false, duplicate: false, observation: savedObs };
  }

  const obsMs = new Date(obsInput.observedAt).getTime();
  // Gmail email Date headers truncate milliseconds to whole seconds: allow ONLY 2s truncation guard, NEVER minutes before createdAt
  const inStrictPostCreationWindow = (c) => {
    const createdFloorMs = Math.floor(new Date(c.createdAt).getTime() / 1000) * 1000 - 2000;
    const maxTime = c.expiresAt ? new Date(c.expiresAt).getTime() + 60000 : Date.now() + 60000;
    return obsMs >= createdFloorMs && obsMs <= maxTime;
  };

  // Priority 1: Exact Order Reference match (e.g. YPI-...)
  let matched = null;
  if (obsInput.orderRef) {
    const byOrder = candidates.filter((c) => c.orderRef === obsInput.orderRef);
    if (byOrder.length === 1) matched = byOrder[0];
  }

  // Priority 2: Exact UTR match against a student's pending claim
  if (!matched && obsInput.utr) {
    const byUtr = candidates.filter(
      (c) => c.utr && c.utr.trim().toLowerCase() === obsInput.utr.trim().toLowerCase()
    );
    if (byUtr.length === 1) matched = byUtr[0];
  }

  // Priority 3: Payer UPI ID attribution inside strict post-QR window
  if (!matched && obsInput.senderVpa) {
    const vpaLower = obsInput.senderVpa.trim().toLowerCase();
    const byPayerVpa = candidates.filter(
      (c) =>
        inStrictPostCreationWindow(c) &&
        c.expectedPayerUpi &&
        c.expectedPayerUpi.trim().toLowerCase() === vpaLower
    );
    if (byPayerVpa.length === 1) matched = byPayerVpa[0];
  }

  // Priority 4: Strict single-match post-QR timestamp window (blocks pre-QR payments & multi-student collisions)
  if (!matched) {
    const obsVpaLower = String(obsInput.senderVpa || '').trim().toLowerCase();
    const liveWindowMatches = candidates.filter((c) => {
      if (!inStrictPostCreationWindow(c)) return false;
      // If session expects a specific parent/friend UPI VPA and email shows a DIFFERENT sender VPA, do not cross-credit
      if (c.expectedPayerUpi && obsVpaLower && c.expectedPayerUpi.toLowerCase() !== obsVpaLower) {
        return false;
      }
      return true;
    });

    if (liveWindowMatches.length === 1) {
      matched = liveWindowMatches[0];
    } else if (liveWindowMatches.length > 1) {
      savedObs.attributionStatus = 'AMBIGUOUS';
      await savedObs.save();
      return { attributed: false, ambiguous: true, observation: savedObs };
    }
  }

  if (!matched) {
    return { attributed: false, duplicate: false, observation: savedObs };
  }

  // Atomically claim this observation FIRST so concurrent serverless polls cannot reuse it for another student
  let claimedObs = null;
  try {
    claimedObs = await PaymentObservation.findOneAndUpdate(
      { _id: savedObs._id, attributionStatus: 'UNATTRIBUTED' },
      { $set: { attributionStatus: 'ATTRIBUTED', attributedPaymentRequest: matched._id } },
      { new: true }
    );
  } catch (claimErr) {
    if (claimErr && claimErr.code === 11000) {
      await PaymentObservation.updateOne(
        { _id: savedObs._id },
        { $set: { attributionStatus: 'DUPLICATE_IGNORED' } }
      ).catch(() => {});
      return { attributed: false, duplicate: true, observation: savedObs };
    }
    throw claimErr;
  }

  if (!claimedObs) {
    return { attributed: false, duplicate: true, observation: savedObs };
  }

  const approval = await approveAndApplyPaymentRequest(
    matched,
    null,
    `Auto-verified via ${obsInput.source} (UTR: ${obsInput.utr || 'Matched Email'})`,
    {
      utr: obsInput.utr,
      senderVpa: obsInput.senderVpa,
      verificationSource: obsInput.source,
      matchedObservation: claimedObs._id,
    }
  );

  if (approval.alreadyProcessed) {
    await PaymentObservation.updateOne(
      { _id: claimedObs._id },
      { $set: { attributionStatus: 'DUPLICATE_IGNORED' } }
    ).catch(() => {});
    return { attributed: false, duplicate: true, observation: claimedObs };
  }

  return {
    attributed: true,
    paymentRequest: approval.paymentReq,
    receipt: approval.receipt,
    observation: claimedObs,
  };
}

/**
 * If a user already paid (email in Gmail UNATTRIBUTED/AMBIGUOUS) BEFORE starting a QR session
 * and now enters their UTR manually, atomically claim & auto-approve against stored observations.
 */
async function tryMatchManualClaimWithObservations(paymentReq) {
  await syncGmailInboxOnce().catch(() => {});

  const utr = String(paymentReq.utr || '').trim();
  const amountPaise = Number(paymentReq.amountPaise || Math.round(Number(paymentReq.amount || 0) * 100));
  if (!utr || !amountPaise) return null;

  const escaped = utr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let obs = null;
  try {
    obs = await PaymentObservation.findOneAndUpdate(
      {
        utr: new RegExp(`^${escaped}$`, 'i'),
        amountPaise,
        attributionStatus: { $in: ['UNATTRIBUTED', 'AMBIGUOUS'] },
      },
      {
        $set: { attributionStatus: 'ATTRIBUTED', attributedPaymentRequest: paymentReq._id },
      },
      { new: true }
    );
  } catch (err) {
    if (err && err.code === 11000) return null;
    throw err;
  }

  if (!obs) return null;

  const approval = await approveAndApplyPaymentRequest(
    paymentReq,
    null,
    `Auto-verified via Bank Alert (UTR: ${obs.utr})`,
    {
      utr: obs.utr,
      senderVpa: obs.senderVpa,
      verificationSource: obs.source,
      matchedObservation: obs._id,
    }
  );

  if (approval.alreadyProcessed) return null;
  return approval;
}

const ENV_FILE_PATH = path.join(__dirname, '..', '.env');

function getObserverCredentials() {
  const obsUser = String(process.env.OBSERVER_EMAIL_USER || '').trim();
  const obsPass = String(process.env.OBSERVER_EMAIL_PASS || '').replace(/\s+/g, '');
  if (obsUser && obsPass) {
    return { user: obsUser, pass: obsPass, isDedicated: true };
  }
  const fallbackUser = String(process.env.EMAIL_USER || '').trim();
  const fallbackPass = String(process.env.EMAIL_PASS || '').replace(/\s+/g, '');
  return { user: fallbackUser, pass: fallbackPass, isDedicated: false };
}

// Live Gmail IMAP Poller state
const observerState = {
  enabled: Boolean((process.env.OBSERVER_EMAIL_USER && process.env.OBSERVER_EMAIL_PASS) || (process.env.EMAIL_USER && process.env.EMAIL_PASS)),
  running: false,
  lastPollAt: null,
  lastError: '',
  observedCount: 0,
  autoApprovedCount: 0,
};

let inFlightSync = null;
let pollTimer = null;
const scannedNonPaymentUids = new Set();

function persistEnvVar(content, key, value) {
  const line = `${key}=${value}`;
  const regex = new RegExp(`^${key}=.*$`, 'm');
  if (regex.test(content)) {
    return content.replace(regex, line);
  }
  return `${content.trimEnd()}\n${line}\n`;
}

async function testAndSaveObserverCredentials({ email, appPassword }) {
  const cleanUser = String(email || '').trim().toLowerCase();
  const cleanPass = String(appPassword || '').replace(/\s+/g, '').trim();
  if (!cleanUser || !cleanUser.includes('@')) {
    throw new Error('Valid Gmail address is required');
  }
  if (!cleanPass || cleanPass.length < 8) {
    throw new Error('Valid 16-letter Google App Password is required');
  }

  // Verify credentials directly against Gmail IMAP before saving
  const testClient = new ImapFlow({
    host: process.env.IMAP_HOST || 'imap.gmail.com',
    port: Number(process.env.IMAP_PORT || 993),
    secure: true,
    disableAutoIdle: true,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 25000,
    auth: { user: cleanUser, pass: cleanPass },
    logger: false,
  });
  testClient.on('error', () => {});
  await testClient.connect();
  await testClient.logout().catch(() => {});

  process.env.OBSERVER_EMAIL_USER = cleanUser;
  process.env.OBSERVER_EMAIL_PASS = cleanPass;
  scannedNonPaymentUids.clear();
  observerState.enabled = true;
  observerState.lastError = '';

  try {
    if (fs.existsSync(ENV_FILE_PATH)) {
      let envContent = fs.readFileSync(ENV_FILE_PATH, 'utf8');
      envContent = persistEnvVar(envContent, 'OBSERVER_EMAIL_USER', cleanUser);
      envContent = persistEnvVar(envContent, 'OBSERVER_EMAIL_PASS', cleanPass);
      fs.writeFileSync(ENV_FILE_PATH, envContent, 'utf8');
    }
  } catch (err) {
    console.warn('Could not persist .env file (runtime updated):', err.message);
  }

  startGmailObserver();
  const syncResult = await syncGmailInboxOnce();
  return { observerStatus: getObserverStatus(), syncResult };
}

const PAYMENT_HEADER_HINT_REGEX =
  /fam|kotak|hdfc|sbi|icici|axis|paytm|gpay|google|phonepe|bhim|upi|bank|alert|transaction|payment|credit|paid|received|rs\.|inr|₹|transfer|razorpay|famapp|fampay|idfc|indusind|canara|pnb|union|federal|cred|yes|rbl|amazon|jupiter|fi\.money|onecard/i;

async function syncGmailInboxOnce({ manual = false } = {}) {
  const creds = getObserverCredentials();
  if (!creds.user || !creds.pass) {
    return { skipped: true, reason: 'EMAIL_CREDENTIALS_MISSING' };
  }
  if (inFlightSync) return inFlightSync;

  inFlightSync = (async () => {
    let minCandidateDate = new Date(Date.now() - 8 * 60 * 60 * 1000);
    if (!manual) {
      const oldestActive = await PaymentRequest.findOne({
        status: { $in: ['awaiting_payment', 'pending_verification'] },
      })
        .sort({ createdAt: 1 })
        .select('createdAt')
        .lean();

      if (!oldestActive) {
        return { skipped: true, reason: 'NO_ACTIVE_SESSION', processed: 0, approvedNow: 0 };
      }
      minCandidateDate = new Date(new Date(oldestActive.createdAt).getTime() - 120 * 1000);
    }

    const client = new ImapFlow({
      host: process.env.IMAP_HOST || 'imap.gmail.com',
      port: Number(process.env.IMAP_PORT || 993),
      secure: true,
      disableAutoIdle: true,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 25000,
      auth: {
        user: creds.user,
        pass: creds.pass,
      },
      logger: false,
    });

    client.on('error', (socketErr) => {
      observerState.lastError = socketErr?.message || 'IMAP socket warning';
    });

    let processed = 0;
    let approvedNow = 0;
    const downloadedMessages = [];

    try {
      await client.connect();
      const lock = await client.getMailboxLock('INBOX');
      try {
        const rawUids = await client.search({ since: minCandidateDate }, { uid: true });
        const recentUids = [...rawUids].sort((a, b) => a - b).slice(-12);

        if (recentUids.length > 0) {
          const acctFingerprints = recentUids.map((u) => `GMAIL:${creds.user.toLowerCase()}:${u}`);
          const existingObs = await PaymentObservation.find({
            fingerprint: { $in: acctFingerprints },
          })
            .select('gmailUid')
            .lean();
          const seenSet = new Set(existingObs.map((o) => o.gmailUid));
          const unseenUids = recentUids.filter(
            (u) => !seenSet.has(u) && !scannedNonPaymentUids.has(`${creds.user}:${u}`)
          );

          if (unseenUids.length > 0) {
            // Phase 1: Lightweight envelope header check (avoids downloading pre-QR or non-payment attachments)
            const candidateUids = [];
            for await (const meta of client.fetch(unseenUids, { uid: true, envelope: true, size: true }, { uid: true })) {
              const fromAddr = meta.envelope?.from?.[0]?.address || '';
              const fromName = meta.envelope?.from?.[0]?.name || '';
              const quickSubj = meta.envelope?.subject || '';
              const msgSize = Number(meta.size || 0);
              const envDate = meta.envelope?.date ? new Date(meta.envelope.date) : null;

              if (
                msgSize > 524288 ||
                /presentify\s+(?:upi\s+verification|pay\s+gateway|fee\s+desk|auto-pay\s+ledger)|verify\s+upi\s+payment|auto-approved|delivery\s+status\s+notification|mailer-daemon/i.test(
                  `${fromAddr} ${quickSubj}`
                )
              ) {
                if (scannedNonPaymentUids.size > 500) scannedNonPaymentUids.clear();
                scannedNonPaymentUids.add(`${creds.user}:${meta.uid}`);
                continue;
              }

              if (!manual && envDate && envDate < minCandidateDate) {
                if (scannedNonPaymentUids.size > 500) scannedNonPaymentUids.clear();
                scannedNonPaymentUids.add(`${creds.user}:${meta.uid}`);
                continue;
              }

              const headerText = `${fromAddr} ${fromName} ${quickSubj}`;
              const looksLikePayment = PAYMENT_HEADER_HINT_REGEX.test(headerText);
              candidateUids.push({ uid: meta.uid, looksLikePayment });
            }

            // Phase 2: Fetch MIME bodies for matching candidates (plus newest 3 on manual scan) before logout
            let selected = candidateUids.filter((c) => c.looksLikePayment).map((c) => c.uid);
            if (manual) {
              const newestThree = candidateUids.slice(-3).map((c) => c.uid);
              selected = [...new Set([...selected, ...newestThree])];
            } else if (selected.length === 0) {
              // On live checkout poll, still check newest 2 recent post-QR emails even if bank header is unusual
              selected = candidateUids.slice(-2).map((c) => c.uid);
            }

            const batchUids = selected.slice(-8);
            if (batchUids.length > 0) {
              for await (const msg of client.fetch(
                batchUids,
                { uid: true, envelope: true, source: { start: 0, maxLength: 131072 } },
                { uid: true }
              )) {
                downloadedMessages.push({
                  uid: msg.uid,
                  envelope: msg.envelope,
                  source: msg.source,
                });
              }
            }
          }
        }
      } finally {
        lock.release();
      }
      await client.logout().catch(() => {});

      for (const msg of downloadedMessages) {
        const fromAddr = msg.envelope?.from?.[0]?.address || '';
        const quickSubj = msg.envelope?.subject || '';
        const parsed = await simpleParser(msg.source);
        const from = parsed.from?.text || fromAddr;
        const subject = parsed.subject || quickSubj;
        const rawText = (
          parsed.text ||
          (parsed.html ? parsed.html.replace(/<[^>]+>/g, ' ') : '')
        )
          .replace(/\s+/g, ' ')
          .trim();

        const obsData = parsePaymentEmail({
          uid: msg.uid,
          accountEmail: creds.user,
          from,
          subject,
          text: rawText,
          date: parsed.date || msg.envelope?.date,
          merchantUpiId: MERCHANT_UPI_ID,
        });

        if (!obsData) {
          if (scannedNonPaymentUids.size > 500) scannedNonPaymentUids.clear();
          scannedNonPaymentUids.add(`${creds.user}:${msg.uid}`);
          continue;
        }

        processed += 1;
        observerState.observedCount += 1;

        const res = await recordAndReconcileObservation(obsData);
        if (res.attributed) {
          approvedNow += 1;
          observerState.autoApprovedCount += 1;
          console.log(
            `[YouPI Auto-Approve] ₹${obsData.amount} (UTR: ${obsData.utr || 'N/A'}) -> Approved ${res.paymentRequest?._id}`
          );
        }
      }

      observerState.lastPollAt = new Date();
      observerState.lastError = '';
      return { processed, approvedNow };
    } catch (err) {
      observerState.lastError = err.message;
      try {
        client.close();
      } catch {}
      return { error: err.message, processed, approvedNow };
    } finally {
      inFlightSync = null;
    }
  })();

  return inFlightSync;
}

function scheduleNextPoll(delayMs = 5000) {
  if (pollTimer) clearTimeout(pollTimer);
  pollTimer = setTimeout(async () => {
    try {
      const hasLiveSessions = await PaymentRequest.exists({
        status: { $in: ['awaiting_payment', 'pending_verification'] },
      });
      if (hasLiveSessions) {
        await syncGmailInboxOnce();
      }
      scheduleNextPoll(hasLiveSessions ? 4000 : 12000);
    } catch {
      scheduleNextPoll(15000);
    }
  }, delayMs);
}

function startGmailObserver() {
  const creds = getObserverCredentials();
  if (!creds.user || !creds.pass) {
    console.warn('[YouPI Observer] Disabled: EMAIL_USER or EMAIL_PASS not configured');
    return;
  }
  if (observerState.running) return;
  observerState.running = true;
  console.log('[YouPI Observer] Live auto-verification observer active');
  scheduleNextPoll(3000);
}

function getObserverStatus() {
  const creds = getObserverCredentials();
  return {
    ...observerState,
    running: observerState.running || Boolean(process.env.VERCEL && creds.user && creds.pass),
    configured: Boolean(creds.user && creds.pass),
    gatewayLabel: 'Presentify Official UPI',
  };
}

module.exports = {
  extractIntelligentAmount,
  parsePaymentEmail,
  recordAndReconcileObservation,
  tryMatchManualClaimWithObservations,
  testAndSaveObserverCredentials,
  syncGmailInboxOnce,
  startGmailObserver,
  getObserverStatus,
};
