# Training Pipeline — SFT + REINFORCE++ + Technique Discovery
**Phase 6A: Discovery → Phase 6B: Dataset → Phase 7: SFT → Phase 8: Reward → Phase 9: RL**

---

## Overview and Philosophy

The training arc has two distinct goals that must not be conflated:

**Goal 1 — Domain knowledge**: Teach Gemma what Lenia parameters do, what the
technique vocabulary is, and how to produce valid choreography JSON.
Achieved by: Phase 6B dataset + Phase 7 SFT.

**Goal 2 — Musical intelligence**: Teach Gemma to deploy techniques at the right
musical moments with the right parameters to produce the right phenomena at the
right intensity. Achieved by: Phase 8 reward model + Phase 9 REINFORCE++.

The failure mode of previous approaches to music visualization is training goal 1
only. A model that knows parameter bounds and can produce valid JSON can still
produce boring choreography — technically correct, perceptually dead. Goal 2
requires a reward model that understands both visual phenomena and musical meaning,
and reinforcement learning that explicitly rewards their alignment.

The reward model evaluates **audiovisual correspondence** — not "does this look
beautiful" in isolation, but "does this visual phenomenon match this musical moment
in the way that a deeply felt performance would."

---

## Phase 6A: Phenomenon Discovery Pipeline

**Purpose**: Systematically explore the full Lenia parameter space — including
technique register extremes — to build the phenomenon vocabulary that becomes
the training data's semantic foundation.

**Duration**: 2–3 weeks. Must complete before Phase 6B begins.

### Discovery Architecture

```python
# discovery/run_discovery.py

DISCOVERY_SPACE = {
    # Starvation parameters (technique register)
    'mu_starvation':   np.linspace(0.14, 0.50, 12),
    'dt_starvation':   np.linspace(0.10, 0.80, 10),
    'frames_starvation': [2, 5, 8, 12, 20, 40],    # hold duration before snap back
    
    # Re-expansion parameters
    'mu_reexpansion':  np.linspace(0.04, 0.12, 10),
    'dt_reexpansion':  np.linspace(0.07, 0.70, 10),
    'sigma_reexpansion': np.linspace(0.009, 0.050, 8),
    
    # Sigma extremes
    'sigma_drought':   np.linspace(0.003, 0.009, 6),
    'sigma_flood':     np.linspace(0.024, 0.120, 10),
    'sigma_flood_duration_s': [0.5, 1.0, 2.0, 4.0],
    
    # Landscape transitions
    'landscape_sequence': [
        ['uniform', 'radial', 'uniform'],
        ['radial', 'waves', 'radial'],
        ['uniform', 'islands', 'uniform'],
        ['waves', 'islands', 'waves'],
    ],
    
    # Compound techniques
    'compound_enabled': True,
}

def run_technique_sweep():
    """
    Systematic parameter sweep with intelligent sampling.
    Uses Sobol sequence for space-filling coverage.
    Adaptive: high-reward regions get denser sampling.
    """
    sampler = SobolSampler(DISCOVERY_SPACE)
    results = []
    
    for params in sampler.generate(n=50_000):
        # Run simulation with this parameter trajectory
        trajectory = build_trajectory(params)
        frames = run_simulation(trajectory, steps=500)
        
        # Capture phenomenon characteristics
        phenomenon = characterize_phenomenon(frames, trajectory)
        
        # Adaptive refinement: resample near high-complexity regions
        if phenomenon['complexity_score'] > 0.7:
            sampler.refine_near(params, factor=3.0)
        
        results.append({'params': params, 'phenomenon': phenomenon})
    
    return results
```

### Phenomenon Characterization

For every sampled trajectory, capture the full behavioral signature:

