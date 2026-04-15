# Frontend Architecture Reference
**Snap infrastructure · Dual-range parameter bounds · Technique routing**

---

## Stack

- **React 19** + **Vite 6**: minimal dependencies, fast HMR
- **WebGL2** (now) → **WebGPU** (v1.5, see WEBGPU_UPGRADE.md)
- **Web Audio API AnalyserNode**: zero-latency frequency analysis
- **MessagePack WebSocket**: binary protocol, 10Hz parameter frames from backend
- **No additional npm packages** beyond React + Vite

---

## File Map

```
ghouljamz-app/src/
├── App.jsx                      # Root: mounts Lenia + PerformanceUI
├── simulations/
│   ├── Lenia.jsx                # Ghost simulation (WebGL2, landscape, snap support)
│   └── LeniaExpanded.jsx        # 4-channel ecosystem (DV + Ghost + predator)
├── hooks/
│   ├── useAudioAnalyser.js      # Web Audio API FFT bands at 60fps
│   ├── useChoreography.js       # Catmull-Rom + snap routing
│   ├── useBeatSync.js           # PLL + technique anticipation
│   └── useWebSocket.js          # MessagePack WS connection to backend
├── components/
│   ├── PerformanceUI.jsx        # Phase 2 complete: springs, choreo, intent, snap events
│   ├── IntentOverlay.jsx        # Floating Orpheus intent text
│   └── DebugPanel.jsx           # Manual slider overrides (30s hold)
├── utils/
│   ├── interpolation.js         # SpringParam, catmullRom, createParamSprings
│   └── parameterSpace.js        # Dual-range bounds, validate per mode
└── shaders/                     # Reference GLSL (embedded in Lenia.jsx)
```

---

## Dual-Range Parameter Bounds

`parameterSpace.js` must define both smooth and technique bounds.
The schema validation function checks which range applies based on keyframe mode.

```javascript
// parameterSpace.js

export const SMOOTH_BOUNDS = {
  sigma:       [0.009, 0.024],
  mu:          [0.09,  0.14],
  dt:          [0.055, 0.110],
  R:           [13,    18],
  bloomStr:    [0.15,  1.80],
  trailDecay:  [0.91,  0.99],
  seasonAmp:   [0.00,  0.45],
  seasonSpeed: [0.00,  0.40],
  spf:         [1,     8],
  count:       [4,     20],
};

export const TECHNIQUE_BOUNDS = {
  sigma:       [0.003, 0.120],
  mu:          [0.040, 0.500],
  dt:          [0.020, 0.800],
  R:           [13,    18],       // R range unchanged
  bloomStr:    [0.15,  1.80],
  trailDecay:  [0.850, 0.990],    // slightly wider than smooth
  seasonAmp:   [0.00,  0.45],
  seasonSpeed: [0.00,  0.40],
  spf:         [1,     8],
  count:       [4,     20],
};

// Use smooth bounds as the default (backward compatible)
export const BOUNDS = SMOOTH_BOUNDS;

export const GHOST_DEFAULTS = {
  sigma: 0.015, mu: 0.11, dt: 0.0833, R: 15,
  bloomStr: 0.55, trailDecay: 0.96, seasonAmp: 0.0, seasonSpeed: 0.0,
  spf: 4, count: 16, palette: 'lantern', landscape: 'uniform',
};

export function clampParam(name, value, isSnap = false) {
  const bounds = isSnap ? TECHNIQUE_BOUNDS : SMOOTH_BOUNDS;
  const b = bounds[name];
  if (!b) return value;
  return Math.max(b[0], Math.min(b[1], value));
}

export function validateParams(params, isSnap = false) {
  const bounds = isSnap ? TECHNIQUE_BOUNDS : SMOOTH_BOUNDS;
  const clean = { ...GHOST_DEFAULTS, ...params };
  for (const [name] of Object.entries(bounds)) {
    if (clean[name] !== undefined) clean[name] = clampParam(name, clean[name], isSnap);
  }
  clean.R   = Math.round(clean.R);
  clean.spf = Math.round(clean.spf);
  if (!['lantern','spectral'].includes(clean.palette))   clean.palette = 'lantern';
  if (!['uniform','radial','waves','islands'].includes(clean.landscape)) clean.landscape = 'uniform';
  return clean;
}
```

---

## Snap Infrastructure in leniaControlRef

```javascript
// Lenia.jsx — leniaControlRef API
export const leniaControlRef = {
  setParams:   null,   // (params, isSnap=false) → smooth update through spring targets
  snapParams:  null,   // (params) → direct GPU write, bypass springs completely
  spawnGhosts: null,   // (count) → merge seeds into field
  getState:    null,   // () → { frameCount, mass, fps }
};

// Implementation in useEffect:
leniaControlRef.setParams = (inc, isSnap = false) => {
  s.params = validateParams({ ...s.params, ...inc }, isSnap);
};

leniaControlRef.snapParams = (inc) => {
  // Bypass spring system entirely — write directly to simulation params
  // Homeostasis controller is notified and suspends for 5s
  s.params = validateParams({ ...s.params, ...inc }, true);  // isSnap=true
  s.homeostasisSuspendUntil = performance.now() + 5000;
};
```

---

## Animation Loop: Snap Routing

