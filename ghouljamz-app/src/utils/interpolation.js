/**
 * Spring Interpolation System
 * Critically damped springs for organic parameter following.
 * See docs/FRONTEND_ARCH.md for time constant rationale.
 *
 * The specific time constants create the "dream quality":
 * - sigma never snaps — even a 0.005 change takes ~1.5s to complete
 * - bloomStr responds fast — creates visual beat without changing physics
 * - At a drop: spf snaps (musical timing), sigma approaches slowly (expansion feel)
 */

// Time constants (τ) per parameter — in seconds
export const SPRING_TAU = {
  sigma:       0.35,   // Core physics — smooth but not sluggish
  mu:          0.40,   // "Hunger" — changes gradually
  dt:          0.30,   // Animation speed — quick response
  bloomStr:    0.15,   // Visual — fast (slight underdamp for drama)
  trailDecay:  0.50,   // Memory — slow
  seasonAmp:   0.60,   // Breathing amplitude — slowest
  seasonSpeed: 0.45,   // Breathing rate
  // R, spf: instant snap (required for musical timing)
  // palette, landscape: crossfade handled in GLSL shader
};

/** Critically damped spring for single parameter. */
export class SpringParam {
  constructor({ initialValue, tau = 0.35, damping = 1.0 }) {
    this.value    = initialValue;
    this.velocity = 0;
    this.target   = initialValue;
    this.tau      = tau;
    this.damping  = damping;  // 1.0 = critically damped; 0.85 = slight underdamp
  }

  setTarget(t) { this.target = t; }

  step(dt_s) {
    const omega = 2.0 / this.tau;
    const error = this.target - this.value;
    const critDamp = 2 * omega * this.damping;
    this.velocity += (omega * omega * error - critDamp * this.velocity) * dt_s;
    this.value    += this.velocity * dt_s;
    return this.value;
  }
}

/** Create a bank of springs for all controllable parameters. */
export function createParamSprings(initialParams) {
  return Object.fromEntries(
    Object.entries(SPRING_TAU).map(([key, tau]) => [
      key,
      new SpringParam({
        initialValue: initialParams[key] ?? 0,
        tau,
        damping: key === 'bloomStr' ? 0.85 : 1.0,
      })
    ])
  );
}

/** Step all springs toward targets, return smoothed values. */
export function stepSprings(springs, targets, deltaTime) {
  const dt = Math.min(deltaTime, 0.05);  // cap at 50ms to prevent explosion
  const result = {};
  for (const [key, spring] of Object.entries(springs)) {
    if (targets[key] !== undefined) spring.setTarget(targets[key]);
    result[key] = spring.step(dt);
  }
  return result;
}
