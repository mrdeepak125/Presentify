import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, ArrowRight, CheckCircle2, Info } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const ExplainableAttendanceAlerts = ({ userType }) => {
  const isStaff = userType === 'admin' || userType === 'teacher';
  const [alerts, setAlerts] = useState([]);
  const [threshold, setThreshold] = useState(75);
  const [loading, setLoading] = useState(true);
  const [onlyFlagged, setOnlyFlagged] = useState(isStaff);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/intelligence/explainable-alerts', { params: { threshold } });
      setAlerts(res.data?.alerts || []);
    } catch {
      toast.error('Failed to load explainable alerts');
    } finally {
      setLoading(false);
    }
  }, [threshold]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const visible = onlyFlagged ? alerts.filter((a) => a.severity !== 'healthy') : alerts;

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              Transparent Root-Cause Diagnostics
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text="Explainable Attendance Alerts" delay={40} trigger="load" />
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isStaff && (
              <button
                type="button"
                onClick={() => setOnlyFlagged((v) => !v)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  onlyFlagged
                    ? 'bg-[#17b88b] text-white'
                    : 'border border-slate-200 bg-white text-slate-600 dark:border-white/10 dark:bg-[#202124] dark:text-slate-300'
                }`}
              >
                {onlyFlagged ? 'Showing Alerts Only' : 'Showing All Students'}
              </button>
            )}
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 dark:border-white/10 dark:bg-[#202124]">
              <span className="text-xs text-slate-500">Threshold:</span>
              <select
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                className="bg-transparent text-xs font-mono-num font-bold text-[#17b88b] outline-none"
              >
                {[70, 75, 80, 85].map((t) => (
                  <option key={t} value={t} className="text-slate-900">{t}%</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </RevealSection>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Generating explainable diagnostics...</div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No attendance alerts triggered"
          description={`All visible students are above the ${threshold}% attendance benchmark.`}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visible.map((alert) => {
            const isCritical = alert.severity === 'critical';
            const isWarning = alert.severity === 'warning';
            return (
              <ThemeCard
                key={alert.student._id}
                spotlightColor={isCritical ? '#f43f5e' : isWarning ? '#f59e0b' : '#17b88b'}
                className={
                  isCritical
                    ? '!border-rose-500/35'
                    : isWarning
                    ? '!border-amber-500/35'
                    : '!border-emerald-500/25'
                }
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-lg font-bold">{alert.student.name}</h3>
                      {alert.student.class && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium dark:bg-white/10">
                          {alert.student.class}
                        </span>
                      )}
                    </div>
                    <p className="font-mono-num text-sm mt-1">
                      Attendance:{' '}
                      <strong
                        className={
                          isCritical
                            ? 'text-rose-500'
                            : isWarning
                            ? 'text-amber-500'
                            : 'text-[#17b88b]'
                        }
                      >
                        {alert.attendancePercentage}%
                      </strong>{' '}
                      <span className="text-xs text-slate-400">
                        ({alert.attendedClasses}/{alert.totalClasses} classes)
                      </span>
                    </p>
                  </div>

                  <StatusPill
                    status={isCritical ? 'danger' : isWarning ? 'warning' : 'success'}
                  >
                    {isCritical || isWarning ? (
                      <AlertTriangle className="h-3 w-3" />
                    ) : (
                      <CheckCircle2 className="h-3 w-3" />
                    )}
                    {isCritical ? 'Critical Alert' : isWarning ? 'Alert' : 'Healthy'}
                  </StatusPill>
                </div>

                {/* Why? */}
                <div className="mt-4 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-white/5">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                    <Info className="h-3.5 w-3.5 text-[#17b88b]" />
                    Why?
                  </div>
                  <ul className="space-y-1 text-sm text-slate-700 dark:text-slate-200">
                    {alert.why.map((reason, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-[#17b88b] font-bold">•</span>
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Action */}
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/8 px-3.5 py-2.5 text-xs font-medium text-emerald-900 dark:text-emerald-200">
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#17b88b] mt-0.5" />
                  <div>
                    <span className="font-bold uppercase tracking-wider text-[#17b88b] mr-1">
                      Action:
                    </span>
                    {alert.action}
                  </div>
                </div>
              </ThemeCard>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ExplainableAttendanceAlerts;
