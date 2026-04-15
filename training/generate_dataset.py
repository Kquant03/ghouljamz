"""
Synthetic Training Dataset Generation
See docs/TRAINING_PIPELINE.md for dataset construction strategy.
Target: 5,000-10,000 examples at quality > 0.55.
"""
import json, asyncio, numpy as np
from pathlib import Path
from datasets import load_dataset
import sys; sys.path.insert(0, '../ghouljamz-server')

QUALITY_THRESHOLD = 0.55
OUTPUT_PATH = "./data/ghouljamz_training_dataset.jsonl"
TARGET_SIZE = 5000


async def process_track(audio_path: str, genre: str, out_file) -> bool:
    """Analyze track, generate choreography, quality-filter, write."""
    try:
        from audio_pipeline import analyze_audio
        result = await asyncio.get_event_loop().run_in_executor(
            None, analyze_audio, audio_path, Path(audio_path).stem, ""
        )
        for i, section in enumerate(result['sections']):
            if section['end'] - section['start'] < 8.0:
                continue
            section_timeline = [
                f for f in result['audio_timeline']
                if section['start'] <= f['t'] <= section['end']
            ]
            if not section_timeline:
                continue
            section_words = [
                w for w in result['words']
                if section['start'] <= w['start'] <= section['end']
            ]
            # Quality check via CMA-ES score
            kfs = [kf for kf in result['keyframes']
                   if section['start'] <= kf['t'] <= section['end']]
            if not kfs:
                continue
            score = np.mean([kf.get('cmaes_score', 0) for kf in kfs])
            if score < QUALITY_THRESHOLD:
                continue

            example = {
                "id":           f"{Path(audio_path).stem}_{section['label']}_{i}",
                "source":       "FMA",
                "genre":        genre,
                "section_type": section['label'],
                "quality_score":round(float(score), 4),
                "input": {
                    "title":         Path(audio_path).stem,
                    "duration":      round(section['end'] - section['start'], 1),
                    "tempo":         result['tempo'],
                    "sections":      [section],
                    "lyrics":        section_words[:40],
                    "audio_summary": section_timeline[::4][:10],
                },
                "output": kfs,
            }
            out_file.write(json.dumps(example) + '\n')
            return True
    except Exception as e:
        print(f"  [skip] {Path(audio_path).name}: {e}")
        return False


async def main():
    Path("./data").mkdir(exist_ok=True)
    print(f"Building dataset → {OUTPUT_PATH}")
    print(f"Target: {TARGET_SIZE} examples at quality > {QUALITY_THRESHOLD}")

    # Load FMA metadata (adjust to your local FMA path)
    # fma = load_dataset("benjamin-paine/free-music-archive-full", split="train")

    processed = 0
    with open(OUTPUT_PATH, 'w') as f:
        # Replace with actual FMA iteration
        print("Configure FMA/Jamendo path in generate_dataset.py line ~60")
        # for sample in fma:
        #     if processed >= TARGET_SIZE: break
        #     success = await process_track(sample['audio_path'], sample['genre'], f)
        #     if success: processed += 1

    print(f"✓ Dataset complete: {processed} examples → {OUTPUT_PATH}")


if __name__ == "__main__":
    asyncio.run(main())
