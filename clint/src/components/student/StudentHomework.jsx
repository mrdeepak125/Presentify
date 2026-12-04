import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { BookOpen, CheckCircle2, Clock } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const StudentHomework = () => {
  const [homeworks, setHomeworks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notesMap, setNotesMap] = useState({});

  const fetchHomeworks = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get('/student/homework');
      setHomeworks(response.data || []);
    } catch {
      toast.error('Failed to load homework');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHomeworks();
  }, [fetchHomeworks]);

  const submitHomework = async (hwId) => {
    try {
      await api.post(`/homework/${hwId}/submit`, { notes: notesMap[hwId] || 'Completed' });
      toast.success('Homework marked as submitted!');
      fetchHomeworks();
    } catch {
      toast.error('Failed to submit homework');
    }
  };

  return (
    <div className="space-y-6">
      <RevealSection>
        <div>
          <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
            Assignments & Submissions
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            <BlurText text="My Homework" delay={40} trigger="load" />
          </h2>
        </div>
      </RevealSection>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading assignments...</div>
      ) : homeworks.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No homework assigned"
          description="Assignments posted by your faculty will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {homeworks.map((hw) => {
            const overdue = !hw.isSubmitted && new Date(hw.dueDate) < new Date();
            return (
              <ThemeCard
                key={hw._id}
                className={overdue ? '!border-rose-500/35' : hw.isSubmitted ? '!border-emerald-500/30' : ''}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5">
                    <StatusPill status="info">{hw.subject || 'General'}</StatusPill>
                    <StatusPill status="neutral">{hw.class}</StatusPill>
                  </div>
                  <StatusPill
                    status={hw.isSubmitted ? 'success' : overdue ? 'danger' : 'warning'}
                  >
                    {hw.isSubmitted ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {hw.isSubmitted ? 'Submitted' : overdue ? 'Overdue' : 'Pending'}
                  </StatusPill>
                </div>

                <h3 className="font-display text-base font-bold">{hw.title}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Due: {new Date(hw.dueDate).toLocaleDateString()} • Assigned by{' '}
                  {hw.assignedBy?.name || 'Faculty'}
                </p>
                <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300">{hw.description}</p>

                {!hw.isSubmitted && (
                  <div className="mt-4 flex flex-col sm:flex-row gap-2 border-t border-slate-200/70 pt-3 dark:border-white/10">
                    <input
                      type="text"
                      placeholder="Submission link or note (optional)"
                      value={notesMap[hw._id] || ''}
                      onChange={(e) => setNotesMap({ ...notesMap, [hw._id]: e.target.value })}
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-white/10 dark:bg-[#181818]"
                    />
                    <button
                      type="button"
                      onClick={() => submitHomework(hw._id)}
                      className="rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
                    >
                      Submit Homework
                    </button>
                  </div>
                )}
              </ThemeCard>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default StudentHomework;
