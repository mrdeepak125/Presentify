import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeft, CalendarCheck, CheckCircle2, Clock, Users } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const ClassAttendance = () => {
  const [timetable, setTimetable] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [students, setStudents] = useState([]);
  const [attendance, setAttendance] = useState({});
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fetchTeacherTimetable = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get('/teacher/timetable');
      setTimetable(response.data);
    } catch (error) {
      console.error('Error fetching teacher timetable:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTeacherTimetable();
  }, [fetchTeacherTimetable]);

  const fetchClassStudents = async (className) => {
    try {
      const response = await api.get('/teacher/students', { params: { class: className } });
      const list = response.data || [];
      setStudents(list);
      const initial = {};
      list.forEach((s) => {
        initial[s._id] = 'present';
      });
      setAttendance(initial);
    } catch {
      toast.error('Failed to load students');
    }
  };

  const handleSlotClick = (day, period, className) => {
    setSelectedSlot({ day, period, className });
    fetchClassStudents(className);
  };

  const setAllStatus = (status) => {
    const next = {};
    students.forEach((s) => {
      next[s._id] = status;
    });
    setAttendance(next);
  };

  const submitAttendance = async () => {
    if (!selectedSlot) return;
    setSubmitting(true);
    try {
      await api.post('/attendance/mark', {
        date: selectedDate,
        subject: selectedSlot.period.subject,
        class: selectedSlot.className,
        periodNumber: selectedSlot.period.periodNumber || null,
        startTime: selectedSlot.period.startTime,
        endTime: selectedSlot.period.endTime,
        attendance: Object.keys(attendance).map((studentId) => ({
          studentId,
          status: attendance[studentId],
        })),
      });
      toast.success('Attendance marked & synced with Analytics!');
      setSelectedSlot(null);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error marking attendance');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading teaching slots...</div>;
  }

  return (
    <div className="space-y-6">
      <RevealSection>
        <div>
          <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
            Period-Aware Attendance Capture
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            <BlurText text="Class Attendance" delay={40} trigger="load" />
          </h2>
        </div>
      </RevealSection>

      {!selectedSlot ? (
        !timetable || timetable.days?.every((d) => d.periods.length === 0) ? (
          <EmptyState
            icon={CalendarCheck}
            title="No teaching slots assigned yet"
            description="Once the admin assigns periods in the Smart Timetable, your scheduled classes will appear here."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {timetable.days.map((day) => (
              <ThemeCard key={day.day} className="!p-5">
                <h3 className="font-display text-base font-bold text-[#17b88b] mb-3">{day.day}</h3>
                {day.periods.length > 0 ? (
                  <div className="space-y-2.5">
                    {day.periods.map((period, index) => {
                      const cls = period.class || timetable.class;
                      return (
                        <button
                          key={index}
                          type="button"
                          onClick={() => handleSlotClick(day.day, period, cls)}
                          className="w-full text-left rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 transition hover:border-[#17b88b] hover:bg-[#17b88b]/8 dark:border-white/10 dark:bg-white/5 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm">{period.subject}</span>
                            <StatusPill status="info">{cls}</StatusPill>
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                            <Clock className="h-3.5 w-3.5" />
                            <span>
                              {period.startTime} – {period.endTime}
                            </span>
                            {period.periodNumber && (
                              <span className="font-mono-num">• P{period.periodNumber}</span>
                            )}
                            {period.room && <span>• {period.room}</span>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">No classes scheduled</p>
                )}
              </ThemeCard>
            ))}
          </div>
        )
      ) : (
        <ThemeCard>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/70 pb-4 mb-5 dark:border-white/10">
            <div>
              <button
                type="button"
                onClick={() => setSelectedSlot(null)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#17b88b] hover:underline mb-2 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Slots
              </button>
              <h3 className="font-display text-xl font-bold">
                {selectedSlot.period.subject} ({selectedSlot.className})
              </h3>
              <p className="text-xs text-slate-500">
                {selectedSlot.day} • {selectedSlot.period.startTime}–{selectedSlot.period.endTime}
                {selectedSlot.period.periodNumber ? ` • Period ${selectedSlot.period.periodNumber}` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold dark:border-white/10 dark:bg-[#181818]"
              />
              <button
                type="button"
                onClick={() => setAllStatus('present')}
                className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-[#17b88b] cursor-pointer"
              >
                Mark All Present
              </button>
            </div>
          </div>

          {students.length === 0 ? (
            <EmptyState
              icon={Users}
              title={`No students found in ${selectedSlot.className}`}
              description="Enroll students into this class to mark attendance."
            />
          ) : (
            <>
              <div className="space-y-2.5 mb-5">
                {students.map((student) => {
                  const currentStatus = attendance[student._id] || 'present';
                  return (
                    <div
                      key={student._id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-white/5"
                    >
                      <div className="flex items-center gap-3">
                        <img
                          className="h-9 w-9 rounded-full object-cover"
                          src={
                            student.profile?.photo ||
                            `https://api.dicebear.com/6.x/thumbs/svg?seed=${encodeURIComponent(
                              student.name
                            )}`
                          }
                          alt={student.name}
                        />
                        <div>
                          <div className="font-semibold text-sm">{student.name}</div>
                          <div className="font-mono-num text-xs text-slate-400">
                            ID: {student.profile?.uniqueId || 'N/A'}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 sm:w-64">
                        {['present', 'absent', 'leave'].map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() =>
                              setAttendance((prev) => ({ ...prev, [student._id]: st }))
                            }
                            className={`rounded-lg py-1.5 text-xs font-semibold capitalize transition cursor-pointer ${
                              currentStatus === st
                                ? st === 'present'
                                  ? 'bg-[#17b88b] text-white'
                                  : st === 'absent'
                                  ? 'bg-rose-500 text-white'
                                  : 'bg-amber-500 text-white'
                                : 'border border-slate-200 bg-white text-slate-600 dark:border-white/10 dark:bg-[#181818] dark:text-slate-300'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-200/70 pt-4 dark:border-white/10">
                <div className="flex flex-wrap gap-3 text-xs font-semibold">
                  <span>Total: {students.length}</span>
                  <span className="text-[#17b88b]">
                    Present: {Object.values(attendance).filter((s) => s === 'present').length}
                  </span>
                  <span className="text-rose-500">
                    Absent: {Object.values(attendance).filter((s) => s === 'absent').length}
                  </span>
                  <span className="text-amber-500">
                    Leave: {Object.values(attendance).filter((s) => s === 'leave').length}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={submitAttendance}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {submitting ? 'Submitting...' : 'Submit Attendance'}
                </button>
              </div>
            </>
          )}
        </ThemeCard>
      )}
    </div>
  );
};

export default ClassAttendance;
