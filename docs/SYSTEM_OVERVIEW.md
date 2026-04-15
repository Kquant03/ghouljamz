# GhoulJamz — System Overview v3.0
**Orpheus · Ghost Species · Audio-Reactive Lenia · Technique Vocabulary · Teármann 2026**

---

## What This Is

GhoulJamz is an audio-visual live performance system where Ghost organisms —
a specific Lenia cellular automaton species — respond to music by changing their
physics. The music becomes the physics of the dream.

**Orpheus** (Gemma 4 E4B, fine-tuned) acts as choreographer, translating music
into continuous Lenia parameter trajectories. It operates in two modes:

**Smooth mode**: Parameters change gradually within the Ghost operating range.
Springs buffer transitions. Organisms breathe, cohere, and dissolve at
human-perceivable timescales. For verses, bridges, sustained sections.

**Technique mode**: Parameters snap instantaneously across phase boundaries,
including far outside the Ghost operating range. Specific physical phenomena
emerge — supernova events, nucleation cascades, interference ring oscillations,
starvation selection effects. For drops, climaxes, ruptures. Deployed with
inhuman precision, timed to within one render frame of a musical transient.

**This is not a music visualizer.** The Ghost species is a physically grounded
organism living at the edge of chaos. Orpheus understands music as *meaning*,
not just signal. A drop at 127 BPM doesn't just trigger a parameter spike —
it triggers a precisely calculated starvation event that reduces the field to a
single surviving seed, which re-expands with interior oscillation locked to
127 BPM. The wavefront arrives on the downbeat. The aftermath is the music.

---

## Why This Outperforms Stable Diffusion for Audio Visualization

Stable Diffusion and similar diffusion models generate frames independently.
There is no physics connecting frame N to frame N+1. Temporal coherence is
achieved by interpolation between generated images — not by physical evolution.
The aesthetic vocabulary is photographic, because that's what the training data
was. You are watching a slideshow blurred into motion.

GhoulJamz's moat is not aesthetics. It is **physics**.

Every frame mathematically evolves from the last. The shock wave structure after
a supernova slam is not rendered — it emerged from the starvation dynamics. The
interference rings at nucleation cascade boundaries are not composited — they
are the actual potential field geometry where two expanding wavefronts met. The
simulation has causal memory. You cannot fake that with a diffusion model.

Beyond physics, GhoulJamz operates in an aesthetic vocabulary that does not
exist in the training data of any diffusion model. The lantern palette, the
designed transience, the violet-gold color space, the population dynamics of
16 organisms on a toroidal field — none of this has ever been a training image.
It cannot be imitated because it was never learned.

---

## Competitive Position (April 2026)

| System | Real-time | Semantic | Infinite | Physics | Techniques | Causal Memory |
|--------|-----------|----------|----------|---------|------------|---------------|
| Neural Frames (SD) | ❌ offline | ❌ | ❌ | ❌ | ❌ | ❌ |
| StreamDiffusion | ~10fps | ❌ | ❌ | ❌ | ❌ | ❌ |
| MilkDrop 3 / projectM | ✅ | ❌ presets | ✅ | ❌ | ❌ | ❌ |
| Synesthesia | ✅ | ❌ presets | ✅ | ❌ | ❌ | ❌ |
| Anyma Sphere visuals | ❌ pre-render | ❌ | ❌ | ❌ | ❌ | ❌ |
| **GhoulJamz** | **✅ 60fps** | **✅ LLM** | **✅** | **✅ CA** | **✅ snap** | **✅** |

---

## Training Architecture: Why It Outperforms

The training arc has three phases of increasing sophistication:

**Phase 6A — Discovery**: Systematic exploration of the full parameter space
including technique-register extremes. 50,000+ parameter trajectories are
sampled, characterized, captioned by VLM, and clustered into a named phenomenon
vocabulary. This vocabulary is what makes Gemma's understanding of the instrument
more than superficial. It learns what the simulation *can do*, not just what it
*normally does*.

**Phase 6B/7 — Domain knowledge via SFT**: Training on examples pairing song
features with choreographies that deploy both smooth transitions and technique
events. Gemma learns the vocabulary, the bounds, the timing conventions.

**Phase 8/9 — Musical intelligence via REINFORCE++**: The audiovisual
correspondence reward model evaluates not just "does this look beautiful" but
"does this visual phenomenon match this musical moment in the way that a deeply
felt performance would." Through RL, Gemma learns to deploy specific phenomena at
specific moments with precision that no human operator can achieve in real time.

A human playing GhoulJamz discovers that extreme parameter slams produce
beautiful effects. Gemma learns to deploy those effects so the shock wave arrives
on the downbeat and the interior oscillation frequency matches the track tempo.
Not close. Exact. Inhuman precision in the service of human experience.

---

## Data Flow (Full Pipeline)

```
Song file → POST /analyze (~20s on RTX 3090)
  ├── Demucs: 4-stem separation (vocals for alignment)
  ├── WhisperX: word-level lyric timestamps
  ├── Allin1: verse/chorus/bridge structure + beats + BPM
  ├── Beat This!: beat validation/override for complex meter
  ├── librosa: spectral feature timeline at 4Hz
  └── MERT-v1-330M: semantic embeddings at 1Hz [via .venv-mert subprocess]
  ↓
  Transient detection: identify drop/climax moments for technique deployment
  ↓
  Gemma 4 E4B (Orpheus) → structured JSON with snap + smooth keyframes
    [Technique vocabulary in system prompt from Phase 6A discovery]
    [XGrammar-2 FSM enforces separate bounds for snap vs smooth keyframes]
  ↓
  CMA-ES: refines smooth keyframes only (snap keyframes exact as specified)
  → choreography.json

During playback (60fps WebGL2):
  Smooth keyframes → Catmull-Rom interpolation → spring targets → smoothed params
  Snap keyframes → direct GPU write (springs bypassed, homeostasis suspended 5s)
  Beat sync: PLL 300ms anticipatory triggering
  Audio modulation: additive on smooth params only (±20% max)
  Homeostasis: mass monitoring, corrections suspended during technique events
  → GPU uniforms → render (sim + display + bloom + composite)
```

