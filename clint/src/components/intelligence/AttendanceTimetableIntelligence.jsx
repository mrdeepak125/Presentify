import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Activity, Clock, Sparkles, TrendingDown } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import CountUp from '../reactbits/CountUp/CountUp';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const AttendanceTimetableIntelligence = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadInsights = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/intelligence/timetable-attendance-insights');
      setData(res.data);
    } catch {
      toast.error('Failed to analyze timetable attendance patterns');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInsights();
  }, [loadInsights]);

  const heatmapCellColor = (pct) => {
    if (pct === undefined || pct === null) return 'bg-slate-100 text-slate-400 dark:bg-white/5';
    if (pct >= 80) return 'bg-emerald-500/20 text-emerald-700 border-emerald-500/30 dark:text-emerald-300';
    if (pct >= 70) return 'bg-amber-500/20 text-amber-700 border-amber-500/30 dark:text-amber-300';
    return 'bg-rose-500/20 text-rose-700 border-rose-500/30 dark:text-rose-300';
  };

  const maxPeriod = Math.max(4, ...(data?.periodBreakdown || []).map((p) => p.periodNumber));
  const periods = Array.from({ length: maxPeriod }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              Cross-Correlation Engine
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text="Attendance + Timetable Intelligence" delay={40} trigger="load" />
            </h2>
          </div>

          {data && (
            <div className="flex items-center gap-3">
              <StatusPill status="info">{data.totalRecordsAnalyzed} records analyzed</StatusPill>
              <StatusPill status="success">Campus Avg: {data.overallAvg}%</StatusPill>
            </div>
          )}
        </div>
      </RevealSection>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Correlating attendance logs with timetable slots...
        </div>
      ) : !data || data.totalRecordsAnalyzed === 0 ? (
        <EmptyState
          icon={Activity}
          title="Not enough attendance + timetable sessions yet"
          description="Once attendance is marked across scheduled periods, slot patterns and heatmaps appear automatically."
        />
      ) : (
        <>
          {/* Discovered Patterns */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {data.insights.map((ins, idx) => (
              <ThemeCard
                key={idx}
                spotlightColor={ins.severity === 'high' ? '#f43f5e' : '#17b88b'}
                className={ins.severity === 'high' ? '!border-rose-500/30' : ''}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        ins.severity === 'high'
                          ? 'bg-rose-500/15 text-rose-500'
                          : 'bg-[#17b88b]/15 text-[#17b88b]'
                      }`}
                    >
                      {ins.severity === 'high' ? (
                        <TrendingDown className="h-4 w-4" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold leading-snug">
                        {ins.headline}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {ins.detail}
                      </p>
                      <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 dark:bg-white/5 dark:text-slate-200">
                        <strong className="text-[#17b88b]">Recommendation:</strong>{' '}
                        {ins.recommendation}
                      </div>
                    </div>
                  </div>
                </div>
              </ThemeCard>
            ))}
          </div>

          {/* Day × Period Heatmap */}
          <ThemeCard>
            <h3 className="font-display text-lg font-bold mb-4 flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#17b88b]" />
              Day × Period Attendance Heatmap
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-xs">
                <thead>
                  <tr className="text-left text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Day</th>
                    {periods.map((p) => (
                      <th key={p} className="py-2 px-2 text-center font-semibold font-mono-num">
                        Period {p}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {DAYS.map((day) => (
                    <tr key={day}>
                      <td className="py-2.5 pr-3 font-semibold">{day}</td>
                      {periods.map((p) => {
                        const cell = (data.heatmap || []).find(
                          (h) => h.day === day && h.periodNumber === p
                        );
                        return (
                          <td key={p} className="p-1.5 text-center">
                            <div
                              className={`rounded-xl border px-2 py-2 font-mono-num font-bold ${heatmapCellColor(
                                cell?.percentage
                              )}`}
                            >
                              {cell ? `${cell.percentage}%` : '—'}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ThemeCard>

          {/* Subject-Period Breakdown */}
          <ThemeCard>
            <h3 className="font-display text-lg font-bold mb-4">
              Subject × Period Attendance Matrix
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(data.subjectPeriodPatterns || []).map((sp, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-white/5"
                >
                  <div>
                    <div className="font-bold text-sm">{sp.subject}</div>
                    <div className="text-xs text-slate-500">
                      Period {sp.periodNumber}
                      {sp.timeRange ? ` • ${sp.timeRange}` : ''} ({sp.total} classes)
                    </div>
                  </div>
                  <div
                    className={`font-mono-num text-lg font-bold ${
                      sp.percentage < 75 ? 'text-rose-500' : 'text-[#17b88b]'
                    }`}
                  >
                    <CountUp to={sp.percentage} decimals={1} suffix="%" trigger="load" />
                  </div>
                </div>
              ))}
            </div>
          </ThemeCard>
        </>
      )}
    </div>
  );
};

export default AttendanceTimetableIntelligence;
