import { useEffect, useRef } from 'react';

/**
 * Vertical anime speed lines, fired only by the "Balik ke atas" replay — not an
 * ambient effect. Same white as the radial manga lines so the two layers read
 * as one, and canvas-drawn so a burst never creates hundreds of DOM nodes.
 */
const BURST_MS = 1200;
const FADE_IN_MS = 140;
const FADE_OUT_FROM_MS = 420;

type Line = {
  lane: number;
  pos: number;
  len: number;
  thickness: number;
  speed: number;
  alpha: number;
};

export default function SpeedLines({ burstKey }: { burstKey: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (burstKey === 0) return undefined;
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return undefined;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // White line sprite: transparent ends, solid middle.
    const sprite = document.createElement('canvas');
    sprite.width = 256;
    sprite.height = 8;
    const spriteCtx = sprite.getContext('2d');
    if (spriteCtx) {
      const gradient = spriteCtx.createLinearGradient(0, 0, 256, 0);
      gradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
      gradient.addColorStop(0.32, 'rgba(255, 255, 255, 0.75)');
      gradient.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
      gradient.addColorStop(0.68, 'rgba(255, 255, 255, 0.75)');
      gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
      spriteCtx.fillStyle = gradient;
      spriteCtx.fillRect(0, 0, 256, 8);
    }

    const compact = width < 768;
    const count = compact ? 46 : 80;
    const lines: Line[] = Array.from({ length: count }, () => ({
      lane: Math.random() * width,
      // Spread across (and above) the viewport so the burst fills instantly.
      pos: -height * 0.6 + Math.random() * height * 1.6,
      len: (compact ? 0.12 : 0.16) + Math.random() * 0.5,
      thickness: 1 + Math.random() * 5,
      speed: (1.2 + Math.random() * 2.2) * height,
      alpha: 0.4 + Math.random() * 0.6,
    }));

    const started = performance.now();
    let raf = 0;
    let last = started;

    // S-curve envelope: quick in, hold while the photos drop, slow out.
    const smoothstep = (edge0: number, edge1: number, value: number) => {
      const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
      return t * t * (3 - 2 * t);
    };

    const frame = (now: number) => {
      const elapsed = now - started;
      const dt = Math.min(48, now - last) / 1000;
      last = now;
      const fade =
        smoothstep(0, FADE_IN_MS, elapsed) * (1 - smoothstep(FADE_OUT_FROM_MS, BURST_MS, elapsed));

      ctx.clearRect(0, 0, width, height);

      if (elapsed < BURST_MS) {
        for (const line of lines) {
          line.pos += line.speed * dt;
          const length = line.len * height;
          if (line.pos > height + length) {
            line.pos = -length - Math.random() * height * 0.4;
            line.lane = Math.random() * width;
          }
          ctx.globalAlpha = line.alpha * fade;
          ctx.save();
          ctx.translate(line.lane, line.pos);
          ctx.rotate(Math.PI / 2);
          ctx.drawImage(sprite, 0, 0, length, line.thickness);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
        raf = requestAnimationFrame(frame);
      }
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [burstKey]);

  return <canvas className="moments-lines" ref={canvasRef} aria-hidden="true" />;
}
