# Technique Vocabulary — GhoulJamz Parameter Attack Reference
**The instrument manual. Included verbatim in Orpheus system prompt.**
**Built by Phase 6A discovery pipeline. Living document — grows with every run.**

---

## What This Document Is

Lenia's parameter space contains two distinct expressive registers:

**Smooth register**: Parameters change gradually within the Ghost operating range
[σ∈0.009–0.024, μ∈0.09–0.14, dt∈0.055–0.11]. Springs buffer all transitions.
Organisms breathe, pulse, cohere, and dissolve at human-perceivable timescales.
This is the register for verses, sustained sections, and gentle musical development.

**Technique register**: Parameters are slammed instantaneously across phase
boundaries, including far outside the Ghost operating range. Springs are bypassed
entirely. Physical phenomena emerge that cannot be produced by smooth parameter
movement — shock waves, nucleation cascades, interference rings, supernova events.
This is the register for drops, climaxes, ruptures, and moments of mathematical
violence that become beauty.

Every technique below has three components:
1. **The physics** — what actually happens mathematically
2. **The parameter trajectory** — exact values and timing
3. **The musical deployment** — when to use it and how to time it

A keyframe marked `"snap": true` bypasses springs for all parameters in that
keyframe. Snap keyframes should be used exclusively for technique deployment.
Never use snap for smooth choreography — the distinction is the system's soul.

---

## Technique Registry

---

### T-01: SUPERNOVA SLAM
**The galaxy-consuming event. Single dense seed expands to fill the domain.**

**Physics:**
High μ causes universal starvation (G≈−1 everywhere). Combined high dt accelerates
death to 2–5 frames. The surviving seed is the maximum-density core — not the
last ember of a dying organism but a mathematically perfect dense point selected
by the starvation filter. When μ slams low and dt remains high, G≈+1 at the
wavefront and the update jumps cells from 0.1→0.6→1.0 in two steps. Behind the
front, cells immediately overshoot to full saturation and begin dying, creating
an oscillating interior. The wavefront propagates at 4–8× normal velocity. The
interior oscillation period is approximately 2/dt steps — at dt=0.50, that's
4 frames (67ms), a visible pulse. Interference between the outward ring and
interior oscillation produces concentric shock wave structure.

**Parameter trajectory:**
```
STARVATION SNAP (frame 0):
  mu:    0.35–0.50   (deeper = faster starvation, smaller surviving seed)
  dt:    0.40–0.80   (higher = fewer frames to extinction)
  sigma: unchanged   (sigma does not affect starvation speed significantly)
  snap:  true

RE-EXPANSION SNAP (frames 2–8 after starvation, timed by mass monitor):
  mu:    0.06–0.10   (lower = more explosive, less structured)
  dt:    0.35–0.60   (controls oscillation frequency: f ≈ dt×30 Hz at 60fps)
  sigma: 0.018–0.030 (wider = easier nucleation from smaller seeds)
  snap:  true
```

**Anticipation window:**
Fire starvation snap `current_mass / (dt × 60)` seconds before target moment.
At mass=0.15, dt=0.50: anticipation = 0.15/(0.50×60) = 0.005s — essentially
simultaneous. At dt=0.10: 0.025s. At mass=0.30, dt=0.10: 0.050s.
Monitor mass in real time. Fire re-expansion when mass < 0.02.

**Oscillation tuning:**
To lock interior oscillation to musical tempo:
  dt_reexpansion = (BPM / 60) / 30   (Hz×frames = BPM/60 cycles/sec × 1/fps)
  At 120 BPM: dt = (120/60)/30 = 0.067  [smooth — use for gentle pulse]
  At 120 BPM: dt = (120/60)/15 = 0.133  [double time]
  At 120 BPM: dt = (240/60)/30 = 0.133  [syncopated]
  Practical range for visible oscillation: dt ∈ [0.20, 0.70]

**Musical deployment:**
- The drop in electronic music (bass hits 0)
- The orchestral climax where everything arrives simultaneously
- The moment a key change resolves after extended suspension
- The first beat of a chorus after a long build

**Variants:**
- **Cold Supernova**: re-expansion at mu=0.09, dt=0.10 — slow expansion, highly
  structured rings, no interior oscillation. Feels like a universe breathing.
