import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Clock,
  LogIn,
  PlusCircle,
  Users,
  XCircle,
} from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const getInitials = (name) =>
  String(name || 'S')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

const StudentAvatar = ({ student }) => {
  const [imgError, setImgError] = useState(false);
  const photo = student?.profile?.photo;

  if (photo && !imgError) {
    return (
      <img
        className="h-9 w-9 shrink-0 rounded-full object-cover border border-slate-200 dark:border-white/10"
        src={photo}
        alt={student.name}
        onError={() => setImgError(true)}
      />
    );
  }

  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#17b88b]/15 text-xs font-bold text-[#17b88b]">
      {getInitials(student?.name)}
    </div>
  );
};

const WEEKDAY_INDEX = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

const formatLocalYMD = (dateObj) => {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// Map timetable weekday ("Monday".."Saturday") to the calendar date of the current week
const getCurrentWeekDateForDay = (dayName) => {
  const targetIdx = WEEKDAY_INDEX[dayName];
  const now = new Date();
  if (targetIdx === undefined) return formatLocalYMD(now);
  const currentIdx = now.getDay();
  const mondayOffset = currentIdx === 0 ? -6 : 1 - currentIdx;
  const targetOffset = targetIdx === 0 ? 6 : targetIdx - 1;
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset + targetOffset);
  return formatLocalYMD(target);
};

const formatShortDate = (ymd) => {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
};

