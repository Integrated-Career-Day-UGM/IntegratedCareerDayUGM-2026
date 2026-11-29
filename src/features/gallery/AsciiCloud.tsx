'use client';

import GradientASCII from './GradientASCII';
import { JOB_TOKENS } from './tokens';

// One gradient only: the sky/recap CSS ramp behind the field. The shader's own
// gradient is switched off, and the glyph ramp is reversed so the top of the
// field is the darker pink and the bottom the lighter one (matching the CSS).
const COLORS = ['#ff9dbb', '#ff5c8f', '#c81f57', '#7d1238'];

/** The 21st.dev ASCII field, used as a static gallery backdrop. */
export default function AsciiCloud({ className = '' }: { className?: string }) {
  return (
    <GradientASCII
      className={className}
      colors={COLORS}
      characters={JOB_TOKENS}
      cellSize={12}
      gradientOpacity={0}
      glow={0}
      grain={0}
      intro={false}
      speed={0}
    />
  );
}
