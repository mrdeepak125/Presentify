import React from 'react';

/**
 * Pure-CSS GPU-composited shiny text sweep (zero JS requestAnimationFrame overhead).
 */
const ShinyText = ({
  text,
  children,
  color = '#0f766e',
  shineColor = '#17b88b',
  className = '',
  style,
}) => {
  const content = children ?? text;
  return (
    <span
      className={`inline-block bg-clip-text text-transparent animate-shiny ${className}`}
      style={{
        backgroundImage: `linear-gradient(120deg, ${color} 0%, ${color} 40%, ${shineColor} 50%, ${color} 60%, ${color} 100%)`,
        backgroundSize: '200% auto',
        ...style,
      }}
    >
      {content}
    </span>
  );
};

export default ShinyText;
