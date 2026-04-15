# ASAL Archive — Species Discovery and Audio Mapping
**MAP-Elites × CLIP/DINOv2 × Audio Feature Descriptors × Technique-Space Species**

---

## What the Archive Is

A pre-computed MAP-Elites archive containing validated Lenia species,
indexed by behavior descriptors. At runtime, audio analysis maps to a behavior
vector, and the archive returns the nearest pre-validated species — enabling
O(1) species selection.

The archive now contains two distinct populations:

**Smooth-space species**: Configurations within Ghost operating range that produce
beautiful stable dynamics. Used for smooth-mode choreography baseline selection.

**Technique-space species**: Configurations that are dynamically unstable in
isolation but produce beautiful phenomena when used as starting points for
technique events. A technique-space species is not a stable organism — it is
a carefully selected point on the phase boundary from which a specific technique
produces a specific phenomenon. Used in Phase 6A discovery as technique starting
configurations.

---

## ASAL Foundation (arXiv:2412.17799)

Sakana AI's ASAL uses CLIP+DINOv2 as fitness functions to discover diverse Lenia
species. Three objectives:

1. **Supervised target search**: minimize cosine distance between simulation
   CLIP embedding and a target text embedding.
2. **Open-endedness (OE)**: maximize historical nearest-neighbor novelty in CLIP space.
3. **Illumination search**: maximize pairwise distances in DINOv2 space.

ASAL runs Lenia for 256 timesteps, samples 8 frames, encodes at 224×224.

---

## Archive Generation Pipeline

```python
ARCHIVE_CONFIG = {
    'grid_size': 200,          # 200×200 = 40,000 cells
    'n_generations': 4000,
    'batch_size': 64,
    'eval_steps': 256,
    'n_sample_frames': 8,
    
    # Smooth-space search bounds
    'smooth_bounds': {
        'sigma': [0.009, 0.024],
        'mu':    [0.09,  0.14],
        'dt':    [0.055, 0.110],
    },
    
    # Technique-space search bounds (for Phase 6A starting configurations)
    'technique_bounds': {
        'sigma': [0.003, 0.120],
        'mu':    [0.040, 0.500],
        'dt':    [0.020, 0.800],
    },
}

def extract_behavior(state_sequence, mode='smooth'):
    """Behavior descriptor for MAP-Elites grid placement."""
    mass       = np.mean([s.mean() for s in state_sequence])
    complexity = np.mean([spatial_complexity(s)['complexity'] for s in state_sequence])
    velocity   = temporal_novelty(state_sequence)
    color      = clip_similarity(state_sequence, "colorful")
    symmetry   = measure_symmetry(state_sequence[-1])
    
    if mode == 'technique':
        # Additional descriptor for technique-space: technique potential
        # How extreme is the parameter configuration? How dramatic is the trajectory?
        starvation_depth = 1.0 - min(s.mean() for s in state_sequence)
        return np.array([mass, complexity, velocity, color, starvation_depth])
    
    return np.array([mass, complexity, velocity, color, symmetry])
```

---

## Audio Feature → Behavior Descriptor Mapping

### Smooth-Space Mapping

| Audio Feature | Behavior Descriptor | Mapping | Rationale |
|--------------|---------------------|---------|-----------|
| RMS energy | mass | direct | Loud songs → high-mass creatures |
| Spectral centroid | color | inverse | Bright audio → blue-shifted patterns |
| Spectral flux | velocity | direct | Dynamic audio → fast-moving creatures |
| MERT valence | complexity | mapped | Happy songs → complex, intricate |
| Tempo stability | symmetry | inverse | Steady beat → asymmetric patterns |

### Technique-Space Mapping (NEW)

| Audio Signal | Technique Archive Dimension | Mapping |
|-------------|----------------------------|---------|
| Onset strength | starvation_depth | Strong onset → deeper starvation candidate |
| RMS drop slope | technique_duration | Fast drop → shorter starvation window |
| BPM | reexpansion_dt | dt_reexpansion = BPM/1800 for beat-locked oscillation |
| Section type | technique_type | drop→T-01, breakdown→T-02, bridge→T-05 |

```python
def audio_to_smooth_descriptor(audio_features):
    """Map audio features to smooth-space MAP-Elites coordinates [0,1]^5."""
    return np.array([
        audio_features['rms'],
        1 - audio_features['centroid'],
        audio_features['flux'],
        (audio_features['valence'] + 1) / 2,
        1 - audio_features.get('tempo_stability', 0.5),
    ])

def audio_to_technique_descriptor(transient, audio_features):
    """Map a musical transient to technique-space archive coordinates [0,1]^5."""
    return np.array([
        transient['strength'],                                    # how strong is the event?
        1 - transient['strength'],                               # inverse for breadth
        min(1.0, audio_features.get('bpm', 120) / 200),         # tempo
        1.0 if transient['section'] in ['chorus','drop'] else 0.3,  # section type
        float(transient['is_downbeat']),                         # downbeat alignment
    ])
```

---

## Section-Based Species Selection

```javascript
// In useChoreography.js — species changes on section boundaries
const SECTION_TO_DESCRIPTOR_BIAS = {
  intro:    { mass: -0.2, velocity: -0.3, complexity: -0.1 },
  verse:    { mass:  0.0, velocity: -0.1, complexity:  0.0 },
  chorus:   { mass: +0.3, velocity: +0.2, complexity: +0.2 },
  bridge:   { mass: -0.1, velocity: +0.1, complexity: +0.3 },
  drop:     { mass: +0.4, velocity: +0.4, complexity: +0.1 },
  outro:    { mass: -0.2, velocity: -0.2, complexity: -0.1 },
};

// Technique archive lookup for drop sections
function getTechniqueStartConfig(transient, audioDescriptor, archive) {
  const techDescriptor = audioToTechniqueDescriptor(transient, audioDescriptor);
  return archive.technique.lookup(techDescriptor);
  // Returns: starting parameter config for technique event
  // Orpheus uses this as the starvation parameters in the snap keyframe
}
```

---

## Archive Files

```
archive/
├── lenia_archive_main.npz            # 32K smooth-space species
├── lenia_archive_technique.npz       # 10K technique-space starting configs ← NEW
├── lenia_archive_by_genre/
│   ├── electronic.npz
│   ├── classical.npz
│   ├── jazz.npz
│   └── ambient.npz
├── discovery_corpus.pkl              # Phase 6A: 50K+ phenomenon trajectories ← NEW
├── scorer_calibration_smooth.json    # DINOv2/CLIP normalization (smooth frames)
├── scorer_calibration_technique.json # DINOv2/CLIP normalization (technique frames) ← NEW
└── ARCHIVE_README.md
```

---

## Leniabreeder Reference (arXiv:2406.04235)

The gold standard for MAP-Elites Lenia species discovery. GhoulJamz adapts
Leniabreeder with audio-derived behavior descriptors and a separate technique-space
archive for Phase 6A starting configurations.

Key parameters from Leniabreeder:
- JAX-accelerated, 4,000 generations on multi-kernel multi-channel Lenia
- 128×128×3 grid
- 32,000 cells, most filled after 4,000 generations
- GitHub: `maxencefaldor/Leniabreeder`
