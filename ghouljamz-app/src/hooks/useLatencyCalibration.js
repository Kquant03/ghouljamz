/**
 * useLatencyCalibration — measure and store audio-visual pipeline latency.
 * See docs/LATENCY_COMPENSATION.md for full budget.
 */
import { useRef, useCallback } from "react";

const STORAGE_KEY = "ghouljamz_latency_offset_ms";
const DEFAULT_OFFSET = 35;

export function useLatencyCalibration() {
  const offsetMs = useRef(
    typeof window !== "undefined"
      ? parseInt(localStorage.getItem(STORAGE_KEY) || DEFAULT_OFFSET, 10)
      : DEFAULT_OFFSET
  );
  const audioCtx = useRef(null);
  const clickSent = useRef(null);

  const calibrate = useCallback(async () => {
    try {
      audioCtx.current = audioCtx.current || new AudioContext({ latencyHint: "interactive" });
      const ctx = audioCtx.current;
      if (ctx.state === "suspended") await ctx.resume();
      const clickTime = ctx.currentTime + 0.5;
      clickSent.current = clickTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 1000;
      gain.gain.value = 0.3;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(clickTime);
      osc.stop(clickTime + 0.01);
    } catch (e) {
      console.warn("Latency calibration failed, using default:", e);
    }
  }, []);

  const onCalibrationBeat = useCallback((detectedTime) => {
    if (!clickSent.current) return;
    const measured = Math.round((detectedTime - clickSent.current) * 1000);
    const clamped = Math.max(0, Math.min(200, measured));
    offsetMs.current = clamped;
    localStorage.setItem(STORAGE_KEY, String(clamped));
    clickSent.current = null;
    console.log(`Latency calibrated: ${clamped}ms`);
    return clamped;
  }, []);

  const compensate = useCallback((beatTime) => {
    return beatTime - offsetMs.current / 1000;
  }, []);

  return { calibrate, onCalibrationBeat, compensate, getOffset: () => offsetMs.current };
}
