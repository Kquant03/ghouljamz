# Audio Pipeline — Complete Reference
**Five-tier offline + real-time streaming. Now includes technique deployment signal extraction.**

---

## Architecture: Two-Speed Pipeline

| Mode | Latency | Tools | When |
|------|---------|-------|------|
| Offline pre-analysis | ~20s per song | Demucs, WhisperX, Allin1, Beat This!, librosa, MERT | Once per song load |
| Real-time streaming | <15ms | BeatNet+, Web Audio API AnalyserNode | Every frame during playback |

---

## Offline Pipeline Execution Order

```
audio file
  → Demucs (4-stem separation, vocals for alignment)
  → WhisperX large-v3 (word-level timestamps)
  → Allin1 (structure: verse/chorus/bridge + beats + BPM)
  → Beat This! (validate/override Allin1 beats for complex meter)
  → librosa (4Hz spectral feature timeline)
  → transient_detect() (identify technique deployment points) ← NEW
  → MERT-v1-330M [subprocess: .venv-mert] (1Hz semantic embeddings)
  → Orpheus choreography generation [technique vocabulary in context]
  → CMA-ES refinement (smooth keyframes only)
  → choreography.json → frontend
```

---

## Transient Detection (NEW — Technique Deployment Signals)

This step identifies moments in the song where technique-mode keyframes are
musically justified. Orpheus uses this to know where to deploy snap events.

```python
def detect_transients(audio_path: str, structure, features: dict) -> list[dict]:
    """
    Identify musical moments suitable for technique deployment.
    Returns list of transient events with timing, strength, and type.
    """
    y, sr = librosa.load(audio_path, sr=AUDIO_SR)
    
    # 1. Onset strength envelope
    onset_env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=HOP_LENGTH)
    onset_frames = librosa.onset.onset_detect(
        onset_envelope=onset_env, sr=sr, hop_length=HOP_LENGTH,
        backtrack=True, units='time'
    )
    
    # 2. Section boundaries from Allin1 (always technique-worthy)
    section_boundaries = [s.start for s in structure.segments[1:]]
    
    # 3. Downbeats from beat tracking (downbeat = 1 of bar)
    downbeats = structure.downbeats
    
    # 4. Score each candidate
    transients = []
    
    for t in onset_frames:
        # Onset strength at this time
        frame = int(t * sr / HOP_LENGTH)
        strength = float(onset_env[min(frame, len(onset_env)-1)])
        strength_norm = strength / (onset_env.max() + 1e-8)
        
        # Is it a downbeat?
        is_downbeat = any(abs(t - db) < 0.033 for db in downbeats)
        
        # Is it a section boundary?
        is_section_boundary = any(abs(t - sb) < 0.100 for sb in section_boundaries)
        
        # What section is this in?
        section = next(
            (s.label for s in structure.segments if s.start <= t < s.end),
            'unknown'
        )
        
        # Composite score
        score = strength_norm
        if is_downbeat:          score *= 1.3
        if is_section_boundary:  score *= 1.5
        if section in ['chorus', 'drop', 'inst']:  score *= 1.2
        
        transients.append({
            'time':              round(float(t), 3),
            'strength':          round(min(1.0, score), 3),
            'onset_strength':    round(float(strength_norm), 3),
            'is_downbeat':       is_downbeat,
            'is_section_boundary': is_section_boundary,
            'section':           section,
            'technique_worthy':  score > 0.5,  # threshold for Orpheus to consider
        })
    
    # Add section boundaries that weren't detected as onsets
    for sb in section_boundaries:
        if not any(abs(sb - t['time']) < 0.100 for t in transients):
            section = next(
                (s.label for s in structure.segments if s.start <= sb < s.end),
                'unknown'
            )
            transients.append({
                'time':              round(float(sb), 3),
                'strength':          0.7,
                'onset_strength':    0.0,
                'is_downbeat':       False,
                'is_section_boundary': True,
                'section':           section,
                'technique_worthy':  True,
            })
    
    # Sort by time
    return sorted(transients, key=lambda t: t['time'])
```

The transients list is included in the Orpheus prompt context so the model
knows exactly where technique deployments are musically motivated.

---

## Tool Specifications

### Demucs (vocal separation)

