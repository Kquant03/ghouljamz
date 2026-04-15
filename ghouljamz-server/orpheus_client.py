"""
Orpheus Client — SGLang HTTP API with constrained JSON decoding.
See docs/ORPHEUS_MODEL.md for full model spec and prompt design.
"""
import json
import numpy as np
from openai import AsyncOpenAI
from config import SGLANG_URL, ORPHEUS_MODEL, ORPHEUS_TEMP, ORPHEUS_MAX_TOKS

client = AsyncOpenAI(base_url=SGLANG_URL, api_key="none")

# ── JSON Schema (XGrammar constrained decoding) ──────
KEYFRAME_SCHEMA = {
    "type": "array",
    "items": {
        "type": "object",
        "required": ["t","intent","sigma","mu","dt","R","bloomStr",
                     "trailDecay","seasonAmp","seasonSpeed","spf",
                     "palette","landscape","dreamEvent"],
        "properties": {
            "t":           {"type": "number", "minimum": 0},
            "intent":      {"type": "string", "maxLength": 120},
            "sigma":       {"type": "number", "minimum": 0.009, "maximum": 0.024},
            "mu":          {"type": "number", "minimum": 0.09,  "maximum": 0.14},
            "dt":          {"type": "number", "minimum": 0.055, "maximum": 0.11},
            "R":           {"type": "integer","minimum": 13,    "maximum": 18},
            "bloomStr":    {"type": "number", "minimum": 0.15,  "maximum": 1.8},
            "trailDecay":  {"type": "number", "minimum": 0.91,  "maximum": 0.99},
            "seasonAmp":   {"type": "number", "minimum": 0.0,   "maximum": 0.45},
            "seasonSpeed": {"type": "number", "minimum": 0.0,   "maximum": 0.40},
            "spf":         {"type": "integer","minimum": 1,     "maximum": 8},
            "palette":     {"type": "string", "enum": ["lantern","spectral"]},
            "landscape":   {"type": "string", "enum": ["uniform","radial","waves","islands"]},
            "dreamEvent":  {"type": ["string","null"],
                           "enum": ["cascade","scatter","crystallize", None]},
        }
    }
}


def build_choreography_prompt(
    title: str,
    duration: float,
    tempo: float,
    words: list[dict],
    sections: list[dict],
    beat_times: list[float],
    downbeat_times: list[float],
    audio_summary: list[dict],
    mert_summary: list[dict],
    species: str = "ghost",
) -> str:
    """
    Construct the full Orpheus prompt.
    See docs/ORPHEUS_MODEL.md for system prompt and choreography principles.
    """
    # Format lyrics with timestamps
    lyric_lines, cur = [], []
    for w in words:
        cur.append(f"[{w['start']:.1f}]{w['word']}")
        if len(cur) >= 8 or w["word"].endswith(('.', '!', '?')):
            lyric_lines.append(" ".join(cur)); cur = []
    if cur: lyric_lines.append(" ".join(cur))

    # Audio character summary
    avg_bass = np.mean([f["bass"] for f in audio_summary]) if audio_summary else 0.3
    avg_high = np.mean([f["high"] for f in audio_summary]) if audio_summary else 0.3
    avg_rms  = np.mean([f["rms"]  for f in audio_summary]) if audio_summary else 0.3
    energy   = "heavy" if avg_rms > 0.5 else ("moderate" if avg_rms > 0.25 else "light")
    bright   = "bright/sparkly" if avg_high > 0.3 else "dark/warm"
    bass_ch  = "bass-heavy" if avg_bass > 0.4 else "light bass"

    sections_str = " | ".join(f"{s['label']}@{s['start']:.0f}-{s['end']:.0f}s" for s in sections)
    bars_str = ", ".join(f"{t:.1f}" for t in downbeat_times[:20])

    return f"""You are Orpheus — choreographer for Ghost organisms (Orbium unicaudatus ignis var. phantasma)
in a Lenia cellular automaton simulation. Compose 40-70 parameter keyframes for this song.

GHOST PHYSICS (critical — read before generating):
sigma DECREASES → 0.012: Gold cores cohere, forms clarify. Feel: longing, almost-home.
sigma INCREASES → 0.020: Violet dissolution, forms reach. Feel: release, ecstasy.
dt LOW (0.055): Dreamy slow motion. dt HIGH (0.10): Frantic edge-of-chaos.
bloomStr HIGH: Emotional glow. trailDecay HIGH (0.98-0.99): Long iridescent afterimages.
seasonAmp HIGH: Breathing rhythm. CASCADE event: spawn new ghost organisms.
Landscape changes alter WHERE ghosts can cohere — change at section boundaries.
NEVER change R more than once per 60s. R changes are expensive.
SAFETY: sigma must stay in [0.009, 0.024]. Outside = death or boredom.

SONG: "{title or 'Untitled'}"
DURATION: {duration:.1f}s | TEMPO: {tempo:.1f} BPM
CHARACTER: {energy} · {bright} · {bass_ch}
BAR MARKERS: {bars_str}

STRUCTURE:
{sections_str}

LYRICS:
{chr(10).join(lyric_lines[:60])}

AUDIO PROFILE (every {max(1, len(audio_summary)//20):.0f}s):
{json.dumps([{"t":round(f["t"],1),"bass":round(f["bass"],2),"high":round(f["high"],2),
              "rms":round(f["rms"],2)} for f in audio_summary[:20]], separators=(',',':'))}

OUTPUT: JSON array only. No preamble. No markdown. First keyframe t=0.0.
Last keyframe within 5s of {duration:.1f}s."""


async def generate_choreography(
    title, duration, tempo, words, sections,
    beat_times, downbeat_times, audio_summary, mert_summary,
    species="ghost",
) -> list[dict]:
    """Call Orpheus via SGLang with constrained JSON schema."""
    prompt = build_choreography_prompt(
        title, duration, tempo, words, sections,
        beat_times, downbeat_times, audio_summary, mert_summary, species
    )
    response = await client.chat.completions.create(
        model=ORPHEUS_MODEL,
        messages=[{"role": "user", "content": prompt}],
        temperature=ORPHEUS_TEMP,
        max_tokens=ORPHEUS_MAX_TOKS,
        extra_body={
            "response_format": {
                "type": "json_schema",
                "json_schema": {
                    "name": "lenia_choreography",
                    "schema": KEYFRAME_SCHEMA,
                    "strict": True,
                }
            }
        }
    )
    return json.loads(response.choices[0].message.content)
