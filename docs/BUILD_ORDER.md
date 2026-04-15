# Build Order & Milestones
**Updated to reflect technique vocabulary trajectory and expanded parameter space.**

---

## Phase 0: Infrastructure (Days 1-2) ✅ COMPLETE
- [x] Clone repo, install Python deps (uv venv, two-venv MERT isolation)
- [x] Ghost simulation visible in browser (WebGL2) — Lenia.jsx v2, lantern palette, bloom
- [x] landscape parameter implemented in SIM_FRAG (per-pixel sigma)
- [x] Dream events snap directly (bypass springs)
- [x] Spring system wired (Phase 2 complete)
- [x] Choreography JSON loader in PerformanceUI
- [x] Intent overlay
- [ ] SGLang server running with base Gemma 4 E4B — not yet started
- [ ] Audio analysis pipeline smoke-test (2-3 songs) — not yet started

**Gate**: Ghost simulation shows 16 organisms morphing at 60fps ✅
**Gate**: Violent test JSON shows landscape effects and snap events ← VERIFY

### What exists and is verified working (frontend):
- `ghouljamz-app/src/simulations/Lenia.jsx` — WebGL2, landscape, snap support
- `ghouljamz-app/src/components/PerformanceUI.jsx` — Phase 2, springs, choreography loader
- `ghouljamz-app/src/hooks/useAudioAnalyser.js` — Web Audio FFT, AudioContext resume fix
- `ghouljamz-app/src/hooks/useChoreography.js` — Catmull-Rom interpolation
- `ghouljamz-app/src/hooks/useBeatSync.js` — PLL beat prediction
- `ghouljamz-app/src/hooks/useWebSocket.js` — MessagePack WS
- `ghouljamz-app/src/utils/interpolation.js` — springs complete
- `ghouljamz-app/src/utils/parameterSpace.js` — NEEDS UPDATE for expanded bounds

### What needs immediate updating (parameter bounds):
- `ghouljamz-app/src/utils/parameterSpace.js` — expand BOUNDS object for technique register
- `ghouljamz-server/config.py` — mirror expanded bounds
- The keyframe schema in `ghouljamz-server/choreography.py` — add snap/technique fields

---

## Phase 0.5: Parameter Space Expansion (Days 3-4) ← DO THIS NOW
- [ ] Update `parameterSpace.js` BOUNDS for technique register
- [ ] Update `config.py` with parallel SMOOTH_BOUNDS and TECHNIQUE_BOUNDS  
- [ ] Update `choreography.py` keyframe schema with snap/technique/technique_note
- [ ] Update `Lenia.jsx` leniaControlRef with full snapAll method
- [ ] Update test choreography JSON with proper snap keyframes
- [ ] Verify violent test choreography produces expected effects

**Gate**: Supernova slam test JSON produces visible wavefront expansion and
interior oscillation. Starvation and re-expansion events are visually distinct.

---

## Phase 1: Audio-Reactive Without LLM (Days 3-5) ✅ COMPLETE
- [x] Wire useAudioAnalyser into Lenia animation loop
- [x] Audio element + file loader in PerformanceUI
- [x] Direct audio→parameter mapping
- [x] Spring system buffers all smooth transitions

**Gate**: Ghost organisms visibly react to music tempo and energy ✅

---

## Phase 2: Spring System + Choreography (Days 5-6) ✅ COMPLETE
- [x] Spring system wired (createParamSprings, stepSprings)
- [x] Catmull-Rom choreography playback (useChoreography)
- [x] Dream events snap correctly (bypass springs)
- [x] Choreography JSON file loader
- [x] Intent overlay display

**Gate**: Parameter changes feel organic; snap events land frame-accurate ← VERIFY

---

