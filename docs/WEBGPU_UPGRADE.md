# WebGPU Migration Reference
**Target: GhoulJamz v1.5**

## Why Migrate

| Metric | WebGL2 | WebGPU | Improvement |
|--------|--------|--------|-------------|
| Matrix ops | Shader workarounds | Native compute | 3-4x faster |
| Particle systems | Fragment shader tricks | Storage buffers | 150x faster |
| GPU readback | Blocking, slow | mapAsync (non-blocking) | Async |
| Memory model | Implicit conversions | Explicit control | Predictable |
| Max Lenia grid | 256×256 @60fps (1ch) | 512×512 @60fps (4ch) | 4x area |

## Target Performance (WebGPU, RTX 3090)

- Single-channel Ghost: 1024×1024 @60fps
- 4-channel ecosystem (Ghost + DV + predator + morphogen): 512×512 @60fps
- With bloom + particle + composite: 512×512 @30-60fps

## Browser Support Status (April 2026)

- Chrome/Chromium 113+: stable ✓ (~65-70% desktop)
- Firefox Nightly: available ✓ (not stable)
- Safari: not yet stable ✗
- **Strategy**: WebGPU by default, graceful WebGL2 fallback

```javascript
const hasWebGPU = navigator.gpu !== undefined;
if (hasWebGPU) {
  await initWebGPU();
} else {
  console.warn("WebGPU unavailable, falling back to WebGL2");
  initWebGL2();
}
```

## Core API Differences

### State Storage: Textures → Storage Buffers

```wgsl
// WebGPU WGSL compute shader
@group(0) @binding(0) var<storage, read>  stateIn:  array<f32>;
@group(0) @binding(1) var<storage, read_write> stateOut: array<f32>;

@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let idx = id.y * N + id.x;
  // Direct read/write — no texture sampling overhead
  let state = stateIn[idx];
  // ... convolution ...
  stateOut[idx] = new_state;
}
```

### Async GPU Readback (for CLIP scoring)

```javascript
// Non-blocking — critical for maintaining 60fps while scoring
const readBuffer = device.createBuffer({
  size: N * N * 4,
  usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
});
commandEncoder.copyBufferToBuffer(stateBuffer, 0, readBuffer, 0, readBuffer.size);
device.queue.submit([commandEncoder.finish()]);

// Async — returns immediately, callback fires when data ready
readBuffer.mapAsync(GPUMapMode.READ).then(() => {
  const data = new Float32Array(readBuffer.getMappedRange());
  scoreFrame(data);  // send to CLIP aesthetic scorer
  readBuffer.unmap();
});
```

### FFT Convolution in Compute (512×512)

```wgsl
// Workgroup-local shared memory FFT
// Key insight: 512×512 Lenia with R=15 kernel → 512-point FFT per row
// WebGPU allows 16KB shared memory per workgroup → enough for row FFT
@group(0) @binding(0) var<storage, read> kernel_fft: array<vec2<f32>>;
@group(0) @binding(1) var<storage, read> state_fft:  array<vec2<f32>>;
@group(0) @binding(2) var<storage, read_write> potential: array<f32>;

// Complex multiply then IFFT → potential field
// 3-4x faster than WebGL2 fragment shader convolution workaround
```

## Migration Steps

1. **Feature detection** (1 day): Add WebGPU check, WebGL2 fallback
2. **Port SIM_FRAG → compute shader** (3-5 days): WGSL, workgroup layout, ping-pong buffers
3. **Port DISPLAY_FRAG → render pipeline** (1-2 days): WebGPU render pass
4. **Port BLOOM_FRAG** (1 day): Compute-based Gaussian blur
5. **Port PARTICLE_FRAG** (2-3 days): Storage buffer particles + compute drift
6. **Async readback** (1 day): Non-blocking CLIP frame scoring
7. **512×512 + 4-channel** (2-3 days): Scale up + multi-channel dispatch
8. **Performance tuning** (1-2 days): Workgroup size, memory layout

Total: ~2-3 weeks for a careful migration with full testing.
