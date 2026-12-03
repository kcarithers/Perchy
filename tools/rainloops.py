#!/usr/bin/env python3
"""Cut Kyle's three rain recordings into seamless 22 s loops (songs/rain-*.mp3, near full quality) and write src/rain.json.
Each file holds a short lead-in, then the loop, then a short tail, so the app can loop between lead and lead + len with no seam
whatever delay the mp3 decoder adds. Run: python3 tools/rainloops.py <light.wav> <medium.wav> <heavy.wav>"""
import sys, subprocess, json, pathlib
import numpy as np
root = pathlib.Path(__file__).resolve().parent.parent
SR, L, X, LEAD, TAIL = 44100, 22.0, 2.0, 0.15, 0.4
STARTS = {'light': 1.0, 'medium': 60.0, 'heavy': 30.0}
def load(f):
    ch = int(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=channels', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout.strip())
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ar', str(SR), '-ac', str(min(ch, 2)), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, min(ch, 2)).astype(np.float64)
out = {'len': L, 'lead': LEAD, 'files': {}}
for name, f in zip(['light', 'medium', 'heavy'], sys.argv[1:4]):
    x = load(f); s, n, nx = int(STARTS[name] * SR), int(L * SR), int(X * SR)
    loop = x[s:s + n].copy(); ph = np.linspace(0, np.pi / 2, nx)[:, None]
    loop[:nx] = x[s:s + nx] * np.sin(ph) + x[s + n:s + n + nx] * np.cos(ph)     # the end runs on into the start
    full = np.concatenate([loop[-int(LEAD * SR):], loop, loop[:int(TAIL * SR)]])
    # every layer at the same loudness (about -28 dB on average, as the crossfade expects), never closer than 1.5 dB to clipping
    full *= min(10 ** (-28.3 / 20) / max(1e-9, np.sqrt((full ** 2).mean())), 0.84 / max(1e-9, np.abs(full).max()))
    dst = root / ('songs/rain-%s.mp3' % name)
    br = '192k' if x.shape[1] == 2 else '128k'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[1]), '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, '-map_metadata', '-1', str(dst)], input=full.astype(np.float32).tobytes(), check=True)
    out['files'][name] = 'songs/rain-%s.mp3' % name; print(dst.name, x.shape[1], 'ch', br, dst.stat().st_size // 1024, 'KB')
(root / 'src/rain.json').write_text(json.dumps(out))
