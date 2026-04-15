"""
GhoulJamz — Master Configuration
All magic numbers live here. Never hardcode in other modules.
See docs/GHOST_SPECIES.md for parameter rationale.
"""
import os

# ── Lenia simulation ────────────────────────────────
N_GRID       = 256
DISPLAY_SIZE = 560
BLOOM_SCALE  = 4        # Bloom downscale factor (N/BLOOM_SCALE)

# ── Ghost species defaults ───────────────────────────
GHOST_R          = 15
GHOST_MU         = 0.11
GHOST_SIGMA      = 0.015
GHOST_T          = 12          # T=12, dt=1/12=0.0833
GHOST_DT         = 1 / 12
GHOST_COUNT      = 16
GHOST_SPF        = 4
GHOST_BLOOM      = 0.55
GHOST_TRAIL      = 0.96
GHOST_SEASON_AMP = 0.0
GHOST_SEASON_SPD = 0.0

# ── Parameter bounds (for normalization + validation) ──
SIGMA_MIN, SIGMA_MAX       = 0.009, 0.024
MU_MIN,    MU_MAX          = 0.09,  0.14
DT_MIN,    DT_MAX          = 0.055, 0.11
R_MIN,     R_MAX           = 13,    18
BLOOM_MIN, BLOOM_MAX       = 0.15,  1.8
TRAIL_MIN, TRAIL_MAX       = 0.91,  0.99
SAMP_MIN,  SAMP_MAX        = 0.0,   0.45
SSPD_MIN,  SSPD_MAX        = 0.0,   0.40
SPF_MIN,   SPF_MAX         = 1,     8
COUNT_MIN, COUNT_MAX       = 4,     20

# ── Audio analysis ───────────────────────────────────
AUDIO_SR       = 22050
HOP_LENGTH     = 512       # ~23ms per frame, ~43fps
FFT_SIZE       = 2048
ANALYSIS_FPS   = 22050 / 512   # ~43 Hz native
OUTPUT_FPS     = 4              # Timeline compression target
MERT_MODEL     = "m-a-p/MERT-v1-330M"
MERT_OUTPUT_DIM = 32            # Keep first N dims per layer (post-PCA)
WHISPER_MODEL  = "large-v3"
WHISPER_DEVICE = "cuda"
WHISPER_COMPUTE = "float16"

# ── Aesthetic scoring weights ────────────────────────
DINO_WEIGHT       = 0.35
CLIP_WEIGHT       = 0.20
COMPLEXITY_WEIGHT = 0.20
MASS_WEIGHT       = 0.10
NOVELTY_WEIGHT    = 0.10
SURVIVAL_WEIGHT   = 0.05
OPTIMAL_MASS      = 0.15   # Ghost population healthy mass

# ── CMA-ES optimization ──────────────────────────────
CMA_POPULATION     = 12
CMA_SIGMA_INIT     = 0.15
CMA_GENERATIONS    = 25
CMA_N_STEPS        = 150        # Lenia steps per evaluation
CMA_EVAL_GRID      = 128        # Smaller grid for fast CPU eval
CMA_QUALITY_THRESH = 0.55       # Minimum score to include in dataset

# ── Training ─────────────────────────────────────────
LORA_RANK         = 16
LORA_ALPHA        = 32
LR_SFT            = 2e-4
LR_REINFORCE      = 5e-6
GRPO_GROUP_SIZE   = 8           # REINFORCE++ uses more generations than GRPO
MAX_SEQ_LENGTH    = 8192
WARMUP_RATIO      = 0.05

# ── SGLang / Orpheus ─────────────────────────────────
SGLANG_HOST       = os.getenv("SGLANG_HOST", "localhost")
SGLANG_PORT       = int(os.getenv("SGLANG_PORT", "30000"))
SGLANG_URL        = f"http://{SGLANG_HOST}:{SGLANG_PORT}/v1"
ORPHEUS_MODEL     = "orpheus"
ORPHEUS_TEMP      = 0.82
ORPHEUS_MAX_TOKS  = 4096

# ── Server ───────────────────────────────────────────
SERVER_HOST       = "0.0.0.0"
SERVER_PORT       = 8000
WS_FRAME_RATE     = 10          # Hz — parameter frames to frontend
MAX_ANALYSIS_TIME = 120         # seconds

# ── Ignis RLE seed ───────────────────────────────────
IGNIS_RLE = (
    "10.IPQMF$8.pKpRpSpTpWpUpQpBM$6.XqGV2DSpSqNqQqKpPSB$"
    "5.qBpX5.pOrHrSrMqSpTS$4.qCpQ6.rAtAtDsPrSqTpRP$"
    "4.rD6.pUuDuQtWtLsPrNqMpHA$3.uG7.uGwQvCuFuAtFrSqQpTN$"
    "2.vAL6.rKyFxLvIvBuTsXqWqFqAU$.tXqB7.wGyOyLxHwVuPqWpEpCpTpA$"
    "rDMpO6.sOxFyL2yOwDqR2.EpJpD$.WpH5.pIvNwSxQxXvEsS$3pOpT$"
    ".TpPU3.sHtOuJuQqC7.qH$.HpJpPXIrKsFsStBpV7.pApH$"
    "2.MpGpMsStHsSrXqU8.rP$3.GrJtPuHtHrD8.sH$"
    "3.GrOsXtLsSU7.sC$4.pPrQrJpHpOQ5.qXT$"
    "5.pK.JpHpOWOQpMqHqG$8.KpEpMpQpLVqU$13.qD$12.pB!"
)