```python
def separate_vocals(audio_path: str) -> str:
    """Demucs 4-stem separation → vocals stem path."""
    import subprocess, tempfile
    out_dir = tempfile.mkdtemp()
    subprocess.run([
        "python", "-m", "demucs", "--two-stems=vocals",
        "-o", out_dir, audio_path
    ], check=True, capture_output=True)
    # --two-stems=vocals outputs BOTH vocals.wav AND no_vocals.wav
    track_name = Path(audio_path).stem
    vocal_path = Path(out_dir) / "htdemucs" / track_name / "vocals.wav"
    return str(vocal_path)
```

**Note**: The original facebookresearch/demucs repo was archived January 2025.
Use `demucs-infer` (PyPI) for modern PyTorch compatibility.

### WhisperX (lyric timestamps)

```python
import whisperx  # pin to 3.8.5 — versions 3.3.3–3.7.5 produce wrong timestamps
device = WHISPER_DEVICE
model = whisperx.load_model(WHISPER_MODEL, device=device, compute_type=WHISPER_COMPUTE)
audio = whisperx.load_audio(vocal_path)
result = model.transcribe(audio, batch_size=16)
model_a, metadata = whisperx.load_align_model(
    language_code=result.get("language", "en"), device=device
)
result = whisperx.align(result["segments"], model_a, metadata, audio, device=device)
# result["segments"][i]["words"] populated after align step
```

**CRITICAL**: Always Demucs-separate vocals before alignment on heavy instrumentation.

### Allin1 (structure segmentation)

```python
import allin1
result = allin1.analyze(audio_path)
# result.segments → [AllinOneSegment(start, end, label)]
# Labels: intro, verse, chorus, bridge, outro, break, inst, solo
# result.beats → [float] timestamps
# result.downbeats → [float] timestamps
# result.bpm → float
```

### Beat This! (beat validation)

```python
from beat_this.inference import File2Beats
predictor = File2Beats(checkpoint_path="final0", device="cuda", dbn=False)
bt_beats, bt_downbeats = predictor(audio_path)
# F1=89.1 without DBN postprocessing
# Override Allin1 beats when significant disagreement detected
```

### librosa (spectral features)

```python
y, sr = librosa.load(audio_path, sr=AUDIO_SR)  # AUDIO_SR=22050
hop = HOP_LENGTH  # 512

stft = np.abs(librosa.stft(y, hop_length=hop, n_fft=FFT_SIZE))
freqs = librosa.fft_frequencies(sr=sr, n_fft=FFT_SIZE)

def band(fmin, fmax):
    mask = (freqs >= fmin) & (freqs < fmax)
    e = stft[mask, :].mean(axis=0)
    return e / (e.max() + 1e-8)

bass   = band(20,   250)   # <250Hz
lo_mid = band(250,  1000)
mid    = band(1000, 4000)
high   = band(4000, 20000)
rms    = librosa.feature.rms(y=y, hop_length=hop)[0]
centroid = np.clip(
    librosa.feature.spectral_centroid(y=y, sr=sr, hop_length=hop)[0] / 8000, 0, 1
)
flux = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
flux_n = flux / (flux.max() + 1e-8)

# Compress to 4Hz
OUTPUT_FPS = 4
fps = sr / hop
factor = int(round(fps / OUTPUT_FPS))
def compress(arr):
    n = (len(arr) // factor) * factor
    return arr[:n].reshape(-1, factor).mean(axis=1)
```

### MERT-v1-330M (semantic embeddings) [subprocess]

```python
# Called via subprocess from audio_pipeline.py
# Runs in isolated .venv-mert (transformers==4.38 required)
# transformers>=4.48 required by whisperx — cannot coexist in same venv

# In mert_worker.py (.venv-mert):
from transformers import Wav2Vec2FeatureExtractor, AutoModel
# NOT AutoProcessor — use Wav2Vec2FeatureExtractor per model card

processor = Wav2Vec2FeatureExtractor.from_pretrained(
    "m-a-p/MERT-v1-330M", trust_remote_code=True
)
model = AutoModel.from_pretrained(
    "m-a-p/MERT-v1-330M", trust_remote_code=True
).cuda().eval()

# Output: last_hidden_state at 75Hz → compressed to 1Hz
# Layer hierarchy:
#   Layers 1-6:   acoustic/timbral (instrument, texture)
#   Layers 7-16:  tonal/harmonic (melody, harmony, key)
#   Layers 17-24: high-level semantic (genre, mood, structure)
```

---

## Feature-to-Parameter Mapping

### Smooth Mode (audio modulation on top of choreography base)

All modulations are ADDITIVE on top of Orpheus base values.
Springs smooth all changes. Hard-clamped at smooth bounds.

