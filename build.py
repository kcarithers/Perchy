#!/usr/bin/env python3
"""Assemble index.html from src/ (template, bird, app, sounds). Run: python3 build.py"""
import json, pathlib
src = pathlib.Path(__file__).parent / 'src'
lib = json.loads((src / 'sounds.json').read_text())
# each call keeps its list of notes (start and end times), which Perchy's warble is stitched from
html = (src / 'template.html').read_text()
html = html.replace('/*LIB*/', json.dumps(lib, separators=(',', ':')))
html = html.replace('/*BIRD*/', (src / 'bird.js').read_text()).replace('/*APP*/', (src / 'app.js').read_text() + '\n' + (src / 'modes.js').read_text())   # modes.js: Bird, Radio and Acts, the station browser, Music Only
html = html.replace('/*ACTS*/', json.dumps(json.loads((src / 'acts.json').read_text()), separators=(',', ':')).replace('</', '<\\/'))
html = html.replace('/*TRACKS*/', json.dumps(json.loads((src / 'tracks.json').read_text()), separators=(',', ':')).replace('</', '<\\/'))
html = html.replace('/*WISH*/', (src / 'wishes.json').read_text().replace('</', '<\\/'))   # birds people can ask for (Request a bird)
html = html.replace('/*VOX*/', (src / 'vox.json').read_text())   # the singing in each act song, measured ahead (tools/vox.py)
html = html.replace('/*TEMPO*/', (src / 'tempo.json').read_text())   # the beat of each radio song (tools/tempo.py)
html = html.replace('/*RAIN*/', (src / 'rain.json').read_text())   # three looping rain recordings, as base64 mp3
(src.parent / 'index.html').write_text(html)
print('index.html', len(html) // 1024, 'KB')
