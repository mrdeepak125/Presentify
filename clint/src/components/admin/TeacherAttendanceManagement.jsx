import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Download,
  RefreshCw,
  Search,
  Users,
  XCircle,
} from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import CountUp from '../reactbits/CountUp/CountUp';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const STATUS_OPTS = [
  { key: 'present', short: 'P', full: 'Present', activeClass: 'bg-[#17b88b] text-white' },
  { key: 'absent', short: 'A', full: 'Absent', activeClass: 'bg-rose-500 text-white' },
  { key: 'late', short: 'Lt', full: 'Late', activeClass: 'bg-sky-500 text-white' },
  { key: 'half-day', short: 'H', full: 'Half-Day', activeClass: 'bg-indigo-500 text-white' },
  { key: 'leave', short: 'Lv', full: 'Leave', activeClass: 'bg-amber-500 text-white' },
];

const getInitials = (name) =>
  String(name || 'F')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

const TeacherAttendanceManagement = () => {
  const [view, setView] = useState('register'); // 'register' | 'logs'
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [roster, setRoster] = useState([]);
  const [entries, setEntries] = useState({});
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Logs tab state
  const [filterMonth, setFilterMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [logs, setLogs] = useState([]);
  const [summaries, setSummaries] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);

  const loadRegister = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/teacher-attendance', { params: { date: selectedDate } });
      const list = res.data?.roster || [];
      setRoster(list);
      const next = {};
      list.forEach((item) => {
        next[item.teacher._id] = {
          status: item.status || '',
          checkInTime: item.checkInTime || '',
          remarks: item.remarks || '',
        };
      });
      setEntries(next);
    } catch {
      toast.error('Failed to load faculty attendance register');
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const res = await api.get('/teacher-attendance/logs', {
        params: { month: filterMonth || 'all' },
      });
      setLogs(res.data?.logs || []);
      setSummaries(res.data?.teacherSummaries || []);
    } catch {
      toast.error('Failed to load teacher attendance logs');
    } finally {
      setLogsLoading(false);
    }
  }, [filterMonth]);

  useEffect(() => {
    loadRegister();
  }, [loadRegister]);

  useEffect(() => {
    if (view === 'logs') loadLogs();
  }, [view, loadLogs]);

  const setAllStatus = (status) => {
    setEntries((prev) => {
      const next = { ...prev };
      roster.forEach((item) => {
        next[item.teacher._id] = {
          ...(next[item.teacher._id] || { checkInTime: '09:00', remarks: '' }),
          status,
        };
      });
      return next;
    });
  };

  const updateTeacherEntry = (teacherId, field, value) => {
    setEntries((prev) => ({
      ...prev,
      [teacherId]: {
        ...(prev[teacherId] || { status: '', checkInTime: '09:00', remarks: '' }),
        [field]: value,
      },
    }));
  };

  const overrideAbsent = async (teacherId, teacherName) => {
    try {
      const note =
        entries[teacherId]?.remarks?.trim() ||
        'Admin override: marked absent after check-in verification';
      await api.patch('/teacher-attendance/override', {
        teacherId,
        date: selectedDate,
        status: 'absent',
        remarks: note,
      });
      toast.success(`${teacherName} overridden to Absent`);
      loadRegister();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Override failed');
    }
  };

  const saveAttendance = async () => {
    if (roster.length === 0) return;
    const markedPayload = roster
      .filter((item) => Boolean(entries[item.teacher._id]?.status))
      .map((item) => {
        const entry = entries[item.teacher._id];
        return {
          teacherId: item.teacher._id,
          status: entry.status,
          checkInTime: entry.checkInTime || (entry.status === 'present' || entry.status === 'late' ? '09:00' : ''),
          remarks: entry.remarks || '',
        };
      });
    if (markedPayload.length === 0) {
      toast.error('Mark at least one teacher or use Mark All Present / Absent');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post('/teacher-attendance/mark', {
        date: selectedDate,
        attendance: markedPayload,
      });
      toast.success(res.data?.message || 'Faculty attendance saved!');
      loadRegister();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save faculty attendance');
    } finally {
      setSaving(false);
    }
  };

  const exportCSV = () => {
    const headers = ['Date', 'Faculty Name', 'Department', 'Status', 'Check-In', 'Check-Out', 'Remarks'];
    const rows = logs.map((l) => [
      new Date(l.date).toLocaleDateString(),
      l.teacher?.name || 'Faculty',
      l.teacher?.department || '',
      l.status,
      l.checkInTime || '-',
      l.checkOutTime || '-',
      `"${(l.remarks || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `faculty_attendance_${filterMonth || 'all'}.csv`;
    a.click();
  };

  const departments = Array.from(
    new Set(roster.map((r) => r.teacher?.department).filter(Boolean))
  ).sort();

  const filteredRoster = roster.filter((item) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      item.teacher.name.toLowerCase().includes(q) ||
      (item.teacher.email || '').toLowerCase().includes(q) ||
      (item.teacher.department || '').toLowerCase().includes(q);
    const matchDept = !deptFilter || item.teacher.department === deptFilter;
    return matchSearch && matchDept;
  });

  const counts = roster.reduce(
    (acc, item) => {
      const st = entries[item.teacher._id]?.status || '';
      if (!st) acc.unmarked += 1;
      else acc[st] = (acc[st] || 0) + 1;
      return acc;
    },
    { present: 0, absent: 0, late: 0, 'half-day': 0, leave: 0, unmarked: 0 }
  );

  const SummarySubmitBar = ({ className = '' }) => (
    <div
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-3 dark:bg-emerald-500/10 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold">
        <span>
          Total: <strong className="font-mono-num">{roster.length}</strong>
        </span>
        <span className="text-[#17b88b]">
          Present: <strong className="font-mono-num">{counts.present}</strong>
        </span>
        <span className="text-rose-500">
          Absent: <strong className="font-mono-num">{counts.absent}</strong>
        </span>
        <span className="text-sky-500">
          Late: <strong className="font-mono-num">{counts.late}</strong>
        </span>
        <span className="text-indigo-500">
          Half-Day: <strong className="font-mono-num">{counts['half-day']}</strong>
        </span>
        <span className="text-amber-500">
          Leave: <strong className="font-mono-num">{counts.leave}</strong>
        </span>
        {counts.unmarked > 0 && (
          <span className="text-slate-500">
            Not Checked In: <strong className="font-mono-num">{counts.unmarked}</strong>
          </span>
        )}
      </div>

      <button
        type="button"
        disabled={saving || roster.length === 0}
        onClick={saveAttendance}
        className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer"
      >
        <CheckCircle2 className="h-4 w-4" />
        {saving ? 'Saving...' : 'Save Faculty Attendance'}
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              Staff & Faculty Biometric / Daily Register
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text="Teacher Attendance" delay={40} trigger="load" />
            </h2>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-[#202124]">
            <button
              type="button"
              onClick={() => setView('register')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                view === 'register' ? 'bg-[#17b88b] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <CalendarCheck className="h-3.5 w-3.5" />
              Daily Register
            </button>
            <button
              type="button"
              onClick={() => setView('logs')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                view === 'logs' ? 'bg-[#17b88b] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              Monthly Reports
            </button>
          </div>
        </div>
      </RevealSection>

      {view === 'register' ? (
        <ThemeCard className="!p-4 sm:!p-6 space-y-4">
          {/* Top Filters & Mark All Controls */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200/70 pb-4 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold dark:border-white/10 dark:bg-[#181818]"
              />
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
              {departments.length > 0 && (
                <select
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold dark:border-white/10 dark:bg-[#181818]"
                >
                  <option value="">All Departments</option>
                  {departments.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAllStatus('present')}
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-[#17b88b] hover:bg-emerald-500/20 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Mark All Present
              </button>
              <button
                type="button"
                onClick={() => setAllStatus('absent')}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 cursor-pointer"
              >
                <XCircle className="h-3.5 w-3.5" />
                Mark All Absent
              </button>
              <button
                type="button"
                onClick={loadRegister}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold dark:border-white/10 dark:bg-[#181818] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500">Loading faculty roster...</div>
          ) : roster.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No active faculty members found"
              description="Add teachers in User Directory to start tracking faculty attendance."
            />
          ) : (
            <>
              {/* Top Summary + Save Bar */}
              <SummarySubmitBar />

              <div className="space-y-2.5">
                {filteredRoster.map(({ teacher, record }) => {
                  const entry = entries[teacher._id] || {
                    status: '',
                    checkInTime: '',
                    remarks: '',
                  };
                  return (
                    <div
                      key={teacher._id}
                      className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {teacher.profile?.photo ? (
                          <img
                            src={teacher.profile.photo}
                            alt={teacher.name}
                            className="h-9 w-9 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#17b88b]/15 text-xs font-bold text-[#17b88b]">
                            {getInitials(teacher.name)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm truncate">{teacher.name}</span>
                            {record?.source === 'self_checkin' && (
                              <StatusPill status="info">Self Check-In</StatusPill>
                            )}
                            {!entry.status && (
                              <StatusPill status="neutral">Not Checked In</StatusPill>
                            )}
                            {record?.source === 'self_checkin' && record?.status !== 'absent' && (
                              <button
                                type="button"
                                onClick={() => overrideAbsent(teacher._id, teacher.name)}
                                className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400 cursor-pointer"
                              >
                                Override Absent
                              </button>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {teacher.department} • {teacher.email}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                        <div className="grid grid-cols-5 gap-1 sm:w-[340px]">
                          {STATUS_OPTS.map((opt) => (
                            <button
                              key={opt.key}
                              type="button"
                              title={opt.full}
                              onClick={() => updateTeacherEntry(teacher._id, 'status', opt.key)}
                              className={`rounded-lg py-1.5 px-1 text-[11px] sm:text-xs font-semibold transition cursor-pointer ${
                                entry.status === opt.key
                                  ? opt.activeClass
                                  : 'border border-slate-200 bg-white text-slate-600 dark:border-white/10 dark:bg-[#181818] dark:text-slate-300'
                              }`}
                            >
                              <span className="sm:hidden">{opt.short}</span>
                              <span className="hidden sm:inline">{opt.full}</span>
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <input
                            type="time"
                            value={entry.checkInTime}
                            onChange={(e) =>
                              updateTeacherEntry(teacher._id, 'checkInTime', e.target.value)
                            }
                            title="Check-In Time"
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-mono-num dark:border-white/10 dark:bg-[#181818]"
                          />
                          <input
                            type="text"
                            value={entry.remarks}
                            onChange={(e) =>
                              updateTeacherEntry(teacher._id, 'remarks', e.target.value)
                            }
                            placeholder="Note..."
                            className="w-24 sm:w-28 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-white/10 dark:bg-[#181818]"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Summary + Save Bar */}
              <div className="border-t border-slate-200/70 pt-4 dark:border-white/10">
                <SummarySubmitBar />
              </div>
            </>
          )}
        </ThemeCard>
      ) : (
        <div className="space-y-5">
          <ThemeCard className="!p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-500">Month:</label>
                <input
                  type="month"
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold dark:border-white/10 dark:bg-[#181818]"
                />
                <button
                  type="button"
                  onClick={() => setFilterMonth('all')}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-white/10 cursor-pointer"
                >
                  All Time
                </button>
              </div>
              {logs.length > 0 && (
                <button
                  type="button"
                  onClick={exportCSV}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              )}
            </div>
          </ThemeCard>

          {summaries.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {summaries.map((item) => (
                <ThemeCard key={item.teacher._id} className="!p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-sm">{item.teacher.name}</div>
                      <div className="text-xs text-slate-500">{item.teacher.department}</div>
                    </div>
                    <div className="font-mono-num text-lg font-bold text-[#17b88b]">
                      <CountUp to={item.attendanceRate} decimals={1} suffix="%" trigger="load" />
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-mono-num text-slate-500">
                    <span className="text-[#17b88b]">P: {item.present}</span>
                    <span className="text-rose-500">A: {item.absent}</span>
                    <span className="text-sky-500">Lt: {item.late}</span>
                    <span className="text-indigo-500">H: {item.halfDay}</span>
                    <span className="text-amber-500">Lv: {item.leave}</span>
                  </div>
                </ThemeCard>
              ))}
            </div>
          )}

          {logsLoading ? (
            <div className="py-10 text-center text-sm text-slate-500">Loading faculty logs...</div>
          ) : logs.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No teacher attendance logs for this period"
              description="Mark daily teacher attendance in the Daily Register tab."
            />
          ) : (
            <ThemeCard className="!p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs uppercase text-slate-500 dark:border-white/10 dark:bg-white/5">
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Faculty</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Check-In / Out</th>
                      <th className="px-4 py-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {logs.map((rec) => (
                      <tr key={rec._id}>
                        <td className="px-4 py-3 font-mono-num text-xs text-slate-500">
                          {new Date(rec.date).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 font-medium">
                          {rec.teacher?.name || 'Faculty'}
                          <div className="text-[11px] text-slate-400">{rec.teacher?.department}</div>
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill
                            status={
                              rec.status === 'present'
                                ? 'success'
                                : rec.status === 'absent'
                                ? 'danger'
                                : rec.status === 'late'
                                ? 'info'
                                : 'warning'
                            }
                          >
                            {rec.status}
                          </StatusPill>
                        </td>
                        <td className="px-4 py-3 font-mono-num text-xs text-slate-500">
                          {rec.checkInTime || '—'} {rec.checkOutTime ? `→ ${rec.checkOutTime}` : ''}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">{rec.remarks || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ThemeCard>
          )}
        </div>
      )}
    </div>
  );
};

export default TeacherAttendanceManagement;
