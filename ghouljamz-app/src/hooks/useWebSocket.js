/**
 * useWebSocket — MessagePack binary WebSocket to GhoulJamz backend.
 * See docs/BACKEND_ARCH.md for protocol specification.
 */
import { useRef, useEffect, useCallback } from "react";
import { decode, encode } from "@msgpack/msgpack";

const WS_URL = "ws://localhost:8000/ws";
const RECONNECT_MS = 3000;

export function useWebSocket({ onParams, onConnected, onDisconnected } = {}) {
  const ws = useRef(null);
  const connected = useRef(false);
  const lastSend = useRef(0);

  const connect = useCallback(() => {
    if (ws.current?.readyState === WebSocket.OPEN) return;
    const socket = new WebSocket(WS_URL);
    socket.binaryType = "arraybuffer";
    socket.onopen = () => {
      connected.current = true;
      console.log("[WS] Connected");
      onConnected?.();
    };
    socket.onmessage = (event) => {
      try { onParams?.(decode(new Uint8Array(event.data))); }
      catch (e) { console.warn("[WS] Decode error:", e); }
    };
    socket.onclose = () => {
      connected.current = false;
      onDisconnected?.();
      setTimeout(connect, RECONNECT_MS);
    };
    socket.onerror = (e) => console.warn("[WS] Error:", e);
    ws.current = socket;
  }, [onParams, onConnected, onDisconnected]);

  useEffect(() => {
    connect();
    return () => ws.current?.close();
  }, [connect]);

  const sendState = useCallback((state) => {
    if (!connected.current) return;
    const now = performance.now();
    if (now - lastSend.current < 1000) return; // 1Hz
    lastSend.current = now;
    try { ws.current.send(encode(state)); }
    catch (e) { console.warn("[WS] Send error:", e); }
  }, []);

  return { sendState, isConnected: () => connected.current };
}
