# Dihypersphaerome ventilans — 4D Integration Reference
**3Hy2v · 乙超球 · SO-class stationary oscillator**

## Species Parameters

```
R=10, T=10, dt=0.1
beta=[1/12, 1/6, 1]  ← outer ring 12x stronger than inner
mu=0.18, sigma=0.033
Behavior: SO ventilans (stationary oscillation — "breathing")
```

## Why It Exists in GhoulJamz

DV is a 4D organism. Its 2D cross-section depends entirely on the cutting
hyperplane orientation. The HYPER_FRAG WebGL2 shader analytically approximates
its density as nested Gaussian shells rotating in 4D space.

As the ZW rotation accumulates, the cross-section ring pulses — exactly
replicating the true 4D SO dynamics. This produces the "breathing" visualization.

## The Echolocation Ring Overlay

Three concentric rings at radii R/3, 2R/3, R, weighted by beta_1/beta_2/beta_3.
This is DV's *sensory field* — the geometry by which it perceives its neighborhood.
Renders as visual overlay in Genesis/LeniaExpanded.

## 4D Shell Structure

| Shell | beta weight | 2D cross-section |
|-------|------------|-----------------|
| Outer S³ (~5R/6) | 1.000 | Bright ring at equator |
| Middle S³ (~R/2) | 0.167 | Faint inner ring |
| Inner S³ (~R/6) | 0.083 | Barely visible disk |

Key insight: beta_3=1.0 makes DV *almost entirely surface*. The skin does all
the sensing. Interior is acoustically isolated from its own neighborhood.

## HYPER_FRAG Shader Pipeline

```glsl
// Step 1: Map UV → centered 4D position
vec2 xy = (v_uv - 0.5) * 2.2;
vec4 p4 = vec4(xy.x, xy.y, 0.0, u_wSlice);

// Step 2: Apply 4D rotations (3 independent planes)
p4 = rotXW(p4, u_rotXW);   // lateral tumble X
p4 = rotYW(p4, u_rotYW);   // lateral tumble Y
p4 = rotZW(p4, u_rotZW);   // THE BREATH — primary oscillation

// Step 3: Sample analytical DV density
float r = length(p4) / u_R4D;
float outer = exp(-pow((r - 0.85) / 0.08, 2.0)) * 1.000;
float mid   = exp(-pow((r - 0.55) / 0.10, 2.0)) * 0.167;
float inner = exp(-pow((r - 0.20) / 0.12, 2.0)) * 0.083;
float density = clamp(outer + mid + inner, 0.0, 1.0);

outColor = vec4(density, density, density, 1.0);  // → ch3 texture
```

## 4D Rotation Matrices (GLSL)

```glsl
vec4 rotXW(vec4 p, float a) {
    return vec4(cos(a)*p.x - sin(a)*p.w, p.y, p.z, sin(a)*p.x + cos(a)*p.w);
}
vec4 rotZW(vec4 p, float a) {
    return vec4(p.x, p.y, cos(a)*p.z - sin(a)*p.w, sin(a)*p.z + cos(a)*p.w);
}
```

## Interface Controls

| Control | Default | Effect |
|---------|---------|--------|
| ZW rotation | 0.18 rad/s | Breathing rate (~35s/revolution) |
| XW rotation | 0.05 rad/s | Lateral X tumble |
| YW rotation | 0.07 rad/s | Lateral Y tumble |
| W slice | 0.0 | Resting hyperplane (0=equatorial, max visibility) |
| 4D amplitude | 0.65 | Projected density intensity |
| 4D bleed (hyperMix) | 0.12 | Coupling: ch3 → prey ch0 seeding strength |

## Multi-Channel Integration

DV lives in channel 3 (alpha) of the 4-channel RGBA32F state texture.

Cross-channel coupling in SIM_FRAG:
```glsl
// DV shadow seeds prey nucleation
G0 += A3 * hyperMix * 0.4;  // ch3 → ch0 (prey) seeding
```

At hyperMix=0: DV is cosmetic (violet overlay only).
As hyperMix increases: DV's 4D breathing actively seeds prey wherever
its cross-section intersects the 2D plane.

## Orpheus Control of DV Parameters

Add these to the choreography JSON schema for full DV control:
```json
"dv_zwSpeed": 0.18,   // [0.0, 0.8] breathing rate
"dv_xwSpeed": 0.05,   // [0.0, 0.4] X tumble
"dv_ywSpeed": 0.07,   // [0.0, 0.4] Y tumble  
"dv_wSlice": 0.0,     // [-1.0, 1.0] hyperplane
"dv_amplitude": 0.65, // [0.0, 1.5] projection intensity
"dv_hyperMix": 0.12   // [0.0, 0.5] ecosystem coupling
```

## CLAIRE Alignment Principle

Every causal pathway from DV (4D) to the ecosystem (2D) is fully visible
and adjustable. hyperMix is a causal dial. No hidden variables.
This is the CLAIRE principle made literal in mathematics.
