import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  Activity,
  Award,
  BookOpen,
  Calendar,
  CalendarCheck,
  ClipboardCheck,
  CreditCard,
  Database,
  FileCheck,
  Flame,
  GraduationCap,
  MessageSquareWarning,
  Radar,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import CountUp from '../reactbits/CountUp/CountUp';
import BlurText from '../reactbits/BlurText/BlurText';
import { RevealSection, StaggerGrid, StaggerItem, StatusPill } from '../ui/MotionPrimitives';

const AdminStats = ({ setActiveTab }) => {
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalTeachers: 0,
    totalAdmins: 0,
    totalAttendance: 0,
    teacherAttendanceToday: 0,
    pendingLeaves: 0,
    openFeedback: 0,
    totalCourses: 0,
    totalExams: 0,
    feeCollected: 0,
    feePending: 0,
    recentActivity: [],
  });
  const [riskSummary, setRiskSummary] = useState({ criticalCount: 0, attentionNeededCount: 0 });
  const [frequentIssues, setFrequentIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [timeRange, setTimeRange] = useState('week');

  const fetchAll = useCallback(async () => {
    try {
      const [statsRes, actRes, radarRes, fbRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/recent-activity', { params: { range: timeRange } }),
        api.get('/intelligence/risk-radar').catch(() => ({ data: { summary: {} } })),
        api.get('/feedback/analytics').catch(() => ({ data: { frequentIssues: [] } })),
      ]);

      setStats((prev) => ({
        ...prev,
        ...statsRes.data,
        recentActivity: actRes.data || [],
      }));
      setRiskSummary(radarRes.data?.summary || {});
      setFrequentIssues(fbRes.data?.frequentIssues || []);
    } catch (error) {
      console.error('Error fetching dashboard overview:', error);
    } finally {
      setLoading(false);
    }
  }, [timeRange]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const loadSampleDataset = async () => {
    setSeeding(true);
    try {
      const res = await api.post('/admin/seed-demo');
      toast.success(res.data?.message || 'Demo dataset loaded!');
      fetchAll();
    } catch {
      toast.error('Failed to load sample dataset');
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-500">Loading Command Center...</div>;
  }

  const kpis = [
    { label: 'Active Students', value: stats.totalStudents, icon: GraduationCap, tab: 'users' },
    { label: 'Faculty Members', value: stats.totalTeachers, icon: Users, tab: 'workload' },
    { label: 'Student Att. Today', value: stats.totalAttendance, icon: ClipboardCheck, tab: 'attendance' },
    { label: 'Faculty Present Today', value: stats.teacherAttendanceToday, icon: CalendarCheck, tab: 'teacher-attendance' },
    { label: 'Fee Collected', value: stats.feeCollected, prefix: '₹', icon: Wallet, tab: 'fees' },
    { label: 'Active Courses', value: stats.totalCourses, icon: BookOpen, tab: 'courses' },
    { label: 'Pending Leaves', value: stats.pendingLeaves, icon: FileCheck, tab: 'leaves' },
    {
      label: 'At-Risk Students',
      value: (riskSummary.criticalCount || 0) + (riskSummary.attentionNeededCount || 0),
      icon: Radar,
      tab: 'risk',
    },
  ];

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              Institutional Telemetry
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text="Admin & HOD Command Center" delay={40} trigger="load" />
            </h2>
          </div>

          <button
            type="button"
            disabled={seeding}
            onClick={loadSampleDataset}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-[#17b88b]/10 px-4 py-2 text-xs font-semibold text-[#17b88b] transition hover:bg-[#17b88b] hover:text-white cursor-pointer"
          >
            <Database className="h-3.5 w-3.5" />
            {seeding ? 'Seeding Campus Data...' : 'Load Sample College Dataset'}
          </button>
        </div>
      </RevealSection>

      {/* Bento KPI Grid */}
      <StaggerGrid className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <StaggerItem key={item.label}>
              <ThemeCard
                onClick={() => setActiveTab(item.tab)}
                className="!p-4 cursor-pointer h-full"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {item.label}
                    </div>
                    <div className="mt-1.5 text-2xl font-bold">
                      <CountUp
                        to={item.value || 0}
                        prefix={item.prefix || ''}
                        separator=","
                        trigger="load"
                      />
                    </div>
                  </div>
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#17b88b]/12 text-[#17b88b]">
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
              </ThemeCard>
            </StaggerItem>
          );
        })}
      </StaggerGrid>

      {/* Quick Operational Shortcuts */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { id: 'users', label: 'Manage Users / Faculty', icon: UserPlus },
          { id: 'teacher-attendance', label: 'Mark Teacher Att.', icon: CalendarCheck },
          { id: 'timetable', label: 'Build Timetable', icon: Calendar },
          { id: 'fees', label: 'Fees & Receipts', icon: CreditCard },
          { id: 'exams', label: 'Exams & Marks', icon: Award },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setActiveTab(q.id)}
              className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-xs font-semibold hover:border-[#17b88b] dark:border-white/10 dark:bg-[#202124] cursor-pointer"
            >
              <Icon className="h-4 w-4 text-[#17b88b] shrink-0" />
              <span className="truncate">{q.label}</span>
            </button>
          );
        })}
      </div>

      {/* Intelligence & Hotspots Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <ThemeCard className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-bold flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#17b88b]" />
              Recent Campus Activity
            </h3>
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold dark:border-white/10 dark:bg-[#181818]"
            >
              <option value="today">Today</option>
              <option value="week">This Week</option>
              <option value="month">This Month</option>
            </select>
          </div>

          {stats.recentActivity.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No recent activity recorded in this window.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {stats.recentActivity.map((act, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/70 bg-slate-50/70 px-3.5 py-2.5 text-xs dark:border-white/10 dark:bg-white/5"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-800 dark:text-slate-100 truncate">
                      {act.message}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(act.timestamp).toLocaleString()}
                    </div>
                  </div>
                  <StatusPill status="neutral">{act.type}</StatusPill>
                </div>
              ))}
            </div>
          )}
        </ThemeCard>

        <ThemeCard className="lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base font-bold flex items-center gap-2">
                <Flame className="h-4 w-4 text-amber-500" />
                Frequently Reported Issues ({stats.openFeedback} open)
              </h3>
              <button
                type="button"
                onClick={() => setActiveTab('feedback')}
                className="text-xs font-semibold text-[#17b88b] hover:underline cursor-pointer"
              >
                Manage All
              </button>
            </div>

            {frequentIssues.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No issues reported yet.</p>
            ) : (
              <div className="space-y-2.5">
                {frequentIssues.slice(0, 4).map((iss, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-xl border border-slate-200/70 bg-slate-50/70 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5"
                  >
                    <div className="min-w-0 pr-2">
                      <span className="font-semibold text-[#17b88b]">{iss.category}:</span>{' '}
                      <span className="truncate">{iss.latestTitle}</span>
                    </div>
                    <span className="font-mono-num font-bold shrink-0">{iss.count}x</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5 pt-4 border-t border-slate-200/70 dark:border-white/10">
            <button
              type="button"
              onClick={() => setActiveTab('feedback')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500/12 py-2.5 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 cursor-pointer"
            >
              <MessageSquareWarning className="h-3.5 w-3.5" />
              Issue Desk
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('intelligence')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-sky-500/12 py-2.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-500/20 cursor-pointer"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Slot Insights
            </button>
          </div>
        </ThemeCard>
      </div>
    </div>
  );
};

export default AdminStats;
