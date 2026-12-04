import React, { useState, useEffect, useCallback } from 'react';
import { CalendarCheck, TrendingUp } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import CountUp from '../reactbits/CountUp/CountUp';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const StudentAttendance = ({ setActiveTab }) => {
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [subjectBreakdown, setSubjectBreakdown] = useState([]);
  const [filterMonth, setFilterMonth] = useState('all');
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ present: 0, absent: 0, leave: 0, total: 0, percentage: 100 });

  const fetchAttendanceRecords = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get('/student/attendance', {
        params: { month: filterMonth || 'all' },
      });
      setAttendanceRecords(response.data.records || []);
      setStats(response.data.stats || { present: 0, absent: 0, leave: 0, total: 0, percentage: 100 });
      setSubjectBreakdown(response.data.subjectBreakdown || []);
    } catch (error) {
      console.error('Error fetching attendance records:', error);
    } finally {
      setLoading(false);
    }
  }, [filterMonth]);

  useEffect(() => {
    fetchAttendanceRecords();
  }, [fetchAttendanceRecords]);

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              Personal Attendance Record
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text="My Attendance" delay={40} trigger="load" />
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterMonth === 'all' ? 'all' : 'month'}
              onChange={(e) =>
                setFilterMonth(
                  e.target.value === 'all' ? 'all' : new Date().toISOString().slice(0, 7)
                )
              }
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-white/10 dark:bg-[#202124]"
            >
              <option value="all">All Time</option>
              <option value="month">By Month</option>
            </select>
            {filterMonth !== 'all' && (
              <input
                type="month"
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-white/10 dark:bg-[#202124]"
              />
            )}
            {setActiveTab && (
              <button
                type="button"
                onClick={() => setActiveTab('recovery')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#17b88b] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
              >
                <TrendingUp className="h-3.5 w-3.5" />
                Recovery Planner
              </button>
            )}
          </div>
        </div>
      </RevealSection>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <ThemeCard className="!p-4">
          <div className="text-xs text-slate-500">Attendance %</div>
          <div
            className={`mt-1 text-2xl font-bold ${
              stats.percentage < 75 ? 'text-amber-500' : 'text-[#17b88b]'
            }`}
          >
            <CountUp to={stats.percentage || 0} decimals={1} suffix="%" trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4">
          <div className="text-xs text-slate-500">Present</div>
          <div className="mt-1 text-2xl font-bold text-[#17b88b]">
            <CountUp to={stats.present} trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4">
          <div className="text-xs text-slate-500">Absent</div>
          <div className="mt-1 text-2xl font-bold text-rose-500">
            <CountUp to={stats.absent} trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4">
          <div className="text-xs text-slate-500">Leave</div>
          <div className="mt-1 text-2xl font-bold text-amber-500">
            <CountUp to={stats.leave} trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4 col-span-2 sm:col-span-1">
          <div className="text-xs text-slate-500">Total Classes</div>
          <div className="mt-1 text-2xl font-bold">
            <CountUp to={stats.total} trigger="load" />
          </div>
        </ThemeCard>
      </div>

      {subjectBreakdown.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {subjectBreakdown.map((sub) => (
            <ThemeCard key={sub.subject} className="!p-4">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-sm">{sub.subject}</span>
                <StatusPill status={sub.percentage < 75 ? 'danger' : 'success'}>
                  {sub.percentage}%
                </StatusPill>
              </div>
              <div className="mt-2 text-xs text-slate-500 font-mono-num">
                {sub.present + sub.leave}/{sub.total} attended
              </div>
            </ThemeCard>
          ))}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading attendance logs...</div>
      ) : attendanceRecords.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No attendance records found"
          description="Your daily subject attendance history will appear here."
        />
      ) : (
        <ThemeCard className="!p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs uppercase text-slate-500 dark:border-white/10 dark:bg-white/5">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Day</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {attendanceRecords.map((record) => (
                  <tr key={record._id}>
                    <td className="px-4 py-3 font-mono-num text-xs text-slate-500">
                      {new Date(record.date).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(record.date).toLocaleDateString('en-US', { weekday: 'long' })}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">
                      {record.subject}
                      {record.periodNumber ? ` (P${record.periodNumber})` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill
                        status={
                          record.status === 'present'
                            ? 'success'
                            : record.status === 'absent'
                            ? 'danger'
                            : 'warning'
                        }
                      >
                        {record.status}
                      </StatusPill>
                    </td>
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

export default StudentAttendance;
