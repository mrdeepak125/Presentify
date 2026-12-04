import React from 'react';
import { useTheme } from '../../context/useTheme';

const ThemeCard = ({
  children,
  className = '',
  spotlightColor,
  intensity,
  borderGlow,
  ...props
}) => {
  void spotlightColor;
  void intensity;
  void borderGlow;
  const { dark } = useTheme();
  return (
    <div
      className={`relative rounded-2xl border p-5 sm:p-6 transition-colors duration-150 ${
        dark
          ? 'border-white/10 bg-[#202124] text-slate-100 shadow-lg shadow-black/25 hover:border-[#17b88b]/35'
          : 'border-slate-200/90 bg-white text-slate-900 shadow-sm shadow-slate-900/5 hover:border-[#17b88b]/40'
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export default ThemeCard;
