# Ghost Species — Complete Technical Reference
**Orbium unicaudatus ignis var. phantasma**

---

## The Core Mechanism: Designed Transience

The Ghost is seeded with canonical Ignis RLE (σ=0.012 native) but runs under
σ=0.015 (+25%). The morphological fixed point lies at σ=0.012. The physics live
at σ=0.015. The organism perpetually reaches for a shape it cannot hold.

This is not a bug. It is the designed dynamical regime — edge-of-chaos aesthetics
achieved through morphology–parameter mismatch. This designed tension is also
what makes the Ghost an ideal subject for technique register manipulation: an
organism already living at the edge dissolves and reforms more dramatically than
a stable one.

---

## Parameter Space: Two Registers

GhoulJamz operates in two distinct parameter registers. Every parameter has two
valid ranges depending on context.

### Smooth Register (springs active, Catmull-Rom interpolation)
Used for musical flow, section-level dynamics, audio-reactive modulation.

| Param | Default | Smooth Range | Notes |
|-------|---------|-------------|-------|
| R | 15 | 13–18 (int) | Sensing radius. Kernel rebuild on change. |
| μ (mu) | 0.11 | 0.09–0.14 | Optimal density. "Hunger" of creature. |
| σ (sigma) | 0.015 | 0.009–0.024 | **MOST CRITICAL.** Survival niche width. |
| T | 12 | — | Time resolution constant. |
| dt | 0.0833 | 0.055–0.110 | Step size = 1/T. LOW=dreamy, HIGH=frantic. |
| count | 16 | 4–20 | Population. |
| spf | 4 | 1–8 (int) | Sim steps per render frame. |
| bloomStr | 0.55 | 0.15–1.80 | Bloom intensity. |
| trailDecay | 0.96 | 0.91–0.99 | Memory persistence (trail FBO). |
| seasonAmp | 0.0 | 0.0–0.45 | σ oscillation amplitude. |
| seasonSpeed | 0.0 | 0.0–0.40 | σ oscillation rate (rad/s). |
| palette | lantern | lantern/spectral | Color mapping. |
| landscape | uniform | uniform/radial/waves/islands | σ field topology. |

### Technique Register (snap-only, springs bypassed, homeostasis suspended)
Used for deliberate phase transitions, attacks, and mathematical events.
Only accessible via keyframes with `"snap": true`.

| Param | Technique Range | Phenomenon at Extremes |
|-------|----------------|----------------------|
| μ (mu) | 0.040–0.500 | >0.14: starvation. >0.30: 2–5 frame death. |
| σ (sigma) | 0.003–0.120 | <0.009: ruthless selection. >0.024: flood/merge. |
| dt | 0.020–0.800 | >0.15: visible integration roughness. >0.40: oscillating interior. |
| trailDecay | 0.850–0.990 | <0.91: trails vanish, field clears rapidly. |

**Critical rule:** Smooth range parameters must never be set via snap.
Technique range parameters must always be set via snap, never via smooth keyframe.
The distinction is architectural. Springs protect smooth choreography from
audio jitter. Snap protects technique timing from spring softening.

---

## Sigma: The Full Physics

### Smooth Register Critical Values

```
σ < 0.011  → stabilizes (boring, forms lock into fixed points)
σ = 0.012  → Ignis native — stable solitons, no morphing
σ = 0.013  → near-stable, slight morphing
σ = 0.015  → Ghost default — SWEET SPOT (sustained transience)
σ = 0.018  → higher amplitude morphing, beautiful
σ = 0.020  → beginning dissolution risk under perturbation
σ > 0.023  → rapid dissolution. Kernel asymmetry causes fragmentation.
```

### Technique Register Sigma Behavior

```
σ = 0.003–0.007  → Ruthless selection (T-05 Sigma Drought)
                    Survival window: ~0.007–0.014 units wide
                    Only mathematically perfect sub-structures survive
                    10–30 frames of visible field self-sorting
                    
σ = 0.025–0.050  → Sigma Flood begins (T-04)
                    Boundary dissolution between organisms
                    Formerly dead edge cells come alive
                    Organisms merge at contact points
                    
σ = 0.050–0.090  → Full permissive field
                    Almost all potentials give positive growth
                    Field becomes expanding foam
                    Structure collapses to Class 3 chaos
                    
σ > 0.090       → Chaotic forest regime (Hudcová et al. Phase 3)
                    Universal space-filling growth
                    All spatial structure dissolves
                    Beautiful as a transitional state; unstable as a hold
```

