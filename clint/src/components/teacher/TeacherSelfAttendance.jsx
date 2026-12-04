import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { CalendarCheck, CheckCircle2, Clock, LogIn, LogOut } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import CountUp from '../reactbits/CountUp/CountUp';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const TeacherSelfAttendance = () => {
  const [data, setData] = useState({
    records: [],
    todayRecord: null,
    stats: { present: 0, late: 0, halfDay: 0, leave: 0, absent: 0, total: 0, percentage: 100 },
  });
  const [month, setMonth] = useState('all');
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);

  const loadMyAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/teacher-attendance/my', { params: { month } });
      setData(res.data);
    } catch {
      toast.error('Failed to load attendance records');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadMyAttendance();
  }, [loadMyAttendance]);

  const handleCheck = async (action) => {
    setActing(true);
    try {
      const res = await api.post('/teacher-attendance/check-in', { action });
      toast.success(res.data?.message || 'Recorded!');
      loadMyAttendance();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setActing(false);
    }
  };

  const todayRec = data.todayRecord;

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              Faculty Self Check-In & Attendance Ledger
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text="My Attendance" delay={40} trigger="load" />
            </h2>
          </div>

          <select
            value={month === 'all' ? 'all' : 'month'}
            onChange={(e) =>
              setMonth(e.target.value === 'all' ? 'all' : new Date().toISOString().slice(0, 7))
            }
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-white/10 dark:bg-[#202124]"
          >
            <option value="all">All Time</option>
            <option value="month">Current Month</option>
          </select>
        </div>
      </RevealSection>

      {/* Today's Check-In / Check-Out Card */}
      <ThemeCard>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#17b88b]" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#17b88b]">
                Today&apos;s Duty Status ({new Date().toLocaleDateString()})
              </span>
            </div>
            <h3 className="mt-1 font-display text-lg font-bold">
              {todayRec ? (
                <>
                  Marked{' '}
                  <span
                    className={`capitalize ${
                      todayRec.status === 'absent'
                        ? 'text-rose-500'
                        : todayRec.status === 'leave'
                        ? 'text-amber-500'
                        : 'text-[#17b88b]'
                    }`}
                  >
                    {todayRec.status}
                  </span>
                  {todayRec.checkInTime ? ` • In: ${todayRec.checkInTime}` : ''}
                  {todayRec.checkOutTime ? ` • Out: ${todayRec.checkOutTime}` : ''}
                  {todayRec.remarks ? ` • ${todayRec.remarks}` : ''}
                </>
              ) : (
                'Not checked in yet for today'
              )}
            </h3>
          </div>

          <div className="flex flex-wrap gap-2">
            {!todayRec && (
              <button
                type="button"
                disabled={acting}
                onClick={() => handleCheck('checkin')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#17b88b] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
              >
                <LogIn className="h-4 w-4" />
                Check In Today
              </button>
            )}
            {todayRec && !todayRec.checkOutTime && todayRec.status !== 'absent' && todayRec.status !== 'leave' && (
              <button
                type="button"
                disabled={acting}
                onClick={() => handleCheck('checkout')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold hover:border-[#17b88b] dark:border-white/10 dark:bg-white/5 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Check Out
              </button>
            )}
            {todayRec && todayRec.checkOutTime && (
              <StatusPill status="success">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Shift Completed
              </StatusPill>
            )}
          </div>
        </div>
      </ThemeCard>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <ThemeCard className="!p-4">
          <div className="text-xs text-slate-500">Attendance %</div>
          <div className="mt-1 text-2xl font-bold text-[#17b88b]">
            <CountUp to={data.stats?.percentage || 0} decimals={1} suffix="%" trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4">
          <div className="text-xs text-slate-500">Present</div>
          <div className="mt-1 text-2xl font-bold text-[#17b88b]">
            <CountUp to={data.stats?.present || 0} trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4">
          <div className="text-xs text-slate-500">Absent</div>
          <div className="mt-1 text-2xl font-bold text-rose-500">
            <CountUp to={data.stats?.absent || 0} trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4">
          <div className="text-xs text-slate-500">Late / Half-Day</div>
          <div className="mt-1 text-2xl font-bold text-sky-500">
            <CountUp to={(data.stats?.late || 0) + (data.stats?.halfDay || 0)} trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4 col-span-2 sm:col-span-1">
          <div className="text-xs text-slate-500">On Leave</div>
          <div className="mt-1 text-2xl font-bold text-amber-500">
            <CountUp to={data.stats?.leave || 0} trigger="load" />
          </div>
        </ThemeCard>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">Loading attendance history...</div>
      ) : data.records.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No attendance records yet"
          description="Click Check In Today above or ask Admin to record daily faculty attendance."
        />
      ) : (
        <ThemeCard className="!p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs uppercase text-slate-500 dark:border-white/10 dark:bg-white/5">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Check-In / Out</th>
                  <th className="px-4 py-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {data.records.map((rec) => (
                  <tr key={rec._id}>
                    <td className="px-4 py-3 font-mono-num text-xs text-slate-500">
                      {new Date(rec.date).toLocaleDateString()}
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
  );
};

export default TeacherSelfAttendance;
