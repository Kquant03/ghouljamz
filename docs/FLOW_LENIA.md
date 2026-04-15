# Flow-Lenia — Multi-Species Ecosystem Reference
**arXiv:2212.07906 · Plantec et al. · Artificial Life 2025**

## Why Flow-Lenia

Standard Lenia has a fundamental limitation: when two organisms of different
species share the same space, they interfere destructively. The CA has no
concept of "this cell belongs to organism A and that cell belongs to organism B."

Flow-Lenia solves this via **mass conservation**: instead of clipping activations,
it uses advective flow — matter physically moves between cells like a fluid.
Each piece of matter carries its own physics parameters (mu, sigma, beta).
Multiple species can coexist because they carry their own rules.

The result: genuine predator-prey dynamics, symbiosis, competition — all
emerging from local interactions without scripting.

## Flow-Lenia Mathematics

```
Standard Lenia:   A_{t+dt} = clip(A_t + dt·G(K*A_t), 0, 1)
                  Problem: mass is not conserved (clip destroys/creates mass)

Flow-Lenia:       F_t = ∇U_t  (advective flow from potential gradient)
                  A_{t+dt} = ReintegrationTracking(A_t + dt·G(U_t), F_t)
                  Mass is conserved: sum(A_t) = sum(A_{t+dt}) always
```

**Reintegration tracking** (Fused-Particle integration):
1. For each cell, compute where mass flows to in dt
2. Track fractional cell contributions (mass doesn't snap to grid)
3. Accumulate contributions at destination cells
4. Result: smooth, mass-conservative continuous dynamics

## Parameter Localization

The key innovation: **parameters live inside the CA state itself.**

```python
# Standard Lenia: params are global
sigma = 0.015  # applies everywhere

# Flow-Lenia: params are per-cell
# State tensor: A[y, x, channel]
# Channels: [density, mu, sigma, beta_1, beta_2, beta_3]
A[y, x, 0]  # mass density
A[y, x, 1]  # local mu
A[y, x, 2]  # local sigma
A[y, x, 3]  # local kernel beta_1
```

When matter moves (advective flow), it carries its parameters with it.
Different "species" emerge as regions of space with different embedded parameters.
New species can form spontaneously when parameter regions mix.

## Multi-Species Implementation for GhoulJamz

For GhoulJamz, use a simplified 2-species hybrid (not full parameter localization):

```python
# Channel assignments for 2-species RGBA32F texture:
# R: Ghost density (orbium-like, σ=0.015)
# G: Predator density (scutium-like, σ=0.027)
# B: Morphogen field (chemical signal, mediates interaction)
# A: Flow vector magnitude (for visualization)

# Cross-channel kernel weights (from Chan's extended universe tables):
CROSS_CHANNEL_WEIGHTS = {
    'ghost_ghost':    0.8,   # self-interaction
    'ghost_pred':    -0.3,   # predator repels ghost
    'pred_ghost':    +0.4,   # ghost attracts predator (prey attraction)
    'pred_pred':      0.6,   # predator self-interaction
    'morphogen_ghost': 0.2,  # morphogen attracts ghost
    'morphogen_pred':  0.1,  # morphogen weakly attracts predator
}
```

## Orpheus Control of Flow-Lenia Parameters

Flow-Lenia exposes these additional parameters to Orpheus:

```json
{
  "flow_mode": "standard | flow | hybrid",
  "predator_count": 4,
  "predator_sigma": 0.027,
  "predator_mu": 0.22,
  "cross_ghost_pred": -0.3,
  "cross_pred_ghost": 0.4,
  "morphogen_diffusion": 0.15,
  "flow_strength": 0.6,
  "intent": "predators hunt, ghosts scatter"
}
```

Flow-Lenia modes:
- `standard`: Use standard Lenia for all species (fast, default)
- `flow`: Full mass-conservative Flow-Lenia (GPU expensive, beautiful)
- `hybrid`: Standard for Ghost, flow advection for DV/predator overlay

## Exploring Flow-Lenia Universes (arXiv:2505.15998)

The 2025 curiosity-driven AI Scientist paper discovers universe types:
1. **Predator-prey**: Population oscillations, chase dynamics
2. **Competitive exclusion**: One species drives another out
3. **Symbiosis**: Both species enhance each other's stability
4. **Parasitism**: One species exploits the other's mass flow

**GhoulJamz narrative assignment**: map music sections to ecosystem types.
- Quiet verse → symbiosis (ghost + morphogen cooperating, peaceful)
- Building intensity → competitive (ghost vs predator, tension)
- Chorus drop → predator-prey (chaos, chase, spectacular)
- Outro → symbiosis returning (resolution, peace)

Orpheus learns these mappings from the training data.

## Particle Lenia Integration (Google Research)

Particle Lenia (Mordvintsev et al.) is a Lagrangian CA variant with energy:

```
E(x_i, x_j) = exp(-r² / 2σ²) [peak(r/R) kernel]
F_i = -∇_{x_i} Σ_j E(x_i, x_j)  [force = gradient of energy]
x_i^{t+dt} = x_i^t + dt · F_i^t  [Euler integration]
```

Advantages for GhoulJamz:
- Automatically mass-conserving (no reintegration tracking needed)
- Trivially extends to 3D (add z coordinate)
- Maps directly to WebGPU storage buffer particle system
- No FFT required (direct N² or approximated with spatial hashing)
- Can overlay on standard Lenia as dream particle layer

**Implementation**: Use for particle dream layer (replaces current particle FBO).
Particles are "Lenia-matter" following potential field gradients from main sim.
At N=10,000 particles: <2ms per frame on WebGPU (vs 30ms on WebGL2).

## References

- Flow-Lenia paper: https://arxiv.org/abs/2212.07906
- Flow-Lenia website: https://sites.google.com/view/flowlenia/
- Flow-Lenia GitHub: https://github.com/google-deepmind/flow_lenia (check)
- Exploring Flow-Lenia: https://arxiv.org/abs/2505.15998
- Particle Lenia: https://google-research.github.io/self-organising-systems/particle-lenia/
