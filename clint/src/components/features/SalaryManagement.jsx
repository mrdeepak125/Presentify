import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  Banknote,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import CountUp from '../reactbits/CountUp/CountUp';
import BlurText from '../reactbits/BlurText/BlurText';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const formatMonthLabel = (ym) => {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym || 'N/A';
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
};

const SalaryManagement = ({ userType }) => {
  const isAdmin = userType === 'admin';
  const currentMonth = new Date().toISOString().slice(0, 7);

  const [records, setRecords] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);

  const [monthFilter, setMonthFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [generateMonth, setGenerateMonth] = useState(currentMonth);
  const [generating, setGenerating] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [payModal, setPayModal] = useState(null);
  const [slipModal, setSlipModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [paying, setPaying] = useState(false);

  const [form, setForm] = useState({
    teacherId: '',
    month: currentMonth,
    baseSalary: 45000,
    allowances: 0,
    bonus: 0,
    deductions: 0,
    notes: '',
  });

  const [payForm, setPayForm] = useState({
    amount: '',
    method: 'Bank Transfer',
    transactionRef: '',
    paidAt: new Date().toISOString().split('T')[0],
    note: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (isAdmin) {
        const res = await api.get('/salary', {
          params: {
            ...(monthFilter !== 'all' ? { month: monthFilter } : {}),
            ...(statusFilter ? { status: statusFilter } : {}),
          },
        });
        setRecords(res.data?.records || []);
        const tList = res.data?.teachers || [];
        setTeachers(tList);
        setSummary(res.data?.summary || {});
        if (tList.length > 0 && !form.teacherId) {
          setForm((prev) => ({
            ...prev,
            teacherId: tList[0]._id,
            baseSalary: tList[0].baseSalary || 45000,
          }));
        }
      } else {
        const res = await api.get('/salary/my');
        setRecords(res.data?.records || []);
        setSummary(res.data?.summary || {});
      }
    } catch {
      toast.error('Failed to load payroll records');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, monthFilter, statusFilter, form.teacherId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGeneratePayroll = async () => {
    if (!generateMonth) return;
    setGenerating(true);
    try {
      const res = await api.post('/salary/generate', { month: generateMonth });
      toast.success(res.data?.message || 'Monthly payroll generated');
      setMonthFilter(generateMonth);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate payroll');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveSalary = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/salary', form);
      toast.success('Faculty salary record saved!');
      setShowForm(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save salary entry');
    } finally {
      setSaving(false);
    }
  };

  const handlePaySalary = async (e) => {
    e.preventDefault();
    if (!payModal) return;
    setPaying(true);
    try {
      const res = await api.post(`/salary/${payModal._id}/pay`, payForm);
      toast.success(res.data?.message || 'Salary disbursed!');
      setPayModal(null);
      setSlipModal({ receipt: res.data.receipt, record: res.data.record });
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Salary payment failed');
    } finally {
      setPaying(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this salary record?')) return;
    try {
      await api.delete(`/salary/${id}`);
      toast.success('Salary record deleted');
      loadData();
    } catch {
      toast.error('Failed to delete salary record');
    }
  };

  const exportCSV = () => {
    const headers = ['Month', 'Teacher', 'Department', 'Net Salary', 'Paid', 'Pending', 'Status', 'Last Paid Date'];
    const rows = filteredRecords.map((r) => {
      const lastPay = r.payments?.[r.payments.length - 1];
      return [
        r.month,
        r.teacher?.name || 'Faculty',
        r.teacher?.department || '',
        r.netSalary,
        r.paidAmount,
        r.pendingAmount,
        r.status,
        lastPay ? new Date(lastPay.paidAt).toLocaleDateString() : '-',
      ];
    });
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `faculty_salary_ledger_${monthFilter}.csv`;
    a.click();
  };

  const filteredRecords = records.filter((r) => {
    if (!isAdmin && monthFilter !== 'all' && r.month !== monthFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (r.teacher?.name || '').toLowerCase().includes(q) ||
      (r.teacher?.department || '').toLowerCase().includes(q) ||
      (r.month || '').toLowerCase().includes(q)
    );
  });

  const computedNet = Math.max(
    0,
    Number(form.baseSalary || 0) +
      Number(form.allowances || 0) +
      Number(form.bonus || 0) -
      Number(form.deductions || 0)
  );

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              {isAdmin ? 'Faculty Payroll & Disbursements' : 'My Compensation & Salary Slips'}
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text={isAdmin ? 'Faculty Payroll' : 'My Salary'} delay={40} trigger="load" />
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {filteredRecords.length > 0 && (
              <button
                type="button"
                onClick={exportCSV}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold hover:border-[#17b88b] dark:border-white/10 dark:bg-[#202124] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {showForm ? 'Close Form' : 'Set / Edit Salary'}
              </button>
            )}
          </div>
        </div>
      </RevealSection>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <ThemeCard className="!p-4">
          <div className="text-xs font-medium text-slate-500">
            {isAdmin ? 'Total Net Payroll' : 'Total Earned Salary'}
          </div>
          <div className="mt-1 text-2xl font-bold">
            <CountUp to={summary.totalNet || 0} prefix="₹" separator="," trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4">
          <div className="text-xs font-medium text-slate-500">
            {isAdmin ? 'Salary Paid' : 'Salary Received'}
          </div>
          <div className="mt-1 text-2xl font-bold text-[#17b88b]">
            <CountUp to={summary.totalPaid || 0} prefix="₹" separator="," trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4">
          <div className="text-xs font-medium text-slate-500">Pending Balance</div>
          <div className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
            <CountUp to={summary.totalPending || 0} prefix="₹" separator="," trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4">
          <div className="text-xs font-medium text-slate-500">Paid / Unpaid Months</div>
          <div className="mt-1 text-2xl font-bold font-mono-num">
            {summary.paidCount || 0}{' '}
            <span className="text-sm font-normal text-slate-400">/ {summary.totalRecords || 0}</span>
          </div>
        </ThemeCard>
      </div>

      {/* Admin: Quick Monthly Payroll Generator & Filters */}
      {isAdmin && (
        <ThemeCard className="!p-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Auto-Generate Month:</span>
              <input
                type="month"
                value={generateMonth}
                onChange={(e) => setGenerateMonth(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold dark:border-white/10 dark:bg-[#181818]"
              />
              <button
                type="button"
                disabled={generating}
                onClick={handleGeneratePayroll}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#17b88b]/12 border border-[#17b88b]/30 px-3.5 py-1.5 text-xs font-semibold text-[#17b88b] hover:bg-[#17b88b]/20 disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {generating ? 'Generating...' : 'Generate Monthly Payroll'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="month"
                value={monthFilter === 'all' ? '' : monthFilter}
                onChange={(e) => setMonthFilter(e.target.value || 'all')}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold dark:border-white/10 dark:bg-[#181818]"
              />
              <button
                type="button"
                onClick={() => setMonthFilter('all')}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  monthFilter === 'all'
                    ? 'bg-[#17b88b] text-white'
                    : 'border border-slate-200 dark:border-white/10'
                }`}
              >
                All Months
              </button>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold dark:border-white/10 dark:bg-[#181818]"
              >
                <option value="">All Status</option>
                <option value="pending">Pending</option>
                <option value="partial">Partial</option>
                <option value="paid">Paid</option>
              </select>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search faculty..."
                  className="rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs dark:border-white/10 dark:bg-[#181818]"
                />
              </div>
              <button
                type="button"
                onClick={loadData}
                className="rounded-xl border border-slate-200 p-1.5 dark:border-white/10 cursor-pointer"
                title="Refresh"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </ThemeCard>
      )}

      {/* Teacher Month Filter */}
      {!isAdmin && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={monthFilter === 'all' ? '' : monthFilter}
            onChange={(e) => setMonthFilter(e.target.value || 'all')}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold dark:border-white/10 dark:bg-[#202124]"
          />
          <button
            type="button"
            onClick={() => setMonthFilter('all')}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              monthFilter === 'all'
                ? 'bg-[#17b88b] text-white'
                : 'border border-slate-200 bg-white dark:border-white/10 dark:bg-[#202124]'
            }`}
          >
            All Months
          </button>
        </div>
      )}

      {/* Admin Create / Edit Salary Form */}
      {isAdmin && showForm && (
        <RevealSection>
          <ThemeCard>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold">Configure Faculty Monthly Salary</h3>
              <span className="font-mono-num text-sm font-bold text-[#17b88b]">
                Net Payable: ₹{computedNet.toLocaleString('en-IN')}
              </span>
            </div>
            <form onSubmit={handleSaveSalary} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Teacher *</label>
                  <select
                    required
                    value={form.teacherId}
                    onChange={(e) => {
                      const t = teachers.find((x) => x._id === e.target.value);
                      setForm({
                        ...form,
                        teacherId: e.target.value,
                        baseSalary: t?.baseSalary || 45000,
                      });
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  >
                    {teachers.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.name} ({t.department})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Month *</label>
                  <input
                    type="month"
                    required
                    value={form.month}
                    onChange={(e) => setForm({ ...form, month: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Base Salary (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.baseSalary}
                    onChange={(e) => setForm({ ...form, baseSalary: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono-num dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Allowances (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.allowances}
                    onChange={(e) => setForm({ ...form, allowances: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono-num dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Bonus (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.bonus}
                    onChange={(e) => setForm({ ...form, bonus: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono-num dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Deductions (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.deductions}
                    onChange={(e) => setForm({ ...form, deductions: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono-num dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Notes</label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Optional payroll note (e.g., Extra exam duty allowance)"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Salary Record'}
              </button>
            </form>
          </ThemeCard>
        </RevealSection>
      )}

      {/* Salary Ledger List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading salary records...</div>
      ) : filteredRecords.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No salary records found"
          description={
            isAdmin
              ? 'Click "Generate Monthly Payroll" or "Set / Edit Salary" above to assign faculty salaries.'
              : 'Your monthly salary credits, pending balances, and downloadable salary slips will appear here.'
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredRecords.map((rec) => (
            <ThemeCard key={rec._id}>
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#17b88b]/12 px-2.5 py-1 text-xs font-bold text-[#17b88b]">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatMonthLabel(rec.month)}
                    </span>
                    {isAdmin && (
                      <h4 className="font-display text-base font-bold">{rec.teacher?.name || 'Faculty'}</h4>
                    )}
                    <StatusPill
                      status={
                        rec.status === 'paid' ? 'success' : rec.status === 'partial' ? 'info' : 'warning'
                      }
                    >
                      {rec.status === 'paid' && <CheckCircle2 className="h-3 w-3" />}
                      {rec.status}
                    </StatusPill>
                  </div>

                  {isAdmin && (
                    <p className="text-xs text-slate-500">
                      #{rec.teacher?.profile?.uniqueId || 'N/A'} • {rec.teacher?.department} •{' '}
                      {rec.teacher?.email}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-mono-num dark:bg-white/5">
                      Base: ₹{Number(rec.baseSalary || 0).toLocaleString('en-IN')}
                    </span>
                    {rec.allowances > 0 && (
                      <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-mono-num text-[#17b88b]">
                        +Allowances: ₹{rec.allowances.toLocaleString('en-IN')}
                      </span>
                    )}
                    {rec.bonus > 0 && (
                      <span className="rounded-md bg-sky-500/10 px-2 py-0.5 text-[11px] font-mono-num text-sky-600 dark:text-sky-400">
                        +Bonus: ₹{rec.bonus.toLocaleString('en-IN')}
                      </span>
                    )}
                    {rec.deductions > 0 && (
                      <span className="rounded-md bg-rose-500/10 px-2 py-0.5 text-[11px] font-mono-num text-rose-500">
                        -Deductions: ₹{rec.deductions.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-4 text-xs text-slate-500">
                    <span>
                      Net Salary:{' '}
                      <strong className="font-mono-num text-slate-900 dark:text-white">
                        ₹{Number(rec.netSalary || 0).toLocaleString('en-IN')}
                      </strong>
                    </span>
                    <span>
                      Credited:{' '}
                      <strong className="font-mono-num text-[#17b88b]">
                        ₹{Number(rec.paidAmount || 0).toLocaleString('en-IN')}
                      </strong>
                    </span>
                    <span>
                      Pending:{' '}
                      <strong className="font-mono-num text-amber-600 dark:text-amber-400">
                        ₹{Number(rec.pendingAmount || 0).toLocaleString('en-IN')}
                      </strong>
                    </span>
                    {rec.notes && <span className="italic">Note: {rec.notes}</span>}
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setForm({
                          teacherId: rec.teacher?._id || '',
                          month: rec.month,
                          baseSalary: rec.baseSalary,
                          allowances: rec.allowances || 0,
                          bonus: rec.bonus || 0,
                          deductions: rec.deductions || 0,
                          notes: rec.notes || '',
                        });
                        setShowForm(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:border-[#17b88b] dark:border-white/10 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>

                    {rec.pendingAmount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPayModal(rec);
                          setPayForm({
                            amount: rec.pendingAmount,
                            method: 'Bank Transfer',
                            transactionRef: '',
                            paidAt: new Date().toISOString().split('T')[0],
                            note: `${formatMonthLabel(rec.month)} Salary`,
                          });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
                      >
                        <Banknote className="h-3.5 w-3.5" />
                        Pay Salary
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDelete(rec._id)}
                      className="rounded-xl p-2 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer"
                      title="Delete Salary Record"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Payment History & Credit Dates */}
              {rec.payments?.length > 0 && (
                <div className="mt-4 border-t border-slate-200/70 pt-3 dark:border-white/10">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Salary Credit History & Slips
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
                            ₹{Number(p.amount).toLocaleString('en-IN')} • {p.method} • Credited{' '}
                            {new Date(p.paidAt).toLocaleDateString()}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSlipModal({ receipt: p, record: rec })}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/60 hover:text-[#17b88b] dark:hover:bg-white/10 cursor-pointer"
                          title="View Salary Slip"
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

      {/* Admin Pay Salary Modal */}
      {payModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#202124]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-lg font-bold">Disburse Faculty Salary</h3>
                <p className="text-xs text-slate-500">
                  {payModal.teacher?.name} • {formatMonthLabel(payModal.month)}
                </p>
              </div>
              <button type="button" onClick={() => setPayModal(null)} className="cursor-pointer">
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handlePaySalary} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-500">
                    Amount (Pending: ₹{Number(payModal.pendingAmount).toLocaleString('en-IN')})
                  </label>
                  <button
                    type="button"
                    onClick={() => setPayForm((p) => ({ ...p, amount: payModal.pendingAmount }))}
                    className="rounded bg-[#17b88b]/12 px-2 py-0.5 text-[10px] font-semibold text-[#17b88b] cursor-pointer"
                  >
                    Full Balance
                  </button>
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
                <label className="block text-xs font-semibold text-slate-500 mb-1">Payment Mode</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {['Bank Transfer', 'UPI', 'IMPS', 'NEFT', 'Cheque', 'Cash'].map((m) => (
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Credit Date</label>
                  <input
                    type="date"
                    required
                    value={payForm.paidAt}
                    onChange={(e) => setPayForm({ ...payForm, paidAt: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">UTR / Txn Ref</label>
                  <input
                    type="text"
                    value={payForm.transactionRef}
                    onChange={(e) => setPayForm({ ...payForm, transactionRef: e.target.value })}
                    placeholder="Auto if blank"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Note</label>
                <input
                  type="text"
                  value={payForm.note}
                  onChange={(e) => setPayForm({ ...payForm, note: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                />
              </div>
              <button
                type="submit"
                disabled={paying}
                className="w-full rounded-xl bg-[#17b88b] py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer"
              >
                {paying ? 'Disbursing...' : 'Confirm Salary Payment & Generate Slip'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Printable Official Salary Slip Modal */}
      {slipModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#202124]">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4 dark:border-white/10">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#17b88b]">
                  Presentify Campus • Official Salary Slip
                </span>
                <h3 className="font-mono-num text-xl font-bold mt-1">
                  {slipModal.receipt.receiptNo}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSlipModal(null)}
                className="no-print text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-5 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Faculty Name</span>
                <span className="font-semibold">
                  {slipModal.record.teacher?.name || JSON.parse(localStorage.getItem('user') || '{}').name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Department / ID</span>
                <span className="font-mono-num text-xs font-semibold">
                  {slipModal.record.teacher?.department || 'Faculty'} • #
                  {slipModal.record.teacher?.profile?.uniqueId || 'N/A'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Pay Period</span>
                <span className="font-semibold">{formatMonthLabel(slipModal.record.month)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Mode</span>
                <span className="font-semibold">{slipModal.receipt.method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Transaction Ref</span>
                <span className="font-mono-num">{slipModal.receipt.transactionRef}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Credited Date</span>
                <span>{new Date(slipModal.receipt.paidAt).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500 pt-1">
                <span>Remaining Month Balance</span>
                <span className="font-mono-num font-semibold">
                  ₹{Number(slipModal.record.pendingAmount || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="mt-4 flex justify-between border-t border-slate-200 pt-3 text-base font-bold dark:border-white/10">
                <span>Amount Credited</span>
                <span className="font-mono-num text-[#17b88b]">
                  ₹{Number(slipModal.receipt.amount).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#17b88b] py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Print Official Salary Slip
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default SalaryManagement;
