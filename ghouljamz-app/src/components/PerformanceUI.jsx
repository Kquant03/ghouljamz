/**
 * PerformanceUI — Phase 2
 * Adds: spring system, Catmull-Rom choreography playback, dream events,
 *       choreography JSON loader, intent overlay.
 *
 * Signal chain (60fps RAF):
 *   choreography.tick(t, features) → spring targets   [if .json loaded]
 *   OR: direct audio modulation   → spring targets   [audio-only mode]
 *   dreamEvent override           → sigma spring target
 *   stepSprings(dt)               → smoothed params
 *   leniaControlRef.setParams()
 *
 * Phase 4 additions: WebSocket, manual override sliders, full PerformanceUI.
 */

import { useRef, useEffect, useCallback, useState } from 'react';
import { useAudioAnalyser }  from '../hooks/useAudioAnalyser';
import { useChoreography }   from '../hooks/useChoreography';
import { leniaControlRef }   from '../simulations/Lenia';
import { GHOST_DEFAULTS, clampParam } from '../utils/parameterSpace';
import { createParamSprings, stepSprings } from '../utils/interpolation';

// ── Dream event sigma targets & durations ────────────────────────────────────
const DREAM_EVENTS = {
  cascade:     { sigmaDelta: +0.005, duration: 0     }, // sigma pulse + spawnGhosts
  scatter:     { sigmaDelta: +0.005, duration: 2000  }, // 2s wide
  crystallize: { sigmaAbs:   0.011,  duration: 3000  }, // 3s coherence flash
  dissolve:    { sigmaAbs:   0.021,  duration: 3000  }, // 3s dissolution
};

