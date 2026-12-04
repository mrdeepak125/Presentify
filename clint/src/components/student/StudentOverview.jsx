import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CreditCard,
  TrendingUp,
} from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import CountUp from '../reactbits/CountUp/CountUp';
import { RevealSection, StatusPill } from '../ui/MotionPrimitives';

const StudentOverview = ({ setActiveTab }) => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const [recovery, setRecovery] = useState(null);
  const [alert, setAlert] = useState(null);
  const [radar, setRadar] = useState(null);
  const [feeSummary, setFeeSummary] = useState({ totalPending: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/intelligence/recovery-planner', { params: { target: 75 } }).catch(() => ({ data: null })),
      api.get('/intelligence/explainable-alerts').catch(() => ({ data: { alerts: [] } })),
      api.get('/intelligence/risk-radar').catch(() => ({ data: { students: [] } })),
      api.get('/fees/my').catch(() => ({ data: { summary: { totalPending: 0 } } })),
    ])
      .then(([recRes, alRes, radRes, feeRes]) => {
        setRecovery(recRes.data);
        setAlert(alRes.data?.alerts?.[0] || null);
        setRadar(radRes.data?.students?.[0] || null);
        setFeeSummary(feeRes.data?.summary || { totalPending: 0 });
      })
      .finally(() => setLoading(false));
  }, []);

  const overallPct = recovery?.overall?.currentPercentage ?? 100;

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              Personal Academic OS
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text={`Welcome back, ${user?.name || 'Student'}`} delay={45} trigger="load" />
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {user?.class ? `Class ${user.class} • ` : ''}
              {user?.department || 'Computer Science'}
              {user?.uniqueId ? ` • ID #${user.uniqueId}` : ''}
            </p>
          </div>
        </div>
      </RevealSection>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Syncing student telemetry...</div>
      ) : (
        <>
          {/* 4-Card KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <ThemeCard onClick={() => setActiveTab('attendance')} className="!p-4 cursor-pointer">
              <div className="text-xs text-slate-500">Overall Attendance</div>
              <div
                className={`mt-1 text-2xl font-bold ${
                  overallPct < 75 ? 'text-amber-500' : 'text-[#17b88b]'
                }`}
              >
                <CountUp to={overallPct} decimals={1} suffix="%" trigger="load" />
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {recovery?.overall?.attended || 0}/{recovery?.overall?.total || 0} classes
              </div>
            </ThemeCard>

            <ThemeCard onClick={() => setActiveTab('homework')} className="!p-4 cursor-pointer">
              <div className="text-xs text-slate-500">Pending Homework</div>
              <div className="mt-1 text-2xl font-bold">
                <CountUp to={radar?.metrics?.pendingHomeworkCount || 0} trigger="load" />
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {radar?.metrics?.overdueHomeworkCount || 0} overdue
              </div>
            </ThemeCard>

            <ThemeCard onClick={() => setActiveTab('exams')} className="!p-4 cursor-pointer">
              <div className="text-xs text-slate-500">Exam Average</div>
              <div className="mt-1 text-2xl font-bold text-sky-500">
                {radar?.metrics?.avgMarksPercentage !== null &&
                radar?.metrics?.avgMarksPercentage !== undefined ? (
                  <CountUp to={radar.metrics.avgMarksPercentage} decimals={1} suffix="%" trigger="load" />
                ) : (
                  '—'
                )}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {radar?.metrics?.examsTaken || 0} exam(s) graded
              </div>
            </ThemeCard>

            <ThemeCard onClick={() => setActiveTab('fees')} className="!p-4 cursor-pointer">
              <div className="text-xs text-slate-500">Pending Fees</div>
              <div className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                <CountUp to={feeSummary.totalPending || 0} prefix="₹" separator="," trigger="load" />
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">View ledger & receipts</div>
            </ThemeCard>
          </div>

          {/* Recovery Planner + Explainable Alert Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {recovery?.overall && (
              <ThemeCard className="lg:col-span-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#17b88b]">
                      <TrendingUp className="h-4 w-4" />
                      Attendance Recovery Planner
                    </span>
                    <StatusPill
                      status={recovery.overall.status === 'recovery_required' ? 'warning' : 'success'}
                    >
                      Target 75%
                    </StatusPill>
                  </div>
                  <h3 className="font-display text-xl font-bold leading-snug">
                    {recovery.overall.hinglishMessage}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-500">{recovery.overall.englishMessage}</p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('recovery')}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#17b88b] hover:underline cursor-pointer"
                >
                  Open Interactive Recovery Simulator <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </ThemeCard>
            )}

            {alert && (
              <ThemeCard
                spotlightColor={alert.severity === 'healthy' ? '#17b88b' : '#f59e0b'}
                className="lg:col-span-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      <AlertTriangle className="h-4 w-4" />
                      Explainable Attendance Alert
                    </span>
                    <StatusPill status={alert.severity === 'healthy' ? 'success' : 'warning'}>
                      {alert.attendancePercentage}%
                    </StatusPill>
                  </div>
                  <ul className="space-y-1.5 text-sm">
                    {alert.why.map((w, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-[#17b88b] font-bold">•</span>
                        <span>{w}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs text-slate-500">
                    <strong>Action:</strong> {alert.action}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('alerts')}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#17b88b] hover:underline cursor-pointer"
                >
                  Inspect Full Diagnostics <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </ThemeCard>
            )}
          </div>

          {/* Quick Campus Shortcuts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { id: 'timetable', label: 'Class Timetable', icon: Calendar },
              { id: 'courses', label: 'Subject Registration', icon: BookOpen },
              { id: 'exams', label: 'Report Cards', icon: Award },
              { id: 'fees', label: 'Pay Fees / Receipts', icon: CreditCard },
            ].map((sc) => {
              const Icon = sc.icon;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setActiveTab(sc.id)}
                  className="flex items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white/90 px-4 py-3 text-xs font-semibold transition hover:border-[#17b88b] dark:border-white/10 dark:bg-[#202124] cursor-pointer"
                >
                  <Icon className="h-4 w-4 text-[#17b88b]" />
                  <span className="truncate">{sc.label}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

export default StudentOverview;
