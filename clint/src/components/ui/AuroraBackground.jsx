import React from 'react';

/**
 * Lightweight ambient gradient + precision micro-grid background.
 * Uses pure CSS radial gradients (no animated full-screen blur filters) for 60fps smoothness.
 */
const AuroraBackground = ({ children, className = '', variant = 'dashboard' }) => {
  const isAuth = variant === 'auth';
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
        style={{
          backgroundImage: isAuth
            ? 'radial-gradient(circle at 12% 10%, rgba(23,184,139,0.16), transparent 42%), radial-gradient(circle at 88% 22%, rgba(56,189,248,0.14), transparent 40%), radial-gradient(circle at 48% 92%, rgba(99,102,241,0.11), transparent 42%)'
            : 'radial-gradient(circle at 10% 8%, rgba(23,184,139,0.09), transparent 40%), radial-gradient(circle at 92% 20%, rgba(56,189,248,0.08), transparent 38%)',
        }}
      >
        <div
          className="absolute inset-0 opacity-[0.3] dark:opacity-[0.14]"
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
