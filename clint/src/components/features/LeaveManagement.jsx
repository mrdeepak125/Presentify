import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Calendar, CheckCircle2, Clock, FileCheck, Link2, Send, XCircle } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const LeaveManagement = ({ userType }) => {
  const isStudent = userType === 'student';
  const isTeacher = userType === 'teacher';
  const [teacherMode, setTeacherMode] = useState('approvals'); // 'approvals' | 'my'
  const showApplySection = isStudent || (isTeacher && teacherMode === 'my');

  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [reviewingId, setReviewingId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [remarksMap, setRemarksMap] = useState({});

  const [form, setForm] = useState({
    leaveType: 'Medical',
    startDate: '',
    endDate: '',
    reason: '',
  });

  const fetchLeaves = useCallback(async () => {
    setLoading(true);
    try {
      const fetchMine = isStudent || (isTeacher && teacherMode === 'my');
      const url = fetchMine ? '/leaves/my' : '/leaves';
      const res = await api.get(url, {
        params: !fetchMine && statusFilter ? { status: statusFilter } : {},
      });
      setLeaves(res.data || []);
    } catch {
      toast.error('Failed to load leave requests');
    } finally {
      setLoading(false);
    }
  }, [isStudent, isTeacher, teacherMode, statusFilter]);

  useEffect(() => {
    fetchLeaves();
  }, [fetchLeaves]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/leaves', form);
      toast.success('Leave application submitted');
      setForm({ leaveType: 'Medical', startDate: '', endDate: '', reason: '' });
      fetchLeaves();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit leave');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = async (id, status) => {
    setReviewingId(id);
    try {
      const res = await api.patch(`/leaves/${id}/review`, {
        status,
        reviewRemarks: remarksMap[id] || '',
      });
      toast.success(res.data?.message || `Leave ${status}`);
      fetchLeaves();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setReviewingId(null);
    }
  };

  const pendingCount = leaves.filter((l) => l.status === 'pending').length;
  const approvedCount = leaves.filter((l) => l.status === 'approved').length;

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              Attendance-Integrated Leave Desk
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text="Leave Management" delay={45} trigger="load" />
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isTeacher && (
              <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-[#202124]">
                <button
                  type="button"
                  onClick={() => setTeacherMode('approvals')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    teacherMode === 'approvals'
                      ? 'bg-[#17b88b] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Student Approvals
                </button>
                <button
                  type="button"
                  onClick={() => setTeacherMode('my')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    teacherMode === 'my'
                      ? 'bg-[#17b88b] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  My Leave Requests
                </button>
              </div>
            )}
            <StatusPill status="warning">{pendingCount} Pending</StatusPill>
            <StatusPill status="success">{approvedCount} Approved</StatusPill>
          </div>
        </div>
      </RevealSection>

      {/* Student or Teacher Leave Application Form */}
      {showApplySection && (
        <RevealSection delay={60}>
          <ThemeCard>
            <h3 className="font-display text-lg font-bold mb-4">Request Leave</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Leave Type
                  </label>
                  <select
                    value={form.leaveType}
                    onChange={(e) => setForm({ ...form, leaveType: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  >
                    {['Medical', 'Casual', 'Personal', 'Academic/OD', 'Family', 'Other'].map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    End Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Reason / Supporting Details *
                </label>
                <textarea
                  rows="3"
                  required
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  placeholder="Explain the reason for your leave request..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Submitting...' : 'Submit Leave Application'}
              </button>
            </form>
          </ThemeCard>
        </RevealSection>
      )}

      {/* Filter Bar for Admin/Teacher */}
      {!showApplySection && (
        <div className="flex flex-wrap items-center gap-2">
          {['', 'pending', 'approved', 'rejected'].map((st) => (
            <button
              key={st || 'all'}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#17b88b] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-[#17b88b] dark:border-white/10 dark:bg-[#202124] dark:text-slate-300'
              }`}
            >
              {st ? st.charAt(0).toUpperCase() + st.slice(1) : 'All Requests'}
            </button>
          ))}
        </div>
      )}

      {/* Leave List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading leave applications...</div>
      ) : leaves.length === 0 ? (
        <EmptyState
          icon={FileCheck}
          title="No leave applications found"
          description="Approved leaves automatically synchronize with class attendance records."
        />
      ) : (
        <div className="space-y-3">
          {leaves.map((lv) => (
            <ThemeCard key={lv._id} className="!p-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {!showApplySection && (
                      <span className="font-semibold text-sm">{lv.student?.name}</span>
                    )}
                    {lv.applicantRole === 'teacher' ? (
                      <span className="rounded-md bg-purple-500/10 px-2 py-0.5 text-xs font-semibold text-purple-600 dark:text-purple-400">
                        Faculty {lv.class ? `• ${lv.class}` : ''}
                      </span>
                    ) : lv.class ? (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium dark:bg-white/10">
                        {lv.class}
                      </span>
                    ) : null}
                    <StatusPill status="info">{lv.leaveType}</StatusPill>
                    <StatusPill
                      status={
                        lv.status === 'approved'
                          ? 'success'
                          : lv.status === 'rejected'
                          ? 'danger'
                          : 'warning'
                      }
                    >
                      {lv.status === 'pending' && <Clock className="h-3 w-3" />}
                      {lv.status === 'approved' && <CheckCircle2 className="h-3 w-3" />}
                      {lv.status === 'rejected' && <XCircle className="h-3 w-3" />}
                      {lv.status}
                    </StatusPill>
                    {lv.attendanceSynced && (
                      <StatusPill status="success">
                        <Link2 className="h-3 w-3" />
                        Synced {lv.syncedCount} attendance slot(s)
                      </StatusPill>
                    )}
                  </div>

                  <p className="text-sm text-slate-700 dark:text-slate-200">{lv.reason}</p>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {new Date(lv.startDate).toLocaleDateString()} –{' '}
                      {new Date(lv.endDate).toLocaleDateString()} ({lv.totalDays} day
                      {lv.totalDays > 1 ? 's' : ''})
                    </span>
                    {lv.reviewedBy && (
                      <span>
                        Reviewed by {lv.reviewedBy.name}
                        {lv.reviewRemarks ? `: "${lv.reviewRemarks}"` : ''}
                      </span>
                    )}
                  </div>
                </div>

                {!showApplySection && lv.status === 'pending' && (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <input
                      type="text"
                      placeholder="Review note (optional)"
                      value={remarksMap[lv._id] || ''}
                      onChange={(e) => setRemarksMap({ ...remarksMap, [lv._id]: e.target.value })}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-white/10 dark:bg-[#181818]"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={reviewingId === lv._id}
                        onClick={() => handleReview(lv._id, 'approved')}
                        className="flex-1 sm:flex-none rounded-xl bg-[#17b88b] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer"
                      >
                        {reviewingId === lv._id ? 'Syncing...' : 'Approve & Sync'}
                      </button>
                      <button
                        type="button"
                        disabled={reviewingId === lv._id}
                        onClick={() => handleReview(lv._id, 'rejected')}
                        className="flex-1 sm:flex-none rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400 cursor-pointer"
                      >
                        Reject
                      </button>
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

export default LeaveManagement;
