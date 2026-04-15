"""
GhoulJamz Backend — FastAPI + WebSocket Hub
See docs/BACKEND_ARCH.md for full protocol specification.
"""
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
import asyncio, msgpack, logging
from typing import Optional

from config import WS_FRAME_RATE
from routes import analyze_router, archive_router, health_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("ghouljamz")

app = FastAPI(title="GhoulJamz — Orpheus Dream Server", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:4173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routes ───────────────────────────────────────────
app.include_router(analyze_router)
app.include_router(archive_router)
app.include_router(health_router)

# ── Global state ─────────────────────────────────────
active_connections: list[WebSocket] = []
current_choreography: Optional[dict] = None
current_song_time: float = 0.0


# ── WebSocket hub ────────────────────────────────────
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """
    Binary MessagePack WebSocket.
    Client → Server: {t, mass, fps, frame} at 1Hz
    Server → Client: parameter frame at WS_FRAME_RATE Hz
    See docs/BACKEND_ARCH.md for full schema.
    """
    global current_song_time  # FIX: was missing — without this, t never updates

    await websocket.accept()
    active_connections.append(websocket)
    logger.info(f"WS connected. Total: {len(active_connections)}")

    frame_interval = 1.0 / WS_FRAME_RATE

    try:
        while True:
            tick_start = asyncio.get_event_loop().time()

            # Drain any pending client telemetry (non-blocking)
            try:
                data = await asyncio.wait_for(
                    websocket.receive_bytes(),
                    timeout=0.001  # FIX: 1ms drain, don't block the send tick
                )
                state = msgpack.unpackb(data, raw=False)
                current_song_time = state.get("t", current_song_time)
            except asyncio.TimeoutError:
                pass  # normal — client only sends at 1Hz

            # Always send parameter frame every tick
            if current_choreography:
                from choreography import interpolate_keyframes
                frame = interpolate_keyframes(
                    current_choreography["keyframes"],
                    current_song_time,
                )
                await websocket.send_bytes(msgpack.packb(frame))

            # Pace to WS_FRAME_RATE
            elapsed = asyncio.get_event_loop().time() - tick_start
            await asyncio.sleep(max(0.0, frame_interval - elapsed))

    except Exception as e:
        logger.warning(f"WS disconnected: {e}")
    finally:
        if websocket in active_connections:
            active_connections.remove(websocket)