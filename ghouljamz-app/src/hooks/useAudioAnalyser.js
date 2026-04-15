/**
 * useAudioAnalyser — Web Audio API frequency analysis
 * Zero latency (runs on dedicated audio thread).
 * See docs/AUDIO_PIPELINE.md for band definitions and feature semantics.
 */
import { useRef, useEffect, useCallback } from 'react';

const FFT_SIZE  = 2048;
const SMOOTHING = 0.75;
const BIN_HZ    = 22050 / FFT_SIZE; // ~10.77 Hz per bin

const BAND = {
  bass:  [0,               Math.floor(250  / BIN_HZ)],
  loMid: [Math.floor(250  / BIN_HZ), Math.floor(1000 / BIN_HZ)],
  mid:   [Math.floor(1000 / BIN_HZ), Math.floor(4000 / BIN_HZ)],
  high:  [Math.floor(4000 / BIN_HZ), 1023],
};

export function useAudioAnalyser(audioElementRef) {
  const contextRef  = useRef(null);
  const analyserRef = useRef(null);
  const freqDataRef = useRef(null);
  const timeDataRef = useRef(null);
  const prevRmsRef  = useRef(0);

  useEffect(() => {
    const el = audioElementRef.current;
    if (!el) return;

    const ctx = new AudioContext({ latencyHint: 'interactive' });
    const analyser = ctx.createAnalyser();
    analyser.fftSize = FFT_SIZE;
    analyser.smoothingTimeConstant = SMOOTHING;

    const source = ctx.createMediaElementSource(el);
    source.connect(analyser);
    analyser.connect(ctx.destination);

    // Chrome suspends AudioContext until a user gesture.
    // Resume on first play so getFeatures() returns real data.
    const resumeCtx = () => ctx.state === 'suspended' && ctx.resume();
    el.addEventListener('play', resumeCtx);
    el.addEventListener('playing', resumeCtx);

    contextRef.current  = ctx;
    analyserRef.current = analyser;
    freqDataRef.current = new Float32Array(analyser.frequencyBinCount);
    timeDataRef.current = new Float32Array(FFT_SIZE);

    return () => ctx.close();
  }, []);

  /** Returns {bass, loMid, mid, high, rms, onset, centroid} at call time. */
  const getFeatures = useCallback(() => {
    const analyser = analyserRef.current;
    if (!analyser) return null;

    analyser.getFloatFrequencyData(freqDataRef.current);
    analyser.getFloatTimeDomainData(timeDataRef.current);

    const freq = freqDataRef.current;
    const time = timeDataRef.current;

    // dB → linear magnitude [0,1]
    const toMag = db => Math.max(0, Math.min(1, (db + 100) / 100));
    const avg = ([start, end]) => {
      let s = 0;
      for (let i = start; i < end; i++) s += toMag(freq[i]);
      return s / (end - start);
    };

    const bass  = avg(BAND.bass);
    const loMid = avg(BAND.loMid);
    const mid   = avg(BAND.mid);
    const high  = avg(BAND.high);

    // RMS from time domain
    let rmsSum = 0;
    for (let i = 0; i < time.length; i++) rmsSum += time[i] * time[i];
    const rms = Math.sqrt(rmsSum / time.length);

    // Onset strength (RMS delta, smoothed)
    const onset = Math.max(0, rms - prevRmsRef.current);
    prevRmsRef.current = rms * 0.7 + prevRmsRef.current * 0.3;

    // Spectral centroid
    let wSum = 0, totalMag = 0;
    for (let i = 0; i < 1024; i++) {
      const m = toMag(freq[i]);
      wSum += i * m; totalMag += m;
    }
    const centroid = totalMag > 0.001 ? (wSum / totalMag) / 1023 : 0.5;

    return { bass, loMid, mid, high, rms, onset, centroid };
  }, []);

  return { getFeatures };
}
