# Backend Architecture Reference

## Stack

- **FastAPI** + **uvicorn[standard]**: async HTTP + WebSocket
- **MessagePack**: binary WebSocket frames (not JSON — 3-5x smaller)
- **SGLang**: Orpheus model serving with XGrammar JSON FSM
- **ProcessPoolExecutor**: parallel CMA-ES evaluation (8 CPU cores)
- **Redis** (optional): session state for multi-user deployment

## File Map

```
ghouljamz-server/
├── ghouljamz_server.py      # FastAPI app, WebSocket hub, route registration
├── audio_pipeline.py        # WhisperX + Allin1 + librosa + MERT pipeline
├── real_time_audio.py       # BeatNet+ streaming manager + beat prediction
├── evaluator.py             # NumPy Lenia + CMA-ES + MAP-Elites optimization
├── aesthetic_scorer.py      # DINOv2 + CLIP + spatial complexity ensemble
├── orpheus_client.py        # SGLang HTTP API + constrained JSON + prompt builder
├── choreography.py          # Keyframe schema definitions + Catmull-Rom server-side
├── config.py                # ALL constants in one place (see GHOST_SPECIES.md)
├── routes/
│   ├── analyze.py           # POST /analyze — song pre-analysis endpoint
│   ├── archive.py           # GET /archive/{genre} — MAP-Elites species library
│   └── health.py            # GET /health — status + VRAM usage
└── utils/
    ├── audio_utils.py       # Demucs wrapper, format conversion
    ├── lenia_numpy.py       # NumPy Lenia sim (identical physics to WebGL2)
    └── param_schemas.py     # Pydantic models for all parameter types
```

## WebSocket Protocol (/ws)

### Server → Client (10Hz, 100ms intervals)

```python
# MessagePack binary frame
{
  "t": 45.23,          # current song time
  "sigma": 0.0168,
  "mu": 0.112,
  "dt": 0.079,
  "R": 15,
  "bloomStr": 0.72,
  "trailDecay": 0.965,
  "seasonAmp": 0.18,
  "seasonSpeed": 0.22,
  "spf": 4,
  "palette": "lantern",
  "landscape": "radial",
  "dreamEvent": null,
  "intent": "the choir rises, reaching",
  "confidence": 0.87,   # CMA-ES aesthetic score for this keyframe
}
```

### Client → Server (1Hz)

```python
{
  "t": 45.23,        # audio.currentTime
  "mass": 0.147,     # average grid density (GPU readback)
  "fps": 59.8,       # render fps
  "frame": 2748,     # frame count
}
```

## POST /analyze Endpoint

```python
# Request: multipart/form-data
#   audio: UploadFile (MP3/WAV/FLAC)
#   title: str (optional)
#   known_lyrics: str (optional — skips WhisperX if provided)
# Response: JSON (choreography.json schema)
# Timeout: 120s
# Typical: 12-18s on RTX 3090

# Response schema:
{
  "title": str,
  "duration": float,
  "tempo": float,
  "beat_times": [float, ...],
  "downbeat_times": [float, ...],
  "sections": [{"start": float, "end": float, "label": str}, ...],
  "words": [{"word": str, "start": float, "end": float, "score": float}, ...],
  "audio_timeline": [{t, bass, lo_mid, mid, high, rms, flux, centroid}, ...],  # 4Hz
  "keyframes": [{t, intent, sigma, mu, dt, R, bloomStr, ...}, ...],            # 40-70
  "species_preset": str,  # "ghost" | "ecosystem_dv" | "expanded"
  "cmaes_scores": [float, ...],  # per-keyframe aesthetic scores
}
```

## CMA-ES Keyframe Refinement

```python
# Per keyframe: ~25 generations × 12 population = 300 evaluations
# Each evaluation: 150 NumPy Lenia steps at 128×128 = ~0.04s
# Per keyframe total: ~12s (parallelized across 8 cores = ~1.5s wall time)
# Full song (50 keyframes): ~75s wall time
# This runs after Orpheus generation (~60s) during pre-analysis

# The refinement searches within ±15% of Orpheus's suggestion
# Never changes: intent, palette, landscape, dreamEvent (qualitative)
# Does refine: sigma, mu, dt, bloomStr, trailDecay, seasonAmp, seasonSpeed
```

## MAP-Elites Archive (GET /archive/{genre})

```python
# Pre-computed species catalog: 10,000+ parameter configurations
# Organized by: [mean_mass × spatial_complexity] → 25×25 grid
# Genre tags: electronic, classical, jazz, ambient, etc.
# Quality threshold: CMA-ES score > 0.55
# File: archive/lenia_archive_{genre}.npz

# Used by:
# 1. Orpheus prompt context ("here are known-beautiful configs for this genre")
# 2. CMA-ES warm start (initialize from nearest archive neighbor)
# 3. Song-to-species matching (future feature)
```

## Startup Sequence

```bash
# Terminal 1: SGLang Orpheus server
python -m sglang.launch_server \
  --model-path ./models/orpheus_v1 \
  --dtype auto --quantization awq \
  --host 0.0.0.0 --port 30000 \
  --served-model-name orpheus \
  --speculative-algorithm ngram --speculative-num-steps 5

# Terminal 2: GhoulJamz backend
cd ghouljamz-server
uvicorn ghouljamz_server:app --host 0.0.0.0 --port 8000 --reload

# Terminal 3: Frontend
cd ghouljamz-app && npm run dev
# → http://localhost:5173
```
