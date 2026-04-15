#!/usr/bin/env python3
"""
MERT-v1-330M embedding worker — runs in isolated .venv-mert.
Called as subprocess from audio_pipeline.py.

Usage:
    .venv-mert/bin/python mert_worker.py <audio_path> <output_dim> <output_json_path>
"""
import sys, json, librosa, torch, numpy as np

def main():
    audio_path   = sys.argv[1]
    output_dim   = int(sys.argv[2])
    output_path  = sys.argv[3]
    mert_model   = "m-a-p/MERT-v1-330M"

    from transformers import Wav2Vec2FeatureExtractor, AutoModel
    processor = Wav2Vec2FeatureExtractor.from_pretrained(mert_model, trust_remote_code=True)
    model     = AutoModel.from_pretrained(mert_model, trust_remote_code=True).cuda().eval()

    y, sr = librosa.load(audio_path, sr=processor.sampling_rate)
    with torch.no_grad():
        inputs  = processor(y, sampling_rate=sr, return_tensors="pt")
        inputs  = {k: v.cuda() for k, v in inputs.items()}
        outputs = model(**inputs, output_hidden_states=True)

    embs     = outputs.last_hidden_state[0].cpu().numpy()   # (T, 1024) at 75Hz
    factor   = 75
    n        = (len(embs) // factor) * factor
    compressed = embs[:n].reshape(-1, factor, 1024).mean(axis=1)

    result = [
        {"t": float(i), "emb": compressed[i][:output_dim].tolist()}
        for i in range(len(compressed))
    ]
    with open(output_path, "w") as f:
        json.dump(result, f)

if __name__ == "__main__":
    main()
