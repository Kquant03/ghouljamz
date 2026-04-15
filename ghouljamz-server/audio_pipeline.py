"""
GhoulJamz Audio Analysis Pipeline
See docs/AUDIO_PIPELINE.md for complete tool specifications.
Pipeline: Demucs → WhisperX → Allin1 → Beat This! → librosa → MERT → Orpheus → CMA-ES
"""
import librosa
import numpy as np
import json
import torch
from pathlib import Path
from typing import Optional

from config import (
    AUDIO_SR, HOP_LENGTH, FFT_SIZE, OUTPUT_FPS,
    MERT_MODEL, MERT_OUTPUT_DIM,
    WHISPER_MODEL, WHISPER_DEVICE, WHISPER_COMPUTE,
)


def analyze_audio(
    audio_path: str,
    title: str = "",
    known_lyrics: str = "",
    species: str = "ghost",
) -> dict:
    """
    Full pre-analysis pipeline. ~15s on RTX 3090.
    Returns complete choreography dict for frontend.
    """
    print(f"[analyze] {Path(audio_path).name}")

    print("  [1/7] Demucs source separation...")
    vocal_path = separate_vocals(audio_path)

    print("  [2/7] WhisperX lyric transcription...")
    words = transcribe_lyrics(vocal_path, known_lyrics)

    print("  [3/7] Allin1 structure analysis...")
    structure = analyze_structure(audio_path)

    print("  [4/7] Beat This! validation...")
    validated_beats = validate_beats(audio_path, structure.beats, structure.downbeats, structure.bpm)

    print("  [5/7] librosa spectral features...")
    features = extract_features(audio_path)

    print("  [6/7] MERT semantic embeddings...")
    mert_embeddings = compute_mert_embeddings(audio_path)

    print("  [7a/7] Orpheus choreography generation...")
    from orpheus_client import generate_choreography
    choreography_raw = generate_choreography(
        title=title,
        duration=features["duration"],
        tempo=validated_beats["bpm"],
        words=words,
        sections=[{"start": s.start, "end": s.end, "label": s.label}
                  for s in structure.segments],
        beat_times=validated_beats["beats"],
        downbeat_times=validated_beats["downbeats"],
        audio_summary=features["summary_4hz"],
        mert_summary=mert_embeddings,
        species=species,
    )

    print("  [7b/7] CMA-ES keyframe refinement...")
    from evaluator import refine_keyframes
    choreography_refined = refine_keyframes(choreography_raw, features["timeline_4hz"])

    return {
        "title": title,
        "duration": features["duration"],
        "tempo": validated_beats["bpm"],
        "beat_times": validated_beats["beats"],
        "downbeat_times": validated_beats["downbeats"],
        "sections": [{"start": s.start, "end": s.end, "label": s.label}
                     for s in structure.segments],
        "words": words,
        "audio_timeline": features["timeline_4hz"],
        "keyframes": choreography_refined,
        "species_preset": species,
        "cmaes_scores": [kf.get("cmaes_score", 0.0) for kf in choreography_refined],
    }


def separate_vocals(audio_path: str) -> str:
    """Demucs 4-stem separation → vocals stem path."""
    import subprocess, tempfile
    out_dir = tempfile.mkdtemp()
    subprocess.run([
        "python", "-m", "demucs", "--two-stems=vocals",
        "-o", out_dir, audio_path
    ], check=True, capture_output=True)
    track_name = Path(audio_path).stem
    vocal_path = Path(out_dir) / "htdemucs" / track_name / "vocals.wav"
    return str(vocal_path)


def transcribe_lyrics(vocal_path: str, known_lyrics: str = "") -> list[dict]:
    """WhisperX word-level alignment. See docs/AUDIO_PIPELINE.md."""
    import whisperx
    device = WHISPER_DEVICE
    model = whisperx.load_model(WHISPER_MODEL, device=device, compute_type=WHISPER_COMPUTE)
    audio = whisperx.load_audio(vocal_path)
    result = model.transcribe(audio, batch_size=16)
    model_a, metadata = whisperx.load_align_model(
        language_code=result.get("language", "en"), device=device
    )
    result = whisperx.align(result["segments"], model_a, metadata, audio, device=device)
    words = []
    for seg in result.get("segments", []):
        for w in seg.get("words", []):
            words.append({
                "word":  w["word"].strip(),
                "start": round(w.get("start", 0), 3),
                "end":   round(w.get("end",   0), 3),
                "score": round(w.get("score", 0.9), 3),
            })
    return words