- **Hot Supernova**: re-expansion at mu=0.06, dt=0.70 — chaotic explosion, fills
  domain in <30 frames. Feels like detonation.
- **Twin Supernova**: two consecutive starvation/re-expansion cycles 2–4s apart.
  Second cycle's seed is different from first — organisms that survived the first
  extinction. Produces two-phase visual where structures from the first expansion
  are consumed by the second.

---

### T-02: STARVATION GRADIENT
**Controlled erosion. Organisms shrink from outside in, preserving core structure.**

**Physics:**
At μ=0.18–0.28 (above Ghost operating range but below total starvation), only
cells with potential above the threshold get positive growth. Edge cells and halo
cells, which have lower potential due to partial kernel ring overlap, receive
G<0 and erode. Dense core cells, fully enclosed by their kernel ring, maintain
potential near μ and survive. The organism shrinks inward over many frames,
revealing progressively denser inner structure. Unlike full starvation (which
produces uniform death), gradient starvation produces **structural revelation** —
the organism's internal density hierarchy becomes visible as outer layers die.

**Parameter trajectory:**
```
GRADIENT ONSET (over 1–4 keyframes, smooth or snap depending on intensity):
  mu:    0.18–0.30   (higher = faster erosion, more selective survival)
  dt:    0.08–0.15   (normal range — gradient works slowly)
  sigma: 0.009–0.015 (tighter = more selective, sharper erosion boundary)
  snap:  false (use smooth transition for gradual erosion effect)
           OR
  snap:  true (for sudden structural revelation)

HOLD DURATION: 2–8 seconds (long enough to see the erosion but not full death)

RELEASE (return to operating range):
  mu:    0.10–0.12
  sigma: 0.013–0.018 (slightly wider — allows re-expansion of survivors)
  snap:  false
```

**Musical deployment:**
- The breakdown after a chorus — energy draining away, structure revealing itself
- A quiet bridge where only the essential melodic line survives
- Pre-drop tension — organisms visibly shrinking before the release
- Verse sections where the field empties and waits

**Variants:**
- **Deep Gradient** (μ=0.28–0.35): almost all organisms die, 1–3 survive as
  perfect dense points. Beautiful held tension. Release into nucleation cascade.
- **Shallow Gradient** (μ=0.16–0.20): edges erode, cores persist at normal size.
  Organisms look "clean" — more defined, sharper edges.
- **Asymmetric Gradient**: combine with landscape=radial so erosion happens faster
  at edges of the field than at center. Creates a concentration effect.

---

### T-03: NUCLEATION CASCADE
**Life from nothing. New organisms crystallize from field noise after starvation.**

**Physics:**
After deep starvation, the field contains 1–5 surviving seeds of maximum density.
At re-expansion μ, each seed generates a potential field through its kernel.
Multiple seeds expand simultaneously and their potential fields interact where
wavefronts meet. At the intersection, cells receive contributions from multiple
expanding rings — their potential exceeds μ and they grow faster than the
wavefront. At the meeting boundary, a **density ridge** forms. This ridge is
itself a new organism — not seeded intentionally but emerging from the boundary
geometry. The cascade produces organisms that were not present in the initial
population and could not be predicted from the seed configuration.

**Parameter trajectory:**
```
SEED PHASE (via Deep Gradient T-02 or controlled starvation):
  Bring field to 2–5 surviving seeds
  Hold at starvation parameters for exactly long enough to lose all but seeds

CASCADE TRIGGER (snap):
  mu:    0.09–0.11   (within Ghost soliton range for structured emergence)
  dt:    0.07–0.12   (normal range — want measured expansion not explosion)
  sigma: 0.014–0.020 (moderate width — allows new organisms to form and stabilize)
  snap:  true

STABILIZATION (after 3–8s, when boundary organisms have formed):
  mu:    0.11        (Ghost default — let emerged organisms settle)
  sigma: 0.015
  snap:  false
```

**Musical deployment:**
- Verse to chorus transition — new melodic elements "emerge" as chorus builds
- After a bridge — the return of the full arrangement from sparse elements
- Modulation to a new key — old structures die, new ones emerge in the new space
- The moment a song "opens up" after a tight intro