```python
def characterize_phenomenon(frames, trajectory):
    """
    Extract quantitative and qualitative description of what happened.
    """
    # Quantitative
    mass_trajectory = [frame.mean() for frame in frames]
    edge_trajectory = [spatial_complexity(f)['edge_density'] for f in frames]
    entropy_trajectory = [spatial_complexity(f)['entropy'] for f in frames]
    
    # Key events detection
    starvation_depth = min(mass_trajectory)       # how empty did it get?
    starvation_frame = np.argmin(mass_trajectory)  # when?
    reexpansion_rate = max(np.diff(mass_trajectory[:starvation_frame+20]))
    peak_complexity = max(edge_trajectory)
    oscillation_detected = detect_oscillation(mass_trajectory)
    interference_rings = detect_rings(frames[starvation_frame+5:starvation_frame+30])
    
    # Visual embedding (for similarity search)
    dino_embeddings = [dinov2_embed(f) for f in frames[::10]]  # every 10 frames
    clip_embedding  = clip_embed(frames[starvation_frame + 15])  # peak frame
    
    # Technique classification
    technique_type = classify_technique(
        starvation_depth, reexpansion_rate, oscillation_detected
    )
    
    return {
        'mass_trajectory': mass_trajectory,
        'edge_trajectory': edge_trajectory,
        'starvation_depth': starvation_depth,
        'starvation_frame': starvation_frame,
        'reexpansion_rate': reexpansion_rate,
        'peak_complexity': peak_complexity,
        'oscillation_hz': oscillation_detected,
        'interference_rings': interference_rings,
        'technique_type': technique_type,
        'dino_embeddings': dino_embeddings,
        'clip_embedding': clip_embedding,
    }
```

### VLM Phenomenon Captioning

Every phenomenon gets two types of description:

```python
CAPTIONING_PROMPT = """
You are describing a mathematical animation — a cellular automaton called Lenia
that simulates artificial life. Watch the following sequence of frames (provided
as images) and describe what you see.

Do NOT describe it in technical terms. Describe it as you would describe a
natural phenomenon or an emotional experience.

Provide:

1. PHENOMENON (2-3 sentences): What physically happened? What emerged, died,
   expanded, contracted, or transformed?

2. EMOTIONAL QUALITY (choose all that apply, then rank top 3):
   wonder, violence, tenderness, dread, ecstasy, longing, dissolution,
   emergence, tension, resolution, intimacy, devastation, rebirth, stasis

3. MUSICAL MOMENT (what kind of musical moment would this fit?):
   drop, build, climax, resolution, breakdown, verse, chorus, bridge,
   outro, single-note, silence, glitch, sustain, acceleration, deceleration

4. METAPHOR (one sentence — what does this remind you of?):
   Be specific. "Like a galaxy" is too vague. "Like watching a star collapse
   into a neutron star and then explode into a nova" is specific.

5. INTENSITY (1-10): How visually intense is this event?

Output valid JSON only.
"""

def caption_phenomenon(frames, phenomenon_data):
    # Select 8 key frames spanning the event
    key_frames = select_key_frames(frames, n=8)
    
    response = gpt4o.complete(
        prompt=CAPTIONING_PROMPT,
        images=key_frames,
        response_format='json'
    )
    
    return {
        **phenomenon_data,
        'caption': response['phenomenon'],
        'emotional_qualities': response['emotional_quality'],
        'musical_moments': response['musical_moment'],
        'metaphor': response['metaphor'],
        'intensity': response['intensity'],
    }
```

### Phenomenon Vocabulary Construction

After 50,000+ sampled trajectories, cluster phenomena by DINOv2 similarity
to build the named vocabulary:

```python
def build_technique_vocabulary(all_phenomena):
    """
    Cluster 50K+ phenomena into ~50-100 named categories.
    Each category becomes a named technique.
    """
    # Cluster by visual similarity (DINOv2 embeddings)
    embeddings = np.array([p['clip_embedding'] for p in all_phenomena])
    clusters = HDBSCAN(min_cluster_size=50).fit(embeddings)
    
    vocabulary = {}
    for cluster_id in set(clusters.labels_):
        members = [p for p, l in zip(all_phenomena, clusters.labels_) if l == cluster_id]
        
        # Find exemplar (most central member)
        centroid = np.mean([m['clip_embedding'] for m in members], axis=0)
        exemplar = members[np.argmin([
            np.linalg.norm(m['clip_embedding'] - centroid) for m in members
        ])]
        
        # Get human-readable name from most common metaphor
        common_metaphor = Counter([m['metaphor'] for m in members]).most_common(1)[0][0]
        
        vocabulary[cluster_id] = {
            'name': generate_technique_name(common_metaphor),
            'exemplar_params': exemplar['params'],
            'exemplar_frames': exemplar['frames'],
            'emotional_qualities': aggregate_qualities(members),
            'musical_moments': aggregate_moments(members),
            'parameter_range': compute_param_ranges(members),
            'representative_caption': exemplar['caption'],
            'member_count': len(members),
        }
    
    return vocabulary
```