---

## Mu: The Full Physics

### Starvation Mathematics

At μ=0.40, σ=0.015:
- Survival window: [0.382, 0.418]
- Typical creature potential: 0.05–0.25
- Growth function G at U=0.15: exp(−138.9) × 2 − 1 ≈ −1.000000
- Result: G = −1 at every cell regardless of spatial structure

Update reduces to: A_{t+dt} = clip(A_t − dt, 0, 1)

Death timeline at μ=0.40:
- dt=0.083 (normal): cell at state 1.0 dies in 12 frames (~200ms)
- dt=0.40: cell at state 1.0 dies in 2.5 frames (~42ms)  
- dt=0.80: cell at state 1.0 dies in 1.25 frames (~21ms)

Surviving seed characteristics after full starvation:
- Radius: 0.3R–0.6R depending on dt speed
- Density: 0.05–0.20 (lower dt = lower surviving density)
- Location: densest original core of each organism

### Technique Mu Ranges

```
μ = 0.14–0.20  → Gradient starvation (T-02 shallow)
                  Edge erosion, core preservation
                  Organisms shrink and clarify over 10–60 frames
                  
μ = 0.20–0.30  → Gradient starvation (T-02 deep)  
                  Most organisms die, densest 1–5 survive
                  5–15 frame timeline to survivors-only field
                  
μ = 0.30–0.50  → Full starvation (T-01 supernova prerequisite)
                  Universal death, 2–12 frame timeline
                  Surviving seed: single maximum-density point
                  
μ = 0.04–0.08  → Below Ghost soliton range
                  Explosive nucleation from any surviving density
                  Rapid domain-filling expansion
                  Interior oscillation if dt > 0.20
```

---

## Dt: The Full Physics

### Integration and Musical Tempo

dt is the Euler integration step. Larger dt advances the simulation faster and
introduces more integration overshoot per frame.

```
dt = 0.020–0.055  → Sub-normal (dreamy, slow)
                    Organisms move 1/3 normal speed
                    Very smooth, highly stable
                    
dt = 0.055–0.110  → Normal Ghost range
                    Designed transience maintained
                    
dt = 0.110–0.200  → Slightly elevated
                    Faster dynamics, moderate overshoot
                    
dt = 0.200–0.400  → High (visible roughness begins ~0.25)
                    Integration overshoot visible as surface texture
                    Interior oscillation at dt > 0.30 during re-expansion
                    
dt = 0.400–0.800  → Extreme (T-01, T-06)
                    2–5 frame starvation window
                    Interior oscillation frequency: f ≈ dt×30 Hz at 60fps
                    At dt=0.50: f = 15 Hz (visible, strong)
                    At dt=0.67: f = 20 Hz (matches 20Hz bass frequencies)
```

### Oscillation Tuning Formula

To lock re-expansion interior oscillation to BPM:
```
dt_target = BPM / (60 × 30)    for one oscillation per beat
dt_target = BPM / (60 × 15)    for two oscillations per beat  
dt_target = BPM / (60 × 60)    for one oscillation per half-beat

Example at 120 BPM:
  One oscillation/beat:  dt = 120/(60×30) = 0.067  [sub-normal, subtle]
  Two oscillations/beat: dt = 120/(60×15) = 0.133  [normal range, clean]
  Four oscillations/beat: dt = 120/(60×7.5) = 0.267  [high, visible roughness]
```

---

## Lenia Mathematics (Complete)

```
State:      A_t ∈ [0,1]^{N×N}    (cell activation grid)
Kernel:     K(r) = exp(4 - 4 / (4r(1-r)))    r ∈ (0,1)  (exponential bump)
Potential:  U_t = K * A_t         (convolution)
Growth:     G(u) = 2·exp(-(u-μ)² / (2σ²)) - 1   G ∈ [-1,1]
Update:     A_{t+dt} = clip(A_t + dt·G(U_t), 0, 1)

Survival window: u ∈ [μ - 1.177σ, μ + 1.177σ]
At σ=0.015: window = [0.0923, 0.1277]  width=0.0354
At σ=0.012: window = [0.0959, 0.1241]  width=0.0283
At σ=0.050: window = [0.0413, 0.1787]  width=0.1374  (flood territory)
At σ=0.005: window = [0.1041, 0.1159]  width=0.0118  (drought territory)
At μ=0.400, σ=0.015: window = [0.3824, 0.4176] — unreachable by any creature
```

