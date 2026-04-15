"""
Phase 1: QLoRA Supervised Fine-Tuning of Gemma 4 E4B → Orpheus
See docs/TRAINING_PIPELINE.md for full configuration rationale.
"""
import torch, json
from unsloth import FastLanguageModel
from trl import SFTTrainer, SFTConfig
from datasets import load_dataset, Dataset

MODEL_NAME     = "google/gemma-4-e4b-it"
MAX_SEQ_LENGTH = 8192
OUTPUT_DIR     = "./models/orpheus_v1_sft"
DATASET_PATH   = "./data/ghouljamz_training_dataset.jsonl"

# ── Load model with Unsloth QLoRA ────────────────────
model, tokenizer = FastLanguageModel.from_pretrained(
    model_name=MODEL_NAME,
    max_seq_length=MAX_SEQ_LENGTH,
    dtype=torch.bfloat16,
    load_in_4bit=True,
)

model = FastLanguageModel.get_peft_model(
    model,
    r=16,
    target_modules=["q_proj","k_proj","v_proj","o_proj",
                    "gate_proj","up_proj","down_proj"],
    lora_alpha=32,
    lora_dropout=0.05,
    bias="none",
    use_gradient_checkpointing="unsloth",  # 30% less VRAM
    random_state=42,
)

# ── Format training examples ─────────────────────────
def format_example(example: dict) -> str:
    """Gemma 4 chat format with music features → JSON choreography."""
    from sys import path; path.insert(0, '../ghouljamz-server')
    from orpheus_client import build_choreography_prompt
    prompt   = build_choreography_prompt(**example["input"])
    response = json.dumps(example["output"], separators=(',', ':'))
    return f"<bos><|turn>user\n{prompt}<turn|>\n<|turn>model\n{response}<turn|><eos>"

raw      = load_dataset("json", data_files=DATASET_PATH, split="train")
texts    = [format_example(ex) for ex in raw]
dataset  = Dataset.from_dict({"text": texts})
split    = dataset.train_test_split(test_size=0.05, seed=42)

# ── Trainer ──────────────────────────────────────────
trainer = SFTTrainer(
    model=model,
    tokenizer=tokenizer,
    train_dataset=split["train"],
    eval_dataset=split["test"],
    args=SFTConfig(
        dataset_text_field="text",
        max_seq_length=MAX_SEQ_LENGTH,
        per_device_train_batch_size=1,
        gradient_accumulation_steps=8,   # effective batch=8
        num_train_epochs=3,
        warmup_ratio=0.05,
        learning_rate=2e-4,
        lr_scheduler_type="cosine",
        optim="adamw_8bit",
        weight_decay=0.01,
        bf16=True,
        logging_steps=25,
        eval_steps=200,
        save_steps=500,
        output_dir=OUTPUT_DIR,
        report_to="tensorboard",
        load_best_model_at_end=True,
        metric_for_best_model="eval_loss",
    ),
)

print("Starting Phase 1 SFT training...")
print(f"Expected: ~18-24h on RTX 3090 for 5K examples × 3 epochs")
print(f"Target eval loss: <1.1")
trainer.train()
trainer.save_model(OUTPUT_DIR)
tokenizer.save_pretrained(OUTPUT_DIR)
print(f"✓ SFT complete → {OUTPUT_DIR}")
