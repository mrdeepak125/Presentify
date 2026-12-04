import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { KeyRound, ShieldCheck } from 'lucide-react';
import api from '../utils/api';
import ThemeCard from './ui/ThemeCard';
import BlurText from './reactbits/BlurText/BlurText';
import { RevealSection } from './ui/MotionPrimitives';

const ChangePassword = () => {
  const [formData, setFormData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.newPassword !== formData.confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    if (formData.newPassword.length < 6) {
      toast.error('Password must be at least 6 characters long');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/change-password', formData);
      toast.success('Password updated successfully');
      setFormData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl space-y-6">
      <RevealSection>
        <div>
          <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
            Account Security
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            <BlurText text="Change Password" delay={45} trigger="load" />
          </h2>
        </div>
      </RevealSection>

      <ThemeCard>
        <div className="flex items-center gap-3 mb-5 pb-4 border-b border-slate-200/70 dark:border-white/10">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17b88b]/12 text-[#17b88b]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold text-sm">Credentials & Access Protection</h3>
            <p className="text-xs text-slate-500">Use at least 6 characters with letters and numbers.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {[
            ['currentPassword', 'Current Password'],
            ['newPassword', 'New Password'],
            ['confirmPassword', 'Confirm New Password'],
          ].map(([name, label]) => (
            <div key={name}>
              <label className="block text-xs font-semibold text-slate-500 mb-1">{label}</label>
              <input
                type="password"
                name={name}
                value={formData[name]}
                onChange={handleChange}
                required
                minLength={name !== 'currentPassword' ? 6 : undefined}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#17b88b] dark:border-white/10 dark:bg-[#181818]"
              />
            </div>
          ))}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer"
          >
            <KeyRound className="h-4 w-4" />
            {loading ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </ThemeCard>
    </div>
  );
};

export default ChangePassword;
