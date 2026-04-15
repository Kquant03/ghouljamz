"""
NumPy Lenia Simulator — CPU implementation for CMA-ES evaluation.
Mathematically identical to WebGL2 GLSL implementation.
See docs/GHOST_SPECIES.md for parameter definitions.
Uses float32 throughout (2x faster than float64, no quality loss here).
"""
import numpy as np
try:
    import pyfftw.interfaces.numpy_fft as fft_lib
    pyfftw.interfaces.cache.enable()
except ImportError:
    import numpy.fft as fft_lib


def kernel_core(r: np.ndarray) -> np.ndarray:
    """Chan's exponential bump. Zero at r=0 and r=1, peaks at r=0.5."""
    eps  = 1e-7
    safe = np.clip(r, eps, 1.0 - eps)
    return np.exp(4.0 - 4.0 / (4.0 * safe * (1.0 - safe)))


def build_kernel(N: int, R: int, peaks=(1,)) -> np.ndarray:
    B = len(peaks)
    k = np.zeros((N, N), dtype=np.float32)
    cx, cy = N // 2, N // 2
    for dy in range(-R, R + 1):
        for dx in range(-R, R + 1):
            r = np.sqrt(dx*dx + dy*dy) / R
            if r >= 1.0 or r <= 0.0: continue
            ri = min(int(r * B), B - 1)
            lr = r * B - ri
            k[(cy+dy) % N, (cx+dx) % N] = peaks[ri] * kernel_core(np.array([lr]))[0]
    total = k.sum()
    if total > 0: k /= total
    return k


def build_kernel_fft(N: int, R: int, peaks=(1,)) -> np.ndarray:
    k = build_kernel(N, R, peaks)
    return fft_lib.rfft2(np.roll(np.roll(k, -N//2, 0), -N//2, 1))


def growth(U, mu, sigma):
    d = U - mu
    return 2.0 * np.exp(-(d * d) / (2.0 * sigma * sigma)) - 1.0


def lenia_step(state, kfft, mu, sigma, dt):
    U = fft_lib.irfft2(fft_lib.rfft2(state) * kfft, s=state.shape)
    U = np.clip(U, 0.0, 1.0).astype(np.float32)
    g = growth(U, mu, sigma)
    return np.clip(state + dt * g, 0.0, 1.0).astype(np.float32), U.astype(np.float32)


class LeniaSimulator:
    def __init__(self, N=256):
        self.N          = N
        self._cur_R     = None
        self._kfft      = None

    def _ensure_kernel(self, R, peaks=(1,)):
        if R != self._cur_R:
            self._kfft  = build_kernel_fft(self.N, R, peaks)
            self._cur_R = R

    def reset(self, params: dict, seed_rle: str = None) -> np.ndarray:
        R = params.get('R', 15)
        self._ensure_kernel(R, params.get('peaks', (1,)))
        state = np.zeros((self.N, self.N), dtype=np.float32)
        seed  = _decode_ignis(seed_rle, R, self.N) if seed_rle else _fallback_seed(self.N)
        count = params.get('count', 16)
        state = _place_organisms(state, seed, count, R, self.N)
        return state

    def run(self, params: dict, n_steps=200, initial_state=None) -> list:
        state = initial_state.copy() if initial_state is not None else self.reset(params)
        R = params.get('R', 15)
        self._ensure_kernel(R, params.get('peaks', (1,)))
        mu, sigma, dt = params['mu'], params['sigma'], params['dt']
        snapshots = []
        for i in range(n_steps):
            state, _ = lenia_step(state, self._kfft, mu, sigma, dt)
            if i % 40 == 0:
                snapshots.append(state.copy())
        return snapshots

    def compute_statistics(self, state: np.ndarray) -> dict:
        mass = float(state.mean())
        if mass < 0.001: return {"mass": 0, "alive": False, "complexity": 0}
        from scipy.ndimage import sobel
        sx, sy = sobel(state, 0), sobel(state, 1)
        edge   = float(np.sqrt(sx**2 + sy**2).mean())
        hist, _ = np.histogram(state[state > 0.01], bins=50, range=(0,1))
        hist    = hist / (hist.sum() + 1e-8)
        entropy = float(-np.sum(hist * np.log(hist + 1e-8)))
        return {
            "mass":        mass,
            "alive":       mass > 0.005,
            "edge_density":edge,
            "entropy":     entropy,
            "complexity":  edge * entropy,
        }


def _decode_ignis(rle, R, N):
    """Minimal RLE decoder. Full version lives in Lenia.jsx (JavaScript)."""
    # TODO: implement full Lenia RLE decoder
    # For now, return a small Gaussian blob as fallback
    return _fallback_seed(N)


def _fallback_seed(N):
    """Gaussian blob fallback when RLE decoder is not yet implemented."""
    seed = np.zeros((N, N), dtype=np.float32)
    cx, cy = N//2, N//2
    for y in range(N):
        for x in range(N):
            r = np.sqrt((x-cx)**2 + (y-cy)**2)
            if r < 8: seed[y,x] = max(0, 1 - r/8) * 0.8
    return seed


def _place_organisms(state, seed, count, R, N):
    h, w = seed.shape
    min_dist = R * 4
    positions = []
    attempts  = 0
    while len(positions) < count and attempts < 300:
        cx = np.random.randint(int(N * 0.12), int(N * 0.88))
        cy = np.random.randint(int(N * 0.12), int(N * 0.88))
        ok = all(abs(cx-px) > min_dist or abs(cy-py) > min_dist for px,py in positions)
        if ok: positions.append((cx, cy))
        attempts += 1
    for cx, cy in positions:
        for y in range(h):
            for x in range(w):
                gx = (cx - w//2 + x) % N
                gy = (cy - h//2 + y) % N
                state[gy, gx] = max(state[gy, gx], seed[y, x])
    return state
