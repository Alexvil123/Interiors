"""Keep the supplied 1080p WebM untouched; add an H.264 compatibility source."""
from pathlib import Path
import shutil
import subprocess
import cv2
import imageio_ffmpeg
from PIL import Image

root = Path(__file__).resolve().parents[1]
source = Path('C:/Users/vps/Downloads/Firefly 610458 (1).webm')
dest = root / 'assets' / 'video' / 'room-transformation'
dest.mkdir(parents=True, exist_ok=True)
shutil.copy2(source, dest / 'room.webm')
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-hide_banner', '-loglevel', 'error', '-y',
                '-i', str(source), '-map', '0:v:0', '-an', '-c:v', 'libx264', '-preset', 'slow',
                '-crf', '17', '-g', '12', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
                str(dest / 'room.mp4')], check=True)
video = cv2.VideoCapture(str(source))
for filename, frame in [('poster.webp', 0), ('finished.webp', int(video.get(cv2.CAP_PROP_FRAME_COUNT))-1)]:
    video.set(cv2.CAP_PROP_POS_FRAMES, frame)
    ok, pixels = video.read()
    if not ok:
        raise RuntimeError(f'Cannot decode {filename}')
    Image.fromarray(cv2.cvtColor(pixels, cv2.COLOR_BGR2RGB)).save(dest / filename, lossless=True)
video.release()
print('Prepared original 1080p WebM, compatible MP4 and lossless stills.')