**Variants:**
- **Controlled Cascade** (2 seeds): produces exactly one boundary organism at the
  meeting point. Highly predictable. Good for emphasized single moments.
- **Chaotic Cascade** (5+ seeds): produces unpredictable boundary organisms across
  the field. Each run is different. Good for generative variety.
- **Phased Cascade**: fire multiple seeds with different dt values so their
  wavefronts travel at different speeds. Late-meeting boundaries produce organisms
  after early ones have already stabilized.

---

### T-04: SIGMA FLOOD
**The field becomes permissive. Organisms expand beyond their natural boundary.**

**Physics:**
Sigma widens the growth function's bell curve, expanding the survival potential
window from [μ−1.177σ, μ+1.177σ]. At σ=0.050, the window spans 0.118 units —
3.3× the Ghost default. Cells that would normally be in the "dying halo" (below
threshold) now receive positive growth. The organism doesn't just expand — it
becomes porous, its boundary dissolving as formerly-dead cells come alive.
At extreme sigma (0.10+), almost all potential values give positive growth and
the field becomes a uniform expanding foam. Different organisms merge at their
boundaries rather than repelling — their potential fields are now both within
the survival window and they grow into each other.

**Parameter trajectory:**
```
FLOOD ONSET:
  sigma: 0.035–0.12  (higher = more permissive, more merging, more chaotic)
  mu:    unchanged   (mu determines the center of the wider window)
  dt:    0.08–0.12   (normal dt — flood is about spatial not temporal extremes)
  snap:  true (for sudden boundary dissolution) or false (for gradual porosity)

HOLD: 1–6 seconds

DRAIN (return to normal):
  sigma: 0.012–0.015 (tighter than normal briefly — organisms re-define boundaries)
  snap:  false
```

**Musical deployment:**
- Reverb tail after a sharp note — the field "blurs" like audio reverb
- Pad swells in ambient music — organisms become diffuse and merge
- The moment harmony resolves and tension releases — field opens
- Outro sections where everything slowly dissolves into space

---

### T-05: SIGMA DROUGHT
**The field becomes ruthlessly selective. Only mathematical perfection survives.**

**Physics:**
At σ=0.005, the survival window spans only 0.012 units — 3× narrower than the
Ghost minimum. Only cells with potential matching μ to three decimal places receive
positive growth. This is not just "organisms shrink" — it is a selection filter.
Organisms with asymmetric density distributions die non-uniformly. The densest,
most mathematically perfect sub-structures survive while adjacent cells with
marginally different potentials die. Over 10–30 frames, the field self-sorts into
its most mathematically ideal configurations. What survives is not the strongest
organism but the most precisely resonant one.

**Parameter trajectory:**
```
DROUGHT ONSET (snap — gradual onset is too chaotic):
  sigma: 0.004–0.008
  mu:    0.10–0.11   (keep mu in normal range — drought is about sigma selectivity)
  snap:  true

HOLD: 5–20 seconds (long enough for selection to complete)

RELEASE:
  sigma: 0.015–0.018 (slightly wider than normal — allow selected organisms to grow)
  snap:  false
```

**Musical deployment:**
- Sparse sections where only the essential survives
- Musical "stripping away" — arrangement losing instruments one by one
- The held note at the peak of a melodic line
- Pre-climax tension — field narrowing to a single point before release

---

### T-06: DT PULSE
**Tempo injection. The simulation clock runs at musical speed.**

**Physics:**
dt controls integration step size — how far the simulation advances per render
frame. Normal dt=0.083 means the continuous CA advances 0.083 time units per
frame at 60fps. At dt=0.50, it advances 6× faster — organisms that normally take
2 seconds to complete a behavioral cycle complete it in 0.33s. At dt=0.80, the
Euler integration begins to visibly overshoot, producing a characteristic
"roughness" where cell values bounce above and below their natural trajectory.
This roughness is not error — it is the simulation's own mechanical pulse,
visible at the surface. Modulating dt at audio tempo creates physical oscillation
locked to music.

