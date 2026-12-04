import React from 'react';
import { motion, AnimatePresence } from 'motion/react';

/**
 * MotionSites-inspired staggered choreography & liquid glass primitives
 * powered by motion/react spring physics.
 */
export const RevealSection = ({ children, delay = 0, className = '' }) => (
  <motion.div
    initial={{ opacity: 0, y: 14 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{
      duration: 0.42,
      delay: delay / 1000,
      ease: [0.22, 1, 0.36, 1],
    }}
    className={className}
  >
    {children}
  </motion.div>
);

export const StaggerGrid = ({ children, className = '' }) => (
  <motion.div
    initial="hidden"
    animate="show"
    variants={{
      hidden: {},
      show: {
        transition: {
          staggerChildren: 0.055,
        },
      },
    }}
    className={className}
  >
    {children}
  </motion.div>
);

export const StaggerItem = ({ children, className = '' }) => (
  <motion.div
    variants={{
      hidden: { opacity: 0, y: 12, scale: 0.985 },
      show: {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { type: 'spring', stiffness: 320, damping: 26 },
      },
    }}
    className={className}
  >
    {children}
  </motion.div>
);

export const PageTransition = ({ activeKey, children, className = '' }) => (
  <AnimatePresence mode="wait">
    <motion.div
      key={activeKey}
      initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  </AnimatePresence>
);

export const StatusPill = ({ status, children, className = '' }) => {
  const map = {
    success:
      'bg-emerald-500/12 text-emerald-700 border-emerald-500/25 dark:text-emerald-300',
    warning:
      'bg-amber-500/12 text-amber-700 border-amber-500/25 dark:text-amber-300',
    danger:
      'bg-rose-500/12 text-rose-700 border-rose-500/25 dark:text-rose-300',
    info: 'bg-sky-500/12 text-sky-700 border-sky-500/25 dark:text-sky-300',
    neutral:
      'bg-slate-500/10 text-slate-700 border-slate-300/60 dark:text-slate-300 dark:border-slate-700',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        map[status] || map.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
};

export const EmptyState = ({ icon: Icon, title, description, action }) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.98 }}
    animate={{ opacity: 1, scale: 1 }}
    className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-slate-50/60 px-6 py-12 text-center dark:border-slate-700/80 dark:bg-slate-900/40"
  >
    {Icon && (
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
        <Icon className="h-6 w-6" />
      </div>
    )}
    <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
      {title}
    </h4>
    {description && (
      <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
        {description}
      </p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </motion.div>
);