**Phase 6A gate**: Vocabulary contains ≥ 30 named techniques with ≥ 50 member
trajectories each. At least 8 techniques involve technique-register parameters
(extreme mu, sigma, or dt). VLM caption agreement > 0.65 (two captions of same
phenomenon should agree on emotional_qualities and musical_moments).

---

## Phase 6B: Dataset Generation

**Purpose**: Generate 5,000–10,000 training examples pairing song features with
choreography that includes both smooth transitions and technique deployments.

**Scale targets:**

| Metric | Target |
|--------|--------|
| Total examples | 5,000–10,000 |
| Genres | ≥ 8 (electronic, classical, rock, hip-hop, jazz, ambient, pop, world) |
| Technique deployments per song | 3–8 |
| Songs with technique examples | ≥ 60% |
| Human-validated | ≥ 2,000 |
| Quality threshold | Reward score > 0.55 |

### Sources (all CC-licensed)

```
Free Music Archive (FMA):     106,574 tracks, 917GB, diverse genres
MTG-Jamendo:                  55,000+ tracks, mood+genre tags
JamendoMaxCaps:               362,000 CC instrumental + AI captions
LP-MusicCaps:                 2.2M clips with GPT-3.5 captions
```

### Training Example Format

```json
{
  "id": "fma_023456_technique_demonstration",
  "source": "FMA",
  "genre": "electronic",
  "audio_features": {
    "title": "Track Name",
    "duration": 180.0,
    "tempo": 127.0,
    "sections": [
      {"label": "intro", "start": 0.0, "end": 32.0},
      {"label": "verse", "start": 32.0, "end": 64.0},
      {"label": "drop", "start": 64.0, "end": 96.0},
      {"label": "breakdown", "start": 96.0, "end": 128.0},
      {"label": "drop", "start": 128.0, "end": 160.0},
      {"label": "outro", "start": 160.0, "end": 180.0}
    ],
    "transients": [
      {"t": 64.0, "strength": 0.95, "type": "major_drop"},
      {"t": 128.0, "strength": 0.91, "type": "major_drop"}
    ],
    "audio_summary": [...]
  },
  "keyframes": [
    {
      "t": 0.0,
      "intent": "intro — organisms at minimum coherence, waiting",
      "sigma": 0.012, "mu": 0.10, "dt": 0.065, "R": 15,
      "bloomStr": 0.20, "trailDecay": 0.98, "seasonAmp": 0.05,
      "seasonSpeed": 0.08, "spf": 2, "palette": "lantern",
      "landscape": "uniform", "dreamEvent": null,
      "snap": false,
      "technique": null
    },
    {
      "t": 62.500,
      "intent": "supernova starvation — 1.5 seconds before the drop, starvation begins",
      "sigma": 0.015, "mu": 0.40, "dt": 0.50, "R": 15,
      "bloomStr": 1.80, "trailDecay": 0.91, "seasonAmp": 0.45,
      "seasonSpeed": 0.40, "spf": 8, "palette": "spectral",
      "landscape": "waves", "dreamEvent": null,
      "snap": true,
      "technique": "T-01_supernova_starvation",
      "technique_note": "mu=0.40+dt=0.50 gives 2.5 frame death window. Fire 1.5s before drop so seed is ready."
    },
    {
      "t": 63.983,
      "intent": "supernova re-expansion — mass monitor triggered at mass<0.015, 17ms before drop",
      "sigma": 0.025, "mu": 0.07, "dt": 0.42, "R": 15,
      "bloomStr": 1.80, "trailDecay": 0.91, "seasonAmp": 0.45,
      "seasonSpeed": 0.40, "spf": 8, "palette": "spectral",
      "landscape": "waves", "dreamEvent": null,
      "snap": true,
      "technique": "T-01_supernova_reexpansion",
      "technique_note": "dt=0.42 produces oscillation at f≈12.6Hz ≈ 127BPM/10. Interior pulses with sub-harmonic of track."
    },
    {
      "t": 96.0,
      "intent": "breakdown — starvation gradient, organisms shrink to reveal their cores",
      "sigma": 0.009, "mu": 0.22, "dt": 0.08, "R": 15,
      "bloomStr": 0.35, "trailDecay": 0.97, "seasonAmp": 0.08,
      "seasonSpeed": 0.10, "spf": 3, "palette": "lantern",
      "landscape": "islands", "dreamEvent": null,
      "snap": true,
      "technique": "T-02_starvation_gradient_shallow",
      "technique_note": "mu=0.22 erodes edges over ~8s, reveals cores. Organisms drift to islands."
    }
  ],
  "technique_count": 3,
  "cmaes_scores": [0.0, 0.0, 0.0, 0.82, 0.87, 0.79, 0.0]
}
```

