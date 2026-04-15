/**
 * Parameter bounds and validation utilities.
 * Mirror of Python config.py — keep in sync.
 */
export const BOUNDS = {
  sigma:       [0.009, 0.024],
  mu:          [0.09,  0.14],
  dt:          [0.055, 0.11],
  R:           [13,    18],
  bloomStr:    [0.15,  1.8],
  trailDecay:  [0.91,  0.99],
  seasonAmp:   [0.0,   0.45],
  seasonSpeed: [0.0,   0.40],
  spf:         [1,     8],
  count:       [4,     20],
};

export const GHOST_DEFAULTS = {
  sigma: 0.015, mu: 0.11, dt: 0.0833, R: 15,
  bloomStr: 0.55, trailDecay: 0.96, seasonAmp: 0.0, seasonSpeed: 0.0,
  spf: 4, count: 16, palette: 'lantern', landscape: 'uniform',
};

/** Clamp a parameter value within its valid bounds. */
export function clampParam(name, value) {
  const b = BOUNDS[name];
  if (!b) return value;
  return Math.max(b[0], Math.min(b[1], value));
}

/** Normalize parameter to [0,1] within its bounds. */
export function normalizeParam(name, value) {
  const b = BOUNDS[name];
  if (!b) return value;
  return (value - b[0]) / (b[1] - b[0]);
}

/** Validate full param object, clamp all values, return cleaned copy. */
export function validateParams(params) {
  const clean = { ...GHOST_DEFAULTS, ...params };
  for (const [name] of Object.entries(BOUNDS)) {
    if (clean[name] !== undefined) clean[name] = clampParam(name, clean[name]);
  }
  // Integer params
  clean.R   = Math.round(clean.R);
  clean.spf = Math.round(clean.spf);
  // Discrete params validation
  if (!['lantern','spectral'].includes(clean.palette))   clean.palette = 'lantern';
  if (!['uniform','radial','waves','islands'].includes(clean.landscape)) clean.landscape = 'uniform';
  return clean;
}
