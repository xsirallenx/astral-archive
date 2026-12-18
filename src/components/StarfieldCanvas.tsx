import { useEffect, useRef } from 'react';

interface StarfieldCanvasProps {
  stargazingMode?: boolean;
  igniting?: boolean;
  paused?: boolean;
  reducedMotion?: boolean;
  disableAnimation?: boolean;
  /** 0..100 lunar illumination subtly modulating observatory twilight glow */
  moonIllumination?: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  depth: number; // 0.25 (far) | 0.55 (mid) | 1.0 (near)
  baseAlpha: number;
  omega: number; // unique irrational angular speed (rad/s)
  phase: number;
  vx: number;
  vy: number;
  tint: string;
}

interface Meteor {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  duration: number;
  length: number;
  nextSpawnAt: number;
}

export function StarfieldCanvas({
  stargazingMode = false,
  igniting = false,
  paused = false,
  reducedMotion = false,
  disableAnimation = false,
  moonIllumination = 50,
}: StarfieldCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef({
    stargazingMode,
    igniting,
    paused,
    reducedMotion,
    disableAnimation,
    moonIllumination,
  });

  useEffect(() => {
    modeRef.current = {
      stargazingMode,
      igniting,
      paused,
      reducedMotion,
      disableAnimation,
      moonIllumination,
    };
  }, [stargazingMode, igniting, paused, reducedMotion, disableAnimation, moonIllumination]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const osReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

    // Smooth damped pointer & scroll parallax targets
    const pointer = { tx: 0, ty: 0, cx: 0, cy: 0 };
    let scrollY = window.scrollY || 0;

    const onPointerMove = (e: PointerEvent) => {
      pointer.tx = (e.clientX / Math.max(1, width) - 0.5) * 2;
      pointer.ty = (e.clientY / Math.max(1, height) - 0.5) * 2;
    };
    const onScroll = () => {
      scrollY = window.scrollY || 0;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

    // 3 Depth Parallax Layers with deterministic seed & mutually distinct breathing periods
    const tints = ['#F5EFE3', '#DFC48D', '#D6E3F5', '#EDE0C2', '#AFC4DC'];
    const count = Math.min(210, Math.max(110, Math.floor((width * height) / 9800)));

    const stars: Star[] = Array.from({ length: count }, (_, i) => {
      const seed = (i + 1) * 9301 + 49297;
      const rand = (offset: number) => {
        const v = Math.sin(seed * 0.001 + offset * 12.9898) * 43758.5453;
        return v - Math.floor(v);
      };
      const layerRoll = rand(11);
      const depth = layerRoll < 0.52 ? 0.25 : layerRoll < 0.84 ? 0.55 : 1.0;
      const isGuide = depth === 1.0 && rand(5) > 0.62;
      // Distinct periods between ~4.1s and ~15.7s so stars never pulse in unison
      const periodSec = 4.1 + rand(6) * 11.6;
      return {
        x: rand(1) * width,
        y: rand(2) * height,
        r: isGuide
          ? 1.35 + rand(3) * 1.15
          : depth === 0.55
            ? 0.72 + rand(3) * 0.78
            : 0.42 + rand(3) * 0.55,
        depth,
        baseAlpha: isGuide
          ? 0.58 + rand(4) * 0.34
          : depth === 0.55
            ? 0.28 + rand(4) * 0.36
            : 0.14 + rand(4) * 0.24,
        omega: (Math.PI * 2) / periodSec,
        phase: rand(7) * Math.PI * 2,
        vx: (rand(8) - 0.5) * 0.042 * depth,
        vy: (-0.014 - rand(9) * 0.032) * depth,
        tint: tints[Math.floor(rand(10) * tints.length)],
      };
    });

    // Occasional faint meteor state
    const meteor: Meteor = {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      age: 0,
      duration: 0.95,
      length: 92,
      nextSpawnAt: 5.5,
    };

    let animId = 0;
    let lastNow = performance.now();
    let elapsed = 0;
    let isTabHidden = document.hidden;

    const renderFrame = (dt: number) => {
      const {
        stargazingMode: isGazing,
        igniting: isIgniting,
        paused: isPaused,
        reducedMotion: userReduced,
        disableAnimation: bgOff,
        moonIllumination: moonPct,
      } = modeRef.current;

      const effectiveReduced = osReduced || userReduced;
      const isStatic = bgOff || isPaused;

      if (!isStatic && !effectiveReduced) {
        elapsed += dt;
        // Damped pointer parallax
        pointer.cx += (pointer.tx - pointer.cx) * Math.min(1, dt * 2.4);
        pointer.cy += (pointer.ty - pointer.cy) * Math.min(1, dt * 2.4);
      }

      ctx.clearRect(0, 0, width, height);

      // 1. Slowly Drifting Celestial Nebulae (seamless Lissajous paths, zero jump)
      const lunarBoost = (moonPct / 100) * 0.035;
      const neb1X = width * (0.24 + 0.07 * Math.sin(elapsed * 0.037));
      const neb1Y = height * (0.22 + 0.06 * Math.cos(elapsed * 0.029));
      const neb1 = ctx.createRadialGradient(neb1X, neb1Y, 10, neb1X, neb1Y, Math.max(width, height) * 0.44);
      neb1.addColorStop(0, `rgba(48, 66, 114, ${isGazing ? 0.16 : 0.11})`);
      neb1.addColorStop(0.55, `rgba(28, 38, 72, ${isGazing ? 0.07 : 0.045})`);
      neb1.addColorStop(1, 'rgba(5, 8, 17, 0)');
      ctx.fillStyle = neb1;
      ctx.fillRect(0, 0, width, height);

      const neb2X = width * (0.78 + 0.08 * Math.cos(elapsed * 0.023 + 1.4));
      const neb2Y = height * (0.74 + 0.07 * Math.sin(elapsed * 0.031 + 0.6));
      const neb2 = ctx.createRadialGradient(neb2X, neb2Y, 10, neb2X, neb2Y, Math.max(width, height) * 0.46);
      neb2.addColorStop(0, `rgba(92, 74, 118, ${isGazing ? 0.12 : 0.075})`);
      neb2.addColorStop(0.55, `rgba(42, 34, 64, ${isGazing ? 0.05 : 0.03})`);
      neb2.addColorStop(1, 'rgba(5, 8, 17, 0)');
      ctx.fillStyle = neb2;
      ctx.fillRect(0, 0, width, height);

      // Subtle champagne stardust & lunar twilight wash
      const neb3X = width * (0.52 + 0.05 * Math.sin(elapsed * 0.019 + 2.7));
      const neb3Y = height * (0.46 + 0.05 * Math.cos(elapsed * 0.021 + 1.1));
      const neb3 = ctx.createRadialGradient(neb3X, neb3Y, 12, neb3X, neb3Y, Math.max(width, height) * 0.42);
      const centerGoldAlpha = isIgniting
        ? 0.16
        : isGazing
          ? 0.075 + lunarBoost
          : 0.032 + lunarBoost * 0.6;
      neb3.addColorStop(0, `rgba(223, 196, 141, ${centerGoldAlpha.toFixed(3)})`);
      neb3.addColorStop(0.6, 'rgba(32, 46, 78, 0.035)');
      neb3.addColorStop(1, 'rgba(5, 8, 17, 0)');
      ctx.fillStyle = neb3;
      ctx.fillRect(0, 0, width, height);

      // 2. Ultra-Slow Rotating Celestial Orbital Arcs (Observatory Astrolabe Depth)
      const cx = width * 0.5 - pointer.cx * 6;
      const cy = height * 0.5 - pointer.cy * 6;
      const minDim = Math.min(width, height);
      const orbitOpacity = isGazing ? 0.12 : 0.045;
      const orbits = [
        { r: minDim * 0.34, speed: 0.012, dash: [6, 10] },
        { r: minDim * 0.48, speed: -0.0085, dash: [2, 12] },
        { r: minDim * 0.64, speed: 0.0055, dash: [14, 18] },
      ];
      ctx.save();
      ctx.strokeStyle = `rgba(223, 196, 141, ${orbitOpacity})`;
      ctx.lineWidth = 0.85;
      for (const orb of orbits) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(elapsed * orb.speed);
        ctx.setLineDash(orb.dash);
        ctx.beginPath();
        ctx.arc(0, 0, orb.r, 0, Math.PI * 2);
        ctx.stroke();
        // Tiny orbital node bead
        ctx.setLineDash([]);
        ctx.fillStyle = `rgba(223, 196, 141, ${orbitOpacity * 2.1})`;
        ctx.beginPath();
        ctx.arc(orb.r, 0, 1.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // 3. Three-Layer Parallax Stars with Multi-Period Breathing Twinkle
      const speedMult = isIgniting ? 5.2 : isGazing ? 1.35 : 1;
      const parallaxMax = effectiveReduced || bgOff ? 0 : isGazing ? 26 : 16;

      for (const s of stars) {
        if (!isStatic && !effectiveReduced) {
          s.x += s.vx * speedMult * (dt * 60);
          s.y += s.vy * speedMult * (dt * 60);
          if (s.y < -12) s.y = height + 12;
          if (s.x < -12) s.x = width + 12;
          if (s.x > width + 12) s.x = -12;
        }

        // Seamless wrapping with parallax offset
        const px = s.x - pointer.cx * parallaxMax * s.depth;
        const py =
          ((s.y - pointer.cy * parallaxMax * s.depth - scrollY * 0.055 * s.depth) % (height + 24) +
            (height + 24)) %
            (height + 24) -
          12;

        const twinkle =
          effectiveReduced || bgOff
            ? 0.92
            : 0.68 + 0.32 * Math.sin(elapsed * s.omega + s.phase);
        const alphaBoost = isGazing ? 1.28 : isIgniting ? 1.42 : 1;
        const alpha = Math.min(0.96, s.baseAlpha * twinkle * alphaBoost);

        ctx.beginPath();
        ctx.arc(px, py, s.r, 0, Math.PI * 2);
        ctx.fillStyle = s.tint;
        ctx.globalAlpha = alpha;
        ctx.fill();

        // Delicate diffraction cross on brightest guide stars
        if (s.r > 1.72 && alpha > 0.52) {
          ctx.strokeStyle = s.tint;
          ctx.lineWidth = 0.6;
          ctx.globalAlpha = alpha * 0.42;
          const arm = s.r * 3.4;
          ctx.beginPath();
          ctx.moveTo(px - arm, py);
          ctx.lineTo(px + arm, py);
          ctx.moveTo(px, py - arm);
          ctx.lineTo(px, py + arm);
          ctx.stroke();
        }
      }

      // 4. Occasional Faint Meteor (disabled in reduced-motion or static mode)
      if (!isStatic && !effectiveReduced) {
        if (!meteor.active && elapsed >= meteor.nextSpawnAt) {
          meteor.active = true;
          meteor.age = 0;
          meteor.duration = 0.85 + Math.random() * 0.35;
          meteor.length = 72 + Math.random() * 58;
          meteor.x = width * (0.18 + Math.random() * 0.68);
          meteor.y = height * (0.06 + Math.random() * 0.34);
          const angle = Math.PI * (0.68 + Math.random() * 0.14); // gentle diagonal downward-left
          const speed = 340 + Math.random() * 140;
          meteor.vx = Math.cos(angle) * speed;
          meteor.vy = Math.sin(angle) * speed;
        }

        if (meteor.active) {
          meteor.age += dt;
          meteor.x += meteor.vx * dt;
          meteor.y += meteor.vy * dt;
          const progress = meteor.age / meteor.duration;
          if (progress >= 1) {
            meteor.active = false;
            meteor.nextSpawnAt = elapsed + (isGazing ? 5.5 + Math.random() * 6 : 8.5 + Math.random() * 7.5);
          } else {
            const fade = Math.sin(progress * Math.PI); // seamless 0 -> 1 -> 0 envelope
            const norm = Math.hypot(meteor.vx, meteor.vy) || 1;
            const tailX = meteor.x - (meteor.vx / norm) * meteor.length;
            const tailY = meteor.y - (meteor.vy / norm) * meteor.length;
            const mGrad = ctx.createLinearGradient(meteor.x, meteor.y, tailX, tailY);
            mGrad.addColorStop(0, `rgba(247, 238, 214, ${(0.72 * fade).toFixed(3)})`);
            mGrad.addColorStop(0.35, `rgba(223, 196, 141, ${(0.32 * fade).toFixed(3)})`);
            mGrad.addColorStop(1, 'rgba(223, 196, 141, 0)');
            ctx.globalAlpha = 1;
            ctx.strokeStyle = mGrad;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.moveTo(meteor.x, meteor.y);
            ctx.lineTo(tailX, tailY);
            ctx.stroke();
          }
        }
      }

      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001));
      lastNow = now;

      if (!isTabHidden) {
        renderFrame(dt);
      }

      if (!modeRef.current.disableAnimation) {
        animId = window.requestAnimationFrame(tick);
      }
    };

    const onVisibility = () => {
      isTabHidden = document.hidden;
      if (!isTabHidden) {
        lastNow = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Draw first frame immediately (static mode stops here with 0 ongoing rAF!)
    renderFrame(0.016);
    if (!disableAnimation) {
      animId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
      window.cancelAnimationFrame(animId);
    };
  }, [disableAnimation]);

  return <canvas ref={canvasRef} className="starfield-canvas" aria-hidden="true" />;
}