### CMA-ES Keyframe Refinement

Runs after teacher LLM generation. Refines non-snap keyframes only.
Snap keyframes are not refined — their parameters are exact technique specifications.

```python
def refine_keyframes(keyframes, audio_features):
    refined = []
    for kf in keyframes:
        if kf.get('snap', False):
            # Snap keyframes: validate bounds only, no refinement
            validate_technique_bounds(kf)
            refined.append(kf)
        else:
            # Smooth keyframes: CMA-ES search within ±15% of teacher suggestion
            refined.append(cmaes_refine(kf, audio_features))
    return refined
```

---

## Phase 7: QLoRA SFT

**Purpose**: Domain knowledge acquisition. After SFT, Gemma should produce valid
choreography JSON reliably and understand the technique vocabulary.

```python
from unsloth import FastLanguageModel

model, tokenizer = FastLanguageModel.from_pretrained(
    model_name="google/gemma-4-E4B-it",
    max_seq_length=8192,
    dtype=torch.bfloat16,
    load_in_4bit=True,
)
model = FastLanguageModel.get_peft_model(
    model, r=16, lora_alpha=32,
    target_modules=["q_proj","k_proj","v_proj","o_proj",
                    "gate_proj","up_proj","down_proj"],
    lora_dropout=0.05, bias="none",
    use_gradient_checkpointing="unsloth",
)

# SFTConfig:
#   per_device_train_batch_size=1
#   gradient_accumulation_steps=8  → effective batch 8
#   num_train_epochs=3
#   learning_rate=2e-4
#   lr_scheduler_type="cosine"
#   warmup_ratio=0.05
#   optim="adamw_8bit"
#   bf16=True

# Expected:
#   VRAM: 12-14GB
#   Speed: ~2.5 tok/s on 3090
#   Time: 18-24h for 5K examples × 3 epochs
#   Final eval loss: <1.1
#   JSON validity: >95%
#   Technique deployment in drops: >70%
```

**SFT gate criteria:**
- JSON validity > 95%
- Sigma always within bounds for snap/non-snap keyframes: 100%
- Technique deployed at drop sections in held-out test set: > 70%
- Smooth keyframes use springs correctly (no technique-range values): > 98%

---

## Phase 8: Audiovisual Correspondence Reward Model

This is the most important new component relative to previous plans.
The reward model must evaluate **phenomenon-music alignment**, not just aesthetics.

### Component 1: DINOv2 Aesthetic Head (technique-aware)

```python
import torch, timm

dinov2 = torch.hub.load('facebookresearch/dinov2', 'dinov2_vitl14').cuda().eval()

class LeniaAestheticHead(torch.nn.Module):
    def __init__(self):
        super().__init__()
        self.mlp = torch.nn.Sequential(
            torch.nn.Linear(1024, 256),
            torch.nn.GELU(),
            torch.nn.Dropout(0.1),
            torch.nn.Linear(256, 1)
        )
    def forward(self, x): return self.mlp(x)

# Training data: 2000+ pairwise preferences from Phase 6A corpus
# CRITICAL: Must include technique-register frames in training data
# If trained only on smooth-range frames, will rate starvation frames as failures
# Label pairs include:
#   - Smooth A vs Smooth B (aesthetic quality)
#   - Technique A vs Technique B (phenomenon quality, not aesthetic in isolation)
#   - Technique vs appropriate musical moment (correspondence quality)
```

