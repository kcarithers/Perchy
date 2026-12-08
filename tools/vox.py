#!/usr/bin/env python3
"""Measure the singing in each act song ahead of time, so the song can play straight from the phone's music player
(outside the app's sound engine) and the beaks still follow the voice. Writes src/vox.json. Run: python3 tools/vox.py

For every 1/50 s of the song it stores what the app used to measure live: the strength of the 300 Hz to 3.5 kHz band
(the band a voice lives in) in half-decibel steps, and the band's centre pitch. Same window as before (1024 samples, Blackman)."""
import json, re, subprocess, base64, pathlib, sys, hashlib
import numpy as np
root = pathlib.Path(__file__).resolve().parent.parent
RATE, SR, N = 50, 44100, 1024
def srcs():
    out = set(re.findall(r"src: '(songs/[\w.-]+\.mp3)'", (root / 'src/app.js').read_text().split('const TRACKS = ', 1)[1].split('\n', 1)[0]))
    for t in json.loads((root / 'src/tracks.json').read_text()).get('tracks', []):
        if re.match(r'^songs/[\w.-]+\.(mp3|m4a|ogg|wav)$', t.get('audio') or ''): out.add(t['audio'])
    return sorted(out)
def measure(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(root / path), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype=np.float32)
    hop = SR / RATE; n = int(len(x) / hop); w = np.blackman(N); hz = SR / N; a, b = round(300 / hz), round(3500 / hz); k = np.arange(a, b)
    v = np.zeros(n, np.uint8); c = np.zeros(n, np.uint8)
    for i in range(n):
        e = int((i + 1) * hop); seg = x[max(0, e - N):e]
        if len(seg) < N: seg = np.pad(seg, (N - len(seg), 0))
        p = np.abs(np.fft.rfft(seg * w))[a:b] ** 2 / N ** 2; s = p.sum()
        db = 10 * np.log10(s) if s > 0 else -200
        v[i] = int(np.clip(round((db + 100) * 2), 0, 255))
        cen = (p * k).sum() / s * hz if s > 0 else 300
        c[i] = int(np.clip(round((cen - 300) / 12.6), 0, 255))
    return {'rate': RATE, 'v': base64.b64encode(v.tobytes()).decode(), 'c': base64.b64encode(c.tobytes()).decode()}
if __name__ == '__main__':
    f = root / 'src/vox.json'; old = json.loads(f.read_text()) if f.exists() else {}
    out = {}
    for s in srcs():
        if not (root / s).exists() and s in old: out[s] = old[s]; continue   # songs live in the chirpifi bucket now; only new songs sit in songs/ while they are measured
        key = hashlib.sha1((root / s).read_bytes()).hexdigest()[:16]
        out[s] = old[s] if s in old and old[s].get('key') == key and '--all' not in sys.argv else dict(measure(s), key=key)
        print(s, 'kept' if out[s] is old.get(s) else 'measured')
    f.write_text(json.dumps(out, separators=(',', ':')))
