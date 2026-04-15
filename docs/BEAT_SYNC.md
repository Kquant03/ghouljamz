# Beat Synchronization — PLL Architecture and Technique Anticipation Timing
**300ms beat anticipation · Technique pre-computation · Phase-locked oscillation**

---

## The Core Problem

Standard reactive AV sync fires effects AFTER detection. Total pipeline latency:
BeatNet+ (~25ms) + GPU render (~12ms) + display (~16ms) = ~53ms late.
53ms is clearly perceptible. PLL fixes this by predicting beats 300ms ahead.

**New requirement (technique mode):** Snap events must land on specific musical
frames. A supernova slam where the re-expansion hits the downbeat requires
pre-computing the starvation anticipation window and triggering the starvation
snap at the right time, not just detecting the beat and reacting.

---

## Phase-Locked Loop Design

```
Beat Input → Phase Detector → PI Loop Filter → DCO → phase output
                  ↑_______________________________________________↑
                          (phase error feedback)

Phase Detector: error = measured_phase - predicted_phase (wrapped to [-π, π])
Loop Filter:    correction = Kp·error + Ki·∫error·dt     (Kp=0.3, Ki=0.02)
DCO:            ω += correction  (clamp to [40, 400] BPM)
                φ = (φ + ω·dt) mod 2π
```

Lock condition: ≥8 beats received AND frequency error < ±10%.
After lock: predict next beat with <10ms error.
Anticipation: fire beat trigger at `t_next_beat - 300ms`.

---

## Technique Anticipation Timing (NEW)

Technique snaps have two types of anticipation requirements:

### Type 1: Starvation Anticipation (T-01 Supernova)

The starvation snap must fire BEFORE the target moment so the field reaches
near-depletion exactly at the target. The anticipation window is computed from
current mass and the starvation rate:

```javascript
function computeStarvationAnticipation(currentMass, dtStarvation, fps = 60) {
  // At extreme mu (0.30-0.50), G ≈ -1 everywhere
  // Each frame: mass -= dt × coverage_factor (coverage_factor ≈ 0.5-0.8)
  // Approximate: frames_to_depletion = currentMass / (dtStarvation × 0.6)
  const coverageFactor = 0.6;
  const framesNeeded = currentMass / (dtStarvation * coverageFactor);
  const secondsNeeded = framesNeeded / fps;
  return secondsNeeded + (2 / fps); // 2 frame safety margin
}

// Example at currentMass=0.15, dt=0.50:
// frames = 0.15 / (0.50 × 0.6) = 0.50 frames → fire 2 frames early = 33ms before drop
// Example at currentMass=0.15, dt=0.10:
// frames = 0.15 / (0.10 × 0.6) = 2.5 frames → fire 2.5+2 = 75ms before drop
```

### Type 2: Re-expansion Anticipation (T-01 Supernova, T-03 Nucleation)

Re-expansion fires when mass drops below threshold, not at a fixed time.
The beat sync system monitors mass in real time and fires when:
`current_mass < reexpansion_threshold` (default 0.02)

```javascript
// In useBeatSync.js — real-time mass monitoring for technique events
function checkTechniqueReexpansion(mass, targetBeat, reexpansionThreshold = 0.02) {
  if (mass < reexpansionThreshold && techniqueState === 'starvation_active') {
    // Mass depleted — fire re-expansion now
    // The re-expansion snap should arrive approximately targetBeat frames later
    // based on GPU pipeline latency compensation
    fireTechniqueSnap('reexpansion');
    techniqueState = 'reexpansion_active';
  }
}
```

---

## Phase-Locked Seasonal Oscillation

Map PLL bar phase [0,1) to Lenia breathing:
```
seasonSpeed = 1.0 / bar_duration_seconds  → one oscillation per bar
```

Beat-scale sigma modulation (smooth mode):
- Beat 0 (downbeat): σ −0.002 → momentary coherence
- Beat 1: σ +0.001 → slight expansion
- Beat 2: σ +0.002 → wider reach
- Beat 3: σ −0.001 → return

**Technique mode override**: Beat modulation is SUSPENDED during snap events
and for `technique_suspend_duration` frames after. The technique's own dynamics
are more important than the beat-sync sigma pulse.

---

## DT Oscillation Tuning Formula

During re-expansion (T-01 Supernova), the interior oscillation frequency
is determined by dt. Tune dt to lock oscillation to musical tempo:

```javascript
function computeReexpansionDt(bpm, fps = 60, harmonicFactor = 1) {
  // Interior oscillation: f_Hz ≈ dt × fps / 2
  // Target: f_Hz = BPM/60 × harmonicFactor
  // dt = (BPM/60 × harmonicFactor × 2) / fps
  const target_hz = (bpm / 60) * harmonicFactor;
  const dt = (target_hz * 2) / fps;
  return Math.max(0.07, Math.min(0.80, dt));
}

// Example at 127 BPM:
// harmonicFactor=1: dt = (127/60 × 1 × 2) / 60 = 0.071 (subtle, sub-normal)
// harmonicFactor=2: dt = (127/60 × 2 × 2) / 60 = 0.141 (normal, clean)
// harmonicFactor=4: dt = (127/60 × 4 × 2) / 60 = 0.283 (high, visible roughness)
// harmonicFactor=8: dt = (127/60 × 8 × 2) / 60 = 0.566 (extreme, interior beats hard)
```

---

## Fallback Modes

| Condition | Fallback |
|-----------|---------|
| PLL unlocked (<8 beats) | Reactive only |
| BeatNet confidence < 0.35 | RMS envelope peaks |
| Rubato classical | Section-only transitions |
| Ambient/drone | Fixed 60 BPM seasonal |
| Technique active | Beat sync suspended for snap params |

---

## Effect Application Order (every frame)

1. Orpheus choreography base (interpolated via Catmull-Rom)
2. Check if current keyframe is snap → if yes, bypass steps 3-6 for snapped params
3. Homeostasis correction (±0.002) [suspended during technique events]
4. Audio tier modulation (±0.003 sigma max, additive)
5. Beat sync sigma micro-effects (±0.001)
6. Spring smoothing (tau per parameter)
7. Snap params: direct write to GPU (no spring, no homeostasis)
8. Hard clamp to bounds (smooth or technique range per keyframe mode)
9. GPU uniforms upload

---

## useBeatSync.js API

```javascript
const { onBeatDetected, tick, getState, notifyTechniqueSnap } = useBeatSync({
  onBeatAnticipation: ({ msToLand, beatPhase, barPhase, isDownbeat }) => {
    // Fires 300ms before beat — visual lands ON the beat
    if (isDownbeat && !techniqueActive) triggerLandscapeChange();
    if (!techniqueActive) applyBeatSigmaPulse(-0.001);
  },
  onDownbeat: ({ bpm, confidence }) => {
    updateTempoDisplay(bpm);
    // Check if any technique snap should fire at this downbeat
    checkPendingTechniqueSnaps(bpm, confidence);
  },
  onMassUpdate: (mass) => {
    // Real-time mass monitoring for re-expansion trigger
    checkTechniqueReexpansion(mass);
  },
});

// Call when a snap keyframe fires — suspends beat modulation
notifyTechniqueSnap();

// In animation loop:
tick(audioElement.currentTime);
onBeatDetected(detectedTimestamp, confidence);
```
