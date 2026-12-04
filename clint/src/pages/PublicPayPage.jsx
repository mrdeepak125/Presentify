import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import QRCode from 'qrcode';
import toast from 'react-hot-toast';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  Printer,
  Radio,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  XCircle,
} from 'lucide-react';
import api from '../utils/api';

const fmtTimer = (secs) => {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const PublicPayPage = () => {
  const { orderRef } = useParams();
  const [info, setInfo] = useState(null);
  const [qrUrl, setQrUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [countdownSec, setCountdownSec] = useState(900);

  const loadSession = useCallback(
    async (withSync = false) => {
      try {
        const res = await api.get(`/fees/pay-link/${orderRef}`, {
          params: withSync ? { sync: '1' } : {},
        });
        setInfo(res.data);
        setError('');
      } catch (err) {
        setError(err.response?.data?.message || 'Payment link not found');
      } finally {
        setLoading(false);
      }
    },
    [orderRef]
  );

  useEffect(() => {
    loadSession(false);
  }, [loadSession]);

  useEffect(() => {
    if (!info?.upiIntentUrl) return;
    QRCode.toDataURL(info.upiIntentUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQrUrl)
      .catch(() => {});
  }, [info?.upiIntentUrl]);

  useEffect(() => {
    if (!info?.expiresAt || info.status !== 'awaiting_payment') return undefined;
    const tick = () => {
      const diff = Math.max(0, Math.floor((new Date(info.expiresAt).getTime() - Date.now()) / 1000));
      setCountdownSec(diff);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [info?.expiresAt, info?.status]);

  useEffect(() => {
    if (!info || info.status !== 'awaiting_payment') return undefined;
    const t = setInterval(() => {
      loadSession(true);
    }, 3000);
    return () => clearInterval(t);
  }, [info, loadSession]);

  const checkNow = async () => {
    setChecking(true);
    try {
      const res = await api.post(`/fees/pay-link/${orderRef}/check`);
      setInfo(res.data);
      if (res.data.status === 'approved') {
        toast.success(`Payment confirmed! Receipt ${res.data.receiptNo} generated.`);
      } else {
        toast('Checked payment status — waiting for confirmation alert...', { icon: '📬' });
      }
    } catch {
      toast.error('Check failed');
    } finally {
      setChecking(false);
    }
  };

  const buildAppLink = (scheme) => {
    if (!info?.upiIntentUrl) return '#';
    const qs = info.upiIntentUrl.replace(/^upi:\/\/pay\?/, '');
    if (scheme === 'gpay') return `tez://upi/pay?${qs}`;
    if (scheme === 'phonepe') return `phonepe://pay?${qs}`;
    if (scheme === 'paytm') return `paytmmp://pay?${qs}`;
    if (scheme === 'bhim') return `bhim://pay?${qs}`;
    if (scheme === 'cred') return `credpay://upi/pay?${qs}`;
    if (scheme === 'amazonpay') return `amazonpay://pay?${qs}`;
    return info.upiIntentUrl;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-sm text-slate-500">Loading Presentify payment checkout...</div>
      </div>
    );
  }

  if (error || !info) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 text-center space-y-4">
        <XCircle className="h-12 w-12 text-rose-500" />
        <h2 className="font-display text-xl font-bold">Payment Link Unavailable</h2>
        <p className="text-sm text-slate-500 max-w-sm">{error}</p>
        <Link
          to="/login"
          className="rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Go to Presentify Portal
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#141414] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden dark:border-white/10 dark:bg-[#202124]">
        <div className="bg-gradient-to-r from-[#0e8c6a] to-[#17b88b] p-5 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
              <GraduationCap className="h-4 w-4" />
              YouPI-PG V2 • Campus Pay
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold">
              <Radio className="h-3 w-3 animate-pulse" />
              Auto-Verify
            </span>
          </div>
          <h1 className="mt-2 font-display text-xl font-bold">{info.title}</h1>
          <p className="text-xs opacity-90">
            Student: <strong>{info.studentName}</strong>
            {info.studentId ? ` (#${info.studentId})` : ''} • {info.class}
          </p>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-white/10 dark:bg-white/5">
            <div>
              <div className="text-[11px] text-slate-500">Exact Amount Due</div>
              <div className="font-mono-num text-2xl font-bold text-[#17b88b]">
                ₹{Number(info.amount).toLocaleString('en-IN', {
                  minimumFractionDigits: Number(info.amount) % 1 !== 0 ? 2 : 0,
                  maximumFractionDigits: 2,
                })}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-slate-500">
                {info.status === 'awaiting_payment' ? 'Time Left' : 'Ref Code'}
              </div>
              <div className="font-mono-num text-sm font-bold text-amber-600 dark:text-amber-400">
                {info.status === 'awaiting_payment' ? fmtTimer(countdownSec) : info.orderRef}
              </div>
            </div>
          </div>

          {info.status === 'awaiting_payment' ? (
            <>
              <div className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/5 space-y-3">
                {qrUrl ? (
                  <img
                    src={qrUrl}
                    alt="Scan to Pay"
                    className="h-44 w-44 rounded-xl border bg-white p-1.5 shadow-xs"
                  />
                ) : (
                  <div className="h-44 w-44 flex items-center justify-center text-xs text-slate-400">
                    Generating QR...
                  </div>
                )}

                <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-[#17b88b]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verified Merchant • Presentify Official UPI
                </div>

                {/* Direct Mobile UPI App Buttons */}
                <div className="w-full space-y-2 pt-1">
                  <div className="text-[11px] font-semibold text-center text-slate-500 flex items-center justify-center gap-1">
                    <Smartphone className="h-3.5 w-3.5" />
                    Tap on Mobile to Pay Directly
                  </div>
                  <a
                    href={buildAppLink('default')}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#17b88b] py-2.5 text-xs font-semibold text-white hover:bg-[#149e77]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Any UPI App (GPay / PhonePe / Paytm)
                  </a>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      ['gpay', 'GPay'],
                      ['phonepe', 'PhonePe'],
                      ['paytm', 'Paytm'],
                      ['bhim', 'BHIM'],
                      ['cred', 'CRED'],
                      ['amazonpay', 'Amazon Pay'],
                    ].map(([scheme, label]) => (
                      <a
                        key={scheme}
                        href={buildAppLink(scheme)}
                        className="rounded-lg border border-slate-200 bg-white py-1.5 text-center text-[11px] font-semibold hover:border-[#17b88b] dark:border-white/10 dark:bg-[#181818]"
                      >
                        {label}
                      </a>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-3.5 text-center space-y-2">
                <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#17b88b]">
                  <Clock className="h-3.5 w-3.5 animate-pulse" />
                  YouPI-PG Auto-Verifying • Waiting for Payment
                </div>
                <button
                  type="button"
                  disabled={checking}
                  onClick={checkNow}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#17b88b]/40 bg-white py-2 text-xs font-semibold text-[#17b88b] hover:bg-emerald-50 dark:bg-[#181818] cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
                  {checking ? 'Verifying Payment Status...' : 'I Have Paid • Check Status Now'}
                </button>
              </div>
            </>
          ) : info.status === 'approved' ? (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#17b88b] text-white">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#17b88b]">
                Payment Verified &amp; Completed!
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Receipt: <strong className="font-mono-num">{info.receiptNo}</strong>
                {info.utr ? ` • UTR: ${info.utr}` : ''}
              </p>
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print inline-flex items-center gap-1.5 rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Payment Confirmation
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-center space-y-2">
              <XCircle className="h-10 w-10 text-rose-500 mx-auto" />
              <div className="font-bold text-sm text-rose-500">Session {info.status}</div>
              <p className="text-xs text-slate-500">Ask the student to generate a fresh payment link.</p>
            </div>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-[#17b88b]" />
            Verified directly by YouPI-PG V2 Automatic Gateway
          </div>
        </div>
      </div>
    </div>
  );
};

export default PublicPayPage;
