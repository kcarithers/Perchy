#!/usr/bin/env python3
"""Copy the scene sounds chosen from Ariosifi into sounds/ and write src/scene.json (Kyle, 2026-12-17).

The files are copied byte for byte (never re-encoded). Each one holds a looping bed and, after it, short one-shot
clips (a wave, a fire pop, a loon call); src/scene.json keeps where the loop and each clip sit, exactly as Ariosifi's
catalog has them. Which scene uses which sound, and how loud, is SCENE_MIX in src/app.js.

Run: python3 tools/scene_sounds.py <path to an ariosifi checkout>
"""
import json, pathlib, shutil, sys

IDS = ['amb-fire-crackle', 'amb-cabin-porch', 'amb-cicadas', 'amb-woodpecker', 'amb-pine-owls', 'amb-summit-wind',
       'amb-rainforest', 'amb-rain-showers', 'amb-rainforest-rain', 'amb-lake-loons', 'amb-waves-slow', 'amb-gulls',
       'amb-blizzard', 'amb-gutter-drips', 'amb-thunder-far', 'amb-draft-door']

root = pathlib.Path(__file__).resolve().parent.parent
ario = pathlib.Path(sys.argv[1])
cat = {a['id']: a for a in json.loads((ario / 'web/public/catalog.json').read_text())['ambient']}
out = {'base': 'sounds/', 'files': {}}
(root / 'sounds').mkdir(exist_ok=True)
for i in IDS:
    a = cat[i]
    shutil.copyfile(ario / 'web/public' / a['url'], root / 'sounds' / (i + '.m4a'))
    e = {'loop': [a['loopStart'], a['loopEnd']]}
    for k in ('scatter', 'swell'):
        if a.get(k): e[k] = a[k]
    out['files'][i] = e
(root / 'src/scene.json').write_text(json.dumps(out, separators=(',', ':')))
print(len(IDS), 'sounds,', sum((root / 'sounds' / (i + '.m4a')).stat().st_size for i in IDS) // 1024, 'KB')