def analyze_structure(audio_path: str):
    """Allin1 joint beat/structure analysis."""
    import allin1
    return allin1.analyze(audio_path)


def validate_beats(audio_path: str, allin1_beats, allin1_downbeats, allin1_bpm) -> dict:
    """
    Beat This! validation/override of Allin1 beats.
    Critical for complex meter (5/4, 7/8) and rubato classical.
    """
    try:
        from beat_this.inference import File2Beats
        predictor = File2Beats(checkpoint_path="final0", device="cuda", dbn=False)
        bt_beats, bt_downbeats = predictor(audio_path)
        # Use Beat This! if it found significantly different beats
        if abs(len(bt_beats) - len(allin1_beats)) > len(allin1_beats) * 0.1:
            return {"beats": list(bt_beats), "downbeats": list(bt_downbeats), "bpm": allin1_bpm}
    except Exception:
        pass
    return {"beats": list(allin1_beats), "downbeats": list(allin1_downbeats), "bpm": allin1_bpm}


def extract_features(audio_path: str) -> dict:
    """librosa spectral feature extraction → 4Hz timeline."""
    y, sr = librosa.load(audio_path, sr=AUDIO_SR)
    hop = HOP_LENGTH
    duration = librosa.get_duration(y=y, sr=sr)

    stft = np.abs(librosa.stft(y, hop_length=hop, n_fft=FFT_SIZE))
    freqs = librosa.fft_frequencies(sr=sr, n_fft=FFT_SIZE)

    def band(fmin, fmax):
        mask = (freqs >= fmin) & (freqs < fmax)
        e = stft[mask, :].mean(axis=0)
        return e / (e.max() + 1e-8)

    bass   = band(20,   250)
    lo_mid = band(250,  1000)
    mid    = band(1000, 4000)
    high   = band(4000, 20000)
    rms      = librosa.feature.rms(y=y, hop_length=hop)[0]
    centroid = np.clip(librosa.feature.spectral_centroid(y=y, sr=sr, hop_length=hop)[0] / 8000, 0, 1)
    flux     = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
    flux_n   = flux / (flux.max() + 1e-8)

    fps = sr / hop
    factor = int(round(fps / OUTPUT_FPS))
    def compress(arr):
        n = (len(arr) // factor) * factor
        return arr[:n].reshape(-1, factor).mean(axis=1)

    arrs = list(map(compress, [bass, lo_mid, mid, high, rms, flux_n, centroid]))
    n_frames = min(len(a) for a in arrs)
    timeline = [
        {
            "t":       round(i / OUTPUT_FPS, 3),
            "bass":    round(float(arrs[0][i]), 4),
            "lo_mid":  round(float(arrs[1][i]), 4),
            "mid":     round(float(arrs[2][i]), 4),
            "high":    round(float(arrs[3][i]), 4),
            "rms":     round(float(arrs[4][i]), 4),
            "flux":    round(float(arrs[5][i]), 4),
            "centroid":round(float(arrs[6][i]), 4),
        }
        for i in range(n_frames)
    ]
    summary_step = max(1, len(timeline) // 60)
    return {
        "duration": round(float(duration), 2),
        "timeline_4hz": timeline,
        "summary_4hz": timeline[::summary_step],
    }


def compute_mert_embeddings(audio_path: str) -> list[dict]:
    """MERT-v1-330M embeddings via isolated subprocess.

    MERT requires transformers==4.38 which conflicts with whisperx>=3.8
    (needs transformers>=4.48). Runs in .venv-mert to avoid the conflict.
    Worker script: ghouljamz-server/mert_worker.py
    Venv created by setup.sh: <repo_root>/.venv-mert
    """
    import subprocess, tempfile, json as _json
    from pathlib import Path as _Path

    worker   = _Path(__file__).parent / "mert_worker.py"
    venv_py  = _Path(__file__).parent.parent / ".venv-mert" / "bin" / "python"

    with tempfile.NamedTemporaryFile(suffix=".json", delete=False) as tmp:
        out_path = tmp.name

    subprocess.run(
        [str(venv_py), str(worker), audio_path, str(MERT_OUTPUT_DIM), out_path],
        check=True,
    )
    with open(out_path) as f:
        return _json.load(f)
