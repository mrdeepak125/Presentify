import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Briefcase, Clock, SlidersHorizontal, Users } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import CountUp from '../reactbits/CountUp/CountUp';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const FacultyWorkloadManagement = ({ userType }) => {
  const isAdmin = userType === 'admin';
  const [data, setData] = useState({ teachers: [], summary: {} });
  const [myLoad, setMyLoad] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [capacityInput, setCapacityInput] = useState(18);

  const loadWorkload = useCallback(async () => {
    setLoading(true);
    try {
      if (isAdmin) {
        const res = await api.get('/workload');
        setData(res.data || { teachers: [], summary: {} });
      } else {
        const res = await api.get('/workload/my');
        setMyLoad(res.data);
      }
    } catch {
      toast.error('Failed to compute faculty workload');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadWorkload();
  }, [loadWorkload]);

  const updateCapacity = async (teacherId) => {
    try {
      await api.patch(`/workload/teacher/${teacherId}/target`, { maxWeeklyHours: capacityInput });
      toast.success('Weekly capacity updated');
      setEditingId(null);
      loadWorkload();
    } catch {
      toast.error('Failed to update capacity');
    }
  };

  const statusTone = (status) => {
    if (status === 'Overloaded') return 'danger';
    if (status === 'Underloaded') return 'warning';
    return 'success';
  };

  const list = isAdmin ? data.teachers || [] : myLoad ? [myLoad] : [];

  return (
    <div className="space-y-6">
      <RevealSection>
        <div>
          <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
            Department Resource Allocation
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            <BlurText
              text={isAdmin ? 'Faculty Workload Distribution' : 'My Weekly Teaching Workload'}
              delay={40}
              trigger="load"
            />
          </h2>
        </div>
      </RevealSection>

      {isAdmin && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <ThemeCard className="!p-4">
            <div className="text-xs text-slate-500">Total Faculty</div>
            <div className="mt-1 text-2xl font-bold">
              <CountUp to={data.summary?.totalFaculty || 0} trigger="load" />
            </div>
          </ThemeCard>
          <ThemeCard className="!p-4">
            <div className="text-xs text-slate-500">Avg Utilization</div>
            <div className="mt-1 text-2xl font-bold text-[#17b88b]">
              <CountUp to={data.summary?.avgUtilization || 0} suffix="%" trigger="load" />
            </div>
          </ThemeCard>
          <ThemeCard className="!p-4">
            <div className="text-xs text-slate-500">Weekly Lectures</div>
            <div className="mt-1 text-2xl font-bold">
              <CountUp to={data.summary?.totalWeeklyLectures || 0} trigger="load" />
            </div>
          </ThemeCard>
          <ThemeCard className="!p-4">
            <div className="text-xs text-slate-500">Overloaded Faculty</div>
            <div className="mt-1 text-2xl font-bold text-rose-500">
              <CountUp to={data.summary?.overloadedCount || 0} trigger="load" />
            </div>
          </ThemeCard>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Calculating weekly lecture hours...</div>
      ) : list.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No faculty workload records yet"
          description="Add teachers and assign courses or timetable periods to see workload analytics."
        />
      ) : (
        <div className="space-y-4">
          {list.map((item) => {
            const pct = Math.min(100, item.utilizationPercent || 0);
            return (
              <ThemeCard key={item.teacher._id}>
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#17b88b]/12 font-bold text-[#17b88b]">
                      {item.teacher.name?.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-bold">{item.teacher.name}</h3>
                        <StatusPill status={statusTone(item.loadStatus)}>{item.loadStatus}</StatusPill>
                      </div>
                      <p className="text-xs text-slate-500">
                        {item.teacher.department} • {item.teacher.experience || 0} yrs exp •{' '}
                        {item.assignedClasses.length} class(es)
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {item.assignedSubjects.map((sub) => (
                          <span
                            key={sub}
                            className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium dark:bg-white/10"
                          >
                            {sub}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-4 lg:min-w-[340px]">
                    <div className="flex-1">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <Clock className="h-3.5 w-3.5" />
                          <strong className="font-mono-num text-slate-900 dark:text-white">
                            {item.effectiveHours}h
                          </strong>{' '}
                          / {item.maxWeeklyHours}h ({item.weeklyLectures} lectures/wk)
                        </span>
                        <span className="font-mono-num font-bold text-[#17b88b]">
                          {item.utilizationPercent}%
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            item.loadStatus === 'Overloaded'
                              ? 'bg-rose-500'
                              : item.loadStatus === 'Underloaded'
                              ? 'bg-amber-500'
                              : 'bg-[#17b88b]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {isAdmin && (
                      <div className="shrink-0">
                        {editingId === item.teacher._id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min="1"
                              max="40"
                              value={capacityInput}
                              onChange={(e) => setCapacityInput(Number(e.target.value))}
                              className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs font-mono-num dark:border-white/10 dark:bg-[#181818]"
                            />
                            <button
                              type="button"
                              onClick={() => updateCapacity(item.teacher._id)}
                              className="rounded-lg bg-[#17b88b] px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(item.teacher._id);
                              setCapacityInput(item.maxWeeklyHours);
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:border-[#17b88b] dark:border-white/10 cursor-pointer"
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" />
                            Cap: {item.maxWeeklyHours}h
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Day-wise distribution */}
                <div className="mt-4 grid grid-cols-3 sm:grid-cols-6 gap-2 border-t border-slate-200/70 pt-3 dark:border-white/10">
                  {DAYS.map((day) => {
                    const count = item.dayBreakdown?.[day] || 0;
                    return (
                      <div
                        key={day}
                        className="rounded-xl border border-slate-200/70 bg-slate-50/70 px-3 py-2 text-center dark:border-white/10 dark:bg-white/5"
                      >
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          {day.slice(0, 3)}
                        </div>
                        <div className="font-mono-num text-sm font-bold mt-0.5">
                          {count} <span className="text-[10px] font-normal text-slate-400">lec</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ThemeCard>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default FacultyWorkloadManagement;
