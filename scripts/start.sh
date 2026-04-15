#!/usr/bin/env bash
# GhoulJamz — Full stack startup
set -e

echo "═══════════════════════════════════════════"
echo "  GhoulJamz · Starting Services"
echo "═══════════════════════════════════════════"

# Start Orpheus (SGLang)
echo "[1/3] Starting Orpheus (SGLang)..."
python -m sglang.launch_server \
  --model-path ./models/orpheus_v1 \
  --dtype auto --quantization awq \
  --host 0.0.0.0 --port 30000 \
  --served-model-name orpheus \
  --speculative-algorithm ngram \
  --speculative-num-steps 5 &
SGLANG_PID=$!
echo "  → SGLang PID: $SGLANG_PID"
sleep 10  # Wait for model to load

# Start backend
echo "[2/3] Starting GhoulJamz backend..."
cd ghouljamz-server
uvicorn ghouljamz_server:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!
echo "  → Backend PID: $BACKEND_PID"
cd ..

# Start frontend
echo "[3/3] Starting frontend..."
cd ghouljamz-app
npm run dev &
FRONTEND_PID=$!
echo "  → Frontend PID: $FRONTEND_PID"
cd ..

echo ""
echo "✓ GhoulJamz running at http://localhost:5173"
echo "  Backend API:  http://localhost:8000"
echo "  Orpheus API:  http://localhost:30000"
echo ""
echo "Press Ctrl+C to stop all services"

# Cleanup on exit
trap "kill $SGLANG_PID $BACKEND_PID $FRONTEND_PID 2>/dev/null" EXIT
wait
