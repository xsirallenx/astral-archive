import { useEffect, useRef } from 'react';

interface StarfieldCanvasProps {
  stargazingMode?: boolean;
  igniting?: boolean;
}

interface Star {
  x: number;
  y: number;
  r: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  vx: number;
  vy: number;
  tint: string;
}

export function StarfieldCanvas({
  stargazingMode = false,
  igniting = false,
}: StarfieldCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef({ stargazingMode, igniting });

  useEffect(() => {
    modeRef.current = { stargazingMode, igniting };
  }, [stargazingMode, igniting]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const tints = ['#F2ECE0', '#DFC48D', '#DCE5F2', '#E8D8B7', '#B9C8DC'];
    const count = Math.min(180, Math.max(95, Math.floor((width * height) / 11500)));

    const stars: Star[] = Array.from({ length: count }, (_, i) => {
      // Deterministic pseudo-random distribution so initial frame is balanced
      const seed = (i + 1) * 9301 + 49297;
      const rand = (offset: number) => {
        const v = Math.sin(seed * 0.001 + offset * 12.9898) * 43758.5453;
        return v - Math.floor(v);
      };
      const isBright = rand(5) > 0.86;
      return {
        x: rand(1) * width,
        y: rand(2) * height,
        r: isBright ? 1.2 + rand(3) * 1.15 : 0.45 + rand(3) * 0.85,
        baseAlpha: isBright ? 0.55 + rand(4) * 0.35 : 0.16 + rand(4) * 0.34,
        twinkleSpeed: 0.4 + rand(6) * 1.1,
        twinklePhase: rand(7) * Math.PI * 2,
        vx: (rand(8) - 0.5) * 0.06,
        vy: -0.02 - rand(9) * 0.045,
        tint: tints[Math.floor(rand(10) * tints.length)],
      };
    });

    let animId = 0;
    let startTime = performance.now();

    const draw = (now: number) => {
      const elapsed = (now - startTime) * 0.001;
      const { stargazingMode: isGazing, igniting: isIgniting } = modeRef.current;

      ctx.clearRect(0, 0, width, height);

      // Subtle atmospheric celestial glow in stargazing mode
      if (isGazing || isIgniting) {
        const cx = width * 0.5;
        const cy = height * 0.48;
        const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(width, height) * 0.52);
        grad.addColorStop(0, isIgniting ? 'rgba(223, 196, 141, 0.14)' : 'rgba(223, 196, 141, 0.06)');
        grad.addColorStop(0.55, 'rgba(35, 52, 88, 0.08)');
        grad.addColorStop(1, 'rgba(5, 8, 17, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      const speedMult = isIgniting ? 5.5 : isGazing ? 1.45 : 1;

      for (const s of stars) {
        if (!prefersReduced) {
          s.x += s.vx * speedMult;
          s.y += s.vy * speedMult;
          if (s.y < -4) s.y = height + 4;
          if (s.x < -4) s.x = width + 4;
          if (s.x > width + 4) s.x = -4;
        }

        const twinkle = prefersReduced
          ? 1
          : 0.72 + 0.28 * Math.sin(elapsed * s.twinkleSpeed + s.twinklePhase);
        const alphaBoost = isGazing ? 1.25 : isIgniting ? 1.4 : 1;
        const alpha = Math.min(0.95, s.baseAlpha * twinkle * alphaBoost);

        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = s.tint;
        ctx.globalAlpha = alpha;
        ctx.fill();

        // Delicate starlight cross flare on the brightest observatory guide stars
        if (s.r > 1.75 && alpha > 0.55) {
          ctx.strokeStyle = s.tint;
          ctx.lineWidth = 0.6;
          ctx.globalAlpha = alpha * 0.45;
          const arm = s.r * 3.4;
          ctx.beginPath();
          ctx.moveTo(s.x - arm, s.y);
          ctx.lineTo(s.x + arm, s.y);
          ctx.moveTo(s.x, s.y - arm);
          ctx.lineTo(s.x, s.y + arm);
          ctx.stroke();
        }
      }

      ctx.globalAlpha = 1;
      if (!prefersReduced) {
        animId = window.requestAnimationFrame(draw);
      }
    };

    animId = window.requestAnimationFrame(draw);

    return () => {
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(animId);
    };
  }, []);

  return <canvas ref={canvasRef} className="starfield-canvas" aria-hidden="true" />;
}
