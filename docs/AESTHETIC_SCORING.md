# Aesthetic Scoring — Reward Model Reference
**Mode-aware scoring: smooth choreography and technique events are evaluated differently.**

---

## The Core Problem

No model was trained on Lenia cellular automata aesthetics. Standard models fail:
- LAION AP v2: 57.4% pairwise accuracy, trained on photographs — systematically
  underscores abstract/non-photographic visuals
- HPSv3: tuned for photorealistic outputs
- CLIP text-image similarity: conflates "matches text" with "is beautiful"

**New problem (technique register):** Standard aesthetic models have no concept
of "beautiful starvation." A frame where all organisms are near-dead because of a
carefully timed supernova technique will score near-zero on any photographic
aesthetic model. But it may be the most visually significant frame in the song.

The reward model must understand two things simultaneously:
1. **Intrinsic quality**: Is this frame beautiful for what it is?
2. **Contextual fit**: Does this frame fit the musical moment it accompanies?

A starvation frame is not "ugly" — it is exactly right for a musical moment
that requires extinction before rebirth. The reward model must know this.

---

## Reward Architecture: Mode-Aware Ensemble

### Component 1: DINOv2 Aesthetic Head (intrinsic quality)

```python
import torch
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
```

**Training data requirements:**
- 2000+ pairwise Lenia frame comparisons
- Must include technique-register frames in BOTH conditions of each pair
- Do NOT assume technique frames are "bad" — pairs should include:
  - Smooth frame A vs smooth frame B (quality comparison)
  - Technique frame A vs technique frame B (quality within technique class)
  - Beautiful starvation vs ugly starvation (timing matters, not the event itself)

**Labeling rubric (VLM-assisted, GPT-4o):**

```python
AESTHETIC_RUBRIC_SMOOTH = """
Compare these two Lenia frames (smooth choreography mode):
Rate each 1-10 on: organic_quality, color_harmony, pattern_complexity,
movement_implication, emotional_resonance.
Output JSON: {"A_scores": [...], "B_scores": [...], "preference": "A"|"B"}
"""

AESTHETIC_RUBRIC_TECHNIQUE = """
Compare these two Lenia frames from technique events:
A technique event (supernova slam, starvation, etc.) is not being judged against
smooth frames — it is being judged against OTHER technique frames.

Rate each 1-10 on:
1. EVENT_CLARITY: Is the mathematical phenomenon clearly visible?
2. VISUAL_IMPACT: How dramatic and visually striking is it?
3. STRUCTURAL_COHERENCE: Does the frame have interesting internal structure
   (rings, boundaries, wavefronts) or is it just noise?
4. TEMPORAL_IMPLICATION: Does the frame imply a before and after?
   (Does it feel like a moment in a larger arc?)
5. PALETTE_QUALITY: Does the color usage serve the event?

Output JSON: {"A_scores": [...], "B_scores": [...], "preference": "A"|"B"}
"""
```

---

### Component 2: Audiovisual Correspondence Head

Evaluates alignment between visual phenomenon and musical moment.
This is the component that makes GhoulJamz different from any other visualizer.

```python
class AudiovisualCorrespondenceHead(torch.nn.Module):
    """
    Contrastive learning: visual phenomena ↔ musical moments.
    
    Positive pairs (from Phase 6B dataset):
      - Supernova expansion frame + drop section audio features
      - Starvation frame + breakdown section audio features  
      - Crystallization frame + quiet held-note audio features
      - Flooding sigma frame + reverb-tail audio features
    
    Negative pairs (hard negatives):
      - Supernova expansion frame + quiet verse audio features
      - Crystallization frame + chaotic drop audio features
      - Smooth frame + transient audio event (should have been a technique)
    """
    def __init__(self):
        super().__init__()
        self.visual_proj = torch.nn.Linear(1024, 256)
        self.audio_proj  = torch.nn.Linear(1024, 256)
        self.head = torch.nn.Sequential(
            torch.nn.Linear(512, 128),
            torch.nn.GELU(),
            torch.nn.Dropout(0.1),
            torch.nn.Linear(128, 1),
            torch.nn.Sigmoid()
        )
    
    def forward(self, visual_emb, audio_emb):
        v = torch.nn.functional.normalize(self.visual_proj(visual_emb), dim=-1)
        a = torch.nn.functional.normalize(self.audio_proj(audio_emb), dim=-1)
        return self.head(torch.cat([v, a], dim=-1))
```