**Bounded stability guarantee:**
The system is unconditionally numerically stable for ALL parameter values because:
- Cell values ∈ [0,1] enforced by clip (cannot overflow or underflow)
- Kernel is normalized: ∫K = 1 → U = K∗A ∈ [0,1] always
- Growth |G| ≤ 1 always (Gaussian bounded by ±1)
- Maximum state change per frame: dt (at |G|=1)

No parameter trajectory can cause numerical explosion. Extreme parameters cause
extreme DYNAMICAL behavior (death, explosion, oscillation) but the simulation
never produces NaN, infinity, or values outside [0,1].

---

## Edge-of-Chaos Dynamics

The Ghost at σ=0.015 lives in Yevenko et al.'s Class 3 (near-periodic with drift)
— maximum visual interest without dissolution. Kaplan-Yorke dimension ≈ 2.1–2.4.

Phase classes at Ghost's operating point:
1. Solitons (LE < 0): converge to fixed morphology — avoided by design
2. Rotators (LE ≈ 0, bounded): stable rotation — Ghost exhibits this briefly
3. Periodic (LE ≈ 0, periodic): oscillating patterns — Ghost's primary mode
4. Chaotic (LE > 0): dissolution zone — entered during technique extremes

Technique register parameters intentionally push into Class 4, then snap back.
The visual memory of the chaotic excursion persists in the field state even after
parameters return to smooth range — this is the "aftermath" quality, where the
field shows where it has been.

---

## Homeostasis Controller

The homeostasis controller prevents accidental dissolution during smooth operation.
It is **suspended** during technique register use.

```python
class HomeostasisController:
    def __init__(self, target_mass=0.15, tolerance=0.05,
                 technique_suspend_duration=5.0):
        self.target = target_mass
        self.tolerance = tolerance
        self.suspended_until = 0.0          # wall clock seconds
        self.technique_suspend_s = technique_suspend_duration
        self.history = collections.deque(maxlen=20)

    def notify_snap(self):
        """Call when any snap keyframe fires. Suspends correction."""
        self.suspended_until = time.time() + self.technique_suspend_s

    def step(self, current_mass, params, current_time):
        # Never fight techniques
        if current_time < self.suspended_until:
            return params
        
        self.history.append(current_mass)
        if len(self.history) < 5:
            return params
        
        trend = self.history[-1] - self.history[-5]
        
        if trend > 0.03:          # expanding → tighten
            params['sigma'] = max(0.009, params['sigma'] - 0.001)
            params['mu']    = min(0.14,  params['mu']    + 0.002)
        elif trend < -0.03:       # contracting → loosen
            params['sigma'] = min(0.024, params['sigma'] + 0.001)
            params['mu']    = max(0.09,  params['mu']    - 0.002)
        elif current_mass < 0.05: # near death (not technique-induced)
            params['sigma'] = min(0.024, params['sigma'] + 0.002)
        
        return params
```

The 5-second suspension window ensures the controller doesn't interfere with
re-expansion phases. For compound techniques spanning > 5 seconds, call
`notify_snap()` at each constituent snap.

---

## σ-Landscape Types (Spatial Physics)

All landscapes modulate sigma per-pixel in the GLSL shader. The per-pixel sigma
is clamped to [0.009, 0.024] in smooth mode. In technique mode with snap,
the global sigma parameter before landscape modulation may be set to technique
range values — the landscape multiplies on top of this.

**uniform**: Constant σ. Ghost default.

**radial**: σ(x,y) = σ_base × (0.65 + 0.70·r) where r = 2·|uv−0.5|
Tight center (0.65×), loose edges (1.35× at corners).
Organisms cohere toward center, dissolve at edges.
Gravitational quality — the center is safer.

**waves**: σ(x,y) = σ_base × (0.75 + 0.50·sin(5πx)·sin(4πy))
Range: 0.25σ_base to 1.25σ_base.
Sinusoidal rivers of different physics.
Organisms follow channels — locomotion patterns become visible.

