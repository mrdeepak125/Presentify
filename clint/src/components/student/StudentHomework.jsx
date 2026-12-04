import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { BookOpen, CheckCircle2, Clock, ExternalLink, FileText, Link2, Paperclip } from 'lucide-react';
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

const StudentHomework = () => {
  const [homeworks, setHomeworks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notesMap, setNotesMap] = useState({});
  const [linksMap, setLinksMap] = useState({});
  const [filesMap, setFilesMap] = useState({});
  const [submittingId, setSubmittingId] = useState(null);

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
    const file = filesMap[hwId];
    const driveLink = (linksMap[hwId] || '').trim();
    const notes = (notesMap[hwId] || '').trim();

    if (!file && !driveLink && !notes) {
      toast.error('Add notes, a Drive/URL link, or upload a PDF/file before submitting');
      return;
    }

    setSubmittingId(hwId);
    try {
      if (file) {
        const fd = new FormData();
        fd.append('notes', notes || 'Submitted with attachment');
        if (driveLink) fd.append('driveLink', driveLink);
        fd.append('file', file);
        await api.post(`/homework/${hwId}/submit`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        await api.post(`/homework/${hwId}/submit`, {
          notes: notes || 'Completed',
          driveLink,
        });
      }
      toast.success('Homework submitted successfully!');
      setFilesMap((prev) => ({ ...prev, [hwId]: null }));
      fetchHomeworks();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit homework');
    } finally {
      setSubmittingId(null);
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

                {hw.isSubmitted ? (
                  <div className="mt-4 rounded-xl border border-emerald-500/20 bg-emerald-500/8 px-3 py-2.5 text-xs text-emerald-800 dark:text-emerald-300 space-y-1.5">
                    <div className="flex items-center justify-between font-semibold">
                      <span>Submitted {hw.mySubmission?.submittedAt ? new Date(hw.mySubmission.submittedAt).toLocaleDateString() : ''}</span>
                      {hw.mySubmission?.score !== null && hw.mySubmission?.score !== undefined && (
                        <span className="font-mono-num text-[#17b88b]">Score: {hw.mySubmission.score}</span>
                      )}
                    </div>
                    {hw.mySubmission?.notes && (
                      <div className="text-[11px] opacity-90">Notes: {hw.mySubmission.notes}</div>
                    )}
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      {hw.mySubmission?.driveLink && (
                        <a
                          href={hw.mySubmission.driveLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-2 py-1 text-[11px] font-semibold text-[#17b88b] hover:underline dark:bg-white/10"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Open Drive / Link
                        </a>
                      )}
                      {hw.mySubmission?.fileUrl && (
                        <a
                          href={resolveAssetUrl(hw.mySubmission.fileUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-2 py-1 text-[11px] font-semibold text-[#17b88b] hover:underline dark:bg-white/10"
                        >
                          <FileText className="h-3 w-3" />
                          {hw.mySubmission.fileName || 'View Attached File'}
                        </a>
                      )}
                    </div>
                    {hw.mySubmission?.feedback && (
                      <div>Faculty Feedback: {hw.mySubmission.feedback}</div>
                    )}
                  </div>
                ) : (
                  <div className="mt-4 space-y-2.5 border-t border-slate-200/70 pt-3 dark:border-white/10">
                    <input
                      type="text"
                      placeholder="Submission notes / explanation (optional)"
                      value={notesMap[hw._id] || ''}
                      onChange={(e) => setNotesMap({ ...notesMap, [hw._id]: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#181818]"
                    />
                    <div className="relative">
                      <Link2 className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="url"
                        placeholder="Google Drive / Docs / GitHub link (optional)"
                        value={linksMap[hw._id] || ''}
                        onChange={(e) => setLinksMap({ ...linksMap, [hw._id]: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs dark:border-white/10 dark:bg-[#181818]"
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <label className="inline-flex flex-1 items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3 py-1.5 text-xs text-slate-600 hover:border-[#17b88b] dark:border-white/15 dark:bg-white/5 dark:text-slate-300 cursor-pointer truncate">
                        <Paperclip className="h-3.5 w-3.5 text-[#17b88b] shrink-0" />
                        <span className="truncate">
                          {filesMap[hw._id] ? filesMap[hw._id].name : 'Attach PDF / Doc / Image (optional)'}
                        </span>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.zip,.png,.jpg,.jpeg,.webp"
                          className="hidden"
                          onChange={(e) =>
                            setFilesMap({ ...filesMap, [hw._id]: e.target.files?.[0] || null })
                          }
                        />
                      </label>
                      <button
                        type="button"
                        disabled={submittingId === hw._id}
                        onClick={() => submitHomework(hw._id)}
                        className="rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        {submittingId === hw._id ? 'Uploading...' : 'Submit Homework'}
                      </button>
                    </div>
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
