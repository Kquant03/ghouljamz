#!/usr/bin/env bash
# GhoulJamz — One-time environment setup
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

echo "Setting up GhoulJamz environment..."
echo "Repo root: $REPO_ROOT"

# ── uv ────────────────────────────────────────────────────────────────────────
if ! command -v uv &>/dev/null; then
  echo "Installing uv..."
  curl -LsSf https://astral.sh/uv/install.sh | sh
  source "$HOME/.local/bin/env" 2>/dev/null || export PATH="$HOME/.local/bin:$PATH"
fi

# ── Rust (required by sglang → outlines → outlines-core) ─────────────────────
if ! command -v cargo &>/dev/null; then
  echo "Installing Rust via rustup..."
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --no-modify-path
  source "$HOME/.cargo/env"
else
  source "$HOME/.cargo/env" 2>/dev/null || true
fi

# ── Main venv ─────────────────────────────────────────────────────────────────
uv venv .venv
source .venv/bin/activate

cd "$REPO_ROOT/ghouljamz-server"
uv pip install -r requirements.txt

# madmom from GitHub — PyPI build broken on Python >=3.10
uv pip install "git+https://github.com/CPJKU/madmom.git"
uv pip install "allin1==1.1.0"
uv pip install "https://github.com/CPJKU/beat_this/archive/main.zip"
uv pip install "sglang[all]"
uv pip install "unsloth @ git+https://github.com/unslothai/unsloth.git"

deactivate

# ── MERT venv (isolated — transformers==4.38 incompatible with whisperx 3.8.5)
uv venv --python 3.12 "$REPO_ROOT/.venv-mert"
uv pip install --python "$REPO_ROOT/.venv-mert/bin/python" \
  -r "$REPO_ROOT/ghouljamz-server/requirements-mert.txt"

# ── Frontend ──────────────────────────────────────────────────────────────────
cd "$REPO_ROOT/ghouljamz-app"
npm install

# ── Directories ───────────────────────────────────────────────────────────────
cd "$REPO_ROOT"
mkdir -p models archive training/data

echo ""
echo "✓ Setup complete"
echo ""
echo "Main venv:  source $REPO_ROOT/.venv/bin/activate"
echo "MERT venv:  $REPO_ROOT/.venv-mert (subprocess only)"
echo ""
echo "Download Gemma 4 E4B:"
echo "  huggingface-cli download google/gemma-4-E4B-it"