## Phase 3: Backend Pipeline (Days 7-12)
- [ ] FastAPI server running
- [ ] routes/analyze.py — POST /analyze endpoint body
- [ ] routes/archive.py — GET /archive/{genre} endpoint body  
- [ ] routes/health.py — GET /health endpoint body
- [ ] audio_pipeline.py smoke-test on 2-3 songs
- [ ] orpheus_client.py — updated prompt builder with technique vocabulary
- [ ] End-to-end: upload → choreography JSON with snap keyframes

**Blocker**: Gemma 4 E4B not downloaded. SGLang not running.
**Blocker**: SGLang launch command updated (--attention-backend triton, --reasoning-parser gemma4)

**Gate**: Valid JSON choreography with ≥ 2 snap keyframes for any drop-containing song

---

## Phase 4: Choreography Playback (Days 12-15)
- [ ] PerformanceUI.jsx — full implementation (song loader, controls, WebSocket)
- [ ] WebSocket connection active
- [ ] useChoreography.js wired to backend choreography
- [ ] Audio modulation layered on choreography
- [ ] Technique snap keyframes bypassing springs correctly end-to-end

**Gate**: Song plays, params follow choreography, technique events fire on frame

---

## Phase 5: Particle Dream Layer (Days 15-18)
- [ ] PARTICLE_FRAG shader in Lenia.jsx
- [ ] Particle FBO + ping-pong
- [ ] Particle compositing pass (between bloom and composite)

**Gate**: Iridescent particles drift through Ghost field with long trails

---

## Phase 6A: Phenomenon Discovery Pipeline (Days 18-35) ← NEW CRITICAL PHASE
**This phase produces the technique vocabulary that the entire training arc depends on.**

- [ ] discovery/run_discovery.py — systematic parameter sweep (50K+ trajectories)
  - Starvation space: mu ∈ [0.14, 0.50] × dt ∈ [0.10, 0.80] × duration ∈ [2,40] frames
  - Re-expansion space: mu ∈ [0.04, 0.12] × dt ∈ [0.07, 0.70] × sigma ∈ [0.009, 0.050]
  - Sigma extremes: sigma ∈ [0.003, 0.120] with hold durations
  - Landscape transitions: all 16 pairwise combinations
  - Compound techniques: T-01+T-03, T-02+T-03, T-04+T-05
- [ ] discovery/characterize.py — spatial complexity, mass trajectory, oscillation detection
- [ ] discovery/caption.py — GPT-4o VLM captioning (phenomenon, emotion, metaphor)
- [ ] discovery/cluster.py — HDBSCAN on DINOv2 embeddings → named technique vocabulary
- [ ] discovery/vocabulary_output.py — generates TECHNIQUE_VOCABULARY.md from clusters
- [ ] Adaptive sampler — resample high-complexity regions 3× denser
- [ ] NumPy Lenia (128×128) for discovery speed — mirrors WebGL2 physics exactly

**Gate criteria:**
- [ ] Vocabulary contains ≥ 30 named techniques with ≥ 50 member trajectories each
- [ ] ≥ 8 techniques use technique-register parameters (extreme mu/sigma/dt)
- [ ] VLM caption agreement > 0.65 (same phenomenon, two independent captions)
- [ ] TECHNIQUE_VOCABULARY.md generated and human-reviewed
- [ ] Discovery corpus saved to `archive/discovery_corpus.pkl` (50K+ entries)

---

## Phase 6B: Dataset Generation (Days 35-50)
**Uses technique vocabulary from 6A. Teacher LLM writes choreographies that include snap keyframes.**

- [ ] 5,000+ song examples from FMA + MTG-Jamendo (CC-licensed)
- [ ] Teacher LLM (GPT-4o or similar) generates choreography with technique vocabulary in context
- [ ] CMA-ES refinement of smooth keyframes only (snap keyframes not refined)
- [ ] Quality filter: reward score > 0.55 per example
- [ ] Human validation of 2,000+ examples
- [ ] Distribution check: ≥ 60% of examples contain at least one snap keyframe

**Gate**: 5,000+ validated examples with technique_count ≥ 3 in drop-containing songs

---

