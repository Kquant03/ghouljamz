"""
GhoulJamz Homeostasis Controller
Prevents Lenia populations from dying or exploding during audio reactivity.
See docs/GHOST_SPECIES.md — Edge-of-Chaos Dynamics section.

Runs at 1Hz (not every frame) to avoid fighting choreography springs.
Corrections are additive on Orpheus base values, max ±0.003 sigma per step.
"""
import collections
import numpy as np
from config import (
    HOMEO_TARGET_MASS, HOMEO_TOLERANCE, HOMEO_HISTORY_LEN,
    SIGMA_MIN, SIGMA_MAX, MU_MIN, MU_MAX,
)


class HomeostasisController:
    def __init__(self,
                 target_mass: float = HOMEO_TARGET_MASS,
                 tolerance:   float = HOMEO_TOLERANCE,
                 history_len: int   = HOMEO_HISTORY_LEN):
        self.target    = target_mass
        self.tolerance = tolerance
        self.history   = collections.deque(maxlen=history_len)
        self.n_corrections = 0

    def step(self, current_mass: float, params: dict) -> dict:
        """Return params with micro-corrections. Does not mutate input."""
        self.history.append(current_mass)
        if len(self.history) < 5:
            return params

        params = dict(params)
        trend  = float(self.history[-1]) - float(self.history[-5])

        if trend > 0.04:               # Expanding → tighten
            params["sigma"] = max(SIGMA_MIN, params["sigma"] - 0.002)
            params["mu"]    = min(MU_MAX,    params["mu"]    + 0.003)
            self.n_corrections += 1
        elif trend < -0.04:            # Contracting → loosen
            params["sigma"] = min(SIGMA_MAX, params["sigma"] + 0.002)
            params["mu"]    = max(MU_MIN,    params["mu"]    - 0.003)
            self.n_corrections += 1

        if current_mass < 0.04:        # Near death — emergency
            params["sigma"] = min(SIGMA_MAX, params["sigma"] + 0.003)
            self.n_corrections += 1
        elif current_mass > 0.40:      # Near explosion — emergency
            params["sigma"] = max(SIGMA_MIN, params["sigma"] - 0.003)
            self.n_corrections += 1

        return params

    def is_stable(self) -> bool:
        if len(self.history) < 5:
            return False
        m = list(self.history)
        return 0.05 <= float(np.mean(m)) <= 0.35 and float(np.std(m)) < 0.05

    def reset(self):
        self.history.clear()
        self.n_corrections = 0

    def status(self) -> dict:
        if not self.history:
            return {"stable": False, "mass": 0.0, "trend": 0.0, "n_corrections": 0}
        m = list(self.history)
        return {
            "stable":        self.is_stable(),
            "mass":          round(float(np.mean(m)), 4),
            "trend":         round(float(m[-1] - m[0]), 4),
            "n_corrections": self.n_corrections,
        }