export function PerformanceUI() {
  const audioRef       = useRef(null);
  const rafRef         = useRef(null);
  const lastTRef       = useRef(null);        // wall-clock for spring delta
  const springsRef     = useRef(null);        // SpringParam bank
  const choreRef       = useRef(null);        // loaded keyframes array | null
  const dreamRef       = useRef(null);        // { sigmaTarget, endMs } | null
  const prevBassRef    = useRef(0);
  const cascadeCDRef   = useRef(0);
  const paramsTargetRef = useRef({ ...GHOST_DEFAULTS }); // current spring targets

  const [fileName,    setFileName]    = useState('');
  const [choreoName,  setChoreoName]  = useState('');
  const [isPlaying,   setIsPlaying]   = useState(false);
  const [intentText,  setIntentText]  = useState('');
  const [readout,     setReadout]     = useState(null);

  // Initialise springs once
  if (!springsRef.current) {
    springsRef.current = createParamSprings(GHOST_DEFAULTS);
  }

  const { getFeatures } = useAudioAnalyser(audioRef);

  // ── Dream event handler ────────────────────────────────────────────────────
  // SNAP behavior: dream events bypass springs entirely.
  // They write directly to both the spring value (so it doesn't fight back)
  // and the GPU params (immediate visual effect).
  const handleDreamEvent = useCallback((type) => {
    const def = DREAM_EVENTS[type];
    if (!def) return;

    if (type === 'cascade') {
      leniaControlRef.spawnGhosts?.(8); // 8 organisms — enough to feel
      return;
    }

    const baseSigma = paramsTargetRef.current.sigma ?? GHOST_DEFAULTS.sigma;
    const sigmaTarget = def.sigmaAbs !== undefined
      ? def.sigmaAbs
      : clampParam('sigma', baseSigma + def.sigmaDelta);
    const snapped = clampParam('sigma', sigmaTarget);

    // Snap the spring: set both value AND target so it holds, not approaches
    const spring = springsRef.current?.sigma;
    if (spring) { spring.value = snapped; spring.target = snapped; spring.velocity = 0; }

    // Write directly to GPU — no waiting for spring step
    leniaControlRef.setParams?.({ sigma: snapped });

    // Store event so RAF loop holds sigma at this value until expiry
    dreamRef.current = {
      sigmaTarget: snapped,
      endMs: performance.now() + (def.duration || 0),
    };
  }, []);

  // ── Choreography → spring targets ─────────────────────────────────────────
  const handleParams = useCallback((params) => {
    // Store for intent display
    if (params.intent) setIntentText(params.intent);
    // Update spring targets (R and spf snap — not in springs)
    paramsTargetRef.current = params;
  }, []);

  const { tick: choreoTick } = useChoreography({
    keyframes:     choreRef.current,
    audioTimeline: null,          // backend timeline — Phase 3
    isPlaying,
    onParams:      handleParams,
    onEvent:       handleDreamEvent,
  });

  // ── Audio-only modulation (no choreography) ───────────────────────────────
  const computeAudioParams = useCallback((f) => {
    const { bass, loMid, mid, high, rms, onset, centroid } = f;

    const rawDelta = bass - prevBassRef.current;
    prevBassRef.current = bass * 0.25 + prevBassRef.current * 0.75;

    const sigmaOffset = bass * 0.002 + rawDelta * 0.08;
    const sigma       = clampParam('sigma', GHOST_DEFAULTS.sigma + sigmaOffset);
    const mu          = clampParam('mu',    GHOST_DEFAULTS.mu + (loMid - 0.5) * 0.01);
    const bloomStr    = clampParam('bloomStr',   GHOST_DEFAULTS.bloomStr   + high * 0.4);
    const trailDecay  = clampParam('trailDecay', GHOST_DEFAULTS.trailDecay + high * 0.02);
    const seasonAmp   = clampParam('seasonAmp',  mid * 0.3);
    const spf         = Math.round(Math.max(1, Math.min(8,
                          GHOST_DEFAULTS.spf + (rms - 0.3) * 5)));
    const palette     = centroid < 0.4 ? 'lantern' : 'spectral';

    // Cascade on strong onsets (audio-only mode)
    cascadeCDRef.current = Math.max(0, cascadeCDRef.current - 1);
    if (onset > 0.45 && cascadeCDRef.current === 0 && leniaControlRef.spawnGhosts) {
      leniaControlRef.spawnGhosts(2);
      cascadeCDRef.current = 30;
    }

    return { sigma, mu, bloomStr, trailDecay, seasonAmp, spf, palette,
             dt: GHOST_DEFAULTS.dt, R: GHOST_DEFAULTS.R,
             seasonSpeed: GHOST_DEFAULTS.seasonSpeed };
  }, []);

  // ── Main RAF loop ─────────────────────────────────────────────────────────
  const audioLoop = useCallback(() => {
    rafRef.current = requestAnimationFrame(audioLoop);

    if (!leniaControlRef.setParams) return;

    const now = performance.now();
    const dt  = lastTRef.current ? Math.min((now - lastTRef.current) / 1000, 0.05) : 0.016;
    lastTRef.current = now;

    const f = getFeatures();

    // 1. Set spring targets
    if (f) {
      if (choreRef.current && isPlaying && audioRef.current) {
        // Choreography mode — tick handles interpolation + audio modulation
        choreoTick(audioRef.current.currentTime, f);
        // paramsTargetRef updated via handleParams callback above
      } else {
        // Audio-only mode
        const params = computeAudioParams(f);
        paramsTargetRef.current = params;
      }
    }

    // 2. Apply dream event sigma override (overrides spring target)
    const dream = dreamRef.current;
    if (dream) {
      if (now < dream.endMs) {
        // Override sigma spring target during event
        if (springsRef.current.sigma) {
          springsRef.current.sigma.setTarget(dream.sigmaTarget);
        }
      } else {
        dreamRef.current = null; // event expired — spring returns to normal target
      }
    }

    // 3. Step springs
    const targets  = paramsTargetRef.current;
    const smoothed = stepSprings(springsRef.current, targets, dt);

    // 4. Snap non-spring params
    smoothed.R          = Math.round(targets.R   ?? GHOST_DEFAULTS.R);
    smoothed.spf        = Math.round(targets.spf ?? GHOST_DEFAULTS.spf);
    smoothed.palette    = targets.palette   ?? GHOST_DEFAULTS.palette;
    smoothed.landscape  = targets.landscape ?? GHOST_DEFAULTS.landscape;

    // 5. Push to simulation
    leniaControlRef.setParams(smoothed);

    // 6. Debug readout (throttled — only update state every 6 frames)
    if (f && Math.round(now / 16) % 6 === 0) {
      setReadout({
        σ:    smoothed.sigma.toFixed(4),
        bl:   smoothed.bloomStr.toFixed(2),
        bass: f.bass.toFixed(2),
        rms:  f.rms.toFixed(2),
      });
    }
  }, [getFeatures, choreoTick, computeAudioParams, isPlaying]);

  useEffect(() => {
    rafRef.current = requestAnimationFrame(audioLoop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [audioLoop]);

  // ── File loaders ──────────────────────────────────────────────────────────
  const handleAudioFile = useCallback((e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name.replace(/\.[^.]+$/, ''));
    const audio = audioRef.current;
    if (!audio) return;
    audio.src = URL.createObjectURL(file);
    audio.load();
  }, []);

  const handleChoreoFile = useCallback((e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        // Accept either full analysis object or raw keyframes array
        const kfs = Array.isArray(data) ? data : data.keyframes;
        if (!kfs?.length) { console.warn('No keyframes found in JSON'); return; }
        choreRef.current = kfs;
        setChoreoName(file.name.replace(/\.[^.]+$/, ''));
        setIntentText('');
        // Reset dream state
        dreamRef.current = null;
        // Reset springs to first keyframe
        const first = kfs[0];
        springsRef.current = createParamSprings({ ...GHOST_DEFAULTS, ...first });
        console.log(`[choreo] loaded ${kfs.length} keyframes from ${file.name}`);
      } catch (err) {
        console.error('[choreo] JSON parse error:', err);
      }
    };
    reader.readAsText(file);
  }, []);

  // ── Playback ──────────────────────────────────────────────────────────────
  const handlePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio?.src) return;
    if (audio.paused) {
      audio.play().catch(() => {});
      setIsPlaying(true);
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, []);

  const handleEnded = useCallback(() => setIsPlaying(false), []);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      <audio ref={audioRef} onEnded={handleEnded} crossOrigin="anonymous" />

      {/* Intent overlay — top center, fades in/out */}
      {intentText && isPlaying && (
        <div style={styles.intent}>{intentText}</div>
      )}

      {/* HUD — bottom left */}
      <div style={styles.hud}>

        {/* Audio loader */}
        <label style={styles.fileBtn}>
          {fileName ? '⟳' : '⊕ audio'}
          <input type="file" accept="audio/*" onChange={handleAudioFile}
                 style={{ display: 'none' }} />
        </label>

        {fileName && <span style={styles.trackName}>{fileName}</span>}

        {/* Play / Pause */}
        <button onClick={handlePlayPause} disabled={!fileName}
                style={{ ...styles.btn, opacity: fileName ? 1 : 0.3 }}>
          {isPlaying ? '▮▮' : '▶'}
        </button>

        {/* Divider */}
        <span style={styles.divider}>·</span>

        {/* Choreography loader */}
        <label style={{ ...styles.fileBtn, fontSize: 10 }}>
          {choreoName ? `◈ ${choreoName}` : '◈ choreo'}
          <input type="file" accept=".json" onChange={handleChoreoFile}
                 style={{ display: 'none' }} />
        </label>

        {/* Live readout */}
        {readout && isPlaying && (
          <span style={styles.readout}>
            σ {readout.σ} · bl {readout.bl} · bass {readout.bass} · rms {readout.rms}
          </span>
        )}
      </div>
    </>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = {
  intent: {
    position:   'fixed',
    bottom:     60,
    left:       '50%',
    transform:  'translateX(-50%)',
    fontFamily: '"Courier New", Courier, monospace',
    fontSize:   12,
    color:      'rgba(160, 100, 220, 0.6)',
    letterSpacing: '0.12em',
    textAlign:  'center',
    maxWidth:   500,
    pointerEvents: 'none',
    zIndex:     99,
    animation:  'intentFade 0.6s ease-in',
  },
  hud: {
    position:   'fixed',
    bottom:     20,
    left:       20,
    display:    'flex',
    alignItems: 'center',
    gap:        10,
    fontFamily: '"Courier New", Courier, monospace',
    fontSize:   11,
    color:      '#7a5a9a',
    zIndex:     100,
    userSelect: 'none',
  },
  fileBtn: {
    cursor:       'pointer',
    padding:      '5px 10px',
    border:       '1px solid #3a2050',
    borderRadius: 2,
    color:        '#9a6abf',
    letterSpacing: '0.08em',
    background:   'rgba(10,5,20,0.7)',
  },
  trackName: {
    maxWidth:     160,
    overflow:     'hidden',
    textOverflow: 'ellipsis',
    whiteSpace:   'nowrap',
    color:        '#5a3a7a',
  },
  btn: {
    padding:      '5px 14px',
    background:   'rgba(10,5,20,0.7)',
    border:       '1px solid #3a2050',
    borderRadius: 2,
    color:        '#c08aff',
    cursor:       'pointer',
    fontFamily:   '"Courier New", Courier, monospace',
    fontSize:     12,
    letterSpacing: '0.1em',
  },
  divider: {
    color: '#2a1040',
  },
  readout: {
    color:        '#4a2a6a',
    letterSpacing: '0.06em',
    fontSize:     10,
  },
};
