import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, BookOpen, CheckCircle2, GraduationCap, Radar, Search } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import CountUp from '../reactbits/CountUp/CountUp';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const StudentRiskRadar = () => {
  const [data, setData] = useState({ students: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [filterLevel, setFilterLevel] = useState('');
  const [search, setSearch] = useState('');

  const fetchRadar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/intelligence/risk-radar');
      setData(res.data || { students: [], summary: {} });
    } catch {
      toast.error('Failed to compute Student Risk Radar');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRadar();
  }, [fetchRadar]);

  const filtered = (data.students || []).filter((item) => {
    const matchLevel = !filterLevel || item.riskLevel === filterLevel;
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      item.student.name.toLowerCase().includes(q) ||
      (item.student.class || '').toLowerCase().includes(q) ||
      (item.student.uniqueId || '').toLowerCase().includes(q);
    return matchLevel && matchSearch;
  });

  const badgeTone = (level) => {
    if (level === 'Critical') return 'danger';
    if (level === 'Attention Needed') return 'warning';
    if (level === 'Watchlist') return 'info';
    return 'success';
  };

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              Multi-Signal Early Intervention
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text="Student Risk Radar" delay={40} trigger="load" />
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Combines Attendance + Pending Homework + Exam Marks to detect students needing attention.
            </p>
          </div>
        </div>
      </RevealSection>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <ThemeCard
          onClick={() => setFilterLevel(filterLevel === 'Critical' ? '' : 'Critical')}
          className="!p-4 cursor-pointer"
        >
          <div className="text-xs text-slate-500">Critical Risk</div>
          <div className="mt-1 text-2xl font-bold text-rose-500">
            <CountUp to={data.summary?.criticalCount || 0} trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard
          onClick={() =>
            setFilterLevel(filterLevel === 'Attention Needed' ? '' : 'Attention Needed')
          }
          className="!p-4 cursor-pointer"
        >
          <div className="text-xs text-slate-500">Attention Needed</div>
          <div className="mt-1 text-2xl font-bold text-amber-500">
            <CountUp to={data.summary?.attentionNeededCount || 0} trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard
          onClick={() => setFilterLevel(filterLevel === 'Watchlist' ? '' : 'Watchlist')}
          className="!p-4 cursor-pointer"
        >
          <div className="text-xs text-slate-500">Watchlist</div>
          <div className="mt-1 text-2xl font-bold text-sky-500">
            <CountUp to={data.summary?.watchlistCount || 0} trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard
          onClick={() => setFilterLevel(filterLevel === 'Healthy' ? '' : 'Healthy')}
          className="!p-4 cursor-pointer"
        >
          <div className="text-xs text-slate-500">Healthy Standing</div>
          <div className="mt-1 text-2xl font-bold text-[#17b88b]">
            <CountUp to={data.summary?.healthyCount || 0} trigger="load" />
          </div>
        </ThemeCard>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student name, ID, or class..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm dark:border-white/10 dark:bg-[#202124]"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {['', 'Critical', 'Attention Needed', 'Watchlist', 'Healthy'].map((lvl) => (
            <button
              key={lvl || 'all'}
              type="button"
              onClick={() => setFilterLevel(lvl)}
              className={`rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer ${
                filterLevel === lvl
                  ? 'bg-[#17b88b] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 dark:border-white/10 dark:bg-[#202124] dark:text-slate-300'
              }`}
            >
              {lvl || 'All'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Scanning student telemetry...</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Radar}
          title="No students match this filter"
          description="Risk Radar evaluates attendance, pending homework, and exam scores together."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <ThemeCard
              key={item.student._id}
              spotlightColor={item.needsAttention ? '#f59e0b' : '#17b88b'}
              className={item.needsAttention ? '!border-amber-500/30' : ''}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold">{item.student.name}</h3>
                  <p className="text-xs text-slate-500">
                    {item.student.class || 'No class'} • ID #{item.student.uniqueId || 'N/A'}
                  </p>
                </div>
                <StatusPill status={badgeTone(item.riskLevel)}>
                  {item.needsAttention ? (
                    <AlertTriangle className="h-3 w-3" />
                  ) : (
                    <CheckCircle2 className="h-3 w-3" />
                  )}
                  {item.riskLevel}
                </StatusPill>
              </div>

              {/* 3-Signal Telemetry */}
              <div className="mt-4 space-y-2 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 text-xs dark:border-white/10 dark:bg-white/5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Attendance →</span>
                  <span
                    className={`font-mono-num font-bold ${
                      item.metrics.attendancePercentage < 75 ? 'text-rose-500' : 'text-[#17b88b]'
                    }`}
                  >
                    {item.metrics.totalClasses > 0 ? `${item.metrics.attendancePercentage}%` : 'No data'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 flex items-center gap-1">
                    <BookOpen className="h-3 w-3" /> Homework →
                  </span>
                  <span
                    className={`font-mono-num font-bold ${
                      item.metrics.pendingHomeworkCount >= 2 ? 'text-amber-500' : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {item.metrics.pendingHomeworkCount} Pending
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 flex items-center gap-1">
                    <GraduationCap className="h-3 w-3" /> Marks →
                  </span>
                  <span
                    className={`font-mono-num font-bold ${
                      item.metrics.avgMarksPercentage !== null && item.metrics.avgMarksPercentage < 65
                        ? 'text-rose-500'
                        : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {item.metrics.avgMarksPercentage !== null
                      ? `${item.metrics.avgMarksPercentage}%`
                      : 'No exams'}
                  </span>
                </div>
              </div>

              {/* Risk Score Bar */}
              <div className="mt-3">
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-slate-400">Composite Risk Score</span>
                  <span className="font-mono-num font-bold">{item.riskScore}/100</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      item.riskScore >= 60
                        ? 'bg-rose-500'
                        : item.riskScore >= 28
                        ? 'bg-amber-500'
                        : 'bg-[#17b88b]'
                    }`}
                    style={{ width: `${item.riskScore}%` }}
                  />
                </div>
              </div>

              {item.reasons?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {item.reasons.map((r, i) => (
                    <span
                      key={i}
                      className="rounded-md bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300"
                    >
                      {r}
                    </span>
                  ))}
                </div>
              )}
            </ThemeCard>
          ))}
        </div>
      )}
    </div>
  );
};

export default StudentRiskRadar;
