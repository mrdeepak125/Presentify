import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  BarChart3,
  EyeOff,
  Flame,
  MessageSquareWarning,
  Send,
  ShieldCheck,
} from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import CountUp from '../reactbits/CountUp/CountUp';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const CATEGORIES = ['Faculty', 'Classroom', 'Timetable', 'Infrastructure', 'Technical Issues', 'Other'];
const STATUSES = ['Pending', 'In Progress', 'Resolved'];

const FeedbackIssueReporting = ({ userType }) => {
  const isAdmin = userType === 'admin';
  const [items, setItems] = useState([]);
  const [analytics, setAnalytics] = useState({
    total: 0,
    statusCounts: {},
    byCategory: [],
    frequentIssues: [],
  });
  const [loading, setLoading] = useState(true);
  const [filterCat, setFilterCat] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [responseMap, setResponseMap] = useState({});

  const [form, setForm] = useState({
    category: 'Classroom',
    title: '',
    description: '',
    targetRef: '',
    priority: 'Medium',
    isAnonymous: false,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, analyticsRes] = await Promise.all([
        api.get(isAdmin ? '/feedback' : '/feedback/my', {
          params: isAdmin
            ? {
                ...(filterCat ? { category: filterCat } : {}),
                ...(filterStatus ? { status: filterStatus } : {}),
              }
            : {},
        }),
        api.get('/feedback/analytics'),
      ]);
      setItems(listRes.data || []);
      setAnalytics(analyticsRes.data || { total: 0, statusCounts: {}, byCategory: [], frequentIssues: [] });
    } catch {
      toast.error('Failed to load feedback & issues');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, filterCat, filterStatus]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitFeedback = async (e) => {
    e.preventDefault();
    try {
      await api.post('/feedback', form);
      toast.success(
        form.isAnonymous
          ? 'Anonymous feedback submitted securely'
          : 'Issue reported and queued for review'
      );
      setForm({
        category: 'Classroom',
        title: '',
        description: '',
        targetRef: '',
        priority: 'Medium',
        isAnonymous: false,
      });
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Submission failed');
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await api.patch(`/feedback/${id}/status`, {
        status,
        adminResponse: responseMap[id],
      });
      toast.success(`Issue moved to ${status}`);
      loadData();
    } catch {
      toast.error('Failed to update issue status');
    }
  };

  const statusTone = (st) => {
    if (st === 'Resolved') return 'success';
    if (st === 'In Progress') return 'info';
    return 'warning';
  };

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              Campus Quality & Resolution Desk
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text="Feedback & Issue Reporting" delay={40} trigger="load" />
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <StatusPill status="warning">{analytics.statusCounts?.Pending || 0} Pending</StatusPill>
            <StatusPill status="info">{analytics.statusCounts?.['In Progress'] || 0} In Progress</StatusPill>
            <StatusPill status="success">{analytics.statusCounts?.Resolved || 0} Resolved</StatusPill>
          </div>
        </div>
      </RevealSection>

      {/* Frequently Reported Issues Dashboard (Visible to Admin & highlights campus hotspots) */}
      {(isAdmin || analytics.frequentIssues?.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <ThemeCard className="lg:col-span-6">
            <h3 className="font-display text-base font-bold mb-4 flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#17b88b]" />
              Category Volume Breakdown
            </h3>
            <div className="space-y-3">
              {(analytics.byCategory || []).map((cat) => {
                const maxVal = Math.max(1, ...(analytics.byCategory || []).map((c) => c.total));
                const widthPct = Math.round((cat.total / maxVal) * 100);
                return (
                  <div key={cat.category}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium">{cat.category}</span>
                      <span className="font-mono-num text-slate-500">
                        <strong className="text-slate-900 dark:text-white">{cat.total}</strong> total •{' '}
                        {cat.pending + cat.inProgress} open
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#17b88b] transition-all duration-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </ThemeCard>

          <ThemeCard className="lg:col-span-6">
            <h3 className="font-display text-base font-bold mb-4 flex items-center gap-2">
              <Flame className="h-4 w-4 text-amber-500" />
              Frequently Reported Issues
            </h3>
            {analytics.frequentIssues?.length === 0 ? (
              <p className="text-sm text-slate-500">No recurring issues detected yet.</p>
            ) : (
              <div className="space-y-2.5">
                {analytics.frequentIssues.map((iss, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/70 bg-slate-50/70 px-3.5 py-2.5 dark:border-white/10 dark:bg-white/5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#17b88b]">{iss.category}</div>
                      <div className="truncate text-sm font-medium">{iss.latestTitle}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono-num text-base font-bold">
                        <CountUp to={iss.count} trigger="load" />x
                      </div>
                      <div className="text-[10px] text-slate-500">{iss.openCount} active</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ThemeCard>
        </div>
      )}

      {/* Submit Feedback / Issue (Students & Teachers) */}
      {!isAdmin && (
        <RevealSection delay={60}>
          <ThemeCard>
            <h3 className="font-display text-lg font-bold mb-4">Submit Feedback or Report an Issue</h3>
            <form onSubmit={submitFeedback} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Category *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  >
                    {['Low', 'Medium', 'High'].map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">
                    Room / Subject / Asset (Optional)
                  </label>
                  <input
                    type="text"
                    value={form.targetRef}
                    onChange={(e) => setForm({ ...form, targetRef: e.target.value })}
                    placeholder="e.g., Room 202 / Wi-Fi"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Issue Title *</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Brief summary of the feedback or issue..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Detailed Description *</label>
                <textarea
                  rows="3"
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe what happened and how it can be improved..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 dark:border-white/10 dark:bg-white/5">
                  <input
                    type="checkbox"
                    checked={form.isAnonymous}
                    onChange={(e) => setForm({ ...form, isAnonymous: e.target.checked })}
                    className="h-4 w-4 accent-[#17b88b]"
                  />
                  <EyeOff className="h-4 w-4 text-[#17b88b]" />
                  <span className="text-xs font-semibold">
                    Submit Anonymously (identity hidden from Admin/HOD)
                  </span>
                </label>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  Submit Report
                </button>
              </div>
            </form>
          </ThemeCard>
        </RevealSection>
      )}

      {/* Admin Filters */}
      {isAdmin && (
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-white/10 dark:bg-[#202124]"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-white/10 dark:bg-[#202124]"
          >
            <option value="">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      )}

      {/* Feedback Queue */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading feedback queue...</div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={MessageSquareWarning}
          title="No feedback or issues found"
          description="Submitted feedback items will track cleanly from Pending → In Progress → Resolved."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <ThemeCard key={item._id}>
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status="info">{item.category}</StatusPill>
                    <StatusPill status={statusTone(item.status)}>{item.status}</StatusPill>
                    <StatusPill status={item.priority === 'High' ? 'danger' : 'neutral'}>
                      {item.priority}
                    </StatusPill>
                    {item.isAnonymous && (
                      <StatusPill status="neutral">
                        <ShieldCheck className="h-3 w-3" />
                        Anonymous
                      </StatusPill>
                    )}
                  </div>

                  <h4 className="font-display text-base font-bold">{item.title}</h4>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{item.description}</p>

                  <div className="flex flex-wrap gap-3 text-xs text-slate-400">
                    <span>
                      By:{' '}
                      {item.isAnonymous
                        ? 'Anonymous Reporter'
                        : item.submittedBy?.name || 'Campus Member'}
                    </span>
                    {item.targetRef && <span>Ref: {item.targetRef}</span>}
                    <span>{new Date(item.createdAt).toLocaleString()}</span>
                  </div>

                  {item.adminResponse && (
                    <div className="mt-2 rounded-xl border border-emerald-500/20 bg-emerald-500/8 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300">
                      <strong>Admin Response:</strong> {item.adminResponse}
                    </div>
                  )}
                </div>

                {isAdmin && (
                  <div className="flex flex-col gap-2 lg:w-72 shrink-0">
                    <input
                      type="text"
                      placeholder="Write response or action taken..."
                      value={responseMap[item._id] ?? item.adminResponse ?? ''}
                      onChange={(e) => setResponseMap({ ...responseMap, [item._id]: e.target.value })}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-white/10 dark:bg-[#181818]"
                    />
                    <div className="grid grid-cols-3 gap-1.5">
                      {STATUSES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => updateStatus(item._id, st)}
                          className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                            item.status === st
                              ? 'bg-[#17b88b] text-white'
                              : 'border border-slate-200 bg-slate-50 text-slate-600 hover:border-[#17b88b] dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </ThemeCard>
          ))}
        </div>
      )}
    </div>
  );
};

export default FeedbackIssueReporting;
