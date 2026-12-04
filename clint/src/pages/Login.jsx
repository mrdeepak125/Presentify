import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  Brain,
  CalendarClock,
  GraduationCap,
  Lock,
  Mail,
  Moon,
  ShieldAlert,
  Sparkles,
  Sun,
  TrendingUp,
} from 'lucide-react';
import api from '../utils/api';
import { useTheme } from '../context/useTheme';
import AuroraBackground from '../components/ui/AuroraBackground';
import BlurText from '../components/reactbits/BlurText/BlurText';
import ShinyText from '../components/reactbits/ShinyText/ShinyText';
import ThemeCard from '../components/ui/ThemeCard';

const Login = () => {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [serverStatus, setServerStatus] = useState('checking');
  const navigate = useNavigate();
  const { dark, toggleTheme } = useTheme();

  useEffect(() => {
    let active = true;
    api
      .get('/health', { timeout: 6000 })
      .then((res) => {
        if (!active) return;
        setServerStatus(res.data?.status === 'OK' ? 'online' : 'degraded');
      })
      .catch((err) => {
        if (!active) return;
        setServerStatus(err.response?.status === 503 ? 'degraded' : 'offline');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await api.post('/auth/login', formData);
      const { token, user } = response.data;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      toast.success(`Welcome back, ${user.name}`);

      if (user.role === 'admin') navigate('/admin');
      else if (user.role === 'teacher') navigate('/teacher');
      else navigate('/student');
    } catch (err) {
      if (!err.response) {
        toast.error('Cannot reach backend API server. Ensure the server is running.');
      } else {
        toast.error(err.response?.data?.message || 'Invalid email or password');
      }
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (email, password) => {
    setFormData({ email, password });
  };

  const featureHighlights = [
    {
      icon: TrendingUp,
      title: 'Attendance Recovery Planner',
      desc: 'Exact consecutive classes required to reach your 75% threshold.',
    },
    {
      icon: ShieldAlert,
      title: 'Student Risk Radar',
      desc: 'Combines attendance, pending homework, and exam scores automatically.',
    },
    {
      icon: CalendarClock,
      title: 'Smart Timetable Generator',
      desc: 'Zero faculty, section, or room conflicts with slot intelligence.',
    },
    {
      icon: Brain,
      title: 'Explainable Alerts & Patterns',
      desc: 'Root-cause explanations & period-level attendance diagnostics.',
    },
  ];

  return (
    <AuroraBackground variant="auth" className="min-h-screen flex flex-col">
      {/* Top Bar */}
      <motion.header
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="w-full px-5 sm:px-8 lg:px-12 py-4 flex items-center justify-between"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#17b88b] text-white shadow-sm shadow-emerald-500/30">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <span className="font-display text-lg font-bold tracking-tight">
              Presentify
            </span>
            <span className="ml-2 hidden sm:inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              Campus OS 2.0
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white/80 text-slate-700 backdrop-blur-md transition hover:border-emerald-500/40 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
        >
          {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </motion.header>

      {/* Main Split Content */}
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 py-8 sm:px-8 lg:grid lg:grid-cols-12 lg:items-center lg:gap-12">
        {/* Left Hero Column */}
        <div className="lg:col-span-7 mb-8 lg:mb-0">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold mb-5"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#17b88b]" />
            <ShinyText
              text="Intelligent College Management & Attendance"
              color={dark ? '#94a3b8' : '#0f766e'}
              shineColor={dark ? '#34d399' : '#10b981'}
              speed={2.8}
              className="font-semibold"
            />
          </motion.div>

          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-slate-900 dark:text-white">
            <BlurText
              text="Precision campus operations with explainable attendance intelligence."
              delay={55}
              animateBy="words"
              direction="bottom"
              trigger="load"
            />
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 max-w-xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-400"
          >
            Unified portal for Administrators, Faculty, and Students — connecting examinations,
            leave approvals, semester fees, course registration, workload distribution, and
            AI-assisted academic risk detection.
          </motion.p>

          {/* Feature Bento Grid */}
          <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {featureHighlights.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.5,
                    delay: 0.45 + idx * 0.08,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <ThemeCard className="!p-4 h-full">
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#17b88b]/12 text-[#17b88b]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  </ThemeCard>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Right Sign-in Card */}
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.65, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5"
        >
          <ThemeCard className="shadow-xl shadow-slate-900/5 dark:shadow-black/40">
            <div className="mb-6">
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
                  Portal Access
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      serverStatus === 'online'
                        ? 'bg-[#17b88b]'
                        : serverStatus === 'degraded'
                        ? 'bg-amber-500'
                        : serverStatus === 'offline'
                        ? 'bg-rose-500'
                        : 'bg-slate-400 animate-pulse'
                    }`}
                  />
                  {serverStatus === 'online'
                    ? 'Server & DB Online'
                    : serverStatus === 'degraded'
                    ? 'Server Online · DB Syncing'
                    : serverStatus === 'offline'
                    ? 'Server Unreachable'
                    : 'Checking API...'}
                </span>
              </div>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight">
                Sign in to your portal
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Enter your institutional credentials to continue.
              </p>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div>
                <label
                  htmlFor="email"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="name@presentify.edu"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition focus:border-[#17b88b] focus:bg-white focus:ring-2 focus:ring-[#17b88b]/20 dark:border-white/10 dark:bg-white/5 dark:text-white dark:focus:bg-[#181818]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition focus:border-[#17b88b] focus:bg-white focus:ring-2 focus:ring-[#17b88b]/20 dark:border-white/10 dark:bg-white/5 dark:text-white dark:focus:bg-[#181818]"
                  />
                </div>
              </div>

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.985 }}
                type="submit"
                disabled={loading}
                className="group mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#17b88b] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-[#149e77] disabled:opacity-60 cursor-pointer"
              >
                <span>{loading ? 'Signing in...' : 'Sign in to Workspace'}</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </motion.button>
            </form>

            {/* Quick Demo Fillers for seeded environments */}
            <div className="mt-6 border-t border-slate-200/80 pt-4 dark:border-white/10">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-2">
                Demo Quick-Fill (after Demo Seed)
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('admin@presentify.edu', 'demo1234')}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-[#17b88b]/50 hover:text-[#17b88b] dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                >
                  Admin
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('ananya.verma@presentify.edu', 'demo1234')}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-[#17b88b]/50 hover:text-[#17b88b] dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                >
                  Faculty
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('rahul.sharma@presentify.edu', 'demo1234')}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-[#17b88b]/50 hover:text-[#17b88b] dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                >
                  Student
                </button>
              </div>
            </div>
          </ThemeCard>
        </motion.div>
      </div>
    </AuroraBackground>
  );
};

export default Login;
