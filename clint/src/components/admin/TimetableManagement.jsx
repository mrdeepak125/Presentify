import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  Calendar,
  Cpu,
  Edit3,
  Eye,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import SmartTimetableGenerator from '../intelligence/SmartTimetableGenerator';
import QuickAddTeacherModal from './QuickAddTeacherModal';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const makeEmptyDays = () => DAY_NAMES.map((day) => ({ day, periods: [] }));

const defaultDateRange = () => {
  const from = new Date().toISOString().split('T')[0];
  const d = new Date();
  d.setMonth(d.getMonth() + 4);
  return { from, to: d.toISOString().split('T')[0] };
};

const formatTeacherOption = (t) => {
  const subj = t.profile?.subjects?.length ? ` (${t.profile.subjects.slice(0, 2).join(', ')})` : '';
  return `${t.name} — ${t.department || 'Faculty'}${subj}`;
};

const TimetableManagement = () => {
  const [mode, setMode] = useState('smart'); // 'smart' | 'manual'
  const [timetables, setTimetables] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [activeDay, setActiveDay] = useState(0);
  const [previewTT, setPreviewTT] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [showQuickTeacher, setShowQuickTeacher] = useState(false);

  const initialDates = defaultDateRange();
  const [formData, setFormData] = useState({
    class: '',
    effectiveFrom: initialDates.from,
    effectiveTo: initialDates.to,
    days: makeEmptyDays(),
  });

  const fetchTimetables = useCallback(async () => {
    try {
      const res = await api.get('/timetable');
      setTimetables(res.data || []);
    } catch {
      toast.error('Failed to load timetables');
    }
  }, []);

  const fetchTeachersAndClasses = useCallback(async () => {
    try {
      const [tRes, cRes] = await Promise.all([
        api.get('/admin/teachers'),
        api.get('/admin/classes').catch(() => ({ data: [] })),
      ]);
      setTeachers(tRes.data || []);
      setClasses(cRes.data || []);
    } catch {
      toast.error('Failed to load teachers list');
    }
  }, []);

  useEffect(() => {
    fetchTimetables();
    fetchTeachersAndClasses();
  }, [fetchTimetables, fetchTeachersAndClasses]);

  const handleTeacherCreated = (newTeacher) => {
    if (newTeacher) {
      setTeachers((prev) =>
        [...prev, newTeacher].sort((a, b) => a.name.localeCompare(b.name))
      );
    } else {
      fetchTeachersAndClasses();
    }
  };

  const addPeriod = (dayIndex) => {
    setFormData((prev) => {
      const days = [...prev.days];
      const count = days[dayIndex].periods.length;
      const defaultStartHour = String(9 + count).padStart(2, '0');
      const defaultEndHour = String(10 + count).padStart(2, '0');
      days[dayIndex] = {
        ...days[dayIndex],
        periods: [
          ...days[dayIndex].periods,
          {
            periodNumber: count + 1,
            startTime: `${defaultStartHour}:00`,
            endTime: `${defaultEndHour}:00`,
            subject: '',
            room: 'Room 101',
            teacher: teachers[0]?._id || '',
          },
        ],
      };
      return { ...prev, days };
    });
  };

  const removePeriod = (dayIndex, periodIndex) => {
    setFormData((prev) => {
      const days = [...prev.days];
      days[dayIndex] = {
        ...days[dayIndex],
        periods: days[dayIndex].periods.filter((_, i) => i !== periodIndex),
      };
      return { ...prev, days };
    });
  };

  const handlePeriodChange = (dayIndex, periodIndex, field, value) => {
    setFormData((prev) => {
      const days = [...prev.days];
      const periods = [...days[dayIndex].periods];
      periods[periodIndex] = { ...periods[periodIndex], [field]: value };
      days[dayIndex] = { ...days[dayIndex], periods };
      return { ...prev, days };
    });
  };

  const startEditTimetable = (tt) => {
    const dayMap = new Map((tt.days || []).map((d) => [d.day, d.periods || []]));
    setEditingId(tt._id);
    setFormData({
      class: tt.class || '',
      effectiveFrom: tt.effectiveFrom
        ? new Date(tt.effectiveFrom).toISOString().split('T')[0]
        : defaultDateRange().from,
      effectiveTo: tt.effectiveTo
        ? new Date(tt.effectiveTo).toISOString().split('T')[0]
        : defaultDateRange().to,
      days: DAY_NAMES.map((day) => ({
        day,
        periods: (dayMap.get(day) || []).map((p, idx) => ({
          periodNumber: p.periodNumber || idx + 1,
          startTime: p.startTime || '09:00',
          endTime: p.endTime || '10:00',
          subject: p.subject || '',
          room: p.room || 'Room 101',
          teacher: p.teacher?._id || p.teacher || '',
        })),
      })),
    });
    setMode('manual');
    setActiveDay(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetManualForm = () => {
    const dates = defaultDateRange();
    setEditingId(null);
    setFormData({
      class: '',
      effectiveFrom: dates.from,
      effectiveTo: dates.to,
      days: makeEmptyDays(),
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.class.trim() || !formData.effectiveFrom || !formData.effectiveTo) {
      toast.error('Class name and effective dates are required');
      return;
    }

    const totalPeriods = formData.days.reduce((sum, d) => sum + d.periods.length, 0);
    if (totalPeriods === 0) {
      toast.error('Add at least one period');
      return;
    }

    for (let dIdx = 0; dIdx < formData.days.length; dIdx += 1) {
      const day = formData.days[dIdx];
      for (let pIdx = 0; pIdx < day.periods.length; pIdx += 1) {
        const p = day.periods[pIdx];
        if (!p.subject.trim() || !p.teacher) {
          setActiveDay(dIdx);
          toast.error(`${day.day} Period #${pIdx + 1} needs both a Subject and a Teacher`);
          return;
        }
      }
    }

    try {
      if (editingId) {
        await api.put(`/timetable/${editingId}`, formData);
        toast.success('Timetable updated!');
      } else {
        await api.post('/timetable', { ...formData, replaceExisting: false });
        toast.success('Timetable created!');
      }
      resetManualForm();
      fetchTimetables();
      fetchTeachersAndClasses();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save timetable');
    }
  };

  const deleteTimetable = async (id) => {
    if (!window.confirm('Delete this timetable?')) return;
    try {
      await api.delete(`/timetable/${id}`);
      toast.success('Timetable deleted');
      if (editingId === id) resetManualForm();
      fetchTimetables();
    } catch {
      toast.error('Failed to delete timetable');
    }
  };

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              Scheduling & Conflict Prevention
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text="Smart Timetable Management" delay={40} trigger="load" />
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowQuickTeacher(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-[#17b88b]/10 px-3 py-2 text-xs font-semibold text-[#17b88b] hover:bg-[#17b88b] hover:text-white transition cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Faculty
            </button>
            <button
              type="button"
              onClick={fetchTeachersAndClasses}
              title="Refresh faculty list"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:border-[#17b88b] dark:border-white/10 dark:bg-[#202124] dark:text-slate-300 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{teachers.length} Faculty</span>
            </button>

            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-[#202124]">
              <button
                type="button"
                onClick={() => setMode('smart')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  mode === 'smart'
                    ? 'bg-[#17b88b] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Cpu className="h-3.5 w-3.5" />
                Smart AI Generator
              </button>
              <button
                type="button"
                onClick={() => setMode('manual')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  mode === 'manual'
                    ? 'bg-[#17b88b] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                Manual Builder
              </button>
            </div>
          </div>
        </div>
      </RevealSection>

      {teachers.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
          <span>No active faculty found yet. Add at least one teacher to assign timetable periods.</span>
          <button
            type="button"
            onClick={() => setShowQuickTeacher(true)}
            className="rounded-lg bg-[#17b88b] px-3 py-1.5 font-semibold text-white cursor-pointer"
          >
            + Add Faculty Now
          </button>
        </div>
      )}

      {mode === 'smart' ? (
        <SmartTimetableGenerator
          teachersProp={teachers}
          classesProp={classes}
          onRequestAddTeacher={() => setShowQuickTeacher(true)}
          onSaved={() => {
            fetchTimetables();
            fetchTeachersAndClasses();
          }}
        />
      ) : (
        <ThemeCard>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-lg font-bold">
              {editingId ? `Editing Timetable: ${formData.class}` : 'Manual Timetable Builder'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetManualForm}
                className="text-xs font-semibold text-rose-500 hover:underline cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Class *</label>
                <input
                  type="text"
                  required
                  list="tt-manual-classes"
                  value={formData.class}
                  onChange={(e) => setFormData({ ...formData, class: e.target.value })}
                  placeholder="e.g., CSE-4A"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                />
                <datalist id="tt-manual-classes">
                  {classes.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Effective From *</label>
                <input
                  type="date"
                  required
                  value={formData.effectiveFrom}
                  onChange={(e) => setFormData({ ...formData, effectiveFrom: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Effective To *</label>
                <input
                  type="date"
                  required
                  value={formData.effectiveTo}
                  onChange={(e) => setFormData({ ...formData, effectiveTo: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                />
              </div>
            </div>

            <div className="space-y-3">
              {formData.days.map((day, dayIndex) => (
                <div
                  key={day.day}
                  className="rounded-xl border border-slate-200/80 p-4 dark:border-white/10"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-[#17b88b]">
                      {day.day} ({day.periods.length} periods)
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveDay(activeDay === dayIndex ? -1 : dayIndex)}
                      className="text-xs font-semibold text-slate-500 hover:text-[#17b88b] cursor-pointer"
                    >
                      {activeDay === dayIndex ? 'Collapse' : 'Edit Periods'}
                    </button>
                  </div>

                  {activeDay === dayIndex && (
                    <div className="mt-3 space-y-2.5">
                      {day.periods.map((period, pIdx) => (
                        <div
                          key={pIdx}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center rounded-xl bg-slate-50 p-3 dark:bg-white/5"
                        >
                          <input
                            type="time"
                            required
                            value={period.startTime}
                            onChange={(e) =>
                              handlePeriodChange(dayIndex, pIdx, 'startTime', e.target.value)
                            }
                            className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#181818]"
                          />
                          <input
                            type="time"
                            required
                            value={period.endTime}
                            onChange={(e) =>
                              handlePeriodChange(dayIndex, pIdx, 'endTime', e.target.value)
                            }
                            className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#181818]"
                          />
                          <input
                            type="text"
                            required
                            placeholder="Subject"
                            value={period.subject}
                            onChange={(e) =>
                              handlePeriodChange(dayIndex, pIdx, 'subject', e.target.value)
                            }
                            className="sm:col-span-3 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#181818]"
                          />
                          <input
                            type="text"
                            placeholder="Room"
                            value={period.room}
                            onChange={(e) =>
                              handlePeriodChange(dayIndex, pIdx, 'room', e.target.value)
                            }
                            className="sm:col-span-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-white/10 dark:bg-[#181818]"
                          />
                          <select
                            required
                            value={period.teacher}
                            onChange={(e) =>
                              handlePeriodChange(dayIndex, pIdx, 'teacher', e.target.value)
                            }
                            className="sm:col-span-3 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#181818]"
                          >
                            <option value="">Select Teacher...</option>
                            {teachers.map((t) => (
                              <option key={t._id} value={t._id}>
                                {formatTeacherOption(t)}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => removePeriod(dayIndex, pIdx)}
                            className="sm:col-span-1 flex justify-center p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => addPeriod(dayIndex)}
                          className="rounded-lg bg-[#17b88b]/12 px-3 py-1.5 text-xs font-semibold text-[#17b88b] hover:bg-[#17b88b]/20 cursor-pointer"
                        >
                          + Add Period
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowQuickTeacher(true)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-[#17b88b] dark:border-white/10 dark:text-slate-300 cursor-pointer"
                        >
                          + New Faculty
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <button
              type="submit"
              className="rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] cursor-pointer"
            >
              {editingId ? 'Update Timetable' : 'Save Manual Timetable'}
            </button>
          </form>
        </ThemeCard>
      )}

      {/* Existing Timetables */}
      <div>
        <h3 className="font-display text-lg font-bold mb-3">Published Timetables</h3>
        {timetables.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No timetables published yet"
            description="Use the Smart AI Generator above to build a conflict-free timetable in seconds."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {timetables.map((tt) => (
              <ThemeCard key={tt._id}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-display text-lg font-bold">{tt.class}</h4>
                      {tt.generatedByAI && (
                        <StatusPill status="success">
                          <Sparkles className="h-3 w-3" />
                          Smart AI
                        </StatusPill>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {new Date(tt.effectiveFrom).toLocaleDateString()} –{' '}
                      {new Date(tt.effectiveTo).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEditTimetable(tt)}
                      title="Edit timetable"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-500/10 hover:text-[#17b88b] cursor-pointer"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTimetable(tt._id)}
                      title="Delete timetable"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-1 text-xs text-slate-500">
                  {tt.days.map((d) => (
                    <div key={d.day} className="flex justify-between">
                      <span className="font-medium">{d.day}</span>
                      <span className="font-mono-num">{d.periods.length} periods</span>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setPreviewTT(tt)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-semibold hover:border-[#17b88b] dark:border-white/10 dark:bg-white/5 cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" />
                  View Full Schedule
                </button>
              </ThemeCard>
            ))}
          </div>
        )}
      </div>

      {/* Preview Modal */}
      {previewTT && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[85vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#202124]">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-white/10">
              <div>
                <h3 className="font-display text-xl font-bold">{previewTT.class} — Full Schedule</h3>
                <p className="text-xs text-slate-500">
                  Created by {previewTT.createdBy?.name || 'Admin'}
                </p>
              </div>
              <button type="button" onClick={() => setPreviewTT(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {previewTT.days.map((d) => (
                <div
                  key={d.day}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-white/5"
                >
                  <div className="font-bold text-sm text-[#17b88b] mb-2">{d.day}</div>
                  {d.periods.length === 0 ? (
                    <p className="text-xs text-slate-400">No classes</p>
                  ) : (
                    <div className="space-y-2">
                      {d.periods.map((p, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-white/10 dark:bg-[#181818]"
                        >
                          <div className="flex justify-between font-semibold">
                            <span>{p.subject}</span>
                            <span className="font-mono-num text-[#17b88b]">{p.room || 'Room 101'}</span>
                          </div>
                          <div className="text-slate-500 mt-0.5">
                            {p.startTime}–{p.endTime} • {p.teacher?.name || 'Faculty'}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <QuickAddTeacherModal
        open={showQuickTeacher}
        onClose={() => setShowQuickTeacher(false)}
        onCreated={handleTeacherCreated}
      />
    </div>
  );
};

export default TimetableManagement;