**islands**: Three Gaussian σ minima at (0.25,0.30), (0.70,0.65), (0.50,0.50).
σ(x,y) = σ_base × (0.60 + 0.80·min(d₀,d₁,d₂))
Organisms drift to anchor points and pool there.
Open field has high sigma — unstable, crossing is dangerous.

**Technique landscape interactions:**
At σ_base=0.040 (flood territory) + landscape=radial:
Center is at σ=0.026 (just above smooth max, mild flood).
Edges at σ=0.054 (strong flood, organism boundaries dissolve at periphery).
Creates centered coherence with peripheral dissolution — cosmological quality.

---

## Dream Events (Legacy)

These are the predecessor to the full technique vocabulary. Still valid for
simple choreography use but superseded by TECHNIQUE_VOCABULARY.md for
sophisticated work.

| Event | Effect | Technique Equivalent |
|-------|--------|---------------------|
| `cascade` | Spawn 8 organisms at random positions | Simplified T-03 setup |
| `scatter` | Pulse σ +0.005 for 2s then return | Mild T-04 |
| `crystallize` | Snap σ to 0.011 for 3s | Mild T-05 |
| `dissolve` | Push σ to 0.021 for 3s then return | Mild T-04 |

For training data and sophisticated Orpheus deployment, use technique vocabulary
keyframes directly rather than dream events.

---

## Population Communication at count=16, R=15

With minimum spacing R×4=60 cells and grid size N=256:
- Maximum placement: 16 organisms in ~480×480 effective area
- Sensing radius overlap: transitively connected across entire toroidal field
- Kernel radius 15px → inter-organism signaling at 30px separation
- Deformation in one organism cascades across entire population

This produces the "shoal" effect — individual organisms that nonetheless
respond to each other as a living field. During technique events this shoal
behavior amplifies: a supernova slam that starts from one organism's survivor
seed can produce boundary organisms from the meeting point of 16 simultaneous
wavefronts.

---

## Ignis RLE Seed

```
10.IPQMF$8.pKpRpSpTpWpUpQpBM$6.XqGV2DSpSqNqQqKpPSB$5.qBpX5.pOrHrSrMqSpTS$
4.qCpQ6.rAtAtDsPrSqTpRP$4.rD6.pUuDuQtWtLsPrNqMqHA$3.uG7.uGwQvCuFuAtFrSqQpTN$
2.vAL6.rKyFxLvIvBuTsXqWqFqAU$.tXqB7.wGyOyLxHwVuPqWpEpCpTpA$rDMpO6.sOxFyL2yOwDqR2.EpJpD$
.WpH5.pIvNwSxQxXvEsS$3pOpT$.TpPU3.sHtOuJuQqC7.qH$.HpJpPXIrKsFsStBpV7.pApH$
2.MpGpMsStHsSrXqU8.rP$3.GrJtPuHtHrD8.sH$3.GrOsXtLsSU7.sC$4.pPrQrJpHpOQ5.qXT$
5.pK.JpHpOWOQpMqHqG$8.KpEpMpQpLVqU$13.qD$12.pB!
```

Decoded in Lenia.jsx via `decodeRLE()`. Scaled from R=13 → R=15 via bilinear
interpolation in `scaleSeed()`. For technique R values (13–18), scaling is
applied correctly at each R value.

---

## Lantern Palette (GLSL)

```glsl
vec3 bg = vec3(0.004, 0.003, 0.022);           // deep indigo background
vec3 violet = vec3(0.38, 0.12, 0.68);           // core: violet
vec3 gold   = vec3(1.00, 0.74, 0.06);           // core: gold
float d2   = density * density;
vec3 core  = mix(violet, gold, d2);             // violet→gold by density²
float hot  = smoothstep(0.6, 0.92, density);
core = mix(core, vec3(1.0, 0.9, 0.55), hot * 2.5);  // white-hot center
float hue  = fract(potential * 3.7 + time * 0.025 + state * 0.5);
vec3 shimmer = 0.5 + 0.5 * cos(6.283 * (hue + vec3(0.0, 0.33, 0.67)));
```

During technique events the palette reveals new structure:
- At σ=0.005 (drought): sharp boundaries between alive/dead cells become visible
- At μ=0.40 starvation: field goes uniformly dark as G→−1 everywhere
- At re-expansion: wavefront appears as a bright advancing ring in gold
- Interior oscillation during supernova: alternating violet/gold rings
