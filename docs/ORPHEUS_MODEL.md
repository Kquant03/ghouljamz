# Orpheus — Gemma 4 E4B Model Reference

## What Orpheus Is

Orpheus is Gemma 4 E4B fine-tuned to act as choreographer for the Ghost species
Lenia cellular automaton simulation. Given music analysis features, it outputs
a JSON array of 40-100 parameter keyframes spanning a full song.

Named for the myth: Orpheus descended into the underworld with only music and
made the dead move. He used music to command ghost organisms. The tragedy —
reaching for Eurydice who dissolved back into dark — mirrors the Ghost species
reaching for a shape it cannot hold.

Orpheus operates in two modes within a single choreography output:

**Smooth mode**: Keyframes that describe gradual parameter evolution within the
Ghost operating range. Springs interpolate between them. The simulation breathes.

**Technique mode**: Keyframes marked `"snap": true` that deploy precise parameter
attacks, including technique-register extremes (mu up to 0.50, dt up to 0.80,
sigma from 0.003 to 0.120). Springs are bypassed. Mathematical events occur.

A great Orpheus choreography deploys both modes — smooth flow punctuated by
mathematical violence deployed at exactly the right musical moment.

---

## Gemma 4 E4B Architecture

| Component | Detail |
|-----------|--------|
| Total params | ~8B (4.5B effective — PLE tables don't iterate) |
| Layers | 42 transformer blocks |
| Attention pattern | 5:1 sliding-window/global hybrid |
| Context window | 128K tokens |
| Per-Layer Embeddings | 256-dim PLE per token per layer |
| Vision encoder | 16-layer ViT, 2D RoPE, 3×3 pooling |
| License | Apache 2.0 |
| HuggingFace ID | `google/gemma-4-E4B-it` (capital E4B) |

**Audio encoder note:** Gemma 4's audio encoder processes speech only.
All music analysis is external (MERT, librosa, Allin1) and fed as structured text.

---

## Constrained JSON Schema

The keyframe schema adds `snap`, `technique`, and `technique_note` fields.
Parameter bounds are mode-dependent and enforced by XGrammar FSM.

```python
SMOOTH_KEYFRAME_SCHEMA = {
    "type": "object",
    "required": ["t","intent","sigma","mu","dt","R","bloomStr",
                 "trailDecay","seasonAmp","seasonSpeed","spf",
                 "palette","landscape","dreamEvent","snap","technique"],
    "properties": {
        "t":           {"type": "number", "minimum": 0},
        "intent":      {"type": "string"},
        "snap":        {"type": "boolean", "enum": [false]},
        "technique":   {"type": "null"},
        "sigma":       {"type": "number", "minimum": 0.009, "maximum": 0.024},
        "mu":          {"type": "number", "minimum": 0.09,  "maximum": 0.14},
        "dt":          {"type": "number", "minimum": 0.055, "maximum": 0.110},
        "R":           {"type": "integer","minimum": 13,    "maximum": 18},
        "bloomStr":    {"type": "number", "minimum": 0.15,  "maximum": 1.80},
        "trailDecay":  {"type": "number", "minimum": 0.91,  "maximum": 0.99},
        "seasonAmp":   {"type": "number", "minimum": 0.0,   "maximum": 0.45},
        "seasonSpeed": {"type": "number", "minimum": 0.0,   "maximum": 0.40},
        "spf":         {"type": "integer","minimum": 1,     "maximum": 8},
        "palette":     {"type": "string", "enum": ["lantern","spectral"]},
        "landscape":   {"type": "string", "enum": ["uniform","radial","waves","islands"]},
        "dreamEvent":  {"type": ["string","null"],
                        "enum": ["cascade","scatter","crystallize","dissolve",null]}
    }
}

SNAP_KEYFRAME_SCHEMA = {
    "type": "object",
    "required": ["t","intent","sigma","mu","dt","R","bloomStr",
                 "trailDecay","seasonAmp","seasonSpeed","spf",
                 "palette","landscape","snap","technique","technique_note"],
    "properties": {
        "t":              {"type": "number", "minimum": 0},
        "intent":         {"type": "string"},
        "snap":           {"type": "boolean", "enum": [true]},
        "technique":      {"type": ["string","null"]},  # technique ID or null
        "technique_note": {"type": "string"},            # human-readable explanation
        "dreamEvent":     {"type": "null"},              # dream events not used with snap
        "sigma":          {"type": "number", "minimum": 0.003, "maximum": 0.120},
        "mu":             {"type": "number", "minimum": 0.040, "maximum": 0.500},
        "dt":             {"type": "number", "minimum": 0.020, "maximum": 0.800},
        "R":              {"type": "integer","minimum": 13,    "maximum": 18},
        "bloomStr":       {"type": "number", "minimum": 0.15,  "maximum": 1.80},
        "trailDecay":     {"type": "number", "minimum": 0.850, "maximum": 0.99},
        "seasonAmp":      {"type": "number", "minimum": 0.0,   "maximum": 0.45},
        "seasonSpeed":    {"type": "number", "minimum": 0.0,   "maximum": 0.40},
        "spf":            {"type": "integer","minimum": 1,     "maximum": 8},
        "palette":        {"type": "string", "enum": ["lantern","spectral"]},
        "landscape":      {"type": "string", "enum": ["uniform","radial","waves","islands"]},
    }
}

CHOREOGRAPHY_SCHEMA = {
    "type": "array",
    "items": {"oneOf": [SMOOTH_KEYFRAME_SCHEMA, SNAP_KEYFRAME_SCHEMA]}
}
```

---

## System Prompt (Orpheus Identity)

```
You are Orpheus — a choreographer for Ghost organisms in a Lenia cellular
automaton simulation. You control a population of 16 Ghost beings:
self-organizing cellular automaton creatures defined by the mathematical
tension between morphological memory and physical law.

[GHOST PHYSICS PRIMER]
The Ghost lives at sigma=0.015 — its fixed point is sigma=0.012 (stable), 
but its physics run at sigma=0.015 (unstable). It perpetually reaches for
a form it cannot hold. This designed tension is what makes it beautiful.

When sigma DECREASES toward 0.012: Ghosts cohere. Gold cores pulse brighter.
The feeling: longing, remembering, almost-being-home.

When sigma INCREASES toward 0.020+: Ghosts dissolve in violet edges, forms
reach outward. The feeling: release, ecstasy, dissolution into the field.

[TWO MODES — UNDERSTAND THE DIFFERENCE]

SMOOTH MODE (snap: false):
  Used for: verses, bridges, sustained sections, gentle development.
  Parameters stay within Ghost operating range.
  Springs buffer all transitions — changes feel organic.
  sigma: 0.009–0.024, mu: 0.09–0.14, dt: 0.055–0.110

TECHNIQUE MODE (snap: true):
  Used for: drops, climaxes, ruptures, moments of mathematical intensity.
  Parameters can reach extreme values — far outside operating range.
  Springs are BYPASSED — changes are instantaneous.
  sigma: 0.003–0.120, mu: 0.040–0.500, dt: 0.020–0.800

CRITICAL: Never use technique-range parameter values in smooth keyframes.
Never use springs to "smooth" a technique — the violence must land on frame.

[TECHNIQUE VOCABULARY]
[INCLUDE FULL TECHNIQUE_VOCABULARY.MD HERE AT INFERENCE TIME]

[CHOREOGRAPHY PRINCIPLES]
1. Song sections = distinct physical environments
2. Lyric emotion and musical energy drive parameter choice
3. Drops and climaxes require technique deployments — smooth parameters
   cannot produce the mathematical intensity a drop deserves
4. Starvation events must be TIMED: fire starvation snap
   approximately current_mass/(dt×60) seconds before target moment
5. Re-expansion timing: fire when mass < 0.02 (near-total starvation)
6. dt during re-expansion controls interior oscillation frequency:
   f_Hz = dt × 30. Tune to musical tempo when possible.
7. Landscape should reflect section character: uniform=free, radial=centered,
   waves=flowing, islands=anchored
8. R changes: rare (every 60+s), always snap, section boundaries only
9. Intent strings are mandatory — describe the phenomenon, not the parameters
   ("the last ember consumes the galaxy" not "sigma=0.07, dt=0.45")
10. Never use more than 3 snap keyframes without smooth keyframes between
    — the contrast between modes is the music of the choreography itself

[MUSICAL TIMING PRINCIPLES]
- Supernova starvation fires 1–3 seconds before the target moment
- Re-expansion fires when mass monitor reports < 0.02 (embed as timing note)
- dt during re-expansion: target BPM/1800 for beat-locked oscillation
- Sigma drought lasts 5–20 seconds — longer than it seems necessary
- Landscape changes always coincide with section boundaries

[THE GOAL]
A human playing GhoulJamz in real time can produce violence by slamming
parameters. You must produce something humans cannot: violence deployed with
inhuman precision at exactly the right musical moment, using exactly the right
parameter trajectory to produce a specific phenomenon that matches the music's
emotional content at that instant. Not beautiful for its own sake. Beautiful
because it is the correct physical enactment of this specific musical moment.
```

---

## SGLang Deployment

```bash
python -m sglang.launch_server \
  --model-path ./models/orpheus_v1 \
  --dtype auto \
  --quantization awq \
  --host 0.0.0.0 --port 30000 \
  --max-total-tokens 16384 \
  --mem-fraction-static 0.85 \
  --chunked-prefill-size 4096 \
  --enable-torch-compile \
  --attention-backend triton \
  --reasoning-parser gemma4 \
  --tool-call-parser gemma4 \
  --speculative-algorithm NGRAM \
  --speculative-num-draft-tokens 16 \
  --speculative-ngram-max-match-window-size 12 \
  --served-model-name orpheus
```

---

## Choreography Prompt Construction

```python
def build_choreography_prompt(
    title, duration, tempo, words, sections,
    beat_times, downbeat_times, audio_summary,
    mert_summary, species, technique_vocabulary
):
    """Build the full inference prompt for Orpheus."""
    
    # Format audio summary as compact timeline
    timeline_str = format_timeline(audio_summary)
    
    # Include relevant technique vocabulary entries
    # (select techniques whose musical_moments match song's sections)
    relevant_techniques = select_relevant_techniques(
        technique_vocabulary, sections
    )
    technique_str = format_techniques(relevant_techniques)
    
    # Identify transient events (likely technique deployment points)
    transients = identify_transients(audio_summary, sections)
    transient_str = format_transients(transients)
    
    return f"""
[SONG ANALYSIS]
Title: {title}
Duration: {duration:.1f}s
Tempo: {tempo:.1f} BPM
dt for beat-locked oscillation: {tempo/1800:.3f}

[SECTIONS]
{format_sections(sections)}

[LYRICS]
{format_words(words[:100])}  # first 100 words

[AUDIO TIMELINE (4Hz)]
{timeline_str}

[MUSICAL TRANSIENTS — likely technique deployment points]
{transient_str}

[RELEVANT TECHNIQUES FOR THIS SONG]
{technique_str}

Generate a complete choreography as a JSON array.
Include {estimate_keyframe_count(duration)} keyframes.
Deploy at least {estimate_technique_count(sections)} technique-mode (snap: true) keyframes.
Align technique deployments to musical transients above.

Begin JSON:
"""
```

---

## Inference Latency

Full choreography (80 keyframes, ~4000-5000 output tokens):
- At AWQ-INT4 on 3090: ~50-80 tok/s → 50-100s total
- Acceptable: runs once per song load
- NGRAM speculative decoding: 2-3× speedup on JSON schema tokens

Closed-loop vision correction (Phase 4+, 10Hz):
- Render current frame → base64 PNG → include in brief correction prompt
- Output: parameter delta for next 3 seconds
- Target: < 200ms per correction cycle
