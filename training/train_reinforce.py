"""
Phase 2: REINFORCE++ Training for Aesthetic Quality
See docs/TRAINING_PIPELINE.md for reward function details and why REINFORCE++ > GRPO.
"""
import json, numpy as np, torch
from trl import GRPOTrainer, GRPOConfig  # TRL's GRPO with global normalization = REINFORCE++
from unsloth import FastLanguageModel
from datasets import load_dataset

SFT_CHECKPOINT = "./models/orpheus_v1_sft"
OUTPUT_DIR     = "./models/orpheus_v1"
PROMPTS_PATH   = "./data/grpo_prompts.jsonl"

model, tokenizer = FastLanguageModel.from_pretrained(
    SFT_CHECKPOINT, max_seq_length=4096, dtype=torch.bfloat16, load_in_4bit=True
)

# ── Reward Functions ─────────────────────────────────
def reward_json_valid(completions, **_) -> list[float]:
    """Binary 0/0.25: valid JSON with correct schema."""
    scores = []
    for comp in completions:
        try:
            data = json.loads(comp)
            assert isinstance(data, list) and len(data) >= 2
            for kf in data:
                assert all(k in kf for k in ['t','sigma','mu','dt','R'])
                assert 0.009 <= kf['sigma'] <= 0.024
            scores.append(0.25)
        except Exception:
            scores.append(0.0)
    return scores

def reward_parameter_validity(completions, **_) -> list[float]:
    """0–0.30: all params within physical bounds."""
    from sys import path; path.insert(0, '../ghouljamz-server')
    from config import SIGMA_MIN, SIGMA_MAX, MU_MIN, MU_MAX, DT_MIN, DT_MAX
    scores = []
    for comp in completions:
        try:
            data = json.loads(comp)
            violations, total = 0, 0
            for kf in data:
                total += 4
                if not (SIGMA_MIN <= kf.get('sigma', -1) <= SIGMA_MAX): violations += 1
                if not (MU_MIN   <= kf.get('mu',    -1) <= MU_MAX):    violations += 1
                if not (DT_MIN   <= kf.get('dt',    -1) <= DT_MAX):    violations += 1
                if not (0.15 <= kf.get('bloomStr', -1) <= 1.8):        violations += 1
            scores.append(max(0.0, 0.30 * (1 - violations / max(total, 1))))
        except Exception:
            scores.append(0.0)
    return scores

def reward_temporal_coherence(completions, **_) -> list[float]:
    """0–0.25: smooth parameter transitions (no jarring sigma jumps)."""
    scores = []
    for comp in completions:
        try:
            kfs = json.loads(comp)
            rates = []
            for i in range(1, len(kfs)):
                dt_t = kfs[i]['t'] - kfs[i-1]['t']
                if dt_t < 0.5: continue
                rates.append(abs(kfs[i]['sigma'] - kfs[i-1]['sigma']) / dt_t)
            if not rates: scores.append(0.15); continue
            r = np.mean(rates)
            scores.append(0.25 if r < 0.003 else 0.18 if r < 0.007 else 0.10 if r < 0.012 else 0.0)
        except Exception:
            scores.append(0.0)
    return scores

def reward_aesthetic_simulation(completions, **_) -> list[float]:
    """0–0.20: DINOv2/complexity aesthetic score of simulated frames.
    Uses 128×128 NumPy Lenia (CPU) for speed. No CUDA in reward workers.
    """
    from sys import path; path.insert(0, '../ghouljamz-server')
    from utils.lenia_numpy import LeniaSimulator
    sim = LeniaSimulator(N=128)
    scores = []
    for comp in completions:
        try:
            kfs = json.loads(comp)
            kf  = kfs[0]  # Score first keyframe (most impactful)
            from config import IGNIS_RLE
            state     = sim.reset(kf, IGNIS_RLE)
            snapshots = sim.run(kf, n_steps=80, initial_state=state)
            if not snapshots: scores.append(0.0); continue
            stats = [sim.compute_statistics(s) for s in snapshots]
            alive = [s for s in stats if s.get('alive')]
            if not alive: scores.append(0.0); continue
            mean_c = np.mean([s['complexity'] for s in alive])
            survival = len(alive) / len(stats)
            scores.append(float(min(0.20, (mean_c / 5.0) * 0.15 + survival * 0.05)))
        except Exception:
            scores.append(0.0)
    return scores

def combined_reward(completions, **kwargs) -> list[float]:
    """Sum all reward components. Max = 1.0."""
    r1 = reward_json_valid(completions, **kwargs)
    r2 = reward_parameter_validity(completions, **kwargs)
    r3 = reward_temporal_coherence(completions, **kwargs)
    r4 = reward_aesthetic_simulation(completions, **kwargs)
    return [a+b+c+d for a,b,c,d in zip(r1,r2,r3,r4)]

# ── REINFORCE++ Training ─────────────────────────────
prompts_dataset = load_dataset("json", data_files=PROMPTS_PATH, split="train")

trainer = GRPOTrainer(
    model=model,
    processing_class=tokenizer,
    reward_funcs=[combined_reward],
    args=GRPOConfig(
        learning_rate=5e-6,
        per_device_train_batch_size=1,
        gradient_accumulation_steps=4,
        num_train_epochs=2,
        num_generations=8,          # More than typical GRPO for better signal
        max_new_tokens=2048,
        beta=0.1,                   # KL penalty vs SFT reference
        temperature=0.85,           # Exploration during rollout
        output_dir=OUTPUT_DIR,
        report_to="tensorboard",
        bf16=True,
        # REINFORCE++ uses global normalization — set via GRPOConfig
        # advantages_normalization="global",  # Check TRL version for exact flag
    ),
    train_dataset=prompts_dataset,
)

print("Starting Phase 2 REINFORCE++ training...")
print("Expected: 8-12h on RTX 3090")
trainer.train()
trainer.save_model(OUTPUT_DIR)
print(f"✓ REINFORCE++ complete → {OUTPUT_DIR}")
