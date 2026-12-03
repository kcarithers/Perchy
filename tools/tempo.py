#!/usr/bin/env python3
"""Find the beat of each radio song (tempo and where the first beat falls), so the bird can bob its head in time while the radio plays.
Writes src/tempo.json. Run: python3 tools/tempo.py   (only songs not measured before are measured; --all measures every one again)

Method: an onset strength curve (how much new sound energy appears, 100 times a second, summed over frequency bands), its
autocorrelation for the tempo (60 to 170 BPM, leaning gently toward a relaxed 90 to 120), then the beat grid that lines up best."""
import json, re, subprocess, pathlib, sys, hashlib
import numpy as np
root = pathlib.Path(__file__).resolve().parent.parent
SR, HOP, N = 22050, 220.5, 1024           # 100 frames a second
def radio_srcs():
    app = (root / 'src/app.js').read_text()
    return sorted(set(re.findall(r"songs/(?:easy|lowfly|jazz|samba|folk|neural|clear|cloud|spirit|rock|tropic|edm|focus)-[\w.-]+\.mp3", app)))
def onset(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(root / path), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32); n = int((len(x) - N) / HOP); w = np.hanning(N)
    idx = (np.arange(n)[:, None] * HOP).astype(int) + np.arange(N)[None, :]
    S = np.log1p(100 * np.abs(np.fft.rfft(x[idx] * w, axis=1)))
    edges = np.unique(np.geomspace(4, S.shape[1] - 1, 25).astype(int))
    B = np.stack([S[:, a:b].mean(1) for a, b in zip(edges[:-1], edges[1:])], 1)
    f = np.maximum(0, np.diff(B, axis=0)).sum(1); f = f - np.convolve(f, np.ones(50) / 50, 'same'); return np.maximum(f, 0)
def beat(path):
    f = onset(path)[300:-300]          # skip the first and last 3 s (fades)
    lags = np.arange(int(6000 / 170), int(6000 / 60) + 1); ac = np.array([np.dot(f[:-l], f[l:]) for l in lags])
    bpm = 6000 / lags; pref = np.exp(-0.5 * (np.log2(bpm / 105) / 0.6) ** 2); best = lags[np.argmax(ac * pref)]
    # refine the period to a hundredth of a frame
    cand = np.arange(best - 1, best + 1.001, 0.02); score = [max(f[np.round(np.arange(q, len(f) - 1, p)).astype(int)].sum() for q in np.arange(0, p, 1.0)) for p in cand]
    per = cand[int(np.argmax(score))]
    phases = np.arange(0, per, 0.5); ph = phases[int(np.argmax([f[np.clip(np.round(np.arange(p, len(f) - 1, per)).astype(int), 0, len(f) - 1)].sum() for p in phases]))]
    first = (ph + 300) / 100 % (per / 100)
    return {'bpm': round(6000 / per, 2), 'off': round(first, 3)}
if __name__ == '__main__':
    f = root / 'src/tempo.json'; old = json.loads(f.read_text()) if f.exists() else {}; out = {}
    for s in radio_srcs():
        key = hashlib.sha1((root / s).read_bytes()).hexdigest()[:16]
        out[s] = old[s] if s in old and old[s].get('key') == key and '--all' not in sys.argv else dict(beat(s), key=key)
        print(s, out[s]['bpm'], out[s]['off'])
    f.write_text(json.dumps(out, separators=(',', ':')))