```javascript
// PerformanceUI.jsx — RAF loop
const audioLoop = useCallback(() => {
  rafRef.current = requestAnimationFrame(audioLoop);
  
  if (!leniaControlRef.setParams) return;
  
  const now = performance.now();
  const dt  = Math.min((now - (lastTRef.current ?? now)) / 1000, 0.05);
  lastTRef.current = now;
  
  const f = getFeatures();
  
  // ── Choreography or audio-only ──────────────────────────────────────────
  if (choreRef.current && audioRef.current) {
    const t = audioRef.current.currentTime;
    const kf = getCurrentKeyframe(choreRef.current, t);
    
    if (kf?.snap) {
      // SNAP MODE: bypass everything, write directly to GPU
      leniaControlRef.snapParams(kf);
      useBeatSync.notifyTechniqueSnap();
      // Dream events don't fire during snap — technique handles everything
      return; // Skip spring step entirely
    } else {
      // SMOOTH MODE: update spring targets via choreography
      choreoTick(t, f);
    }
  } else if (f) {
    // Audio-only mode
    paramsTargetRef.current = computeAudioParams(f);
  }
  
  // ── Dream event sigma override (smooth mode only) ─────────────────────
  const dream = dreamRef.current;
  if (dream && now < dream.endMs) {
    // Override sigma spring target — NOT a snap, still springs
    springsRef.current.sigma?.setTarget(dream.sigmaTarget);
  } else if (dream) {
    dreamRef.current = null;
  }
  
  // ── Step springs ────────────────────────────────────────────────────────
  const targets  = paramsTargetRef.current;
  const smoothed = stepSprings(springsRef.current, targets, dt);
  
  // ── Snap non-spring params ───────────────────────────────────────────────
  smoothed.R         = Math.round(targets.R   ?? GHOST_DEFAULTS.R);
  smoothed.spf       = Math.round(targets.spf ?? GHOST_DEFAULTS.spf);
  smoothed.palette   = targets.palette   ?? GHOST_DEFAULTS.palette;
  smoothed.landscape = targets.landscape ?? GHOST_DEFAULTS.landscape;
  
  // ── Push to simulation ───────────────────────────────────────────────────
  leniaControlRef.setParams(smoothed, false);  // smooth mode
}, [getFeatures, choreoTick, computeAudioParams]);
```

---

## Spring System (Time Constants)

```javascript
export const SPRING_TAU = {
  sigma:       0.35,   // Core physics — smooth but not sluggish
  mu:          0.40,   // "Hunger" — changes gradually
  dt:          0.30,   // Animation speed — quick response
  bloomStr:    0.15,   // Visual — fast (ζ=0.85, slight underdamp for drama)
  trailDecay:  0.50,   // Memory — slow
  seasonAmp:   0.60,   // Breathing amplitude — slowest
  seasonSpeed: 0.45,   // Breathing rate
  // R, spf: instant snap (required for musical timing)
  // palette, landscape: switch at midpoint in Catmull-Rom
};
// ζ=1.0 (critically damped) for all except bloomStr (ζ=0.85 for drama)
```

**Springs are NEVER applied to snap keyframe parameters.** The spring system
exists to make smooth choreography feel organic. Technique events must be
instantaneous — that IS the technique. Protecting smoothness during violence
is the wrong behavior.

---

## Catmull-Rom Keyframe Interpolation

```javascript
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t*t, t3 = t2*t;
  return 0.5 * (2*p1 + (-p0+p2)*t + (2*p0-5*p1+4*p2-p3)*t2 + (-p0+3*p1-3*p2+p3)*t3);
}

// Numeric params: spline interpolate
// Integer params (R, spf): round(spline) — snaps for musical timing
// Discrete params (palette, landscape): switch at tc=0.5
// Dream events: fire once at tc < 0.08
// SNAP params: not interpolated — fire once when tc first enters keyframe span
```

---

## Manual Override System

```javascript
const overrideExpiry = useRef({});   // param → expiry timestamp

function handleManualOverride(param, value) {
  // Manual override always uses smooth bounds
  const clamped = clampParam(param, value, false);
  overrideExpiry.current[param] = Date.now() + 30000;
  leniaControlRef.setParams({ [param]: clamped }, false);
}

// After expiry: param smoothly returns to choreography target via spring
// Manual overrides never apply to technique-range values — only smooth range
// If user wants to trigger a technique manually, use a dedicated technique button
```

---

## WebGL2 Render Pipeline

```
1. Upload sigma field (if landscape changed)
2. [N × spf] Simulation passes:
   - u_landscape uniform → per-pixel sigma in GLSL
   - Convolution → growth (with per-pixel sigma) → state update
3. Display pass: state → palette → displayTex
4. Bloom extract + H/V Gaussian blur (2 passes)
5. Composite: displayTex + bloomTex → canvas (Reinhard tone mapping + gamma)
```

---

## Texture Specifications

| Texture | Size | Format | Content |
|---------|------|--------|---------|
| stateTex[0,1] | 256×256 | RGBA32F | r=cell, g=trail, b=potential, a=growth |
| kernelTex | (2R+1)² | RGBA32F | Convolution kernel (r channel) |
| displayTex | 256×256 | RGBA8 | Palette-mapped display |
| bloomTex[0,1] | 64×64 | RGBA8 | Bloom buffer |
| Total VRAM | ~5MB | — | Negligible |

Note: sigmaFieldTex is NOT used. Per-pixel sigma is computed analytically
in SIM_FRAG from `u_landscape` uniform and `v_uv`. No texture needed.