**Training data construction:**

From Phase 6A: 50K+ phenomena with VLM-labeled `musical_moments`.
From Phase 6B: Song sections paired with technique deployments.

```python
def build_correspondence_training_data(phenomena, songs):
    pairs = []
    for phenomenon in phenomena:
        for musical_moment in phenomenon['musical_moments']:
            # Positive pair: phenomenon at its intended musical moment
            audio_emb = get_mert_embedding_for_section_type(songs, musical_moment)
            pairs.append({
                'visual': phenomenon['clip_embedding'],
                'audio':  audio_emb,
                'label':  1.0,
            })
            # Negative pair: phenomenon at wrong musical moment
            wrong_moment = random.choice([m for m in ALL_MOMENT_TYPES 
                                          if m not in phenomenon['musical_moments']])
            wrong_audio = get_mert_embedding_for_section_type(songs, wrong_moment)
            pairs.append({
                'visual': phenomenon['clip_embedding'],
                'audio':  wrong_audio,
                'label':  0.0,
            })
    return pairs
```

---

### Component 3: Spatial Complexity (unchanged, no mass penalty)

```python
from scipy.ndimage import sobel

def spatial_complexity(state: np.ndarray) -> dict:
    mass = state.mean()
    # NOTE: We do NOT return alive=False for low mass during technique events.
    # A near-empty field during a supernova starvation is not a failed simulation.
    # Callers are responsible for mode-aware interpretation of results.

    edge = np.sqrt(sobel(state,0)**2 + sobel(state,1)**2).mean()
    
    hist, _ = np.histogram(state[state > 0.01], bins=50, range=(0,1))
    hist = hist / (hist.sum() + 1e-8)
    entropy = -np.sum(hist * np.log2(hist + 1e-8))
    
    binary = (state > 0.1).astype(np.float32)
    boxes_small = binary.reshape(32, 8, 32, 8).any(axis=(1,3)).sum()
    boxes_large = binary.reshape(16, 16, 16, 16).any(axis=(1,3)).sum()
    fractal_d = np.log(boxes_small / (boxes_large + 1e-8)) / np.log(2)
    
    return {
        "mass":         float(mass),
        "edge_density": float(edge),
        "entropy":      float(entropy),
        "fractal_d":    float(fractal_d),
        "complexity":   float(edge * entropy),
    }
```

---

### Component 4: Technique Timing Score

```python
def technique_timing_score(
    snap_time: float,
    audio_features: dict,
    window_ms: float = 100.0,
) -> float:
    """
    Score how well a snap keyframe is aligned to a musical transient.
    
    Perfect alignment (< 1 frame = 16ms): score = transient_strength × 1.0
    Good alignment (< 2 frames = 33ms): score = transient_strength × 0.8
    Acceptable (< 100ms): score = transient_strength × 0.4
    Poor (100ms–500ms): score = transient_strength × 0.1
    Unmotivated (> 500ms from any transient): score = -0.2
    """
    transients = audio_features.get('transients', [])
    if not transients:
        return 0.5  # neutral if no transient data
    
    nearest = min(transients, key=lambda t: abs(t['time'] - snap_time))
    distance_ms = abs(nearest['time'] - snap_time) * 1000
    strength = nearest.get('strength', 0.5)
    
    if distance_ms < 16:  return strength * 1.0
    if distance_ms < 33:  return strength * 0.8
    if distance_ms < 100: return strength * 0.4
    if distance_ms < 500: return strength * 0.1
    return -0.2
```

---

## Mode-Aware Composite Reward

