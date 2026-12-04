import React, { useState, useEffect } from 'react';
import { Calendar, Clock, MapPin } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const StudentTimetable = () => {
  const [timetable, setTimetable] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/student/timetable')
      .then((res) => setTimetable(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading timetable...</div>;
  }

  return (
    <div className="space-y-6">
      <RevealSection>
        <div>
          <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
            Weekly Class Schedule
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            <BlurText text="My Timetable" delay={40} trigger="load" />
          </h2>
          {timetable && (
            <p className="text-xs text-slate-500 mt-1">
              Class: {timetable.class} • Effective{' '}
              {new Date(timetable.effectiveFrom).toLocaleDateString()} –{' '}
              {new Date(timetable.effectiveTo).toLocaleDateString()}
            </p>
          )}
        </div>
      </RevealSection>

      {!timetable ? (
        <EmptyState
          icon={Calendar}
          title="No timetable assigned yet"
          description="Your weekly schedule will appear here once published by administration."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {timetable.days.map((day) => (
            <ThemeCard key={day.day}>
              <h3 className="font-display text-base font-bold text-[#17b88b] mb-3">{day.day}</h3>
              {day.periods.length === 0 ? (
                <p className="text-xs text-slate-400">No lectures scheduled</p>
              ) : (
                <div className="space-y-2.5">
                  {day.periods.map((p, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm">{p.subject}</span>
                        {p.room && (
                          <StatusPill status="neutral">
                            <MapPin className="h-3 w-3" />
                            {p.room}
                          </StatusPill>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                        <Clock className="h-3.5 w-3.5" />
                        <span>
                          {p.startTime} – {p.endTime}
                        </span>
                        <span>• {p.teacher?.name || 'TBA'}</span>
                      </div>
                    </div>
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

export default StudentTimetable;