**Parameter trajectory:**
```
TEMPO SYNC:
  dt = BPM / (60 × fps × desired_cycles_per_beat)
  
  For one full organism cycle per beat at 120 BPM, 60fps:
    dt = 120 / (60 × 60 × 1) = 0.033  [sub-normal — organisms slow way down]
  
  For visible roughness at musical tempo:
    dt = 0.25–0.50 on beats, 0.08 off beats
    Alternating snap keyframes every beat

  For sustained roughness:
    dt = 0.40–0.70 continuously
    snap: true once, hold
```

**Musical deployment:**
- Syncopated rhythmic sections — organisms pulse with the rhythm
- Drum patterns — dt spikes on hits, returns between
- Tempo changes — dt shifts to reflect new BPM
- Glitch effects — random high dt values create stutter

---

### T-07: R COLLAPSE / EXPANSION
**Sensing radius change. Organisms go blind or omniscient.**

**Physics:**
R is the kernel radius — how far each cell "senses" its neighborhood. At R=13,
cells sense a radius of 13 pixels. At R=18, they sense 18 pixels. At R=13 with
N=256, an organism at the corner can sense across the toroidal field in ~10 hops.
At R=18, in ~7 hops. The R change is the most expensive operation (requires kernel
rebuild) and should be used rarely — but the effect is dramatic. Small R:
organisms become "myopic," responding only to immediate neighbors, behavior
becomes more local and independent. Large R: organisms become globally aware,
the shoal effect strengthens, inter-organism signaling at distance. Combining
R change with mu or sigma change compounds the effect.

**Parameter trajectory:**
```
R COLLAPSE:
  R: 13 (minimum — organisms lose long-range sensing)
  snap: true (kernel rebuild triggers on next frame)
  Note: Kernel rebuild takes ~1ms — negligible

R EXPANSION:
  R: 18 (maximum — maximum shoal sensing)
  snap: true

OSCILLATION (rare, dramatic):
  Alternate R=13 / R=18 on 4-bar boundaries
  Each transition: 1ms kernel rebuild, instant behavioral shift
```

**Musical deployment:**
- Section boundaries (verse/chorus) — R shift marks structural change
- Key modulation — new "world" has different physics
- Use sparingly — R changes are the most dramatically visible transitions
- Never more than once per 30 seconds for musical coherence

---

### T-08: LANDSCAPE ATTACK
**Spatial physics change. The terrain shifts under the organisms.**

**Physics:**
Landscape determines the per-pixel sigma field. When landscape changes, cells
in previously low-sigma regions (islands, center in radial) suddenly find
themselves in high-sigma territory and vice versa. Organisms that were stable
in one landscape can dissolve or explode in another — they were tuned to their
terrain. A snap landscape change is a physical discontinuity: the growth function
suddenly applies differently at every pixel simultaneously. Organisms at island
centers in islands mode suddenly experience high sigma when switching to waves
mode — they may dissolve if that sigma exceeds their stability threshold. Organisms
at field edges in radial mode suddenly experience low sigma when switching to
uniform — they may crystallize.

**Parameter trajectory:**
```
LANDSCAPE SNAP:
  landscape: "uniform" | "radial" | "waves" | "islands"
  snap: true (landscape changes are always instantaneous)

COMBINE WITH SIGMA CHANGE for compound effect:
  On same frame: landscape → "islands", sigma → 0.018
  Islands have low sigma at anchors — organisms pool there
  Slightly wide sigma globally — movement between islands remains possible
```

**Musical deployment:**
- Section changes — new landscape = new world for the section
- Modulation — harmonic space changes, physical space changes
- Structural contrast — verse=uniform (free field), chorus=radial (centered energy)

---

## Compound Techniques

Compound techniques combine multiple primaries in specific sequences.
These are the techniques most likely to produce phenomena that feel like
specific emotional or conceptual experiences.

---

### C-01: BIG BANG
**Supernova Slam + Nucleation Cascade in sequence.**
```
t+0.000s: T-01 starvation snap (mu=0.45, dt=0.60)
t+0.067s: Monitor mass — fire re-expansion when mass < 0.015
t+0.067s: T-01 re-expansion (mu=0.07, dt=0.55, sigma=0.025)
t+3.000s: Field filled with expanding structure + boundary organisms
t+4.000s: T-02 shallow gradient (mu=0.18) — boundary organisms begin to erode
t+6.000s: T-03 nucleation cascade from survivors
Musical context: The full arc of creation — annihilation, expansion, structure, selection, new life.
Deploy at: The climactic moment of a song that has built for 3+ minutes.
```