### Component 2: Audiovisual Correspondence Head

```python
class AudiovisualCorrespondenceHead(torch.nn.Module):
    """
    Learns to predict: does this visual phenomenon match this musical moment?
    
    Input: (DINOv2 frame embedding, MERT music embedding)
    Output: correspondence score [0,1]
    
    Training data: Phase 6A phenomenon captions paired with 
    musical moments from Phase 6B songs where they were deployed.
    Positive pairs: technique T at musical moment M where VLM agreed it fit.
    Negative pairs: technique T at musical moment M where it didn't fit.
    """
    def __init__(self):
        super().__init__()
        # Project both into shared correspondence space
        self.visual_proj = torch.nn.Linear(1024, 256)
        self.audio_proj  = torch.nn.Linear(1024, 256)
        self.head = torch.nn.Sequential(
            torch.nn.Linear(512, 128),
            torch.nn.GELU(),
            torch.nn.Linear(128, 1),
            torch.nn.Sigmoid()
        )
    
    def forward(self, visual_emb, audio_emb):
        v = self.visual_proj(visual_emb)
        a = self.audio_proj(audio_emb)
        return self.head(torch.cat([v, a], dim=-1))
```

### Component 3: Spatial Complexity (unchanged from original)

```python
def spatial_complexity(state: np.ndarray) -> dict:
    # ... (unchanged, see original AESTHETIC_SCORING.md)
    # Used for both smooth and technique frame scoring
    # Does NOT penalize low mass during starvation events
    # Mass score component REMOVED from technique-mode reward
```

### Composite Reward (Mode-Aware)

```python
def composite_reward(
    state_sequence: list[np.ndarray],
    audio_features: dict,
    keyframe_sequence: list[dict],
) -> float:
    
    frame_scores = []
    
    for i, (state, kf) in enumerate(zip(state_sequence, keyframe_sequence)):
        is_snap = kf.get('snap', False)
        stats = spatial_complexity(state)
        
        # Visual embedding
        pil = state_to_pil(state)
        with torch.no_grad():
            dino_feat = dinov2(preprocess(pil).unsqueeze(0).cuda())
            dino_score = float(aesthetic_head(dino_feat).sigmoid())
            
            img_emb = clip_model.encode_image(clip_preprocess(pil).unsqueeze(0).cuda())
            img_emb = img_emb / img_emb.norm(dim=-1, keepdim=True)
            clip_score = float((img_emb @ target_text_emb).item() + 1) / 2
        
        # Audio correspondence for this time window
        t = kf['t']
        audio_window = get_mert_embedding(audio_features, t)
        with torch.no_grad():
            correspondence = float(
                correspondence_head(dino_feat, audio_window).item()
            )
        
        if is_snap:
            # Technique mode: reward phenomenon quality + musical timing
            # NO mass penalty (starvation should have near-zero mass)
            frame_scores.append({
                'mode': 'technique',
                'dino': dino_score,
                'complexity': stats.get('complexity', 0) / 3.0,
                'correspondence': correspondence,
                # Timing bonus: how well does this snap align to a transient?
                'timing': compute_transient_alignment(t, audio_features),
            })
        else:
            # Smooth mode: reward aesthetic quality + survival
            frame_scores.append({
                'mode': 'smooth',
                'dino': dino_score,
                'clip': clip_score,
                'complexity': stats.get('complexity', 0) / 3.0,
                'mass': max(0, 1 - abs(stats.get('mass',0) - 0.15) / 0.15),
                'correspondence': correspondence,
            })
    
    if not frame_scores: return 0.0
    
    smooth = [s for s in frame_scores if s['mode'] == 'smooth']
    technique = [s for s in frame_scores if s['mode'] == 'technique']
    
    mean = lambda scores, key: np.mean([s[key] for s in scores if key in s])
    
    smooth_reward = 0.0
    if smooth:
        smooth_reward = (
            mean(smooth, 'dino')          * 0.35 +
            mean(smooth, 'clip')          * 0.20 +
            mean(smooth, 'complexity')    * 0.20 +
            mean(smooth, 'mass')          * 0.15 +
            mean(smooth, 'correspondence')* 0.10
        )
    
    technique_reward = 0.0
    if technique:
        technique_reward = (
            mean(technique, 'dino')          * 0.30 +
            mean(technique, 'complexity')    * 0.25 +
            mean(technique, 'correspondence')* 0.30 +
            mean(technique, 'timing')        * 0.15
        )
    
    # Weight by proportion of song that is each mode
    smooth_weight = len(smooth) / len(frame_scores)
    technique_weight = len(technique) / len(frame_scores)
    
    return smooth_reward * smooth_weight + technique_reward * technique_weight
```

