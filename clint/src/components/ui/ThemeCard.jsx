import React from 'react';
import SpotlightCard from '../reactbits/SpotlightCard/SpotlightCard';
import { useTheme } from '../../context/useTheme';

const ThemeCard = ({
  children,
  className = '',
  spotlightColor = '#17b88b',
  intensity = 0.14,
  borderGlow = 0.45,
  ...props
}) => {
  const { dark } = useTheme();
  return (
    <SpotlightCard
      theme={dark ? 'dark' : 'light'}
      spotlightColor={spotlightColor}
      intensity={intensity}
      borderGlow={borderGlow}
      className={`!rounded-2xl !p-5 sm:!p-6 ${
        dark
          ? '!bg-[#202124]/90 text-slate-100'
          : '!bg-white/95 text-slate-900'
      } ${className}`}
      {...props}
    >
      {children}
    </SpotlightCard>
  );
};

export default ThemeCard;
