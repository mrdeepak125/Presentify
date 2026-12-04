import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Calculator, CheckCircle2, Sparkles, TrendingUp, AlertCircle } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import CountUp from '../reactbits/CountUp/CountUp';
import ShinyText from '../reactbits/ShinyText/ShinyText';
import { RevealSection, StatusPill } from '../ui/MotionPrimitives';
import { useTheme } from '../../context/useTheme';

const AttendanceRecoveryPlanner = ({ userType }) => {
  const isStaff = userType === 'admin' || userType === 'teacher';
  const { dark } = useTheme();
  const [target, setTarget] = useState(75);
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [simAttend, setSimAttend] = useState(5);
  const [simMiss, setSimMiss] = useState(0);

  useEffect(() => {
    if (isStaff) {
      api
        .get('/teacher/students')
        .then((res) => {
          const list = res.data || [];
          setStudents(list);
          if (list.length > 0) setSelectedStudentId(list[0]._id);
        })
        .catch(() => {});
    }
  }, [isStaff]);

  const loadPlan = useCallback(async () => {
    if (isStaff && !selectedStudentId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get('/intelligence/recovery-planner', {
        params: {
          target,
          ...(isStaff && selectedStudentId ? { studentId: selectedStudentId } : {}),
        },
      });
      setPlan(res.data);
    } catch {
      toast.error('Failed to load recovery planner');
    } finally {
      setLoading(false);
    }
  }, [isStaff, selectedStudentId, target]);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);

  const overall = plan?.overall;
  const simTotal = (overall?.total || 0) + simAttend + simMiss;
  const simAttended = (overall?.attended || 0) + simAttend;
  const simPct = simTotal > 0 ? Number(((simAttended / simTotal) * 100).toFixed(1)) : 100;

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#17b88b]">
              <Sparkles className="h-3.5 w-3.5" />
              <ShinyText
                text="Predictive Attendance Engine"
                color={dark ? '#94a3b8' : '#0f766e'}
                shineColor="#17b88b"
              />
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text="Attendance Recovery Planner" delay={40} trigger="load" />
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isStaff && students.length > 0 && (
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-white/10 dark:bg-[#202124]"
              >
                {students.map((st) => (
                  <option key={st._id} value={st._id}>
                    {st.name} ({st.class || 'No class'})
                  </option>
                ))}
              </select>
            )}

            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 dark:border-white/10 dark:bg-[#202124]">
              <span className="text-xs font-semibold text-slate-500">Target:</span>
              <input
                type="range"
                min="65"
                max="95"
                step="5"
                value={target}
                onChange={(e) => setTarget(Number(e.target.value))}
                className="w-24 accent-[#17b88b]"
              />
              <span className="font-mono-num text-xs font-bold text-[#17b88b]">{target}%</span>
            </div>
          </div>
        </div>
      </RevealSection>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Computing recovery trajectory...</div>
      ) : !overall ? (
        <ThemeCard>
          <p className="text-sm text-slate-500">No students or attendance records available yet.</p>
        </ThemeCard>
      ) : (
        <>
          {/* Hero Recovery Callout */}
          <ThemeCard
            className={
              overall.status === 'recovery_required'
                ? '!border-amber-500/35'
                : '!border-emerald-500/35'
            }
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill status={overall.status === 'recovery_required' ? 'warning' : 'success'}>
                    {overall.status === 'recovery_required' ? (
                      <AlertCircle className="h-3.5 w-3.5" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    {overall.status === 'recovery_required' ? 'Recovery Plan Active' : 'Above Target'}
                  </StatusPill>
                  {plan?.student && (
                    <span className="text-xs font-semibold text-slate-500">
                      {plan.student.name} • {plan.student.class}
                    </span>
                  )}
                </div>

                <h3 className="font-display text-xl sm:text-2xl font-bold leading-snug">
                  {overall.hinglishMessage}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">{overall.englishMessage}</p>
              </div>

              <div className="flex items-center gap-6 shrink-0 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-5 py-4 dark:border-white/10 dark:bg-white/5">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-500">Current</div>
                  <div
                    className={`text-3xl font-bold font-mono-num ${
                      overall.currentPercentage < target ? 'text-amber-500' : 'text-[#17b88b]'
                    }`}
                  >
                    <CountUp to={overall.currentPercentage} decimals={1} suffix="%" trigger="load" />
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono-num">
                    {overall.attended}/{overall.total} classes
                  </div>
                </div>

                <div className="h-12 w-px bg-slate-200 dark:bg-white/10" />

                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-500">
                    {overall.status === 'recovery_required' ? 'Need Next' : 'Safe Buffer'}
                  </div>
                  <div className="text-3xl font-bold font-mono-num text-[#17b88b]">
                    <CountUp
                      to={
                        overall.status === 'recovery_required'
                          ? overall.classesNeeded
                          : overall.safeSkips
                      }
                      trigger="load"
                    />
                  </div>
                  <div className="text-[11px] text-slate-400">classes</div>
                </div>
              </div>
            </div>
          </ThemeCard>

          {/* Interactive What-If Simulator */}
          <ThemeCard>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-bold flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-[#17b88b]" />
                  Interactive "What-If" Class Simulator
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Test how attending or skipping upcoming lectures changes your attendance percentage.
                </p>
              </div>
              <div className="text-right">
                <div className="text-[11px] uppercase text-slate-400">Projected Attendance</div>
                <div
                  className={`font-mono-num text-2xl font-bold ${
                    simPct >= target ? 'text-[#17b88b]' : 'text-rose-500'
                  }`}
                >
                  {simPct}%
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-white/5">
                <div className="flex justify-between text-xs font-semibold mb-2">
                  <span>Attend Upcoming Classes</span>
                  <span className="font-mono-num text-[#17b88b]">+{simAttend}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="30"
                  value={simAttend}
                  onChange={(e) => setSimAttend(Number(e.target.value))}
                  className="w-full accent-[#17b88b]"
                />
              </div>

              <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-white/5">
                <div className="flex justify-between text-xs font-semibold mb-2">
                  <span>Miss Upcoming Classes</span>
                  <span className="font-mono-num text-rose-500">+{simMiss}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="15"
                  value={simMiss}
                  onChange={(e) => setSimMiss(Number(e.target.value))}
                  className="w-full accent-rose-500"
                />
              </div>
            </div>
          </ThemeCard>

          {/* Subject-wise Recovery Cards */}
          <div>
            <h3 className="font-display text-lg font-bold mb-3 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#17b88b]" />
              Subject-by-Subject Recovery Breakdown
            </h3>
            {plan.subjects?.length === 0 ? (
              <p className="text-sm text-slate-500">No subject attendance logs found yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {plan.subjects.map((sub) => (
                  <ThemeCard key={sub.subject} className="!p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-sm">{sub.subject}</h4>
                        <p className="text-xs text-slate-500 font-mono-num">
                          {sub.attended}/{sub.total} attended ({sub.absent} absent)
                        </p>
                      </div>
                      <StatusPill
                        status={sub.currentPercentage >= target ? 'success' : 'danger'}
                      >
                        {sub.currentPercentage}%
                      </StatusPill>
                    </div>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                      <div
                        className={`h-full rounded-full ${
                          sub.currentPercentage >= target ? 'bg-[#17b88b]' : 'bg-amber-500'
                        }`}
                        style={{ width: `${Math.min(100, sub.currentPercentage)}%` }}
                      />
                    </div>

                    <p className="mt-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                      {sub.hinglishMessage}
                    </p>
                  </ThemeCard>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default AttendanceRecoveryPlanner;