## Phase 7: Fine-Tuning Phase 1 — QLoRA SFT (Days 50-52)
- [ ] train_sft.py with unsloth QLoRA on Gemma 4 E4B
- [ ] Full technique vocabulary in system prompt
- [ ] Target: eval loss < 1.1, JSON validity > 95%, snap at drops > 70%

---

## Phase 8: Audiovisual Correspondence Reward Model (Days 52-58)
- [ ] DINOv2 aesthetic head — 2000+ pairwise preferences
  - CRITICAL: Training data must include technique-register frames
  - Separate labeling rubric for smooth vs technique frames
- [ ] Audiovisual correspondence head — contrastive learning
  - Positive pairs: phenomenon type at intended musical moment
  - Negative pairs (hard): phenomenon at wrong musical moment
- [ ] Spatial complexity metrics (no mass score penalty during technique events)
- [ ] Technique timing score (transient alignment evaluation)
- [ ] Mode-aware composite reward validated on held-out test set
- [ ] Calibration: separate z-score normalization for smooth vs technique frames

**Gate**: Reward model gives higher scores to good technique deployments than
to songs with no techniques despite similar smooth-section aesthetics

---

## Phase 9: REINFORCE++ (Days 58-65)
- [ ] train_reinforce.py — REINFORCE++ (not GRPO) with global normalization
- [ ] Reward functions:
  - JSON + schema compliance (binary)
  - Technique bound compliance (snap vs non-snap)
  - Technique timing quality (transient alignment)
  - Audiovisual correspondence
  - Smooth region aesthetic quality
  - Temporal coherence (smooth regions only — not snap)
- [ ] Batch size ≥ 1024 for global normalization
- [ ] A/B vs SFT baseline on held-out songs

**Expected gains over SFT:**
- Technique timing precision: random → within 2 frames of transients
- Audiovisual correspondence: +20-35% relative improvement
- Technique creativity: new compound techniques not in training data

---

## Phase 10: Integration & Demo (Days 65-80)
- [ ] 20+ songs, all genres tested
- [ ] Manual override system in PerformanceUI (30s hold per param)
- [ ] 60fps sustained, <50ms AV latency
- [ ] Supernova slam visually verified: wavefront expansion, interior oscillation
- [ ] Technique vocabulary coverage: all 8 named primaries demonstrated in at least 2 songs
- [ ] Demo video recorded — show the technique range explicitly

---

## Phase 11: WebGPU Migration (v1.5)
- [ ] Feature detection + WebGL2 fallback
- [ ] WGSL compute shaders (Stockham FFT)
- [ ] 512×512 4-channel ecosystem at 60fps
- [ ] Flow-Lenia multi-species dynamics
- [ ] DV (4D organism) live layer

---

## The Competitive Claim (verify at Phase 10)

GhoulJamz outperforms Stable Diffusion for audio visualization because:

1. **Temporal coherence**: Every frame mathematically evolves from the last.
   SD generates frames independently. Our frames are causally connected.

2. **Physical authenticity**: Phenomena are not rendered — they emerge from
   cellular automaton physics. Wavefronts, interference rings, nucleation cascades
   are real mathematical events, not composited effects.

3. **Musical intelligence**: Orpheus deploys specific physical phenomena at
   specific musical moments with inhuman timing precision. SD has no concept of
   "a supernova slam should land on the downbeat with its oscillation frequency
   tuned to the track's BPM."

4. **Unbounded novelty**: The Lenia parameter space contains phenomena that no
   human has described or named. Phase 6A will discover some of them. Gemma,
   after training, may deploy others. SD can only recombine training data.

5. **Unique aesthetic vocabulary**: The lantern palette, designed transience,
   violet-gold color space, and organism population dynamics produce visuals
   that exist nowhere in the training data of any diffusion model. It cannot
   be imitated because it was never in any training set.

The demo must make this case visually. Record the supernova slam. Record the
nucleation cascade from survivors. Record the interior oscillation locked to BPM.
These are the shots that prove the claim.
