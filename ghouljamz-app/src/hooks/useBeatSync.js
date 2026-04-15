/**
 * useBeatSync — Phase-Locked Loop beat prediction.
 * See docs/BEAT_SYNC.md for full architecture.
 * Fires onBeatAnticipation 300ms before each predicted beat.
 */
import { useRef, useCallback } from "react";

const TWO_PI = 2 * Math.PI;
const ANTICIPATION_S = 0.300;
const KP = 0.3, KI = 0.02;
const LOCK_RANGE = 0.10, BEATS_TO_LOCK = 8;

class PLL {
  constructor() {
    this.phase = 0;
    this.omega = (TWO_PI * 120) / 60;
    this.integralE = 0;
    this.locked = false;
    this.confidence = 0;
    this.history = [];
    this.barBeat = 0;
  }
  advance(dt) { this.phase = (this.phase + this.omega * dt) % TWO_PI; }
  onBeat(ts, conf = 1.0) {
    if (conf < 0.35) return;
    this.history.push(ts);
    if (this.history.length > 32) this.history.shift();
    if (this.history.length < 2) return;
    const interval = ts - this.history[this.history.length - 2];
    if (interval < 0.15 || interval > 2.0) return;
    const measOmega = TWO_PI / interval;
    let err = -this.phase;
    if (err >  Math.PI) err -= TWO_PI;
    if (err < -Math.PI) err += TWO_PI;
    this.integralE = Math.max(-10, Math.min(10, this.integralE + err * interval));
    this.omega = measOmega + KP * err + KI * this.integralE;
    this.omega = Math.max(TWO_PI * 30/60, Math.min(TWO_PI * 400/60, this.omega));
    const freqErr = Math.abs(this.bpm() - 60/interval) / (60/interval);
    this.confidence = Math.max(0, 1 - freqErr * 5);
    this.locked = this.history.length >= BEATS_TO_LOCK && freqErr < LOCK_RANGE;
    this.barBeat = (this.barBeat + 1) % 4;
  }
  nextBeatTime(now) {
    return now + ((TWO_PI - this.phase) % TWO_PI) / this.omega;
  }
  bpm()       { return this.omega * 60 / TWO_PI; }
  beatPhase() { return this.phase / TWO_PI; }
  barPhase()  { return (this.barBeat + this.beatPhase()) / 4; }
  reset()     { this.history = []; this.locked = false; this.integralE = 0; }
}

export function useBeatSync({ onBeatAnticipation, onDownbeat } = {}) {
  const pll = useRef(new PLL());
  const lastFired = useRef(0);
  const lastTs = useRef(null);

  const onBeatDetected = useCallback((timestamp, confidence = 1.0) => {
    pll.current.onBeat(timestamp, confidence);
    if (pll.current.barBeat === 0 && onDownbeat)
      onDownbeat({ bpm: pll.current.bpm(), confidence });
  }, [onDownbeat]);

  const tick = useCallback((audioCurrentTime) => {
    const now = performance.now() / 1000;
    const dt = lastTs.current ? Math.min(now - lastTs.current, 0.05) : 0.016;
    lastTs.current = now;
    pll.current.advance(dt);
    if (!pll.current.locked || !onBeatAnticipation) return;
    const ahead = pll.current.nextBeatTime(audioCurrentTime) - audioCurrentTime;
    if (ahead <= ANTICIPATION_S && ahead > ANTICIPATION_S - 0.032 &&
        now - lastFired.current > 0.2) {
      lastFired.current = now;
      onBeatAnticipation({
        msToLand: Math.round(ahead * 1000),
        beatPhase: pll.current.beatPhase(),
        barPhase: pll.current.barPhase(),
        tempo: pll.current.bpm(),
        confidence: pll.current.confidence,
        isDownbeat: pll.current.barBeat === 0,
      });
    }
  }, [onBeatAnticipation]);

  const getState = useCallback(() => ({
    locked: pll.current.locked,
    confidence: pll.current.confidence,
    tempo: pll.current.bpm(),
    beatPhase: pll.current.beatPhase(),
    barPhase: pll.current.barPhase(),
  }), []);

  return { onBeatDetected, tick, getState, reset: () => pll.current.reset() };
}
