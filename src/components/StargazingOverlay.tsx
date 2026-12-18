import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import type { CurrentSkySnapshot } from '../engines/western';
import { formatZhDate } from '../utils/formatters';
import { dateToIsoDate, dateToTimeStr } from './ObservatoryTimeConsole';

interface StargazingOverlayProps {
  observationDate: Date;
  currentSky: CurrentSkySnapshot;
  skyPaused: boolean;
  onToggleSkyPaused: () => void;
  onExit: () => void;
}

/**
 * Procedural Observatory Ambient Soundscape using Web Audio API
 * (zero external audio files, gentle deep-space harmonic drone + soft glass overtones).
 */
function useObservatoryAmbience(active: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const chimeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!active) {
      if (chimeTimerRef.current) {
        window.clearInterval(chimeTimerRef.current);
        chimeTimerRef.current = null;
      }
      if (gainRef.current && ctxRef.current) {
        try {
          const now = ctxRef.current.currentTime;
          gainRef.current.gain.cancelScheduledValues(now);
          gainRef.current.gain.setTargetAtTime(0.0001, now, 0.25);
        } catch {
          // ignore audio cleanup edge cases
        }
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    let ctx = ctxRef.current;
    if (!ctx) {
      ctx = new AudioCtx();
      ctxRef.current = ctx;

      const master = ctx.createGain();
      master.gain.value = 0.0001;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      filter.Q.value = 0.8;

      master.connect(filter);
      filter.connect(ctx.destination);
      gainRef.current = master;

      // Soft celestial drone chord (D2, A2, F#3, A3 — warm nocturnal observatory harmony)
      const freqs = [73.42, 110.0, 146.83, 220.0];
      freqs.forEach((f, idx) => {
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const oscGain = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        osc.detune.value = (idx - 1.5) * 3.5;
        oscGain.gain.value = idx < 2 ? 0.14 : 0.055;
        osc.connect(oscGain);
        oscGain.connect(master);
        osc.start();
      });
    }

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (gainRef.current) {
      const now = ctx.currentTime;
      gainRef.current.gain.cancelScheduledValues(now);
      gainRef.current.gain.setTargetAtTime(0.14, now, 0.7);
    }

    // Occasional soft pentatonic glass bell chime
    const notes = [293.66, 329.63, 440.0, 493.88, 587.33];
    chimeTimerRef.current = window.setInterval(() => {
      const ac = ctxRef.current;
      const master = gainRef.current;
      if (!ac || !master || ac.state !== 'running') return;
      const freq = notes[Math.floor(Math.random() * notes.length)];
      const osc = ac.createOscillator();
      const env = ac.createGain();
      const t = ac.currentTime;
      osc.type = 'sine';
      osc.frequency.value = freq;
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(0.045, t + 0.35);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 4.2);
      osc.connect(env);
      env.connect(master);
      osc.start(t);
      osc.stop(t + 4.3);
    }, 5200);

    return () => {
      if (chimeTimerRef.current) {
        window.clearInterval(chimeTimerRef.current);
        chimeTimerRef.current = null;
      }
    };
  }, [active]);

  useEffect(() => {
    return () => {
      if (chimeTimerRef.current) window.clearInterval(chimeTimerRef.current);
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
      }
    };
  }, []);
}

export function StargazingOverlay({
  observationDate,
  currentSky,
  skyPaused,
  onToggleSkyPaused,
  onExit,
}: StargazingOverlayProps) {
  const [ambientOn, setAmbientOn] = useState(false);
  const [showHud, setShowHud] = useState(true);

  useObservatoryAmbience(ambientOn);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onExit]);

  return (
    <div className="stargaze-overlay-root" role="dialog" aria-label="深空觀星模式">
      {/* Minimal Translucent Celestial HUD (can be hidden for 100% pure sky) */}
      {showHud && (
        <div className="stargaze-celestial-hud animate-enter">
          <div className="eyebrow" style={{ letterSpacing: '0.26em' }}>
            PRIVATE OBSERVATORY · 深空觀星
          </div>
          <div className="stargaze-date-line font-mono-num">
            {formatZhDate(dateToIsoDate(observationDate))} · {dateToTimeStr(observationDate)}
          </div>
          <div className="stargaze-sky-summary">
            <span>
              <span className="astro-glyph">☉</span> 太陽 {currentSky.sunSign.name} {currentSky.sunDegree}
            </span>
            <span>·</span>
            <span>
              <span className="astro-glyph">☽</span> {currentSky.moonPhaseName.split('·')[0].trim()}（照度{' '}
              {currentSky.moonIllumination}%）
            </span>
            {currentSky.retrogradePlanets.length > 0 && (
              <>
                <span>·</span>
                <span style={{ color: '#e4b1a7' }}>
                  ℞ {currentSky.retrogradePlanets.map((r) => r.name).join('・')}
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Minimal Floating Observatory Control Pill */}
      <div className="stargaze-exit-pill">
        <button
          type="button"
          id="stargaze-audio-toggle"
          className={`btn btn-ghost btn-sm ${ambientOn ? 'is-toggled' : ''}`}
          onClick={() => setAmbientOn((v) => !v)}
          title="開關柔和的天文館合成環境星音"
        >
          {ambientOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
          <span>{ambientOn ? '星音已開' : '環境星音'}</span>
        </button>

        <button
          type="button"
          id="stargaze-pause-toggle"
          className="btn btn-ghost btn-sm"
          onClick={onToggleSkyPaused}
          title={skyPaused ? '繼續星空運行' : '暫停星空運行'}
        >
          {skyPaused ? <Play size={14} /> : <Pause size={14} />}
          <span>{skyPaused ? '繼續運行' : '暫停星空'}</span>
        </button>

        <button
          type="button"
          id="stargaze-hud-toggle"
          className="btn btn-ghost btn-sm"
          onClick={() => setShowHud((v) => !v)}
          title={showHud ? '隱藏中央天象字樣，純粹觀星' : '顯示中央天象摘要'}
        >
          {showHud ? <EyeOff size={14} /> : <Eye size={14} />}
          <span>{showHud ? '純粹星空' : '顯示天象'}</span>
        </button>

        <button
          type="button"
          id="stargaze-exit-btn"
          className="btn btn-sm"
          onClick={onExit}
        >
          <X size={13} /> 返回星籍 (Esc)
        </button>
      </div>
    </div>
  );
}
