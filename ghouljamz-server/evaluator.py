"""
CMA-ES Keyframe Refinement
Per keyframe: 25 generations x 12 population = 300 evals x 0.04s each.
With 8 CPU cores: ~1.5s wall time. Full song (50 kf): ~75s.
"""
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from config import (
    CMA_POPULATION, CMA_SIGMA_INIT, CMA_GENERATIONS, CMA_N_STEPS, CMA_EVAL_GRID,
    SIGMA_MIN, SIGMA_MAX, MU_MIN, MU_MAX, DT_MIN, DT_MAX,
    BLOOM_MIN, BLOOM_MAX, TRAIL_MIN, TRAIL_MAX, SAMP_MIN, SAMP_MAX,
)

OPTIMIZE_PARAMS = ["sigma","mu","dt","bloomStr","trailDecay","seasonAmp","seasonSpeed"]
PARAM_BOUNDS = {
    "sigma":       (SIGMA_MIN, SIGMA_MAX),
    "mu":          (MU_MIN,    MU_MAX),
    "dt":          (DT_MIN,    DT_MAX),
    "bloomStr":    (BLOOM_MIN, BLOOM_MAX),
    "trailDecay":  (TRAIL_MIN, TRAIL_MAX),
    "seasonAmp":   (SAMP_MIN,  SAMP_MAX),
    "seasonSpeed": (SAMP_MIN,  SAMP_MAX),
}


def _score_params(params_vec: list, base_kf: dict) -> float:
    from utils.lenia_numpy import LeniaSimulator
    kf = dict(base_kf)
    for i, name in enumerate(OPTIMIZE_PARAMS):
        lo, hi = PARAM_BOUNDS[name]
        kf[name] = float(np.clip(params_vec[i], lo, hi))
    sim = LeniaSimulator(N=CMA_EVAL_GRID)
    snaps = sim.run(kf, n_steps=CMA_N_STEPS)
    if not snaps:
        return 0.0
    stats = [sim.compute_statistics(s) for s in snaps]
    alive = [s for s in stats if s.get("alive", False)]
    if not alive:
        return 0.0
    c = float(np.mean([s["complexity"] for s in alive]))
    surv = len(alive) / len(stats)
    mass_score = max(0.0, 1.0 - abs(float(np.mean([s["mass"] for s in alive])) - 0.15) / 0.15)
    return c / 3.0 * 0.6 + surv * 0.2 + mass_score * 0.2


def refine_keyframe(kf: dict) -> dict:
    try:
        import cmaes
    except ImportError:
        kf["cmaes_score"] = 0.0
        return kf
    lo = np.array([PARAM_BOUNDS[p][0] for p in OPTIMIZE_PARAMS])
    hi = np.array([PARAM_BOUNDS[p][1] for p in OPTIMIZE_PARAMS])
    x0 = np.array([kf.get(p, (lo[i]+hi[i])/2) for i,p in enumerate(OPTIMIZE_PARAMS)])
    x0_norm = (x0 - lo) / (hi - lo + 1e-8)
    best_score, best_params = _score_params(list(x0), kf), list(x0)
    opt = cmaes.CMA(mean=x0_norm, sigma=CMA_SIGMA_INIT, population_size=CMA_POPULATION)
    for _ in range(CMA_GENERATIONS):
        sols = []
        for _ in range(opt.population_size):
            xn = opt.ask()
            x  = np.clip(xn * (hi - lo) + lo, lo, hi)
            sc = _score_params(list(x), kf)
            sols.append((xn, -sc))
            if sc > best_score:
                best_score, best_params = sc, list(x)
        opt.tell(sols)
        if opt.should_stop():
            break
    refined = dict(kf)
    for i, name in enumerate(OPTIMIZE_PARAMS):
        refined[name] = float(np.clip(best_params[i], *PARAM_BOUNDS[name]))
    refined["cmaes_score"] = round(best_score, 4)
    return refined


def refine_keyframes(keyframes: list, audio_timeline: list) -> list:
    with ProcessPoolExecutor(max_workers=8) as ex:
        return list(ex.map(refine_keyframe, keyframes))
