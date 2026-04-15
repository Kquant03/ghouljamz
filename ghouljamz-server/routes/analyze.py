"""POST /analyze — full song pre-analysis endpoint."""
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
import asyncio, tempfile, os
from pathlib import Path

router = APIRouter()

@router.post("/analyze")
async def analyze_song(
    audio: UploadFile = File(...),
    title: str = Form(default=""),
    known_lyrics: str = Form(default=""),
    species: str = Form(default="ghost"),  # ghost | ecosystem_dv | expanded
):
    """
    Full song pre-analysis. Returns choreography JSON.
    Runs: Demucs → WhisperX → Allin1 → librosa → MERT → Orpheus → CMA-ES
    See docs/AUDIO_PIPELINE.md for full pipeline specification.
    """
    suffix = Path(audio.filename).suffix or ".mp3"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(await audio.read())
        tmp_path = tmp.name

    try:
        from audio_pipeline import analyze_audio
        result = await asyncio.get_event_loop().run_in_executor(
            None, analyze_audio, tmp_path, title, known_lyrics, species
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        os.unlink(tmp_path)
