#!/usr/bin/env python3
"""Assemble index.html from src/ (template, bird, app, sounds). Run: python3 build.py"""
import json, pathlib
src = pathlib.Path(__file__).parent / 'src'
lib = json.loads((src / 'sounds.json').read_text())
# each call keeps its list of notes (start and end times), which Perchy's warble is stitched from
html = (src / 'template.html').read_text()
html = html.replace('/*LIB*/', json.dumps(lib, separators=(',', ':')))
html = html.replace('/*BIRD*/', (src / 'bird.js').read_text()).replace('/*APP*/', (src / 'app.js').read_text() + '\n' + (src / 'modes.js').read_text() + '\n' + (src / 'account.js').read_text())   # modes.js: Bird, Radio and Acts, the station browser, Music Only; account.js: sign-in, the 7-day trial and chirpifi Plus
# Only the acts named in acts.json "launch" go into the app (Kyle, 2026-12-13: launch with the Funky Flock only). The others stay in src/ but are
# left out of index.html altogether, with their songs; their ids are passed as "hidden" so copies of them imported earlier stay hidden too.
acts = json.loads((src / 'acts.json').read_text()); launch = set(acts.get('launch') or [a['act_id'] for a in acts['acts']])
shown = [{k: v for k, v in a.items() if k != 'inspired_by'} for a in acts['acts'] if a['act_id'] in launch]
hidden = [a['act_id'] for a in acts['acts'] if a['act_id'] not in launch]
tracks = json.loads((src / 'tracks.json').read_text()); tracks['tracks'] = [t for t in tracks['tracks'] if t.get('act_id') in launch]
html = html.replace('/*ACTS*/', json.dumps({'acts': shown, 'hidden': hidden}, separators=(',', ':')).replace('</', '<\\/'))
html = html.replace('/*TRACKS*/', json.dumps(tracks, separators=(',', ':')).replace('</', '<\\/'))
html = html.replace('/*WISH*/', (src / 'wishes.json').read_text().replace('</', '<\\/'))   # birds people can ask for (Request a bird)
html = html.replace('/*VOX*/', (src / 'vox.json').read_text())   # the singing in each act song, measured ahead (tools/vox.py)
html = html.replace('/*TEMPO*/', (src / 'tempo.json').read_text())   # the beat of each radio song (tools/tempo.py)
html = html.replace('/*RAIN*/', (src / 'rain.json').read_text())   # three looping rain recordings, as base64 mp3
html = html.replace('/*SCENE*/', (src / 'scene.json').read_text())   # scene sounds from Ariosifi: loop and clip times in sounds/*.m4a (tools/scene_sounds.py)
(src.parent / 'index.html').write_text(html)
print('index.html', len(html) // 1024, 'KB')
