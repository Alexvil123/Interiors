"""Prepare the supplied room transformation for deterministic scroll seeking.

Stream-copy the original video track: no resize or generation loss.
The source remains untouched. Run from the project root with Python.
"""
from pathlib import Path
import json
import subprocess
import cv2
import imageio_ffmpeg
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path('E:/2.mp4')
DEST = ROOT / 'assets' / 'hero-video'
DEST.mkdir(exist_ok=True)
ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
subprocess.run([ffmpeg, '-hide_banner', '-loglevel', 'error', '-y', '-i', str(SOURCE),
                '-map', '0:v:0', '-an', '-c:v', 'copy', '-movflags', '+faststart',
                str(DEST / 'room-original.mp4')], check=True)
cap = cv2.VideoCapture(str(SOURCE))
count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
fps = cap.get(cv2.CAP_PROP_FPS)
for name, frame in [('poster', 0), ('finished', count - 1)]:
    cap.set(cv2.CAP_PROP_POS_FRAMES, frame)
    ok, pixels = cap.read()
    if not ok:
        raise RuntimeError(f'Cannot read {name}')
    Image.fromarray(cv2.cvtColor(pixels, cv2.COLOR_BGR2RGB)).save(DEST / (name + '.webp'), quality=95)
cap.release()
metadata = {'source': SOURCE.name, 'duration': count / fps, 'fps': fps, 'frames': count,
            'variants': {p.name: p.stat().st_size for p in DEST.iterdir() if p.is_file()}}
(DEST / 'manifest.json').write_text(json.dumps(metadata, indent=2), encoding='utf-8')
print(json.dumps(metadata, indent=2))
