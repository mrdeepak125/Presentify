import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  CreditCard,
  Download,
  Plus,
  Printer,
  Receipt,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import CountUp from '../reactbits/CountUp/CountUp';
import BlurText from '../reactbits/BlurText/BlurText';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const FeeManagement = ({ userType }) => {
  const isAdmin = userType === 'admin';
  const [structures, setStructures] = useState([]);
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [payModal, setPayModal] = useState(null);
  const [receiptModal, setReceiptModal] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');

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
    dueDate: '',
    description: '',
  });

  const [payForm, setPayForm] = useState({
    amount: '',
    method: 'UPI',
    transactionRef: '',
    note: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (isAdmin) {
        const [stRes, recRes] = await Promise.all([
          api.get('/fees/structures'),
          api.get('/fees/records', { params: statusFilter ? { status: statusFilter } : {} }),
        ]);
        setStructures(stRes.data || []);
        setRecords(recRes.data?.records || []);
        setSummary(recRes.data?.summary || {});
      } else {
        const res = await api.get('/fees/my');
        setRecords(res.data?.records || []);
        setSummary(res.data?.summary || {});
      }
    } catch {
      toast.error('Failed to load fee details');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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

  const handlePayment = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post(`/fees/records/${payModal._id}/pay`, payForm);
      toast.success('Payment recorded & receipt generated!');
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
    const headers = ['Student', 'ID', 'Class', 'Semester', 'Total', 'Paid', 'Pending', 'Due Date', 'Status'];
    const rows = records.map((r) => [
      r.student?.name || 'Student',
      r.student?.profile?.uniqueId || '',
      r.class,
      r.semester,
      r.totalAmount,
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

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              Tuition & Financial Ledger
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text="Fee & Receipt Management" delay={40} trigger="load" />
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <ThemeCard className="!p-4">
          <div className="text-xs font-medium text-slate-500">Total Billed</div>
          <div className="mt-1 text-2xl font-bold">
            <CountUp to={summary.totalBilled || 0} prefix="₹" separator="," trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4">
          <div className="text-xs font-medium text-slate-500">Collected / Paid</div>
          <div className="mt-1 text-2xl font-bold text-[#17b88b]">
            <CountUp
              to={isAdmin ? summary.totalCollected || 0 : summary.totalPaid || 0}
              prefix="₹"
              separator=","
              trigger="load"
            />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4">
          <div className="text-xs font-medium text-slate-500">Pending Dues</div>
          <div className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
            <CountUp to={summary.totalPending || 0} prefix="₹" separator="," trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4">
          <div className="text-xs font-medium text-slate-500">
            {isAdmin ? 'Overdue Ledgers' : 'Overdue Semesters'}
          </div>
          <div className="mt-1 text-2xl font-bold text-rose-500">
            <CountUp to={summary.overdueCount || 0} trigger="load" />
          </div>
        </ThemeCard>
      </div>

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
                    value={structForm.class}
                    onChange={(e) => setStructForm({ ...structForm, class: e.target.value })}
                    placeholder="CSE-4A"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  />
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
                <button
                  type="button"
                  onClick={() => deleteStructure(st._id)}
                  className="text-slate-400 hover:text-rose-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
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

      {/* Status Filter */}
      {isAdmin && (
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
      )}

      {/* Fee Records & Payment History */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading fee ledgers...</div>
      ) : records.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No fee records available"
          description={
            isAdmin
              ? 'Create a semester fee structure to generate student payment ledgers.'
              : 'Your semester fee structures and payment receipts will appear here.'
          }
        />
      ) : (
        <div className="space-y-4">
          {records.map((rec) => (
            <ThemeCard key={rec._id}>
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-display text-base font-bold">
                      {rec.feeStructure?.title || `Semester ${rec.semester} Fee`}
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
                    <p className="text-xs text-slate-500 mt-0.5">
                      {rec.student?.name} (#{rec.student?.profile?.uniqueId || 'N/A'}) • {rec.class}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500">
                    <span>
                      Total: <strong className="font-mono-num text-slate-900 dark:text-white">₹{rec.totalAmount.toLocaleString('en-IN')}</strong>
                    </span>
                    <span>
                      Paid: <strong className="font-mono-num text-[#17b88b]">₹{rec.paidAmount.toLocaleString('en-IN')}</strong>
                    </span>
                    <span>
                      Pending: <strong className="font-mono-num text-amber-600 dark:text-amber-400">₹{rec.pendingAmount.toLocaleString('en-IN')}</strong>
                    </span>
                    <span>Due: {new Date(rec.dueDate).toLocaleDateString()}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {rec.pendingAmount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setPayModal(rec);
                        setPayForm({
                          amount: rec.pendingAmount,
                          method: 'UPI',
                          transactionRef: '',
                          note: '',
                        });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      {isAdmin ? 'Record Payment' : 'Pay Fee Now'}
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
                          title="View Receipt"
                        >
                          <Receipt className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </ThemeCard>
          ))}
        </div>
      )}

      {/* Payment Modal */}
      {payModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#202124]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold">Record Fee Payment</h3>
              <button type="button" onClick={() => setPayModal(null)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handlePayment} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Amount (Pending: ₹{payModal.pendingAmount.toLocaleString('en-IN')})
                </label>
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
                <label className="block text-xs font-semibold text-slate-500 mb-1">Method</label>
                <select
                  value={payForm.method}
                  onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                >
                  {['UPI', 'Card', 'NetBanking', 'Cash', 'Bank Transfer', 'Online Portal'].map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Transaction Ref</label>
                <input
                  type="text"
                  value={payForm.transactionRef}
                  onChange={(e) => setPayForm({ ...payForm, transactionRef: e.target.value })}
                  placeholder="Optional UTR / Ref ID"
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

      {/* Printable Official Fee Receipt Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#202124]">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4 dark:border-white/10">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#17b88b]">
                  Official Fee Receipt
                </span>
                <h3 className="font-mono-num text-xl font-bold mt-1">
                  {receiptModal.receipt.receiptNo}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="no-print text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-5 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Student</span>
                <span className="font-semibold">
                  {receiptModal.record.student?.name || JSON.parse(localStorage.getItem('user') || '{}').name}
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
