import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { UserPlus, X } from 'lucide-react';
import api from '../../utils/api';

const DEPARTMENTS = [
  'Computer Science',
  'Information Technology',
  'Mathematics',
  'Electronics',
  'Electrical',
  'Mechanical',
  'Civil',
  'Business Administration',
];

const QuickAddTeacherModal = ({ open, onClose, onCreated }) => {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    department: 'Computer Science',
    subjects: '',
    mobileNo: '',
    maxWeeklyHours: 18,
  });
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      toast.error('Name and email are required');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post('/admin/add-teacher', form);
      toast.success(`Teacher ${form.name} added! Password: ${res.data.password}`);
      if (onCreated) onCreated(res.data.teacher);
      setForm({
        name: '',
        email: '',
        password: '',
        department: 'Computer Science',
        subjects: '',
        mobileNo: '',
        maxWeeklyHours: 18,
      });
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add teacher');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#202124]">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4 dark:border-white/10">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-[#17b88b]" />
            <h3 className="font-display text-lg font-bold">Quick Add Faculty</h3>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Prof. Rajesh Kumar"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="rajesh@presentify.edu"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Department</label>
              <select
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Subjects (comma-separated)</label>
              <input
                type="text"
                value={form.subjects}
                onChange={(e) => setForm({ ...form, subjects: e.target.value })}
                placeholder="Mathematics, Physics"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Password (Optional)</label>
              <input
                type="text"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Auto-generated if blank"
                minLength={6}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Mobile Number</label>
              <input
                type="tel"
                value={form.mobileNo}
                onChange={(e) => setForm({ ...form, mobileNo: e.target.value })}
                placeholder="9876543210"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-white/10 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Adding...' : 'Add Teacher'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default QuickAddTeacherModal;