---

## Phase 9: REINFORCE++

**Algorithm**: REINFORCE++ (arXiv:2501.03262) — global normalization, KL penalty.
NOT vanilla GRPO (has documented biases for continuous aesthetic reward signals).

```python
# Key configuration differences from original plan:
REINFORCE_CONFIG = {
    'learning_rate': 5e-6,
    'num_generations': 8,
    'beta': 0.1,              # KL penalty against SFT reference
    'temperature': 0.85,      # exploration during rollout
    'max_new_tokens': 3000,   # longer to accommodate technique keyframes
    'global_normalization': True,   # CRITICAL: not per-prompt normalization
    'batch_size_min': 1024,   # global normalization requires large batch
}

# Reward functions in priority order:
# 1. JSON validity + schema compliance (binary 0/1)
# 2. Technique bound compliance (snap vs non-snap parameter ranges)
# 3. Technique timing quality (snap keyframes at transients)
# 4. Audiovisual correspondence (reward head)
# 5. Smooth region aesthetic quality (DINOv2 + complexity)
# 6. Temporal coherence of smooth regions only
```

### Technique Timing Reward

```python
def reward_technique_timing(completion: str, audio_features: dict) -> float:
    """
    Reward snap keyframes that are temporally aligned to musical transients.
    Penalize snap keyframes mid-phrase with no musical justification.
    """
    keyframes = parse_keyframes(completion)
    transients = audio_features['transients']  # pre-computed from librosa onset
    
    score = 0.0
    for kf in keyframes:
        if not kf.get('snap', False):
            continue
        
        t = kf['t']
        # Find nearest transient
        nearest = min(transients, key=lambda tr: abs(tr['t'] - t))
        distance_ms = abs(nearest['t'] - t) * 1000
        
        if distance_ms < 33:    # within 2 frames
            score += nearest['strength'] * 1.0    # full reward
        elif distance_ms < 100: # within ~6 frames
            score += nearest['strength'] * 0.5    # partial
        elif distance_ms < 500: # within half second
            score += nearest['strength'] * 0.1    # minimal
        else:
            score -= 0.2        # penalize unmotivated snaps
    
    n_snaps = sum(1 for kf in keyframes if kf.get('snap', False))
    return score / max(n_snaps, 1)
```

---

## KTO for Offline Preference Learning

When you have labeled examples (binary "good technique deployment" / "poor deployment"):

```python
from trl import KTOTrainer, KTOConfig
# KTO accepts (prompt, completion, label) — no paired comparisons needed
# label: True = good deployment (beautiful, musically aligned)
#        False = poor deployment (wrong timing, wrong phenomenon)
# Much cheaper to label than DPO pairs
# Run after REINFORCE++ for preference refinement
```

---

## User Preference Personalization (VPL)

From NeurIPS 2024 VPL: 5-10 A/B preference annotations → latent vector z → conditioned generation.

```python
# After user rates 5-10 choreography pairs → z (32-dim taste vector)
prompt = f"[AESTHETIC_PROFILE: {z.tolist()}]\n{base_prompt}"
# Training: diverse z vectors per-example in Phase 6B dataset
# At inference: user's z conditions the generation toward their aesthetic
```

---

## Speculative Decoding

SGLang NGRAM (no draft model needed):
```bash
--speculative-algorithm NGRAM
--speculative-num-draft-tokens 16
--speculative-ngram-max-match-window-size 12
```
2-3× speedup on repeated JSON schema tokens. Essential for real-time use.
