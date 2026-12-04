import React, { useState, useEffect, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import { BookOpen, CheckCircle2, ExternalLink, Eye, FileText, Plus, Trash2, Users, X } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const API_ORIGIN = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/api\/?$/, '');
const resolveAssetUrl = (url) => {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
};

const HomeworkSection = () => {
  const [formData, setFormData] = useState({
    title: '',
    subject: 'Mathematics',
    description: '',
    dueDate: '',
    class: '',
  });
  const [homeworks, setHomeworks] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeHomework, setActiveHomework] = useState(null);
  const [gradeMap, setGradeMap] = useState({});
  const activeHwIdRef = useRef(null);
  activeHwIdRef.current = activeHomework?._id || null;

  const fetchHomeworks = useCallback(async () => {
    setLoading(true);
    try {
      const [hwRes, clsRes] = await Promise.all([
        api.get('/homework/teacher'),
        api.get('/admin/classes').catch(() => ({ data: [] })),
      ]);
      const list = hwRes.data || [];
      setHomeworks(list);
      setClasses(clsRes.data || []);
      if (activeHwIdRef.current) {
        const refreshed = list.find((h) => h._id === activeHwIdRef.current);
        if (refreshed) setActiveHomework(refreshed);
      }
    } catch {
      toast.error('Failed to load homeworks');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHomeworks();
  }, [fetchHomeworks]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/homework', formData);
      toast.success('Homework assigned!');
      setFormData({ title: '', subject: 'Mathematics', description: '', dueDate: '', class: '' });
      fetchHomeworks();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to assign homework');
    }
  };

  const deleteHomework = async (id) => {
    if (!window.confirm('Delete this homework assignment?')) return;
    try {
      await api.delete(`/homework/${id}`);
      toast.success('Homework deleted');
      if (activeHomework?._id === id) setActiveHomework(null);
      fetchHomeworks();
    } catch {
      toast.error('Failed to delete homework');
    }
  };

  const gradeSubmission = async (hwId, studentId) => {
    const entry = gradeMap[studentId] || {};
    try {
      await api.patch(`/homework/${hwId}/submissions/${studentId}/grade`, {
        score: entry.score,
        feedback: entry.feedback || '',
      });
      toast.success('Submission graded!');
      fetchHomeworks();
    } catch {
      toast.error('Failed to grade submission');
    }
  };

  return (
    <div className="space-y-6">
      <RevealSection>
        <div>
          <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
            Assignment & Risk Radar Feed
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            <BlurText text="Homework Manager" delay={40} trigger="load" />
          </h2>
        </div>
      </RevealSection>

      <ThemeCard>
        <h3 className="font-display text-lg font-bold mb-4">Assign New Homework</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-500 mb-1">Title *</label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g., AVL Tree Rotations Lab"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Subject</label>
              <input
                type="text"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Class *</label>
              <input
                type="text"
                required
                list="homework-classes-list"
                value={formData.class}
                onChange={(e) => setFormData({ ...formData, class: e.target.value })}
                placeholder="CSE-4A"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              />
              <datalist id="homework-classes-list">
                {classes.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Due Date *</label>
              <input
                type="date"
                required
                value={formData.dueDate}
                onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Instructions *</label>
            <textarea
              rows="3"
              required
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Assign Homework
          </button>
        </form>
      </ThemeCard>

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">Loading homeworks...</div>
      ) : homeworks.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No homeworks assigned yet"
          description="Pending homeworks feed directly into Student Risk Radar."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {homeworks.map((hw) => (
            <ThemeCard key={hw._id} className="flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    <StatusPill status="info">{hw.class}</StatusPill>
                    <StatusPill status="neutral">{hw.subject || 'General'}</StatusPill>
                    <StatusPill status="success">
                      <Users className="h-3 w-3" />
                      {hw.submissions?.length || 0} submitted
                    </StatusPill>
                  </div>
                  <h4 className="font-display text-base font-bold">{hw.title}</h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Due {new Date(hw.dueDate).toLocaleDateString()}
                  </p>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{hw.description}</p>
                </div>

                <button
                  type="button"
                  onClick={() => deleteHomework(hw._id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 border-t border-slate-200/70 pt-3 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setActiveHomework(hw);
                    const map = {};
                    (hw.submissions || []).forEach((s) => {
                      const sId = s.student?._id || s.student;
                      map[sId] = { score: s.score ?? '', feedback: s.feedback || '' };
                    });
                    setGradeMap(map);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#17b88b] hover:underline cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" />
                  View & Grade Submissions ({hw.submissions?.length || 0})
                </button>
              </div>
            </ThemeCard>
          ))}
        </div>
      )}

      {activeHomework && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#202124]">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3 mb-4 dark:border-white/10">
              <div>
                <h3 className="font-display text-lg font-bold">{activeHomework.title}</h3>
                <p className="text-xs text-slate-500">
                  {activeHomework.class} • {activeHomework.subject}
                </p>
              </div>
              <button type="button" onClick={() => setActiveHomework(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            {!activeHomework.submissions?.length ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No students have submitted this homework yet.
              </p>
            ) : (
              <div className="space-y-3">
                {activeHomework.submissions.map((sub) => {
                  const sId = sub.student?._id || sub.student;
                  const g = gradeMap[sId] || { score: sub.score ?? '', feedback: sub.feedback || '' };
                  return (
                    <div
                      key={sId}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-white/5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-sm">
                            {sub.student?.name || 'Student'}{' '}
                            <span className="font-mono-num text-xs text-slate-400">
                              #{sub.student?.profile?.uniqueId || 'N/A'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Submitted {new Date(sub.submittedAt).toLocaleString()}
                          </div>
                        </div>
                        <StatusPill status={sub.status === 'graded' ? 'success' : 'info'}>
                          {sub.status === 'graded' && <CheckCircle2 className="h-3 w-3" />}
                          {sub.status}
                        </StatusPill>
                      </div>

                      {sub.notes && (
                        <p className="rounded-lg bg-white px-3 py-2 text-xs text-slate-600 dark:bg-[#181818] dark:text-slate-300">
                          {sub.notes}
                        </p>
                      )}

                      {(sub.driveLink || sub.fileUrl) && (
                        <div className="flex flex-wrap gap-2">
                          {sub.driveLink && (
                            <a
                              href={sub.driveLink}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-[#17b88b] hover:bg-emerald-500/20"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Open Drive / Link
                            </a>
                          )}
                          {sub.fileUrl && (
                            <a
                              href={resolveAssetUrl(sub.fileUrl)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-500/20"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              {sub.fileName || 'Download / View File'}
                            </a>
                          )}
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          placeholder="Score"
                          value={g.score}
                          onChange={(e) =>
                            setGradeMap((prev) => ({
                              ...prev,
                              [sId]: { ...g, score: e.target.value },
                            }))
                          }
                          className="sm:w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono-num dark:border-white/10 dark:bg-[#181818]"
                        />
                        <input
                          type="text"
                          placeholder="Feedback note..."
                          value={g.feedback}
                          onChange={(e) =>
                            setGradeMap((prev) => ({
                              ...prev,
                              [sId]: { ...g, feedback: e.target.value },
                            }))
                          }
                          className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#181818]"
                        />
                        <button
                          type="button"
                          onClick={() => gradeSubmission(activeHomework._id, sId)}
                          className="rounded-lg bg-[#17b88b] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
                        >
                          Save Grade
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default HomeworkSection;
