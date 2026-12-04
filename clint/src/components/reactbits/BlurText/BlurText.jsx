import React from 'react';
import { motion } from 'motion/react';

/**
 * Lightweight, GPU-friendly heading reveal without per-word blur filter thrashing.
 */
const BlurText = ({ text = '', className = '', style }) => {
  return (
    <motion.span
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className={`inline-block ${className}`}
      style={style}
    >
      {text}
    </motion.span>
  );
};

export default BlurText;