---

## Tech Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| Simulation | WebGL2 → WebGPU (v1.5) | Real-time GPU cellular automaton |
| Physics | Standard Lenia + landscape sigma fields | Per-pixel survival variation |
| Technique register | Direct param snap, springs bypassed | Frame-accurate technique timing |
| Frontend | React 19 + Vite 6 | Minimal deps, fast HMR |
| Audio (frontend) | Web Audio API AnalyserNode | Zero-latency FFT at 60fps |
| Beat sync | PLL + BeatNet+ | 300ms anticipatory triggering |
| Audio (backend) | librosa + Allin1 + WhisperX + MERT | SOTA per domain |
| LLM | Gemma 4 E4B (Apache 2.0) | 128K ctx, vision, fits on 3090 |
| LLM serving | SGLang 0.5.x + XGrammar-2 | <40μs/token structured JSON |
| Discovery | NumPy Lenia + CMA-ES + HDBSCAN | 50K+ phenomenon trajectories |
| SFT | QLoRA via unsloth | Domain knowledge acquisition |
| Reward | DINOv2 + correspondence head | Mode-aware audiovisual alignment |
| RL | REINFORCE++ (OpenRLHF) | Musical intelligence via reward |
| Communication | MessagePack WebSocket | Binary, 10Hz param frames |

---

## Critical Constraints

- RTX 3090 (24GB VRAM) is the target hardware
- Ghost smooth sigma: [0.009, 0.024]. Outside = technique mode only.
- Ghost smooth mu: [0.09, 0.14]. Above 0.14 = starvation. Snap required.
- Ghost smooth dt: [0.055, 0.110]. Above 0.15 = visible roughness. Snap.
- Technique bounds: mu [0.04, 0.50], sigma [0.003, 0.12], dt [0.02, 0.80]
- Technique bounds are ONLY accessible via snap keyframes (schema-enforced)
- Homeostasis controller suspended 5s after any snap keyframe
- R changes: kernel rebuild required. Max once per 60s. Always snap.
- Gemma 4 audio encoder: speech only. Music features via external tools + text.
- REINFORCE++ global normalization: batch ≥ 1024 samples minimum.
- AV latency target: <20ms post-compensation (imperceptible)

---

## Repository Map

```
ghouljamz/
├── docs/
│   ├── SYSTEM_OVERVIEW.md        ← this file
│   ├── GHOST_SPECIES.md          ← physics, dual-range bounds, homeostasis
│   ├── TECHNIQUE_VOCABULARY.md   ← the instrument manual ← NEW
│   ├── FLOW_LENIA.md             ← multi-species ecosystem
│   ├── ASAL_ARCHIVE.md           ← MAP-Elites species discovery
│   ├── AUDIO_PIPELINE.md         ← audio analysis + technique deployment signals
│   ├── BEAT_SYNC.md              ← PLL + technique anticipation timing
│   ├── ORPHEUS_MODEL.md          ← Gemma 4 E4B, updated schema, system prompt
│   ├── AESTHETIC_SCORING.md      ← mode-aware reward model
│   ├── TRAINING_PIPELINE.md      ← Phase 6A/6B/7/8/9 pipeline
│   ├── FRONTEND_ARCH.md          ← React/Vite, snap infrastructure
│   ├── BACKEND_ARCH.md           ← FastAPI, WebSocket, SGLang
│   ├── WEBGPU_UPGRADE.md         ← Stockham FFT compute shaders
│   ├── LATENCY_COMPENSATION.md   ← AV latency budget
│   └── BUILD_ORDER.md            ← Phase-by-phase milestones
├── ghouljamz-app/
│   └── src/
│       ├── simulations/Lenia.jsx        ← WebGL2, landscape, snapParams
│       ├── hooks/useAudioAnalyser.js    ← Web Audio FFT
│       ├── hooks/useChoreography.js     ← Catmull-Rom + snap routing
│       ├── hooks/useBeatSync.js         ← PLL + anticipation
│       ├── components/PerformanceUI.jsx ← Phase 2 complete
│       └── utils/parameterSpace.js      ← dual-range bounds ← NEEDS UPDATE
├── ghouljamz-server/
│   ├── audio_pipeline.py         ← WhisperX + Allin1 + librosa + MERT
│   ├── orpheus_client.py         ← prompt builder with technique vocabulary
│   ├── choreography.py           ← schema with snap/technique fields
│   ├── aesthetic_scorer.py       ← mode-aware reward
│   ├── homeostasis.py            ← technique-aware suspension
│   └── routes/
├── discovery/                    ← NEW: Phase 6A discovery pipeline
│   ├── run_discovery.py          ← parameter sweep
│   ├── characterize.py           ← phenomenon characterization
│   ├── caption.py                ← VLM captioning
│   ├── cluster.py                ← HDBSCAN vocabulary construction
│   └── vocabulary_output.py      ← generates TECHNIQUE_VOCABULARY.md
├── training/
│   ├── train_sft.py              ← Phase 7
│   ├── train_reinforce.py        ← Phase 9
│   ├── rewards/                  ← mode-aware reward functions
│   └── data/
└── archive/
    ├── discovery_corpus.pkl      ← 50K+ discovery trajectories ← NEW
    ├── lenia_archive_main.npz    ← MAP-Elites species
    └── scorer_calibration_*.json ← separate calibration per mode
```
