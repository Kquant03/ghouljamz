"""
Server-side keyframe interpolation (mirror of frontend useChoreography.js).
Used by WebSocket hub to send correctly-timed parameter frames.
"""
from typing import Optional


def catmull_rom(p0, p1, p2, p3, t):
    t2, t3 = t*t, t*t*t
    return 0.5 * (2*p1 + (-p0+p2)*t + (2*p0-5*p1+4*p2-p3)*t2 + (-p0+3*p1-3*p2+p3)*t3)


def interpolate_keyframes(keyframes: list[dict], t: float) -> Optional[dict]:
    if not keyframes: return None
    if t <= keyframes[0]['t']:  return dict(keyframes[0])
    if t >= keyframes[-1]['t']: return dict(keyframes[-1])

    i1 = next((i for i, k in enumerate(keyframes) if k['t'] > t), len(keyframes)-1) - 1
    i1 = max(0, min(i1, len(keyframes)-2))
    i0 = max(0, i1-1)
    i2 = min(len(keyframes)-1, i1+1)
    i3 = min(len(keyframes)-1, i1+2)
    k0, k1, k2, k3 = keyframes[i0], keyframes[i1], keyframes[i2], keyframes[i3]

    span = k2['t'] - k1['t']
    tc   = max(0.0, min(1.0, (t - k1['t']) / span)) if span > 0 else 0.0

    NUMERIC = ['sigma','mu','dt','bloomStr','trailDecay','seasonAmp','seasonSpeed']
    result  = {}
    for p in NUMERIC:
        result[p] = catmull_rom(k0.get(p,k1[p]), k1[p], k2[p], k3.get(p,k2[p]), tc)
    result['R']   = round(catmull_rom(k0.get('R',k1['R']), k1['R'], k2['R'], k3.get('R',k2['R']), tc))
    result['spf'] = round(catmull_rom(k0.get('spf',k1['spf']), k1['spf'], k2['spf'], k3.get('spf',k2['spf']), tc))

    result['palette']    = k1['palette']    if tc < 0.5 else k2['palette']
    result['landscape']  = k1['landscape']  if tc < 0.5 else k2['landscape']
    result['dreamEvent'] = k1.get('dreamEvent') if tc < 0.08 else None
    result['intent']     = k1.get('intent', '')
    result['t']          = t
    return result