const ClassAttendance = () => {
  const [timetable, setTimetable] = useState(null);
  const [classes, setClasses] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [students, setStudents] = useState([]);
  const [attendance, setAttendance] = useState({});
  const [selectedDate, setSelectedDate] = useState(() => formatLocalYMD(new Date()));
  const [loading, setLoading] = useState(true);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isExistingRecord, setIsExistingRecord] = useState(false);
  const [todayCheckIn, setTodayCheckIn] = useState(null);
  const [checkingIn, setCheckingIn] = useState(false);

  // Quick extra / ad-hoc class form when taking a substitute or unassigned class
  const [customClass, setCustomClass] = useState('');
  const [customSubject, setCustomSubject] = useState('');

  const fetchTeacherData = useCallback(async () => {
    setLoading(true);
    try {
      const [ttRes, clsRes, myAttRes] = await Promise.allSettled([
        api.get('/teacher/timetable'),
        api.get('/admin/classes'),
        api.get('/teacher-attendance/my', { params: { month: 'all' } }),
      ]);
      if (ttRes.status === 'fulfilled') {
        setTimetable(ttRes.value.data);
      } else {
        throw ttRes.reason;
      }
      if (clsRes.status === 'fulfilled') {
        const clsList = clsRes.value.data || [];
        setClasses(clsList);
        if (clsList.length > 0) setCustomClass((prev) => prev || clsList[0]);
      }
      if (myAttRes.status === 'fulfilled') {
        setTodayCheckIn(myAttRes.value.data?.todayRecord || null);
      }
    } catch (error) {
      console.error('Error fetching teacher timetable:', error);
      toast.error('Failed to load teaching slots');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTeacherData();
  }, [fetchTeacherData]);

  const handleSelfCheckIn = async () => {
    setCheckingIn(true);
    try {
      const res = await api.post('/teacher-attendance/check-in', { action: 'checkin' });
      setTodayCheckIn(res.data?.record || null);
      toast.success(res.data?.message || 'Checked in for today! Synced with Admin.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Check-in failed');
    } finally {
      setCheckingIn(false);
    }
  };

  const loadSlotRosterAndAttendance = useCallback(
    async (className, subjectName, dateStr, periodNumber) => {
      setStudentsLoading(true);
      try {
        const slotParams = { date: dateStr, subject: subjectName, class: className };
        if (periodNumber !== null && periodNumber !== undefined && periodNumber !== '') {
          slotParams.periodNumber = periodNumber;
        }
        const [stuRes, slotRes] = await Promise.all([
          api.get('/teacher/students', { params: { class: className } }),
          api
            .get('/attendance/slot', { params: slotParams })
            .catch(() => ({ data: { exists: false, records: [] } })),
        ]);

        const list = stuRes.data || [];
        const existingRecords = slotRes.data?.records || [];
        const existingMap = new Map(
          existingRecords.map((r) => [String(r.student), r.status])
        );

        setStudents(list);
        setIsExistingRecord(Boolean(slotRes.data?.exists));

        const initial = {};
        list.forEach((s) => {
          initial[s._id] = existingMap.get(String(s._id)) || 'present';
        });
        setAttendance(initial);
      } catch {
        toast.error('Failed to load students for this class');
      } finally {
        setStudentsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (selectedSlot) {
      loadSlotRosterAndAttendance(
        selectedSlot.className,
        selectedSlot.period.subject,
        selectedDate,
        selectedSlot.period.periodNumber
      );
    }
  }, [selectedSlot, selectedDate, loadSlotRosterAndAttendance]);

  const handleSlotClick = (day, period, className) => {
    // Switch date to that specific weekday of the current week so Mon vs Fri never collide
    setSelectedDate(getCurrentWeekDateForDay(day));
    setSelectedSlot({ day, period, className });
  };

  const handleOpenCustomSlot = (e) => {
    e.preventDefault();
    if (!customClass.trim() || !customSubject.trim()) {
      toast.error('Please enter both class and subject');
      return;
    }
    const dayName = new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long' });
    setSelectedSlot({
      day: dayName || 'Lecture',
      className: customClass.trim(),
      period: {
        subject: customSubject.trim(),
        startTime: 'Extra',
        endTime: 'Session',
        periodNumber: null,
      },
    });
  };

  const setAllStatus = (status) => {
    const next = {};
    students.forEach((s) => {
      next[s._id] = status;
    });
    setAttendance(next);
  };

  const submitAttendance = async () => {
    if (!selectedSlot || students.length === 0) return;
    setSubmitting(true);
    try {
      const res = await api.post('/attendance/mark', {
        date: selectedDate,
        subject: selectedSlot.period.subject,
        class: selectedSlot.className,
        periodNumber: selectedSlot.period.periodNumber || null,
        startTime: selectedSlot.period.startTime,
        endTime: selectedSlot.period.endTime,
        attendance: students.map((s) => ({
          studentId: s._id,
          status: attendance[s._id] || 'present',
        })),
      });
      toast.success(res.data?.message || 'Attendance marked & synced!');
      setIsExistingRecord(true);
      setSelectedSlot(null);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error marking attendance');
    } finally {
      setSubmitting(false);
    }
  };

  const presentCount = students.filter((s) => (attendance[s._id] || 'present') === 'present').length;
  const absentCount = students.filter((s) => attendance[s._id] === 'absent').length;
  const leaveCount = students.filter((s) => attendance[s._id] === 'leave').length;

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading teaching slots...</div>;
  }

  const SummaryAndSubmitBar = ({ compact = false }) => (
    <div
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-3 dark:border-emerald-500/20 dark:bg-emerald-500/10 ${
        compact ? '' : 'mb-4'
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold">
        <span>
          Total: <strong className="font-mono-num">{students.length}</strong>
        </span>
        <span className="text-[#17b88b]">
          Present: <strong className="font-mono-num">{presentCount}</strong>
        </span>
        <span className="text-rose-500">
          Absent: <strong className="font-mono-num">{absentCount}</strong>
        </span>
        <span className="text-amber-500">
          Leave: <strong className="font-mono-num">{leaveCount}</strong>
        </span>
        {isExistingRecord && (
          <StatusPill status="info">Saved Record · Edit Mode</StatusPill>
        )}
      </div>

      <button
        type="button"
        disabled={submitting || studentsLoading || students.length === 0}
        onClick={submitAttendance}
        className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#149e77] disabled:opacity-50 cursor-pointer"
      >
        <CheckCircle2 className="h-4 w-4" />
        {submitting
          ? 'Submitting...'
          : isExistingRecord
          ? 'Update Attendance'
          : 'Submit Attendance'}
      </button>
    </div>
  );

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
        <div className="space-y-6">
          {/* Daily Faculty Morning Check-In Banner (auto-syncs with Admin Register) */}
          <ThemeCard className="!p-4 border-emerald-500/20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#17b88b]">
                  Daily Faculty Self Check-In ({formatShortDate(formatLocalYMD(new Date()))})
                </div>
                {todayCheckIn ? (
                  <p className="text-sm font-semibold mt-0.5">
                    Status:{' '}
                    <span
                      className={`capitalize ${
                        todayCheckIn.status === 'absent' ? 'text-rose-500' : 'text-[#17b88b]'
                      }`}
                    >
                      {todayCheckIn.status}
                    </span>
                    {todayCheckIn.checkInTime ? ` • In: ${todayCheckIn.checkInTime}` : ''}
                    {todayCheckIn.status === 'absent' && todayCheckIn.remarks
                      ? ` • ${todayCheckIn.remarks}`
                      : ' • Live synced with Admin Register'}
                  </p>
                ) : (
                  <p className="text-sm font-semibold text-slate-600 dark:text-slate-300 mt-0.5">
                    Not checked in yet today — mark yourself present upon arrival
                  </p>
                )}
              </div>
              {!todayCheckIn ? (
                <button
                  type="button"
                  disabled={checkingIn}
                  onClick={handleSelfCheckIn}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer shrink-0"
                >
                  <LogIn className="h-4 w-4" />
                  {checkingIn ? 'Checking In...' : 'Check In Today (Mark Present)'}
                </button>
              ) : (
                <StatusPill status={todayCheckIn.status === 'absent' ? 'danger' : 'success'}>
                  {todayCheckIn.status === 'absent' ? 'Admin Override: Absent' : 'Checked In Today'}
                </StatusPill>
              )}
            </div>
          </ThemeCard>

          {/* Quick Extra / Any Class Attendance Launcher */}
          <ThemeCard className="!p-4">
            <form
              onSubmit={handleOpenCustomSlot}
              className="flex flex-col sm:flex-row sm:items-end gap-3"
            >
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Quick Class / Substitute Lecture
                </label>
                <input
                  type="text"
                  list="teacher-attendance-classes"
                  value={customClass}
                  onChange={(e) => setCustomClass(e.target.value)}
                  placeholder="Class (e.g., CSE-4A)"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                />
                <datalist id="teacher-attendance-classes">
                  {classes.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Subject
                </label>
                <input
                  type="text"
                  value={customSubject}
                  onChange={(e) => setCustomSubject(e.target.value)}
                  placeholder="Subject (e.g., Mathematics)"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#17b88b] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer shrink-0"
              >
                <PlusCircle className="h-4 w-4" />
                Take Attendance
              </button>
            </form>
          </ThemeCard>

          {!timetable || timetable.days?.every((d) => d.periods.length === 0) ? (
            <EmptyState
              icon={CalendarCheck}
              title="No timetable slots assigned yet"
              description="Use the Quick Class launcher above to take attendance anytime, or ask Admin to assign your timetable periods."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {timetable.days.map((day) => {
                const dayDate = getCurrentWeekDateForDay(day.day);
                return (
                <ThemeCard key={day.day} className="!p-5">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="font-display text-base font-bold text-[#17b88b]">{day.day}</h3>
                    <span className="font-mono-num text-[11px] font-semibold text-slate-400">
                      {formatShortDate(dayDate)}
                    </span>
                  </div>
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
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <ThemeCard className="!p-4 sm:!p-6">
          {/* Slot Header + Date + Mark All Present / Mark All Absent */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200/70 pb-4 mb-4 dark:border-white/10">
            <div>
              <button
                type="button"
                onClick={() => setSelectedSlot(null)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#17b88b] hover:underline mb-1.5 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Slots
              </button>
              <h3 className="font-display text-lg sm:text-xl font-bold">
                {selectedSlot.period.subject} ({selectedSlot.className})
              </h3>
              <p className="text-xs text-slate-500">
                {selectedSlot.day} • {formatShortDate(selectedDate)} • {selectedSlot.period.startTime}–
                {selectedSlot.period.endTime}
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
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-[#17b88b] hover:bg-emerald-500/20 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Mark All Present
              </button>
              <button
                type="button"
                onClick={() => setAllStatus('absent')}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 cursor-pointer"
              >
                <XCircle className="h-3.5 w-3.5" />
                Mark All Absent
              </button>
            </div>
          </div>

          {studentsLoading ? (
            <div className="py-10 text-center text-sm text-slate-500">Loading class roster...</div>
          ) : students.length === 0 ? (
            <EmptyState
              icon={Users}
              title={`No students found in ${selectedSlot.className}`}
              description="Enroll students into this class to mark attendance."
            />
          ) : (
            <>
              {/* Top Summary Counts & Submit Attendance Bar */}
              <SummaryAndSubmitBar />

              {/* Student Rows: P/A/L on phone, Present/Absent/Leave on laptop/desktop */}
              <div className="space-y-2.5 mb-5">
                {students.map((student) => {
                  const currentStatus = attendance[student._id] || 'present';
                  return (
                    <div
                      key={student._id}
                      className="flex items-center justify-between gap-2 sm:gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 sm:p-3.5 dark:border-white/10 dark:bg-white/5"
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                        <StudentAvatar student={student} />
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">{student.name}</div>
                          <div className="font-mono-num text-[11px] sm:text-xs text-slate-400 truncate">
                            ID: {student.profile?.uniqueId || 'N/A'}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1 sm:gap-1.5 w-[114px] sm:w-64 shrink-0">
                        {[
                          { key: 'present', short: 'P', full: 'Present' },
                          { key: 'absent', short: 'A', full: 'Absent' },
                          { key: 'leave', short: 'L', full: 'Leave' },
                        ].map((opt) => (
                          <button
                            key={opt.key}
                            type="button"
                            title={opt.full}
                            onClick={() =>
                              setAttendance((prev) => ({ ...prev, [student._id]: opt.key }))
                            }
                            className={`rounded-lg py-1.5 px-1 sm:px-2 text-xs font-semibold transition cursor-pointer ${
                              currentStatus === opt.key
                                ? opt.key === 'present'
                                  ? 'bg-[#17b88b] text-white shadow-xs'
                                  : opt.key === 'absent'
                                  ? 'bg-rose-500 text-white shadow-xs'
                                  : 'bg-amber-500 text-white shadow-xs'
                                : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-white/10 dark:bg-[#181818] dark:text-slate-300'
                            }`}
                          >
                            <span className="sm:hidden">{opt.short}</span>
                            <span className="hidden sm:inline">{opt.full}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Summary Counts & Submit Bar */}
              <div className="border-t border-slate-200/70 pt-4 dark:border-white/10">
                <SummaryAndSubmitBar compact />
              </div>
            </>
          )}
        </ThemeCard>
      )}
    </div>
  );
};

export default ClassAttendance;