---

### C-02: BREATH OF GOD
**Sigma Flood + Sigma Drought alternating.**
```
Period: one per 2–4 bars
t+0.000s: sigma → 0.045 (flood, snap)
t+1.000s: sigma → 0.007 (drought, snap)
t+1.500s: sigma → 0.040 (flood, snap)
t+2.500s: sigma → 0.008 (drought, snap)
...
Musical context: Organisms expand then contract in rhythm with the music.
Like breathing, like a heartbeat, like a universe expanding and contracting.
Deploy at: Hypnotic sustained sections, meditative passages, long sustained chords.
```

---

### C-03: LAST LIGHT
**Deep Gradient held until single survivor, then crystallize, then hold.**
```
t+0.000s: T-02 deep gradient (mu=0.32, dt=0.10, sigma=0.009) — slow erosion
t+8.000s: Field has 1–2 surviving organisms
t+8.000s: T-05 sigma drought (sigma=0.005) — surviving organisms become perfect
t+12.000s: Hold — single crystallized organism in empty field
Musical context: The lone note. The silence after a song ends but before you exhale.
Deploy at: Outros, the final chord, the moment a piece resolves completely.
```

---

### C-04: STORM SYSTEM
**Multiple DT Pulses with landscape changes.**
```
Every 0.5 beats: dt snap between 0.08 and 0.45
Every 4 bars: landscape snap (rotate: uniform → radial → waves → islands)
sigma: 0.018 continuously (wide enough for organisms to survive landscape changes)
Musical context: Chaos with rhythm. The field doesn't die — it thrashes.
Deploy at: High-energy sections, complex rhythmic passages, multiple simultaneous elements.
```

---

## Training Data Requirements

Every technique above must appear in Phase 6A discovery outputs with:

1. **At least 50 parameter trajectory variations** per named technique
2. **VLM captions** describing the visual phenomenon, not the parameters
3. **Mass trajectory** (how mass changes over time during the technique)
4. **DINOv2 + CLIP scores** for each captured frame
5. **Musical context labels** (which musical moments this technique was deployed at)
6. **Emotional quality ratings** from VLM: {wonder, violence, tenderness, dread,
   ecstasy, longing, dissolution, emergence, tension, resolution}

The training objective for Orpheus is not to reproduce these techniques exactly
but to understand their emotional vocabulary well enough to invent new ones.
Gemma should be able to read "the brass section enters like a door being kicked
open" and find a parameter trajectory that produces that quality — which may be
a variant of T-01 or something the discovery pipeline never enumerated.

The techniques are not the vocabulary. The phenomena are the vocabulary.
The techniques are examples of how to produce phenomena.
Orpheus must learn to reason about phenomena, not techniques.

---

## Parameter Bounds for Technique Register

These bounds apply ONLY when `"snap": true` on a keyframe.
Smooth keyframes must remain within Ghost operating range.

| Parameter | Smooth Range | Technique Range | Notes |
|-----------|-------------|-----------------|-------|
| sigma | [0.009, 0.024] | [0.003, 0.120] | Extreme sigma requires snap |
| mu | [0.090, 0.140] | [0.040, 0.500] | Above 0.14 = starvation territory |
| dt | [0.055, 0.110] | [0.020, 0.800] | Above 0.15 = visible integration roughness |
| R | [13, 18] | [13, 18] | R range unchanged — kernel rebuild is expensive |
| bloomStr | [0.15, 1.80] | [0.15, 1.80] | Already at full range |
| trailDecay | [0.91, 0.99] | [0.85, 0.99] | Lower = trails vanish faster |
| seasonAmp | [0.00, 0.45] | [0.00, 0.45] | Already at full range |

The homeostasis controller is suspended during any keyframe with `"snap": true`
and for `homeostasis_suspend_duration` seconds after. Default suspension: 5s.
This prevents the controller from fighting the technique.
