"""
Phase 3: KTO Preference Learning from Binary User Feedback
arXiv:2402.01306 — Kahneman-Tversky Optimization — ICML 2024

Data format (training/kto/data/kto_labels.jsonl):
  {"prompt": "...", "completion": "[{sigma:...}]", "label": true}  <- beautiful
  {"prompt": "...", "completion": "[{sigma:...}]", "label": false} <- not beautiful

Collect by showing users 30s Lenia clips and recording thumbs up/down.
Target: 500-2,000 labeled examples.
"""
import sys, json
from pathlib import Path
sys.path.insert(0, "../../ghouljamz-server")
import torch
from unsloth import FastLanguageModel
from trl import KTOTrainer, KTOConfig
from datasets import Dataset

RL_CHECKPOINT = "../../models/orpheus_v1_rl"
OUTPUT_DIR    = "../../models/orpheus_v1"
KTO_DATA_PATH = "./data/kto_labels.jsonl"

if not Path(KTO_DATA_PATH).exists():
    print(f"ERROR: {KTO_DATA_PATH} not found.")
    print("Create by collecting user binary ratings on Lenia visualization clips.")
    sys.exit(1)

model, tokenizer = FastLanguageModel.from_pretrained(
    model_name=RL_CHECKPOINT,
    max_seq_length=4096,
    dtype=torch.bfloat16,
    load_in_4bit=True,
)

records = [json.loads(l) for l in open(KTO_DATA_PATH)]
records = [{"prompt": r["prompt"], "completion": r["completion"],
            "label": bool(r["label"])} for r in records]
pos = sum(r["label"] for r in records)
print(f"Loaded {len(records)} labels ({pos} positive, {len(records)-pos} negative)")

dataset = Dataset.from_list(records)
split   = dataset.train_test_split(test_size=min(0.1, 50/max(len(records),1)), seed=42)

config = KTOConfig(
    output_dir=OUTPUT_DIR,
    num_train_epochs=2,
    per_device_train_batch_size=2,
    gradient_accumulation_steps=4,
    learning_rate=2e-5,
    beta=0.1,
    desirable_weight=1.0,
    undesirable_weight=1.0,
    max_length=4096,
    max_prompt_length=2048,
    bf16=True,
    optim="adamw_8bit",
    report_to="tensorboard",
    logging_steps=10,
    eval_steps=100,
    save_steps=200,
    load_best_model_at_end=True,
)

trainer = KTOTrainer(
    model=model,
    args=config,
    processing_class=tokenizer,
    train_dataset=split["train"],
    eval_dataset=split["test"],
)

print("Phase 3 KTO training... expected 2-4h on RTX 3090")
trainer.train()
trainer.save_model(OUTPUT_DIR)
tokenizer.save_pretrained(OUTPUT_DIR)
print(f"Production model -> {OUTPUT_DIR}")
