import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Mail, Megaphone, Send, Trash2 } from 'lucide-react';
import api from '../utils/api';
import ThemeCard from './ui/ThemeCard';
import BlurText from './reactbits/BlurText/BlurText';
import { EmptyState, RevealSection, StatusPill } from './ui/MotionPrimitives';

const Announcements = ({ userType }) => {
  const isAdmin = userType === 'admin';
  const [formData, setFormData] = useState({ title: '', content: '', target: 'all' });
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [emailTest, setEmailTest] = useState({ email: '', testing: false, result: '' });

  const fetchAnnouncements = useCallback(async () => {
    try {
      const response = await api.get('/announcement');
      setAnnouncements(response.data || []);
    } catch {
      toast.error('Failed to load announcements');
    }
  }, []);

  useEffect(() => {
    fetchAnnouncements();
  }, [fetchAnnouncements]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/announcement', formData);
      toast.success('Announcement published!');
      setFormData({ title: '', content: '', target: 'all' });
      fetchAnnouncements();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send announcement');
    } finally {
      setLoading(false);
    }
  };

  const testEmail = async () => {
    if (!emailTest.email) {
      setEmailTest((prev) => ({ ...prev, result: 'Please enter an email address' }));
      return;
    }
    setEmailTest((prev) => ({ ...prev, testing: true, result: '' }));
    try {
      await api.post('/announcement/test-email', { email: emailTest.email });
      setEmailTest((prev) => ({
        ...prev,
        testing: false,
        result: 'Test email sent successfully!',
      }));
    } catch (error) {
      setEmailTest((prev) => ({
        ...prev,
        testing: false,
        result: error.response?.data?.message || 'Failed to send test email',
      }));
    }
  };

  const deleteAnnouncement = async (id) => {
    try {
      await api.delete(`/announcement/${id}`);
      toast.success('Announcement deleted');
      fetchAnnouncements();
    } catch {
      toast.error('Failed to delete announcement');
    }
  };

  return (
    <div className="space-y-6">
      <RevealSection>
        <div>
          <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
            Campus Broadcasts
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            <BlurText
              text={isAdmin ? 'Announcement & Email Desk' : 'Campus Announcements'}
              delay={40}
              trigger="load"
            />
          </h2>
        </div>
      </RevealSection>

      {isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <ThemeCard className="lg:col-span-8">
            <h3 className="font-display text-lg font-bold mb-4">Broadcast New Announcement</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Title *</label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g., End-Semester Exam Schedule Released"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Audience</label>
                  <select
                    value={formData.target}
                    onChange={(e) => setFormData({ ...formData, target: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  >
                    <option value="all">All Campus</option>
                    <option value="teachers">Faculty Only</option>
                    <option value="students">Students Only</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Message *</label>
                <textarea
                  rows="3"
                  required
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder="Write announcement details..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-4 w-4" />
                {loading ? 'Broadcasting...' : 'Publish Announcement'}
              </button>
            </form>
          </ThemeCard>

          <ThemeCard className="lg:col-span-4 flex flex-col justify-between">
            <div>
              <h3 className="font-display text-base font-bold mb-2 flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#17b88b]" />
                SMTP Diagnostics
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Verify email delivery before sending campus-wide notices.
              </p>
              <input
                type="email"
                value={emailTest.email}
                onChange={(e) => setEmailTest({ ...emailTest, email: e.target.value })}
                placeholder="test@presentify.edu"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              />
              {emailTest.result && (
                <p
                  className={`mt-2 text-xs font-medium ${
                    emailTest.result.includes('successfully') ? 'text-[#17b88b]' : 'text-rose-500'
                  }`}
                >
                  {emailTest.result}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={testEmail}
              disabled={emailTest.testing}
              className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-semibold hover:border-[#17b88b] dark:border-white/10 dark:bg-white/5 cursor-pointer"
            >
              {emailTest.testing ? 'Sending Test...' : 'Send Test Email'}
            </button>
          </ThemeCard>
        </div>
      )}

      {announcements.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No announcements published"
          description="Campus updates and circulars will appear here."
        />
      ) : (
        <div className="space-y-3">
          {announcements.map((ann) => (
            <ThemeCard key={ann._id}>
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status="info">{ann.target}</StatusPill>
                    <span className="text-xs text-slate-400">
                      {new Date(ann.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <h4 className="font-display text-lg font-bold">{ann.title}</h4>
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {ann.content}
                  </p>
                  {ann.createdBy && (
                    <p className="text-xs text-slate-400">Posted by {ann.createdBy.name}</p>
                  )}
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => deleteAnnouncement(ann._id)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                    title="Delete announcement"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </ThemeCard>
          ))}
        </div>
      )}
    </div>
  );
};

export default Announcements;
