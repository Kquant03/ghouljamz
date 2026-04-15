# Audio-Visual Latency Compensation
**Target: <20ms total offset (imperceptible threshold)**

## Full Latency Budget

| Stage | Latency | Notes |
|-------|---------|-------|
| Audio buffer | 5.8ms | 256 samples @ 44.1kHz |
| Essentia.js FFT | 1-2ms | AudioWorklet, dedicated audio thread |
| BeatNet+ CRNN | 15-25ms | Full beat detection |
| GPU render | 2-8ms | WebGL2/WebGPU compute |
| Compositor + vsync | 8-16ms | Display pipeline |
| **Total (reactive)** | **32-57ms** | Without PLL |
| **With PLL** | **~0-5ms** | 300ms anticipation compensates pipeline |

Human thresholds: <20ms = imperceptible, 20-45ms = barely perceptible, >45ms = obvious.

## PLL Compensation Effect

```
t=0.000  PLL predicts beat at t=0.300
t=0.025  BeatNet+ confirms beat (25ms after audio)
t=0.284  Visual effect renders and composites
t=0.300  Beat hits speakers AND appears on screen simultaneously ✓
```

## Startup Calibration

```javascript
// useLatencyCalibration.js
// Schedules an audio click, measures BeatNet+ detection offset.
// Stores result in localStorage for reuse across sessions.
// Fallback: 35ms (median for Chrome/desktop WebGL2).
const { calibrate, getOffset } = useLatencyCalibration();
await calibrate();  // Run once on first load
// All beat triggers then call: compensate(beatTime)
```

## Per-Platform Estimates

| Platform | Audio | Render | Total | PLL needed? |
|----------|-------|--------|-------|------------|
| Chrome/Windows (WASAPI) | 5ms | 10ms | 15ms | No |
| Chrome/macOS (CoreAudio) | 5ms | 12ms | 17ms | Marginal |
| Chrome/Linux (ALSA) | 20ms | 12ms | 32ms | Yes |
| Firefox (all OS) | 12ms | 14ms | 26ms | Yes |
| Mobile (Tier 2 CPU) | 20ms | 30ms | 50ms | Strongly yes |

## Triple-Buffering (WebGPU)

Eliminates frame-time jitter:
- Buffer A: on screen
- Buffer B: GPU rendering
- Buffer C: CPU preparing next frame

GPU fence signals B complete → rotate A/B/C.
Result: consistent ~16ms instead of variable 10-30ms.
Implement via GPUDevice fence API in LeniaWebGPU.js.