```python
def composite_reward(
    state_sequence: list[np.ndarray],
    audio_features: dict,
    keyframe_sequence: list[dict],
) -> float:
    
    smooth_scores = []
    technique_scores = []
    
    for state, kf in zip(state_sequence, keyframe_sequence):
        t = kf.get('t', 0.0)
        is_snap = kf.get('snap', False)
        stats = spatial_complexity(state)
        
        # Visual embeddings (both modes)
        pil = state_to_pil(state)
        with torch.no_grad():
            feat = dinov2(preprocess(pil).unsqueeze(0).cuda())
            dino_score = float(aesthetic_head(feat).sigmoid())
            img_emb = clip_model.encode_image(clip_preprocess(pil).unsqueeze(0).cuda())
            img_emb = img_emb / img_emb.norm(dim=-1, keepdim=True)
        
        # Audio embedding for this moment
        audio_emb = get_mert_embedding(audio_features, t)
        with torch.no_grad():
            correspondence = float(correspondence_head(feat, audio_emb))
        
        if is_snap:
            timing = technique_timing_score(t, audio_features)
            technique_scores.append({
                'dino':          dino_score,
                'complexity':    min(1.0, stats['complexity'] / 2.0),
                'correspondence': correspondence,
                'timing':        max(0.0, timing),  # clamp to 0 — negative timing is just 0 here
                'timing_raw':    timing,             # full range for analysis
            })
        else:
            mass_score = max(0, 1 - abs(stats['mass'] - 0.15) / 0.15)
            clip_score = float((img_emb @ target_text_emb).item() + 1) / 2
            survival = 1.0 if stats['mass'] > 0.01 else 0.0
            smooth_scores.append({
                'dino':          dino_score,
                'clip':          clip_score,
                'complexity':    min(1.0, stats['complexity'] / 3.0),
                'mass':          mass_score,
                'correspondence': correspondence,
                'survival':      survival,
            })
    
    if not smooth_scores and not technique_scores:
        return 0.0
    
    mean = lambda lst, k: np.mean([s[k] for s in lst]) if lst else 0.0
    
    smooth_reward = 0.0
    if smooth_scores:
        smooth_reward = (
            mean(smooth_scores, 'dino')          * 0.30 +
            mean(smooth_scores, 'clip')          * 0.15 +
            mean(smooth_scores, 'complexity')    * 0.20 +
            mean(smooth_scores, 'mass')          * 0.15 +
            mean(smooth_scores, 'correspondence')* 0.15 +
            mean(smooth_scores, 'survival')      * 0.05
        )
    
    technique_reward = 0.0
    if technique_scores:
        technique_reward = (
            mean(technique_scores, 'dino')          * 0.25 +
            mean(technique_scores, 'complexity')    * 0.25 +
            mean(technique_scores, 'correspondence')* 0.30 +
            mean(technique_scores, 'timing')        * 0.20
        )
    
    # Penalty: song with NO technique deployments at any drop section
    expected_techniques = count_drop_sections(audio_features)
    actual_techniques = len(technique_scores)
    technique_coverage = min(1.0, actual_techniques / max(expected_techniques, 1))
    coverage_bonus = technique_coverage * 0.05  # small bonus for deploying techniques
    
    # Weight smooth vs technique by presence
    n_total = len(smooth_scores) + len(technique_scores)
    if n_total == 0: return 0.0
    
    return (
        smooth_reward    * (len(smooth_scores) / n_total) +
        technique_reward * (len(technique_scores) / n_total) +
        coverage_bonus
    )
```

---

## VLM-as-Judge for Training Data Labels

Expected accuracy: 65-72% agreement with human judges (sufficient for RLAIF).

```python
AESTHETIC_RUBRIC_GENERAL = """
Compare these two Lenia cellular automaton frames (A and B).

First, determine: are these SMOOTH frames (organisms calmly present) or
TECHNIQUE frames (an extreme event is occurring — explosion, starvation, etc.)?

For SMOOTH frames, rate 1-10:
  organic_quality, color_harmony, pattern_complexity,
  movement_beauty, emotional_resonance

For TECHNIQUE frames, rate 1-10:
  event_clarity, visual_impact, structural_coherence,
  temporal_implication, palette_quality

Give overall preference.
Output JSON: {
  "frame_mode": "smooth"|"technique",
  "A_scores": [d1,d2,d3,d4,d5],
  "B_scores": [d1,d2,d3,d4,d5],
  "preference": "A"|"B",
  "reasoning": "..."
}
"""
```

---

## Calibration Protocol

1. Run simulation for 10 minutes with diverse parameter trajectories including
   technique events — 500+ frame screenshots
2. Score all frames through ensemble (separate smooth vs technique frames)
3. Compute per-component mean/std for each mode separately
4. Z-score normalize each component within its mode
5. Save calibration stats to `archive/scorer_calibration_smooth.json`
   and `archive/scorer_calibration_technique.json`

This ensures starvation frames are normalized against other starvation frames,
not against smooth frames where they would always score near-zero.
