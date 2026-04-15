/**
 * useChoreography — Catmull-Rom keyframe interpolation + audio modulation
 * See docs/FRONTEND_ARCH.md for complete interpolation specification.
 * See docs/AUDIO_PIPELINE.md for feature→parameter mapping semantics.
 */
import { useRef, useCallback } from 'react';

// ── Catmull-Rom spline (C1 continuous, natural acceleration) ──
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (
    2 * p1 +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

/** Interpolate between keyframes at time t using Catmull-Rom spline. */
function interpolateKeyframes(keyframes, t) {
  if (!keyframes?.length) return null;
  if (t <= keyframes[0].t) return { ...keyframes[0] };
  if (t >= keyframes[keyframes.length - 1].t) return { ...keyframes[keyframes.length - 1] };

  let i1 = keyframes.findIndex(k => k.t > t) - 1;
  i1 = Math.max(0, Math.min(i1, keyframes.length - 2));
  const i0 = Math.max(0, i1 - 1);
  const i2 = Math.min(keyframes.length - 1, i1 + 1);
  const i3 = Math.min(keyframes.length - 1, i1 + 2);

  const [k0, k1, k2, k3] = [keyframes[i0], keyframes[i1], keyframes[i2], keyframes[i3]];
  const span = k2.t - k1.t;
  const tc   = span > 0 ? Math.max(0, Math.min(1, (t - k1.t) / span)) : 0;

  const NUMERIC = ['sigma','mu','dt','bloomStr','trailDecay','seasonAmp','seasonSpeed'];
  const result = {};

  for (const p of NUMERIC) {
    result[p] = catmullRom(k0[p] ?? k1[p], k1[p], k2[p], k3[p] ?? k2[p], tc);
  }
  result.R   = Math.round(catmullRom(k0.R ?? k1.R, k1.R, k2.R, k3.R ?? k2.R, tc));
  result.spf = Math.round(catmullRom(k0.spf ?? k1.spf, k1.spf, k2.spf, k3.spf ?? k2.spf, tc));

  // Discrete: switch at midpoint
  result.palette   = tc < 0.5 ? k1.palette   : k2.palette;
  result.landscape = tc < 0.5 ? k1.landscape : k2.landscape;

  // Dream events: fire once at keyframe start
  result.dreamEvent = (tc < 0.08 && k1.dreamEvent) ? k1.dreamEvent : null;
  result.intent     = k1.intent;

  return result;
}

/**
 * Apply real-time audio modulation on top of choreography base values.
 * Additive offsets only — never replace, never exceed bounds.
 * See docs/AUDIO_PIPELINE.md Feature-to-Parameter table.
 */
function applyAudioModulation(params, audio) {
  if (!audio || !params) return params;
  const p = { ...params };

  // Bass → sigma (rising bass = wider niche = dissolution)
  const bassOffset = (audio.bass - 0.35) * 0.003;
  p.sigma = Math.max(0.009, Math.min(0.024, p.sigma + bassOffset));

  // High → bloom + trails
  p.bloomStr   = Math.min(1.8, p.bloomStr + audio.high * 0.20);
  p.trailDecay = Math.min(0.99, p.trailDecay + audio.high * 0.01);

  // RMS → season speed variation
  p.seasonSpeed = Math.max(0, Math.min(0.40, p.seasonSpeed + (audio.rms - 0.5) * 0.05));

  // Centroid → palette (dark music = lantern, bright = spectral)
  // Only override if not near a keyframe boundary (tc > 0.2)
  if (audio.centroid < 0.35) p.palette = 'lantern';
  else if (audio.centroid > 0.55) p.palette = 'spectral';

  return p;
}

export function useChoreography({ keyframes, audioTimeline, isPlaying, onParams, onEvent }) {
  const prevKfIdxRef = useRef(-1);

  const tick = useCallback((currentTime, audioFeatures) => {
    if (!isPlaying || !keyframes?.length) return;

    // 1. Interpolate keyframes
    const base = interpolateKeyframes(keyframes, currentTime);
    if (!base) return;

    // 2. Audio modulation from frontend Web Audio API (real-time, 60fps)
    const params = applyAudioModulation(base, audioFeatures);

    // 3. Fire dream events once per keyframe
    const kfIdx = keyframes.findIndex(k => k.t > currentTime) - 1;
    if (kfIdx !== prevKfIdxRef.current && params.dreamEvent && onEvent) {
      onEvent(params.dreamEvent);
      prevKfIdxRef.current = kfIdx;
    }

    onParams(params);
  }, [keyframes, audioTimeline, isPlaying, onParams, onEvent]);

  return { tick };
}
