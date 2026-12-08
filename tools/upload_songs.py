#!/usr/bin/env python3
"""Copy new song files from songs/ to Perchy's storage bucket (Cloudflare R2 bucket `chirpifi`), byte for byte, never re-encoded.
The app plays them from MUSIC_HOME (src/app.js). Rain loops (songs/rain-*.mp3) stay in the repo.

Run: R2_KEY=... R2_SECRET=... python3 tools/upload_songs.py
The key is Kyle's own bucket-only R2 API token: pass it in the environment only, never write it into this repo.
After the upload checks out, delete the uploaded mp3s from songs/ before committing (measure them with tempo.py / vox.py first)."""
import os, sys, hashlib, pathlib
import boto3
from botocore.config import Config
root = pathlib.Path(__file__).resolve().parent.parent
ENDPOINT, BUCKET = 'https://412d4b67530c3d4bb06ef3278a43d098.r2.cloudflarestorage.com', 'chirpifi'
s3 = boto3.client('s3', endpoint_url=ENDPOINT, aws_access_key_id=os.environ['R2_KEY'], aws_secret_access_key=os.environ['R2_SECRET'], region_name='auto',
                  config=Config(request_checksum_calculation='when_required', response_checksum_validation='when_required'))
have = {o['Key']: o['ETag'].strip('"') for pg in s3.get_paginator('list_objects_v2').paginate(Bucket=BUCKET) for o in pg.get('Contents', [])}
bad = []
for p in sorted((root / 'songs').glob('*.mp3')):
    if p.name.startswith('rain-'): continue
    md5 = hashlib.md5(p.read_bytes()).hexdigest()
    if have.get(p.name) == md5: print('already there', p.name); continue
    s3.upload_file(str(p), BUCKET, p.name, ExtraArgs={'ContentType': 'audio/mpeg', 'CacheControl': 'public, max-age=31536000'})
    ok = s3.head_object(Bucket=BUCKET, Key=p.name)['ETag'].strip('"') == md5
    print('uploaded' if ok else 'MISMATCH', p.name); ok or bad.append(p.name)
sys.exit(1 if bad else 0)
