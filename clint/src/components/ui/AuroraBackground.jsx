import React from 'react';

/**
 * React Bits-inspired ambient Aurora + precision grid background.
 * Supports light crisp campus mode and dark Unsloth Studio mode.
 */
const AuroraBackground = ({ children, className = '', variant = 'dashboard' }) => {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* Ambient Aurora Blobs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div
          className={`animate-aurora absolute -top-40 -left-32 h-[28rem] w-[28rem] rounded-full blur-[110px] ${
            variant === 'auth'
              ? 'bg-emerald-400/25 dark:bg-emerald-500/20'
              : 'bg-emerald-400/12 dark:bg-emerald-500/12'
          }`}
        />
        <div
          className={`animate-aurora absolute top-1/4 -right-32 h-[26rem] w-[26rem] rounded-full blur-[120px] [animation-delay:-5s] ${
            variant === 'auth'
              ? 'bg-cyan-400/25 dark:bg-teal-500/20'
              : 'bg-sky-400/12 dark:bg-cyan-500/10'
          }`}
        />
        <div
          className={`animate-aurora absolute -bottom-40 left-1/3 h-[24rem] w-[24rem] rounded-full blur-[120px] [animation-delay:-9s] ${
            variant === 'auth'
              ? 'bg-indigo-400/20 dark:bg-emerald-700/20'
              : 'bg-indigo-400/10 dark:bg-emerald-800/10'
          }`}
        />
        {/* Precision Studio Micro-grid */}
        <div
          className="absolute inset-0 opacity-[0.35] dark:opacity-[0.18]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(100,116,139,0.22) 1px, transparent 0)',
            backgroundSize: '24px 24px',
          }}
        />
      </div>
      {children}
    </div>
  );
};

export default AuroraBackground;
