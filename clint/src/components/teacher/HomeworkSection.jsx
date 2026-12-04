import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { BookOpen, Plus, Trash2, Users } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const HomeworkSection = () => {
  const [formData, setFormData] = useState({
    title: '',
    subject: 'Mathematics',
    description: '',
    dueDate: '',
    class: '',
  });
  const [homeworks, setHomeworks] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchHomeworks = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get('/homework/teacher');
      setHomeworks(response.data || []);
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
    try {
      await api.delete(`/homework/${id}`);
      toast.success('Homework deleted');
      fetchHomeworks();
    } catch {
      toast.error('Failed to delete homework');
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
                value={formData.class}
                onChange={(e) => setFormData({ ...formData, class: e.target.value })}
                placeholder="CSE-4A"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              />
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
            <ThemeCard key={hw._id}>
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
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </ThemeCard>
          ))}
        </div>
      )}
    </div>
  );
};

export default HomeworkSection;
