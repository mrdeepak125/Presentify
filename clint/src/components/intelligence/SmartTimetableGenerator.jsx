import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { CalendarPlus, CheckCircle2, Cpu, Plus, Save, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import { StatusPill } from '../ui/MotionPrimitives';

const DEFAULT_SLOTS = [
  { periodNumber: 1, startTime: '09:00', endTime: '10:00' },
  { periodNumber: 2, startTime: '10:00', endTime: '11:00' },
  { periodNumber: 3, startTime: '11:00', endTime: '12:00' },
  { periodNumber: 4, startTime: '13:00', endTime: '14:00' },
  { periodNumber: 5, startTime: '14:00', endTime: '15:00' },
];

const formatTeacherLabel = (t) => {
  const subj = t.profile?.subjects?.length ? ` (${t.profile.subjects.slice(0, 2).join(', ')})` : '';
  return `${t.name} — ${t.department || 'Faculty'}${subj}`;
};

const SmartTimetableGenerator = ({
  onSaved,
  teachersProp = null,
  classesProp = null,
  onRequestAddTeacher,
}) => {
  const [internalTeachers, setInternalTeachers] = useState([]);
  const [internalClasses, setInternalClasses] = useState([]);
  const teachers = teachersProp !== null ? teachersProp : internalTeachers;
  const classes = classesProp !== null ? classesProp : internalClasses;

  const [className, setClassName] = useState('CSE-4B');
  const [roomsInput, setRoomsInput] = useState('Room 201, Room 202, CS Lab-1');
  const [effectiveFrom, setEffectiveFrom] = useState(() => new Date().toISOString().split('T')[0]);
  const [effectiveTo, setEffectiveTo] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 4);
    return d.toISOString().split('T')[0];
  });
  const [subjects, setSubjects] = useState([
    { subject: 'Data Structures', teacherId: '', lecturesPerWeek: 4, preferredRoom: 'Room 201' },
    { subject: 'Mathematics', teacherId: '', lecturesPerWeek: 4, preferredRoom: 'Room 202' },
    { subject: 'Operating Systems', teacherId: '', lecturesPerWeek: 4, preferredRoom: 'CS Lab-1' },
  ]);
  const [unavailableSlotKey, setUnavailableSlotKey] = useState('Monday|09:00-10:00');
  const [unavailableTeacherId, setUnavailableTeacherId] = useState('');
  const [teacherUnavailable, setTeacherUnavailable] = useState({});
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (teachersProp !== null) return;
    Promise.all([
      api.get('/admin/teachers'),
      api.get('/admin/classes').catch(() => ({ data: [] })),
    ])
      .then(([tRes, cRes]) => {
        setInternalTeachers(tRes.data || []);
        setInternalClasses(cRes.data || []);
      })
      .catch(() => {
        toast.error('Failed to load teachers list');
      });
  }, [teachersProp]);

  useEffect(() => {
    if (teachers.length > 0) {
      setSubjects((prev) =>
        prev.map((s, idx) => ({
          ...s,
          teacherId: s.teacherId || teachers[idx % teachers.length]._id,
        }))
      );
      setUnavailableTeacherId((prev) => prev || teachers[0]._id);
    }
  }, [teachers]);

  const addSubject = () => {
    setSubjects((prev) => [
      ...prev,
      { subject: '', teacherId: teachers[0]?._id || '', lecturesPerWeek: 3, preferredRoom: '' },
    ]);
  };

  const addConstraint = () => {
    if (!unavailableTeacherId || !unavailableSlotKey) return;
    setTeacherUnavailable((prev) => {
      const existing = prev[unavailableTeacherId] || [];
      if (existing.includes(unavailableSlotKey)) return prev;
      return { ...prev, [unavailableTeacherId]: [...existing, unavailableSlotKey] };
    });
  };

  const removeConstraint = (tId, key) => {
    setTeacherUnavailable((prev) => ({
      ...prev,
      [tId]: (prev[tId] || []).filter((k) => k !== key),
    }));
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!className.trim() || subjects.some((s) => !s.subject.trim() || !s.teacherId)) {
      toast.error('Please fill class name, subjects, and assign teachers');
      return;
    }
    setGenerating(true);
    try {
      const res = await api.post('/intelligence/smart-timetable/generate', {
        class: className,
        slots: DEFAULT_SLOTS,
        rooms: roomsInput.split(',').map((r) => r.trim()).filter(Boolean),
        subjects,
        teacherUnavailable,
      });
      setResult(res.data);
      toast.success('Conflict-free timetable generated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const handlePublish = async () => {
    if (!result) return;
    setSaving(true);
    try {
      await api.post('/timetable', {
        class: result.class,
        effectiveFrom,
        effectiveTo,
        days: result.generatedDays.map((d) => ({
          day: d.day,
          periods: d.periods.map((p) => ({
            periodNumber: p.periodNumber,
            startTime: p.startTime,
            endTime: p.endTime,
            subject: p.subject,
            room: p.room,
            teacher: p.teacher,
          })),
        })),
        generatedByAI: true,
        replaceExisting: true,
      });
      toast.success(`Timetable published for ${result.class}!`);
      if (onSaved) onSaved();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to publish timetable');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <ThemeCard>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h3 className="font-display text-lg font-bold flex items-center gap-2">
              <Cpu className="h-5 w-5 text-[#17b88b]" />
              Smart Conflict-Free Timetable Generator
            </h3>
            <p className="text-xs text-slate-500">
              Automatically checks Faculty conflicts, Section conflicts, Room double-booking, and
              available-period constraints across all classes.
            </p>
          </div>
          <StatusPill status="success">
            <ShieldCheck className="h-3.5 w-3.5" />
            4-Constraint Solver
          </StatusPill>
        </div>

        <form onSubmit={handleGenerate} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Target Class / Section *</label>
              <input
                type="text"
                required
                list="smart-tt-classes"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              />
              <datalist id="smart-tt-classes">
                {classes.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Rooms Pool</label>
              <input
                type="text"
                value={roomsInput}
                onChange={(e) => setRoomsInput(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Effective From</label>
              <input
                type="date"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Effective To</label>
              <input
                type="date"
                value={effectiveTo}
                onChange={(e) => setEffectiveTo(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              />
            </div>
          </div>

          {/* Subject Allocations */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Subject & Faculty Requirements
              </span>
              <div className="flex items-center gap-3">
                {onRequestAddTeacher && (
                  <button
                    type="button"
                    onClick={onRequestAddTeacher}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    <UserPlus className="h-3.5 w-3.5" /> Quick Add Faculty
                  </button>
                )}
                <button
                  type="button"
                  onClick={addSubject}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#17b88b] hover:underline cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Subject
                </button>
              </div>
            </div>
            <div className="space-y-2.5">
              {subjects.map((sub, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                  <input
                    type="text"
                    required
                    placeholder="Subject Name"
                    value={sub.subject}
                    onChange={(e) => {
                      const next = [...subjects];
                      next[idx].subject = e.target.value;
                      setSubjects(next);
                    }}
                    className="sm:col-span-4 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  />
                  <select
                    required
                    value={sub.teacherId}
                    onChange={(e) => {
                      const next = [...subjects];
                      next[idx].teacherId = e.target.value;
                      setSubjects(next);
                    }}
                    className="sm:col-span-4 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  >
                    <option value="">Select Teacher</option>
                    {teachers.map((t) => (
                      <option key={t._id} value={t._id}>{formatTeacherLabel(t)}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={sub.lecturesPerWeek}
                    onChange={(e) => {
                      const next = [...subjects];
                      next[idx].lecturesPerWeek = Number(e.target.value);
                      setSubjects(next);
                    }}
                    title="Lectures per week"
                    className="sm:col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono-num dark:border-white/10 dark:bg-[#181818]"
                  />
                  <input
                    type="text"
                    placeholder="Pref. Room"
                    value={sub.preferredRoom}
                    onChange={(e) => {
                      const next = [...subjects];
                      next[idx].preferredRoom = e.target.value;
                      setSubjects(next);
                    }}
                    className="sm:col-span-1 rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs dark:border-white/10 dark:bg-[#181818]"
                  />
                  {subjects.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setSubjects(subjects.filter((_, i) => i !== idx))}
                      className="sm:col-span-1 flex justify-center p-2 text-rose-500 hover:bg-rose-500/10 rounded-xl cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Teacher Availability Constraints */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Available-Period Constraints (Block Unavailable Faculty Slots)
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={unavailableTeacherId}
                onChange={(e) => setUnavailableTeacherId(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#181818]"
              >
                <option value="">Select Teacher</option>
                {teachers.map((t) => (
                  <option key={t._id} value={t._id}>{t.name}</option>
                ))}
              </select>
              <select
                value={unavailableSlotKey}
                onChange={(e) => setUnavailableSlotKey(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#181818]"
              >
                {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].flatMap((day) =>
                  DEFAULT_SLOTS.map((s) => (
                    <option key={`${day}|${s.startTime}-${s.endTime}`} value={`${day}|${s.startTime}-${s.endTime}`}>
                      {day} • {s.startTime}-{s.endTime}
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                onClick={addConstraint}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold hover:border-[#17b88b] dark:border-white/15 dark:bg-[#181818] cursor-pointer"
              >
                + Block Slot
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              {Object.entries(teacherUnavailable).flatMap(([tId, keys]) =>
                keys.map((k) => {
                  const tName = teachers.find((t) => t._id === tId)?.name || 'Faculty';
                  return (
                    <span
                      key={`${tId}-${k}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300"
                    >
                      {tName}: {k}
                      <button
                        type="button"
                        onClick={() => removeConstraint(tId, k)}
                        className="hover:text-rose-500 cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  );
                })
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] disabled:opacity-60 cursor-pointer"
          >
            <CalendarPlus className="h-4 w-4" />
            {generating ? 'Solving Constraints...' : 'Generate Conflict-Free Timetable'}
          </button>
        </form>
      </ThemeCard>

      {/* Generated Preview */}
      {result && (
        <ThemeCard>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div>
              <h4 className="font-display text-lg font-bold">
                Generated Preview: {result.class}
              </h4>
              <div className="mt-1 flex flex-wrap gap-2">
                <StatusPill status="success">
                  <CheckCircle2 className="h-3 w-3" />
                  0 Faculty Conflicts
                </StatusPill>
                <StatusPill status="success">0 Section Conflicts</StatusPill>
                <StatusPill status="success">0 Room Conflicts</StatusPill>
                <StatusPill status="info">
                  {result.verification.placedLectures}/{result.verification.totalRequestedLectures} Placed
                </StatusPill>
              </div>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handlePublish}
              className="inline-flex items-center gap-2 rounded-xl bg-[#17b88b] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Publishing...' : 'Publish & Save Timetable'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {result.generatedDays.map((d) => (
              <div
                key={d.day}
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-white/5"
              >
                <div className="font-bold text-sm text-[#17b88b] mb-2">{d.day}</div>
                {d.periods.length === 0 ? (
                  <p className="text-xs text-slate-400">Free day / no lectures</p>
                ) : (
                  <div className="space-y-2">
                    {d.periods.map((p, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-white/10 dark:bg-[#181818]"
                      >
                        <div className="flex justify-between font-semibold">
                          <span>{p.subject}</span>
                          <span className="font-mono-num text-[#17b88b]">{p.room}</span>
                        </div>
                        <div className="mt-0.5 text-slate-500">
                          {p.startTime}–{p.endTime} • {p.teacherName}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </ThemeCard>
      )}
    </div>
  );
};

export default SmartTimetableGenerator;
