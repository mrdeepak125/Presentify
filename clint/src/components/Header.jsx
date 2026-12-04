import React from 'react';
import { motion } from 'motion/react';
import toast from 'react-hot-toast';
import { LogOut, Menu, Moon, Sun, Sparkles } from 'lucide-react';
import { useTheme } from '../context/useTheme';

const ROLE_LABELS = {
  admin: 'Admin / HOD',
  teacher: 'Faculty',
  student: 'Student',
};

const Header = ({ userType, activeTitle, onOpenMobileNav }) => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const { dark, toggleTheme } = useTheme();

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    toast.success('Signed out safely');
    setTimeout(() => {
      window.location.href = '/login';
    }, 500);
  };

  const initials = (user?.name || 'U')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/80 px-4 py-3 backdrop-blur-xl sm:px-6 dark:border-white/10 dark:bg-[#181818]/85">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open menu"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 lg:hidden dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {activeTitle || 'Campus Workspace'}
              </h1>
              <span className="hidden md:inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#17b88b]">
                <Sparkles className="h-3 w-3" />
                Live
              </span>
            </div>
            <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 truncate">
              Presentify Intelligent College Management & Attendance OS
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:border-[#17b88b]/40 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
          >
            {dark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </motion.button>

          <div className="hidden sm:flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-1.5 dark:border-white/10 dark:bg-white/5">
            {user?.photo ? (
              <img
                src={user.photo}
                alt={user.name}
                className="h-7 w-7 rounded-lg object-cover"
              />
            ) : (
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#17b88b]/15 text-xs font-bold text-[#17b88b]">
                {initials}
              </div>
            )}
            <div className="leading-tight">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 max-w-[140px] truncate">
                {user?.name || 'User'}
              </div>
              <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                {ROLE_LABELS[userType] || userType}
                {user?.class ? ` • ${user.class}` : ''}
              </div>
            </div>
          </div>

          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={handleLogout}
            className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-100 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Logout</span>
          </motion.button>
        </div>
      </div>
    </header>
  );
};

export default Header;
