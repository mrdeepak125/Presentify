import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Plus,
  Printer,
  QrCode,
  Radio,
  Receipt,
  RefreshCw,
  Search,
  Send,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Trash2,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import CountUp from '../reactbits/CountUp/CountUp';
import BlurText from '../reactbits/BlurText/BlurText';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const API_ORIGIN = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/api\/?$/, '');
const resolveAssetUrl = (url) => {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
};

const roundInr = (val) => Math.round((Number(val) || 0) * 100) / 100;

const FeeManagement = ({ userType }) => {
  const isAdmin = userType === 'admin';
  const [structures, setStructures] = useState([]);
  const [records, setRecords] = useState([]);
  const [classes, setClasses] = useState([]);
  const [summary, setSummary] = useState({});
  const [upiRequests, setUpiRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  // Admin manual payment & adjustment modals
  const [payModal, setPayModal] = useState(null);
  const [adjustModal, setAdjustModal] = useState(null);
  const [receiptModal, setReceiptModal] = useState(null);

  // Student YouPI-PG Auto-Verify & Advance Payment checkout modal
  const [upiModal, setUpiModal] = useState(null); // { mode: 'regular'|'advance', feeRecord?: rec }
  const [upiQrUrl, setUpiQrUrl] = useState('');
  const [startingSession, setStartingSession] = useState(false);
  const [checkingInbox, setCheckingInbox] = useState(false);
  const [syncingAdminGmail, setSyncingAdminGmail] = useState(false);
  const [activeClaim, setActiveClaim] = useState(null);
  const [recentObservations, setRecentObservations] = useState([]);
  const [observerStatus, setObserverStatus] = useState({ enabled: true, running: true });
  const [countdownSec, setCountdownSec] = useState(900);
  const [gatewayTab, setGatewayTab] = useState('upi');
  const [submittingUtr, setSubmittingUtr] = useState(false);
  const [notifyingPayer, setNotifyingPayer] = useState(false);
  const [reviewingClaimId, setReviewingClaimId] = useState(null);
  const [claimRemarks, setClaimRemarks] = useState({});

  const [statusFilter, setStatusFilter] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [search, setSearch] = useState('');

  const [structForm, setStructForm] = useState({
    title: '',
    semester: 4,
    class: '',
    academicYear: '2026-27',
    tuitionFee: 45000,
    labFee: 5000,
    libraryFee: 2000,
    examFee: 2500,
    miscFee: 1000,
    dueDate: (() => {
      const d = new Date();
      d.setDate(d.getDate() + 30);
      return d.toISOString().split('T')[0];
    })(),
    description: '',
  });

  const [payForm, setPayForm] = useState({
    amount: '',
    method: 'UPI',
    transactionRef: '',
    note: '',
  });

  const [upiForm, setUpiForm] = useState({
    amount: '',
    utr: '',
    payerUpi: '',
    title: '',
    semester: 4,
    note: '',
    screenshot: null,
  });

  const [adjustForm, setAdjustForm] = useState({
    discount: 0,
    discountReason: '',
    fineAmount: 0,
    dueDate: '',
  });

  useEffect(() => {
    if (isAdmin) {
      api.get('/admin/classes').then((r) => setClasses(r.data || [])).catch(() => {});
    }
  }, [isAdmin]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (isAdmin) {
        const [stRes, recRes] = await Promise.all([
          api.get('/fees/structures'),
          api.get('/fees/records', {
            params: {
              ...(statusFilter ? { status: statusFilter } : {}),
              ...(classFilter ? { class: classFilter } : {}),
            },
          }),
        ]);
        setStructures(stRes.data || []);
        setRecords(recRes.data?.records || []);
        setSummary(recRes.data?.summary || {});
        if (recRes.data?.observerStatus) setObserverStatus(recRes.data.observerStatus);
        setUpiRequests(recRes.data?.upiRequests || []);
        setRecentObservations(recRes.data?.recentObservations || []);
      } else {
        const res = await api.get('/fees/my');
        setRecords(res.data?.records || []);
        setSummary(res.data?.summary || {});
        if (res.data?.observerStatus) setObserverStatus(res.data.observerStatus);
        setUpiRequests(res.data?.upiRequests || []);
      }
    } catch {
      toast.error('Failed to load fee details');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, statusFilter, classFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Use backend-generated dynamic UPI intent URL strictly (never exposes raw merchant VPA in UI)
  const upiIntentUrl = activeClaim?.upiIntentUrl || '';

  useEffect(() => {
    if (!upiIntentUrl) {
      setUpiQrUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(upiIntentUrl, { width: 220, margin: 1, color: { dark: '#0f172a', light: '#ffffff' } })
      .then((url) => {
        if (!cancelled) setUpiQrUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [upiIntentUrl]);

  // Countdown clock for active awaiting_payment YouPI session
  useEffect(() => {
    if (!activeClaim?.expiresAt || activeClaim.status !== 'awaiting_payment') return undefined;
    const updateClock = () => {
      const diff = Math.max(0, Math.floor((new Date(activeClaim.expiresAt).getTime() - Date.now()) / 1000));
      setCountdownSec(diff);
    };
    updateClock();
    const t = setInterval(updateClock, 1000);
    return () => clearInterval(t);
  }, [activeClaim]);

  // YouPI-PG Live Polling: checks Gmail IMAP observer status every 2.5s until approved/rejected/expired
  useEffect(() => {
    if (
      !activeClaim ||
      (activeClaim.status !== 'awaiting_payment' && activeClaim.status !== 'pending_verification')
    ) {
      return undefined;
    }
    const timer = setInterval(async () => {
      try {
        const res = await api.get(`/fees/upi-requests/${activeClaim._id}/status`, {
          params: { sync: '1' },
        });
        const updated = res.data;
        if (updated && updated.status !== activeClaim.status) {
          setActiveClaim(updated);
          if (updated.status === 'approved') {
            toast.success(`Payment auto-verified! Receipt ${updated.receiptNo || ''} generated.`);
          } else if (updated.status === 'rejected') {
            toast.error('Payment claim was rejected by admin.');
          } else if (updated.status === 'expired') {
            toast.error('Session expired. Generate a fresh QR to pay.');
          }
          loadData();
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [activeClaim, loadData]);

  const startLiveSession = async ({ mode, feeRecord, amount, title, semester, expectedPayerUpi, payerEmail }) => {
    const numAmt = Number(amount);
    if (!numAmt || numAmt <= 0) {
      toast.error('Enter a valid amount (minimum ₹1)');
      return;
    }
    setStartingSession(true);
    try {
      const res = await api.post('/fees/upi-session', {
        feeRecordId: feeRecord?._id || '',
        amount: numAmt,
        paymentType: mode || 'regular',
        title,
        semester,
        expectedPayerUpi: expectedPayerUpi || '',
        payerEmail: payerEmail || '',
        clientOrigin: window.location.origin,
      });
      setActiveClaim(res.data?.paymentRequest || null);
      if (res.data?.adjustedForCollision) {
        toast(`Unique verification amount ₹${res.data.paymentRequest.amount.toFixed(2)} assigned so concurrent payments never collide!`, {
          icon: '🔒',
        });
      }
      if (res.data?.observerStatus) setObserverStatus(res.data.observerStatus);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to start UPI payment session');
    } finally {
      setStartingSession(false);
    }
  };

  const handleNotifyPayer = async (e) => {
    e.preventDefault();
    if (!activeClaim?._id) return;
    setNotifyingPayer(true);
    try {
      const res = await api.post(`/fees/upi-requests/${activeClaim._id}/notify-payer`, {
        expectedPayerUpi: upiForm.payerUpi,
        payerEmail: upiForm.payerEmail || '',
        clientOrigin: window.location.origin,
      });
      if (res.data?.paymentRequest) setActiveClaim(res.data.paymentRequest);
      toast.success(res.data?.message || 'Payment request updated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send payer request');
    } finally {
      setNotifyingPayer(false);
    }
  };

  const openUpiCheckout = async (mode, rec = null) => {
    const userObj = JSON.parse(localStorage.getItem('user') || '{}');
    const initTitle = rec
      ? rec.feeStructure?.title || `Semester ${rec.semester} Fee`
      : `Advance Fee Deposit (Sem ${userObj.semester || 1})`;
    const initSem = rec ? rec.semester : userObj.semester || 1;
    const initAmt = rec ? rec.pendingAmount : 5000;

    setActiveClaim(null);
    setGatewayTab('upi');
    setUpiModal({ mode, feeRecord: rec });
    setUpiForm({
      amount: initAmt,
      utr: '',
      payerUpi: '',
      payerEmail: '',
      title: initTitle,
      semester: initSem,
      note: rec ? '' : 'Advance fee payment',
      screenshot: null,
    });

    // For regular pending fee invoice, immediately spin up a YouPI live QR session for pendingAmount
    if (mode === 'regular' && rec) {
      await startLiveSession({
        mode: 'regular',
        feeRecord: rec,
        amount: rec.pendingAmount,
        title: initTitle,
        semester: initSem,
      });
    }
  };

  const handleCancelSession = async () => {
    if (activeClaim?._id && activeClaim.status === 'awaiting_payment') {
      try {
        await api.post(`/fees/upi-requests/${activeClaim._id}/cancel`);
        toast('Payment session cancelled');
        loadData();
      } catch {
        // Ignore cancel failure
      }
    }
    setUpiModal(null);
    setActiveClaim(null);
  };

  const handleCheckEmailNow = async () => {
    if (!activeClaim?._id) return;
    setCheckingInbox(true);
    try {
      const res = await api.post(`/fees/upi-requests/${activeClaim._id}/check-email`);
      if (res.data?.observerStatus) setObserverStatus(res.data.observerStatus);
      const updated = res.data?.paymentRequest;
      if (updated) {
        setActiveClaim(updated);
        if (updated.status === 'approved') {
          toast.success(`Payment verified! Receipt ${updated.receiptNo || ''} ready.`);
          loadData();
        } else {
          toast('Checked payment status — waiting for bank/UPI credit alert...', { icon: '📬' });
        }
      }
    } catch {
      toast.error('Failed to check payment status');
    } finally {
      setCheckingInbox(false);
    }
  };

  const handleClaimUtr = async (e) => {
    e.preventDefault();
    if (!activeClaim?._id || !upiForm.utr?.trim()) {
      toast.error('Enter your 12-digit UTR / UPI Reference Number');
      return;
    }
    setSubmittingUtr(true);
    try {
      const res = await api.patch(`/fees/upi-requests/${activeClaim._id}/claim-utr`, {
        utr: upiForm.utr.trim(),
        payerUpi: upiForm.payerUpi?.trim() || '',
        note: upiForm.note?.trim() || '',
      });
      if (res.data?.paymentRequest) {
        setActiveClaim(res.data.paymentRequest);
      }
      toast.success(res.data?.message || 'Payment verified via UTR!');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'UTR verification failed');
    } finally {
      setSubmittingUtr(false);
    }
  };

  const handleAdminSyncGmail = async () => {
    setSyncingAdminGmail(true);
    try {
      const res = await api.post('/fees/sync-gmail');
      toast.success(
        `Payments synced • ${res.data?.syncResult?.approvedNow || 0} auto-approved`
      );
      loadData();
    } catch {
      toast.error('Failed to sync payment status');
    } finally {
      setSyncingAdminGmail(false);
    }
  };

  const handleAdminReviewClaim = async (claimId, action) => {
    setReviewingClaimId(claimId);
    try {
      const res = await api.patch(`/fees/upi-requests/${claimId}/review`, {
        action,
        remarks: claimRemarks[claimId] || '',
      });
      toast.success(res.data?.message || `Claim ${action}d`);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Review failed');
    } finally {
      setReviewingClaimId(null);
    }
  };

  const createStructure = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/fees/structures', structForm);
      toast.success(`Fee structure created & assigned to ${res.data.assignedCount} student(s)`);
      setShowCreate(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create fee structure');
    }
  };

  const syncStructure = async (id) => {
    try {
      const res = await api.post(`/fees/structures/${id}/sync`);
      toast.success(res.data?.message || 'Synced missing students');
      loadData();
    } catch {
      toast.error('Failed to sync students');
    }
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post(`/fees/records/${payModal._id}/pay`, payForm);
      toast.success('Payment recorded & official receipt generated!');
      setPayModal(null);
      setReceiptModal({
        receipt: res.data.receipt,
        record: res.data.record,
      });
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment failed');
    }
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/fees/records/${adjustModal._id}/adjust`, adjustForm);
      toast.success('Fee concession / fine updated');
      setAdjustModal(null);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update adjustment');
    }
  };

  const deleteStructure = async (id) => {
    if (!window.confirm('Delete this fee structure and all student ledgers under it?')) return;
    try {
      await api.delete(`/fees/structures/${id}`);
      toast.success('Fee structure deleted');
      loadData();
    } catch {
      toast.error('Delete failed');
    }
  };

  const exportFeeCSV = () => {
    const headers = [
      'Student',
      'ID',
      'Class',
      'Semester',
      'Total',
      'Discount',
      'Fine',
      'Paid',
      'Pending',
      'Due Date',
      'Status',
    ];
    const rows = filteredRecords.map((r) => [
      r.student?.name || 'Student',
      r.student?.profile?.uniqueId || '',
      r.class,
      r.semester,
      r.totalAmount,
      r.discount || 0,
      r.fineAmount || 0,
      r.paidAmount,
      r.pendingAmount,
      new Date(r.dueDate).toLocaleDateString(),
      r.status,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'college_fee_report.csv';
    a.click();
  };

  const computedTotal =
    Number(structForm.tuitionFee || 0) +
    Number(structForm.labFee || 0) +
    Number(structForm.libraryFee || 0) +
    Number(structForm.examFee || 0) +
    Number(structForm.miscFee || 0);

  const filteredRecords = records.filter((rec) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (rec.student?.name || '').toLowerCase().includes(q) ||
      (rec.student?.profile?.uniqueId || '').toLowerCase().includes(q) ||
      (rec.class || '').toLowerCase().includes(q) ||
      (rec.feeStructure?.title || '').toLowerCase().includes(q)
    );
  });

  const pendingClaims = upiRequests.filter(
    (c) => c.status === 'pending_verification' || c.status === 'awaiting_payment'
  );

  const fmtTimer = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              Tuition & Verified UPI Financial Ledger
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text="Fee & Receipt Management" delay={40} trigger="load" />
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-2 text-xs font-semibold text-[#17b88b]">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              Auto-Verify Gateway: {observerStatus.enabled ? 'Active' : 'Ready'}
            </span>
            {!isAdmin && (
              <button
                type="button"
                onClick={() => openUpiCheckout('advance', null)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer shadow-sm"
              >
                <Sparkles className="h-4 w-4" />
                Advance Fee Payment
              </button>
            )}

            {isAdmin && records.length > 0 && (
              <button
                type="button"
                onClick={exportFeeCSV}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold hover:border-[#17b88b] dark:border-white/10 dark:bg-[#202124] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Fee Report CSV
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowCreate((v) => !v)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {showCreate ? 'Close Form' : 'New Fee Structure'}
              </button>
            )}
          </div>
        </div>
      </RevealSection>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <ThemeCard className="!p-4 overflow-hidden">
          <div className="text-xs font-medium text-slate-500">Total Billed</div>
          <div className="mt-1 text-lg sm:text-xl lg:text-2xl font-bold font-mono-num truncate">
            <CountUp
              to={roundInr(summary.totalBilled || 0)}
              decimals={roundInr(summary.totalBilled || 0) % 1 !== 0 ? 2 : 0}
              prefix="₹"
              separator=","
              trigger="load"
            />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4 overflow-hidden">
          <div className="text-xs font-medium text-slate-500">Collected / Paid</div>
          <div className="mt-1 text-lg sm:text-xl lg:text-2xl font-bold font-mono-num text-[#17b88b] truncate">
            <CountUp
              to={roundInr(isAdmin ? summary.totalCollected || 0 : summary.totalPaid || 0)}
              decimals={roundInr(isAdmin ? summary.totalCollected || 0 : summary.totalPaid || 0) % 1 !== 0 ? 2 : 0}
              prefix="₹"
              separator=","
              trigger="load"
            />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4 overflow-hidden">
          <div className="text-xs font-medium text-slate-500">Pending Dues</div>
          <div className="mt-1 text-lg sm:text-xl lg:text-2xl font-bold font-mono-num text-amber-600 dark:text-amber-400 truncate">
            <CountUp
              to={roundInr(summary.totalPending || 0)}
              decimals={roundInr(summary.totalPending || 0) % 1 !== 0 ? 2 : 0}
              prefix="₹"
              separator=","
              trigger="load"
            />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4 overflow-hidden">
          <div className="text-xs font-medium text-slate-500 truncate">
            {isAdmin
              ? `${pendingClaims.length} Pending UPI Claim(s)`
              : `Overdue Semesters (${summary.overdueCount || 0})`}
          </div>
          <div className="mt-1 text-lg sm:text-xl lg:text-2xl font-bold font-mono-num text-rose-500 truncate">
            <CountUp to={isAdmin ? pendingClaims.length : summary.overdueCount || 0} trigger="load" />
          </div>
        </ThemeCard>
      </div>

      {/* Admin: YouPI Auto-Verified Gmail Alerts, Account Connect & Transaction Feed */}
      {isAdmin && (
        <ThemeCard className="!p-5 border-emerald-500/20 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#17b88b]" />
                Auto-Verified UPI Transactions
              </h3>
              <p className="text-xs text-slate-500">
                Real-time automated payment verification active for campus fee receipts
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={syncingAdminGmail}
                onClick={handleAdminSyncGmail}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#17b88b]/30 bg-[#17b88b]/10 px-3 py-1.5 text-xs font-semibold text-[#17b88b] hover:bg-[#17b88b]/20 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncingAdminGmail ? 'animate-spin' : ''}`} />
                {syncingAdminGmail ? 'Syncing...' : 'Refresh & Sync Payments'}
              </button>
              <StatusPill status="success">
                {observerStatus.autoApprovedCount || 0} Auto-Approved
              </StatusPill>
            </div>
          </div>

          {recentObservations.length > 0 && (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                Recent Auto-Verified Bank / UPI Alerts ({recentObservations.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                {recentObservations.slice(0, 6).map((obs) => (
                  <div
                    key={obs._id}
                    className="rounded-lg border border-slate-200/70 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#181818]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num font-bold text-[#17b88b]">
                        ₹{Number(obs.amount).toLocaleString('en-IN')}
                      </span>
                      <StatusPill
                        status={obs.attributionStatus === 'ATTRIBUTED' ? 'success' : 'neutral'}
                      >
                        {obs.attributionStatus === 'ATTRIBUTED' ? 'Matched' : obs.attributionStatus}
                      </StatusPill>
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono-num truncate mt-0.5">
                      UTR: {obs.utr || 'N/A'} • {new Date(obs.observedAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">
            {upiRequests.slice(0, 15).map((req) => (
              <div
                key={req._id}
                className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-white/5"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">{req.student?.name || 'Student'}</span>
                    <span className="font-mono-num text-xs text-slate-400">
                      #{req.student?.profile?.uniqueId || 'N/A'} • {req.class}
                    </span>
                    <StatusPill status={req.paymentType === 'advance' ? 'info' : 'neutral'}>
                      {req.paymentType === 'advance' ? 'Advance Fee' : 'Semester Fee'}
                    </StatusPill>
                    <StatusPill
                      status={
                        req.status === 'approved'
                          ? 'success'
                          : req.status === 'rejected'
                          ? 'danger'
                          : 'warning'
                      }
                    >
                      {req.status === 'pending_verification' ? 'Pending Verification' : req.status}
                    </StatusPill>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-3">
                    <span>
                      <strong>{req.title}</strong>
                    </span>
                    <span className="font-mono-num font-bold text-[#17b88b]">
                      ₹{Number(req.amount).toLocaleString('en-IN')}
                    </span>
                    <span className="font-mono-num">UTR: {req.utr}</span>
                    {req.payerUpi && <span className="font-mono-num">From: {req.payerUpi}</span>}
                    {req.screenshotUrl && (
                      <a
                        href={resolveAssetUrl(req.screenshotUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#17b88b] hover:underline font-semibold"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Proof
                      </a>
                    )}
                  </div>
                </div>

                {req.status === 'pending_verification' || req.status === 'awaiting_payment' ? (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <input
                      type="text"
                      placeholder="Note (optional)"
                      value={claimRemarks[req._id] || ''}
                      onChange={(e) => setClaimRemarks({ ...claimRemarks, [req._id]: e.target.value })}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-white/10 dark:bg-[#181818]"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={reviewingClaimId === req._id}
                        onClick={() => handleAdminReviewClaim(req._id, 'approve')}
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#17b88b] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {reviewingClaimId === req._id ? 'Working...' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        disabled={reviewingClaimId === req._id}
                        onClick={() => handleAdminReviewClaim(req._id, 'reject')}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-500 font-mono-num shrink-0">
                    {req.receiptNo ? `Receipt: ${req.receiptNo}` : req.reviewRemarks}
                  </div>
                )}
              </div>
            ))}
          </div>
        </ThemeCard>
      )}

      {/* Student: Submitted UPI Claims Status */}
      {!isAdmin && upiRequests.length > 0 && (
        <ThemeCard className="!p-5">
          <h3 className="font-display text-base font-bold mb-3 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#17b88b]" />
            My UPI Payment Verifications
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {upiRequests.map((req) => (
              <div
                key={req._id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/5"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-xs truncate">{req.title}</span>
                    <StatusPill
                      status={
                        req.status === 'approved'
                          ? 'success'
                          : req.status === 'rejected'
                          ? 'danger'
                          : 'warning'
                      }
                    >
                      {req.status === 'awaiting_payment'
                        ? 'Awaiting UPI Payment'
                        : req.status === 'pending_verification'
                        ? 'Verifying UTR / Email'
                        : req.status}
                    </StatusPill>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono-num truncate">
                    ₹{Number(req.amount).toLocaleString('en-IN')}
                    {req.utr ? ` • UTR: ${req.utr}` : req.orderRef ? ` • ${req.orderRef}` : ''}
                    {req.receiptNo ? ` • Receipt: ${req.receiptNo}` : ''}
                  </div>
                </div>
                {(req.status === 'pending_verification' || req.status === 'awaiting_payment') && (
                  <button
                    type="button"
                    onClick={() => {
                      setUpiModal({ mode: req.paymentType, feeRecord: null });
                      setActiveClaim(req);
                    }}
                    className="rounded-lg border border-[#17b88b]/30 bg-[#17b88b]/10 px-2.5 py-1 text-[11px] font-semibold text-[#17b88b] hover:bg-[#17b88b]/20 cursor-pointer shrink-0"
                  >
                    Open Live QR
                  </button>
                )}
              </div>
            ))}
          </div>
        </ThemeCard>
      )}

      {/* Create Fee Structure (Admin) */}
      {isAdmin && showCreate && (
        <RevealSection>
          <ThemeCard>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold">Create Semester Fee Structure</h3>
              <span className="font-mono-num text-sm font-bold text-[#17b88b]">
                Total: ₹{computedTotal.toLocaleString('en-IN')}
              </span>
            </div>
            <form onSubmit={createStructure} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Structure Title *</label>
                  <input
                    type="text"
                    required
                    value={structForm.title}
                    onChange={(e) => setStructForm({ ...structForm, title: e.target.value })}
                    placeholder="e.g., B.Tech Semester 4 Fee"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Class (or All) *</label>
                  <input
                    type="text"
                    required
                    list="fee-classes-list"
                    value={structForm.class}
                    onChange={(e) => setStructForm({ ...structForm, class: e.target.value })}
                    placeholder="CSE-4A or All"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  />
                  <datalist id="fee-classes-list">
                    <option value="All" />
                    {classes.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Due Date *</label>
                  <input
                    type="date"
                    required
                    value={structForm.dueDate}
                    onChange={(e) => setStructForm({ ...structForm, dueDate: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>

                {[
                  ['tuitionFee', 'Tuition Fee (₹)'],
                  ['labFee', 'Lab Fee (₹)'],
                  ['libraryFee', 'Library Fee (₹)'],
                  ['examFee', 'Exam Fee (₹)'],
                  ['miscFee', 'Misc Fee (₹)'],
                  ['semester', 'Semester'],
                ].map(([key, label]) => (
                  <div key={key}>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">{label}</label>
                    <input
                      type="number"
                      min="0"
                      value={structForm[key]}
                      onChange={(e) => setStructForm({ ...structForm, [key]: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono-num dark:border-white/10 dark:bg-[#181818]"
                    />
                  </div>
                ))}
              </div>
              <button
                type="submit"
                className="rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] cursor-pointer"
              >
                Publish & Assign Fee Ledgers
              </button>
            </form>
          </ThemeCard>
        </RevealSection>
      )}

      {/* Admin Fee Structures Strip */}
      {isAdmin && structures.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {structures.map((st) => (
            <ThemeCard key={st._id} className="!p-4">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#17b88b]">
                    Sem {st.semester} • {st.class}
                  </span>
                  <h4 className="font-bold text-sm mt-0.5">{st.title}</h4>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => syncStructure(st._id)}
                    title="Sync missing students in this class"
                    className="rounded-lg p-1 text-slate-400 hover:text-[#17b88b] cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteStructure(st._id)}
                    className="rounded-lg p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="font-mono-num text-xl font-bold">
                  ₹{st.totalAmount.toLocaleString('en-IN')}
                </span>
                <span className="text-xs text-slate-500">
                  Due {new Date(st.dueDate).toLocaleDateString()}
                </span>
              </div>
            </ThemeCard>
          ))}
        </div>
      )}

      {/* Search & Filter Bar */}
      {isAdmin && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {['', 'paid', 'partial', 'pending', 'overdue'].map((st) => (
              <button
                key={st || 'all'}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#17b88b] text-white'
                    : 'border border-slate-200 bg-white text-slate-600 dark:border-white/10 dark:bg-[#202124] dark:text-slate-300'
                }`}
              >
                {st ? st.charAt(0).toUpperCase() + st.slice(1) : 'All Ledgers'}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold dark:border-white/10 dark:bg-[#202124]"
            >
              <option value="">All Classes</option>
              {classes.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student / ID..."
                className="rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs dark:border-white/10 dark:bg-[#202124]"
              />
            </div>
          </div>
        </div>
      )}

      {/* Fee Records & Payment History */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading fee ledgers...</div>
      ) : filteredRecords.length === 0 ? (
        <div className="space-y-4">
          <EmptyState
            icon={Wallet}
            title="No fee ledgers assigned yet"
            description={
              isAdmin
                ? 'Create a semester fee structure to generate student payment ledgers.'
                : 'No pending semester fee invoices yet. You can still deposit an Advance Fee Payment via UPI anytime.'
            }
          />
          {!isAdmin && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => openUpiCheckout('advance', null)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] cursor-pointer"
              >
                <QrCode className="h-4 w-4" />
                Pay Advance Fee via UPI
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRecords.map((rec) => {
            const fs = rec.feeStructure;
            const breakdownItems = fs
              ? [
                  ['Tuition', fs.tuitionFee],
                  ['Lab', fs.labFee],
                  ['Library', fs.libraryFee],
                  ['Exam', fs.examFee],
                  ['Misc', fs.miscFee],
                ].filter(([, amt]) => Number(amt) > 0)
              : [];

            return (
              <ThemeCard key={rec._id}>
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-display text-base font-bold">
                        {fs?.title || `Semester ${rec.semester} Fee`}
                      </h4>
                      <StatusPill
                        status={
                          rec.status === 'paid'
                            ? 'success'
                            : rec.status === 'overdue'
                            ? 'danger'
                            : rec.status === 'partial'
                            ? 'info'
                            : 'warning'
                        }
                      >
                        {rec.status}
                      </StatusPill>
                    </div>
                    {isAdmin && (
                      <p className="text-xs text-slate-500">
                        {rec.student?.name} (#{rec.student?.profile?.uniqueId || 'N/A'}) • {rec.class}
                      </p>
                    )}

                    {/* Itemized Fee Heads */}
                    {breakdownItems.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {breakdownItems.map(([lbl, val]) => (
                          <span
                            key={lbl}
                            className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-mono-num text-slate-600 dark:bg-white/5 dark:text-slate-300"
                          >
                            {lbl}: ₹{Number(val).toLocaleString('en-IN')}
                          </span>
                        ))}
                        {rec.discount > 0 && (
                          <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-mono-num text-[#17b88b]">
                            Concession: -₹{rec.discount.toLocaleString('en-IN')}
                          </span>
                        )}
                        {rec.fineAmount > 0 && (
                          <span className="rounded-md bg-rose-500/10 px-2 py-0.5 text-[11px] font-mono-num text-rose-500">
                            Fine: +₹{rec.fineAmount.toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-4 text-xs text-slate-500">
                      <span>
                        Net Total:{' '}
                        <strong className="font-mono-num text-slate-900 dark:text-white">
                          ₹{rec.totalAmount.toLocaleString('en-IN')}
                        </strong>
                      </span>
                      <span>
                        Paid:{' '}
                        <strong className="font-mono-num text-[#17b88b]">
                          ₹{rec.paidAmount.toLocaleString('en-IN')}
                        </strong>
                      </span>
                      <span>
                        Pending:{' '}
                        <strong className="font-mono-num text-amber-600 dark:text-amber-400">
                          ₹{rec.pendingAmount.toLocaleString('en-IN')}
                        </strong>
                      </span>
                      <span>Due: {new Date(rec.dueDate).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setAdjustModal(rec);
                          setAdjustForm({
                            discount: rec.discount || 0,
                            discountReason: rec.discountReason || '',
                            fineAmount: rec.fineAmount || 0,
                            dueDate: rec.dueDate ? new Date(rec.dueDate).toISOString().split('T')[0] : '',
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:border-[#17b88b] dark:border-white/10 cursor-pointer"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        Adjust / Discount
                      </button>
                    )}

                    {rec.pendingAmount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (isAdmin) {
                            setPayModal(rec);
                            setPayForm({
                              amount: rec.pendingAmount,
                              method: 'UPI',
                              transactionRef: '',
                              note: '',
                            });
                          } else {
                            openUpiCheckout('regular', rec);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        {isAdmin ? 'Record Payment' : 'Pay via UPI'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Payment History & Receipts */}
                {rec.payments?.length > 0 && (
                  <div className="mt-4 border-t border-slate-200/70 pt-3 dark:border-white/10">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Payment History & Receipts
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {rec.payments.map((p, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between rounded-xl border border-slate-200/70 bg-slate-50/60 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5"
                        >
                          <div>
                            <div className="font-mono-num font-bold text-[#17b88b]">{p.receiptNo}</div>
                            <div className="text-slate-500">
                              ₹{p.amount.toLocaleString('en-IN')} • {p.method} •{' '}
                              {new Date(p.paidAt).toLocaleDateString()}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setReceiptModal({ receipt: p, record: rec })}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/60 hover:text-slate-900 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                            title="View Official Receipt"
                          >
                            <Receipt className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </ThemeCard>
            );
          })}
        </div>
      )}

      {/* YouPI-PG V2 Hosted Checkout Modal (2-Column Gateway Portal UI) */}
      {upiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 overflow-y-auto">
          <div className="my-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden dark:border-white/10 dark:bg-[#202124]">
            {/* YouPI-PG Branded Gateway Header */}
            <div className="bg-gradient-to-r from-[#0e8c6a] to-[#17b88b] px-6 py-4 text-white flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-90 flex items-center gap-1.5">
                  <Radio className="h-3 w-3 animate-pulse" />
                  YouPI-PG V2 • 0% Gateway Fee • Direct Bank Settlement
                </div>
                <h3 className="font-display text-lg font-bold mt-0.5">
                  {upiModal.mode === 'advance' ? 'Advance Fee Deposit' : 'Pay Semester Fee via YouPI Gateway'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUpiModal(null);
                  setActiveClaim(null);
                }}
                className="rounded-lg p-1.5 hover:bg-white/15 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {activeClaim ? (
              <div className="p-5 sm:p-6 space-y-4 max-h-[85vh] overflow-y-auto">
                {/* Top Gateway Health & Timer Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-white/10 dark:bg-white/5">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Gateway Healthy • Direct UPI Auto-Reconciliation
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-[11px] text-slate-500">{activeClaim.orderRef}</span>
                    {activeClaim.status === 'awaiting_payment' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-mono-num text-xs font-bold text-amber-600 dark:text-amber-400">
                        <Clock className="h-3 w-3" />
                        {fmtTimer(countdownSec)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Live State A: Active YouPI-PG 2-Column Payment Portal */}
                {activeClaim.status === 'awaiting_payment' && (
                  <div className="grid grid-cols-1 md:grid-cols-[215px_1fr] gap-4">
                    {/* Left Payment Method Sidebar (YouPI-PG Desktop Method Cards) */}
                    <div className="space-y-3">
                      <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/8 p-3.5 space-y-1">
                        <div className="text-[11px] font-semibold text-slate-500">Payable via YouPI-PG</div>
                        <div className="font-mono-num text-2xl font-bold text-[#17b88b]">
                          ₹{Number(activeClaim.amount).toLocaleString('en-IN', {
                            minimumFractionDigits: Number(activeClaim.amount) % 1 !== 0 ? 2 : 0,
                            maximumFractionDigits: 2,
                          })}
                        </div>
                        {activeClaim.requestedAmount > 0 && activeClaim.amount !== activeClaim.requestedAmount && (
                          <div className="text-[10px] font-medium text-amber-700 dark:text-amber-300 leading-snug">
                            Credits exact ₹{Number(activeClaim.requestedAmount).toLocaleString('en-IN')} to your ledger (unique paise isolates concurrent students).
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                          Payment Methods
                        </div>
                        {[
                          { id: 'upi', title: 'UPI QR & Apps', sub: 'GPay, PhonePe, Paytm, CRED', icon: QrCode },
                          { id: 'share', title: 'Friend / Parent Link', sub: 'WhatsApp, Email or Link', icon: Share2 },
                          { id: 'utr', title: 'UTR Recovery', sub: 'Paid manually? Verify UTR', icon: Receipt },
                        ].map((tab) => {
                          const IconComp = tab.icon;
                          const isSelected = gatewayTab === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setGatewayTab(tab.id)}
                              className={`w-full text-left rounded-xl border p-2.5 transition cursor-pointer ${
                                isSelected
                                  ? 'border-[#17b88b] bg-[#17b88b]/10 shadow-xs'
                                  : 'border-slate-200/80 bg-white hover:border-[#17b88b]/50 dark:border-white/10 dark:bg-[#181818]'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <IconComp className={`h-4 w-4 ${isSelected ? 'text-[#17b88b]' : 'text-slate-400'}`} />
                                <span className="text-xs font-bold">{tab.title}</span>
                              </div>
                              <div className="text-[10px] text-slate-500 mt-0.5 pl-6">{tab.sub}</div>
                            </button>
                          );
                        })}
                      </div>

                      {upiModal.feeRecord && upiModal.feeRecord.pendingAmount > 100 && (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={startingSession}
                            onClick={() =>
                              startLiveSession({
                                mode: 'regular',
                                feeRecord: upiModal.feeRecord,
                                amount: upiModal.feeRecord.pendingAmount,
                                title: upiForm.title,
                                semester: upiForm.semester,
                              })
                            }
                            className="flex-1 rounded-lg border border-slate-200 py-1.5 text-[10px] font-semibold hover:border-[#17b88b] dark:border-white/10 cursor-pointer"
                          >
                            Full ₹{upiModal.feeRecord.pendingAmount.toLocaleString('en-IN')}
                          </button>
                          <button
                            type="button"
                            disabled={startingSession}
                            onClick={() =>
                              startLiveSession({
                                mode: 'regular',
                                feeRecord: upiModal.feeRecord,
                                amount: Math.round(upiModal.feeRecord.pendingAmount / 2),
                                title: upiForm.title,
                                semester: upiForm.semester,
                              })
                            }
                            className="flex-1 rounded-lg border border-slate-200 py-1.5 text-[10px] font-semibold hover:border-[#17b88b] dark:border-white/10 cursor-pointer"
                          >
                            Pay 50%
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Right Active Gateway Workspace */}
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/5 space-y-3.5">
                      {gatewayTab === 'upi' && (
                        <>
                          <div className="flex flex-col sm:flex-row items-center gap-4">
                            <div className="flex flex-col items-center shrink-0">
                              {upiQrUrl ? (
                                <img
                                  src={upiQrUrl}
                                  alt="YouPI Live Payment QR"
                                  className="h-40 w-40 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs"
                                />
                              ) : (
                                <div className="h-40 w-40 flex items-center justify-center rounded-xl border border-dashed text-xs text-slate-400">
                                  Generating QR...
                                </div>
                              )}
                            </div>

                            <div className="w-full space-y-2.5">
                              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-1.5">
                                <ShieldCheck className="h-4 w-4 text-[#17b88b] shrink-0" />
                                <span className="text-xs font-bold text-[#17b88b] truncate">
                                  Presentify Campus Official UPI
                                </span>
                              </div>

                              <a
                                href={upiIntentUrl}
                                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#17b88b] px-3 py-2 text-xs font-semibold text-white hover:bg-[#149e77]"
                              >
                                <Smartphone className="h-3.5 w-3.5" />
                                Open Any UPI App (Mobile Tap)
                              </a>

                              <div className="grid grid-cols-3 gap-1.5">
                                {[
                                  ['tez://upi/pay?', 'GPay'],
                                  ['phonepe://pay?', 'PhonePe'],
                                  ['paytmmp://pay?', 'Paytm'],
                                  ['bhim://pay?', 'BHIM'],
                                  ['credpay://upi/pay?', 'CRED'],
                                  ['amazonpay://pay?', 'Amazon Pay'],
                                ].map(([prefix, lbl]) => (
                                  <a
                                    key={lbl}
                                    href={upiIntentUrl.replace(/^upi:\/\/pay\?/, prefix)}
                                    className="rounded-lg border border-slate-200 bg-white py-1.5 text-center text-[10px] font-semibold hover:border-[#17b88b] dark:border-white/10 dark:bg-[#181818]"
                                  >
                                    {lbl}
                                  </a>
                                ))}
                              </div>
                            </div>
                          </div>

                          {/* 3-Step YouPI Payment Instructions Guide */}
                          <div className="rounded-xl border border-slate-200/80 bg-white p-3 space-y-1.5 text-[11px] text-slate-600 dark:border-white/10 dark:bg-[#181818] dark:text-slate-300">
                            <div className="flex items-center gap-2">
                              <span className="h-4 w-4 rounded-full bg-[#17b88b]/15 text-[#17b88b] font-bold flex items-center justify-center text-[10px] shrink-0">1</span>
                              <span>Open GPay, PhonePe, Paytm, or CRED on your phone.</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="h-4 w-4 rounded-full bg-[#17b88b]/15 text-[#17b88b] font-bold flex items-center justify-center text-[10px] shrink-0">2</span>
                              <span>
                                Scan QR or tap an app button and pay exact{' '}
                                <strong className="font-mono-num">
                                  ₹{Number(activeClaim.amount).toLocaleString('en-IN', {
                                    minimumFractionDigits: Number(activeClaim.amount) % 1 !== 0 ? 2 : 0,
                                    maximumFractionDigits: 2,
                                  })}
                                </strong>.
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="h-4 w-4 rounded-full bg-[#17b88b]/15 text-[#17b88b] font-bold flex items-center justify-center text-[10px] shrink-0">3</span>
                              <span>YouPI-PG automatically verifies settlement &amp; issues your receipt in ~3 seconds!</span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
                            <button
                              type="button"
                              disabled={checkingInbox}
                              onClick={handleCheckEmailNow}
                              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#17b88b] py-2 px-3 text-xs font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer"
                            >
                              <RefreshCw className={`h-3.5 w-3.5 ${checkingInbox ? 'animate-spin' : ''}`} />
                              {checkingInbox ? 'Checking Verification...' : 'I Have Paid • Verify Now'}
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelSession}
                              className="inline-flex items-center justify-center rounded-xl border border-rose-500/30 bg-white px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:bg-[#181818] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </>
                      )}

                      {gatewayTab === 'share' && (
                        <div className="space-y-3">
                          <div className="text-xs font-bold flex items-center gap-1.5">
                            <Share2 className="h-3.5 w-3.5 text-[#17b88b]" />
                            Pay via Friend / Parents (One-Tap Checkout Link)
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const url = `${window.location.origin}/pay/${activeClaim.orderRef}`;
                                navigator.clipboard?.writeText(url);
                                toast.success('Payment link copied! Anyone can pay via this link.');
                              }}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 px-3 text-xs font-semibold hover:border-[#17b88b] dark:border-white/10 dark:bg-[#181818] cursor-pointer"
                            >
                              <Copy className="h-3.5 w-3.5 text-[#17b88b]" />
                              Copy Pay Link
                            </button>
                            <a
                              href={`https://wa.me/?text=${encodeURIComponent(
                                `Please pay my Presentify Campus fee (₹${activeClaim.amount} for ${activeClaim.title}) safely via YouPI-PG link: ${window.location.origin}/pay/${activeClaim.orderRef}`
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600/12 border border-emerald-600/30 py-2 px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600/20"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Share on WhatsApp
                            </a>
                          </div>

                          <form onSubmit={handleNotifyPayer} className="space-y-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10">
                            <div className="text-[11px] text-slate-500 leading-relaxed">
                              Bind Parent/Friend UPI ID for exclusive attribution &amp; email them a direct tap-to-pay checkout link. (Direct in-app PhonePe/Paytm Collect popups like IRCTC require an NPCI-licensed PG merchant key.)
                            </div>
                            <div className="space-y-2">
                              <input
                                type="text"
                                value={upiForm.payerUpi}
                                onChange={(e) => setUpiForm({ ...upiForm, payerUpi: e.target.value })}
                                placeholder="Payer UPI ID (e.g. papa@okicici)"
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#181818]"
                              />
                              <input
                                type="email"
                                value={upiForm.payerEmail || ''}
                                onChange={(e) => setUpiForm({ ...upiForm, payerEmail: e.target.value })}
                                placeholder="Parent / Friend Email (optional)"
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#181818]"
                              />
                            </div>
                            <button
                              type="submit"
                              disabled={notifyingPayer}
                              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#17b88b] py-2 text-xs font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer"
                            >
                              <Send className="h-3.5 w-3.5" />
                              {notifyingPayer ? 'Sending Request...' : 'Bind Payer UPI & Send Link'}
                            </button>
                          </form>
                        </div>
                      )}

                      {gatewayTab === 'utr' && (
                        <form onSubmit={handleClaimUtr} className="space-y-3">
                          <div className="text-xs font-bold flex items-center gap-1.5">
                            <Receipt className="h-3.5 w-3.5 text-[#17b88b]" />
                            YouPI UTR Recovery Verification
                          </div>
                          <p className="text-[11px] text-slate-500 leading-relaxed">
                            Already completed exact payment of{' '}
                            <strong className="font-mono-num">
                              ₹{Number(activeClaim.amount).toFixed(2)}
                            </strong>? Enter your 12-digit Bank UTR / UPI Reference Number — YouPI-PG matches it strictly against verified real-time bank observations.
                          </p>
                          <input
                            type="text"
                            required
                            value={upiForm.utr}
                            onChange={(e) => setUpiForm({ ...upiForm, utr: e.target.value })}
                            placeholder="12-digit UTR / Ref No. (e.g. 433912884712)"
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono-num dark:border-white/10 dark:bg-[#181818]"
                          />
                          <input
                            type="text"
                            value={upiForm.note}
                            onChange={(e) => setUpiForm({ ...upiForm, note: e.target.value })}
                            placeholder="Optional remark"
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#181818]"
                          />
                          <button
                            type="submit"
                            disabled={submittingUtr}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#17b88b] py-2 text-xs font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {submittingUtr ? 'Verifying UTR...' : 'Verify UTR Against Bank Alerts'}
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                )}

                {/* State B: Pending manual UTR claim (still also auto-checked against Gmail) */}
                {activeClaim.status === 'pending_verification' && (
                  <div className="rounded-2xl border border-amber-500/25 bg-amber-500/8 p-5 text-center space-y-3">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-500">
                      <Clock className="h-6 w-6 animate-pulse" />
                    </div>
                    <h4 className="font-display text-base font-bold">
                      Verifying UTR Automatically + Email Sent
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Presentify is matching UTR <code className="font-mono-num">{activeClaim.utr}</code> against incoming Gmail bank alerts &amp; also emailed Admin for 1-click verification.
                    </p>
                    <button
                      type="button"
                      disabled={checkingInbox}
                      onClick={handleCheckEmailNow}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${checkingInbox ? 'animate-spin' : ''}`} />
                      {checkingInbox ? 'Checking Gmail...' : 'Re-Check Gmail Now'}
                    </button>
                  </div>
                )}

                {/* State C: Approved (either Auto-Verified via YouPI Gmail OR Admin approved) */}
                {activeClaim.status === 'approved' && (
                  <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center space-y-2.5">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#17b88b] text-white">
                      <CheckCircle2 className="h-6 w-6" />
                    </div>
                    <h4 className="font-display text-lg font-bold text-[#17b88b]">
                      {activeClaim.verificationSource === 'GMAIL_IMAP' || activeClaim.verificationSource === 'OBSERVER_WEBHOOK'
                        ? 'Auto-Verified & Completed via Gmail!'
                        : 'Payment Verified & Completed!'}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Official Receipt: <strong className="font-mono-num">{activeClaim.receiptNo}</strong>
                      {activeClaim.utr ? ` • UTR: ${activeClaim.utr}` : ''}
                    </p>
                    {activeClaim.reviewRemarks && (
                      <p className="text-[11px] text-slate-500">{activeClaim.reviewRemarks}</p>
                    )}
                  </div>
                )}

                {/* State D: Rejected or Expired */}
                {(activeClaim.status === 'rejected' || activeClaim.status === 'expired') && (
                  <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-center space-y-2.5">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-500 text-white">
                      <XCircle className="h-6 w-6" />
                    </div>
                    <h4 className="font-display text-base font-bold text-rose-500">
                      {activeClaim.status === 'expired' ? 'Payment Session Expired' : 'Payment Claim Rejected'}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {activeClaim.reviewRemarks || 'No matching bank/UPI email alert was received before session expiry.'}
                    </p>
                    <button
                      type="button"
                      disabled={startingSession}
                      onClick={() =>
                        startLiveSession({
                          mode: upiModal.mode,
                          feeRecord: upiModal.feeRecord,
                          amount: activeClaim.amount,
                          title: activeClaim.title,
                          semester: activeClaim.semester,
                        })
                      }
                      className="rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
                    >
                      Generate Fresh QR Session
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setUpiModal(null);
                    setActiveClaim(null);
                    loadData();
                  }}
                  className={`w-full rounded-xl py-2.5 text-sm font-semibold cursor-pointer ${
                    activeClaim.status === 'approved'
                      ? 'bg-[#17b88b] text-white hover:bg-[#149e77]'
                      : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5'
                  }`}
                >
                  {activeClaim.status === 'approved' ? 'Done & View Receipt in Ledger' : 'Close'}
                </button>
              </div>
            ) : (
              /* Step 1 (Advance Deposit Setup OR Custom Session Launch before QR generation) */
              <div className="p-6 space-y-4">
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/8 p-3.5 text-xs text-slate-600 dark:text-slate-300">
                  Enter your deposit amount below and click <strong>Start Live YouPI Checkout</strong>. YouPI-PG V2 Gateway automatically detects bank settlement in seconds — zero manual wait!
                </div>

                {upiModal.mode === 'advance' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-500 mb-1">
                        Payment Purpose / Title
                      </label>
                      <input
                        type="text"
                        required
                        value={upiForm.title}
                        onChange={(e) => setUpiForm({ ...upiForm, title: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/10 dark:bg-[#181818]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 mb-1">Semester</label>
                      <select
                        value={upiForm.semester}
                        onChange={(e) => setUpiForm({ ...upiForm, semester: Number(e.target.value) })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/10 dark:bg-[#181818]"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                          <option key={s} value={s}>
                            Sem {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-500">Amount to Pay (₹)</label>
                    <div className="flex flex-wrap gap-1.5">
                      {[1, 500, 5000, 10000].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setUpiForm((p) => ({ ...p, amount: preset }))}
                          className="rounded bg-[#17b88b]/12 px-2 py-0.5 text-[10px] font-semibold text-[#17b88b] cursor-pointer"
                        >
                          ₹{preset.toLocaleString('en-IN')}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="number"
                    min="1"
                    required
                    value={upiForm.amount}
                    onChange={(e) => setUpiForm({ ...upiForm, amount: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-base font-mono-num font-bold dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>

                <button
                  type="button"
                  disabled={startingSession}
                  onClick={() =>
                    startLiveSession({
                      mode: upiModal.mode,
                      feeRecord: upiModal.feeRecord,
                      amount: upiForm.amount,
                      title: upiForm.title,
                      semester: upiForm.semester,
                    })
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#17b88b] py-3 text-sm font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer"
                >
                  <QrCode className="h-4 w-4" />
                  {startingSession
                    ? 'Starting Live Session...'
                    : `Generate Live UPI QR for ₹${Number(upiForm.amount || 0).toLocaleString('en-IN')}`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Admin Counter Payment Modal */}
      {payModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#202124]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-lg font-bold">Record Fee Payment</h3>
                <p className="text-xs text-slate-500">
                  {payModal.feeStructure?.title || `Semester ${payModal.semester}`}
                </p>
              </div>
              <button type="button" onClick={() => setPayModal(null)} className="cursor-pointer">
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handlePayment} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-500">
                    Amount (Pending: ₹{payModal.pendingAmount.toLocaleString('en-IN')})
                  </label>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPayForm((p) => ({ ...p, amount: payModal.pendingAmount }))}
                      className="rounded bg-[#17b88b]/12 px-2 py-0.5 text-[10px] font-semibold text-[#17b88b] cursor-pointer"
                    >
                      Full
                    </button>
                    {payModal.pendingAmount > 100 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPayForm((p) => ({
                            ...p,
                            amount: Math.round(payModal.pendingAmount / 2),
                          }))
                        }
                        className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300 cursor-pointer"
                      >
                        50%
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="number"
                  min="1"
                  max={payModal.pendingAmount}
                  required
                  value={payForm.amount}
                  onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono-num dark:border-white/10 dark:bg-[#181818]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Payment Method</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {['UPI', 'Card', 'NetBanking', 'Cash', 'Bank Transfer', 'Online Portal'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPayForm({ ...payForm, method: m })}
                      className={`rounded-lg py-1.5 text-xs font-semibold cursor-pointer ${
                        payForm.method === m
                          ? 'bg-[#17b88b] text-white'
                          : 'border border-slate-200 text-slate-600 dark:border-white/10 dark:text-slate-300'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Transaction / UTR / UPI Ref
                </label>
                <input
                  type="text"
                  value={payForm.transactionRef}
                  onChange={(e) => setPayForm({ ...payForm, transactionRef: e.target.value })}
                  placeholder="Optional UTR / UPI Ref (auto-generated if blank)"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Note</label>
                <input
                  type="text"
                  value={payForm.note}
                  onChange={(e) => setPayForm({ ...payForm, note: e.target.value })}
                  placeholder="e.g., Semester 4 installment"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#17b88b] py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] cursor-pointer"
              >
                Confirm Payment & Generate Receipt
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Admin Fee Adjustment Modal (Concession / Discount / Late Fine) */}
      {adjustModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#202124]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-lg font-bold">Adjust Fee Ledger</h3>
                <p className="text-xs text-slate-500">
                  {adjustModal.student?.name} • {adjustModal.feeStructure?.title}
                </p>
              </div>
              <button type="button" onClick={() => setAdjustModal(null)} className="cursor-pointer">
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleAdjust} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Scholarship / Discount (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={adjustForm.discount}
                  onChange={(e) => setAdjustForm({ ...adjustForm, discount: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono-num dark:border-white/10 dark:bg-[#181818]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Concession Reason
                </label>
                <input
                  type="text"
                  value={adjustForm.discountReason}
                  onChange={(e) => setAdjustForm({ ...adjustForm, discountReason: e.target.value })}
                  placeholder="e.g., Merit scholarship 20%"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Late Fee / Fine (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={adjustForm.fineAmount}
                  onChange={(e) => setAdjustForm({ ...adjustForm, fineAmount: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono-num dark:border-white/10 dark:bg-[#181818]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Due Date</label>
                <input
                  type="date"
                  value={adjustForm.dueDate}
                  onChange={(e) => setAdjustForm({ ...adjustForm, dueDate: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#17b88b] py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] cursor-pointer"
              >
                Save Fee Adjustment
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Printable Official Fee Receipt Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#202124]">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4 dark:border-white/10">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#17b88b]">
                  Presentify Campus • Official Fee Receipt
                </span>
                <h3 className="font-mono-num text-xl font-bold mt-1">
                  {receiptModal.receipt.receiptNo}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="no-print text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-5 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Student Name</span>
                <span className="font-semibold">
                  {receiptModal.record.student?.name || JSON.parse(localStorage.getItem('user') || '{}').name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Student ID / Class</span>
                <span className="font-mono-num text-xs font-semibold">
                  #{receiptModal.record.student?.profile?.uniqueId || JSON.parse(localStorage.getItem('user') || '{}').uniqueId || 'N/A'} •{' '}
                  {receiptModal.record.class}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Fee Structure</span>
                <span className="font-semibold">
                  {receiptModal.record.feeStructure?.title || `Semester ${receiptModal.record.semester}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Method</span>
                <span className="font-semibold">{receiptModal.receipt.method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Transaction Ref</span>
                <span className="font-mono-num">{receiptModal.receipt.transactionRef}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Paid Date</span>
                <span>{new Date(receiptModal.receipt.paidAt).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500 pt-1">
                <span>Remaining Balance</span>
                <span className="font-mono-num font-semibold">
                  ₹{Number(receiptModal.record.pendingAmount || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="mt-4 flex justify-between border-t border-slate-200 pt-3 text-base font-bold dark:border-white/10">
                <span>Amount Paid</span>
                <span className="font-mono-num text-[#17b88b]">
                  ₹{receiptModal.receipt.amount.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#17b88b] py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Print Official Receipt
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default FeeManagement;