| Audio Feature | Lenia Parameter | Mapping | Physical Meaning |
|--------------|----------------|---------|----------------|
| bass (rising) | sigma | +0.003 max | Bass lift = wider survival → ghosts reach outward |
| bass (falling) | sigma | −0.003 max | Bass fall = cohering |
| loMid (harmony) | mu | ±0.005 | Harmonic pressure shifts desired density |
| rms | spf | rms×6 (int) | Loudness = animation speed |
| high (treble) | bloomStr | base + high×0.4 | Brightness = shimmer |
| high | trailDecay | base + high×0.02 | Bright highs = longer trails |
| mid | seasonAmp | mid×0.3 | Midrange richness = breathing amplitude |
| beat phase 0.0 | sigma micropulse | −0.001 for 3 frames | Downbeat = momentary coherence |
| centroid < 0.4 | palette | lantern | Dark music = warm gold |
| centroid > 0.4 | palette | spectral | Bright music = rainbow |

### Technique Mode (deployment conditions)

These are NOT modulation values — they are signals for when to fire snap keyframes.
Orpheus uses these signals during inference. The frontend uses them for real-time
manual technique triggering (Phase 4).

| Audio Signal | Technique Signal | Threshold | Technique Suggested |
|-------------|-----------------|-----------|---------------------|
| onset_strength > 0.80 | Major transient | section boundary ±200ms | T-01 Supernova |
| RMS drop > 60% over 2s | Energy collapse | post-chorus/breakdown | T-02 Gradient |
| RMS drop > 90% over 4s | Near-silence | intro/outro/bridge | T-03 Nucleation setup |
| centroid spike > 0.3 | Timbre shift | key change/modulation | Landscape change |
| Tempo × 2 pulse pattern | Rhythmic density | busy section | T-06 DT Pulse |
| Sustained single frequency | Drone/held note | intro/outro | T-05 Drought |
| Section boundary ANY | Structure change | always | Landscape snap |

---

## Real-Time Pipeline

### BeatNet+ (≤25ms latency)

```python
from BeatNet.BeatNet import BeatNet
estimator = BeatNet(1, mode='stream', inference_model='DBN', thread=True)

def audio_callback(indata, frames, time, status):
    beat_output = estimator.process(indata)
    if beat_output:
        beat_phase = beat_output[2]      # 0.0-1.0 within current beat
        is_downbeat = beat_output[1] > 0.5
        confidence = min(1.0, beat_output[1] * 1.5)

# Fallback modes:
# Rubato classical → RMS envelope when confidence < 0.35
# Ambient/drone → Fixed 60 BPM seasonal
# Double-kick metal → constrain with Allin1 BPM
```

### Web Audio API AnalyserNode (frontend, 60fps)

```javascript
// See: useAudioAnalyser.js
// FFT_SIZE=2048, SMOOTHING=0.75
// Bands: bass<250Hz, loMid 250-1000Hz, mid 1000-4000Hz, high>4000Hz
// Returns: {bass, loMid, mid, high, rms, onset, centroid}
// AudioContext resumed on 'play' and 'playing' events (Chrome requirement)
```

---

## Technique Anticipation Calculation

For supernova slams, the starvation snap must fire BEFORE the target moment
to allow the field to reach near-total depletion at exactly the right time.

```python
def compute_starvation_anticipation(
    current_mass: float,
    mu_starvation: float,
    dt_starvation: float,
    target_surviving_mass: float = 0.02,
    fps: int = 60,
) -> float:
    """
    Returns: seconds before target moment to fire starvation snap.
    
    At mu >> 0.14, G ≈ -1 everywhere.
    Each frame: A -= dt (simplified).
    Frames to reach target_surviving_mass:
      frames = (current_mass - target_surviving_mass) / dt
    """
    frames_needed = (current_mass - target_surviving_mass) / max(dt_starvation, 0.01)
    seconds_needed = frames_needed / fps
    
    # Add one render cycle of safety margin
    return seconds_needed + (1.0 / fps)

# Example:
# current_mass=0.15, mu=0.40, dt=0.50
# frames = (0.15 - 0.02) / 0.50 = 0.26 frames → essentially immediate
# anticipation = 0.004s + 0.017s = 0.021s
# 
# current_mass=0.15, mu=0.20, dt=0.083
# G ≈ -0.5 at edges (not -1), actual death slower
# Conservative: use frames = current_mass / dt = 1.8 frames → 0.03s anticipation
```

This calculation is embedded as a `technique_note` in each starvation keyframe
so Orpheus can reason about timing explicitly.
