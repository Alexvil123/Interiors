"""Packs the raw bake (output/villa-bake) into the files the tour loads (assets/3d/villa)."""
import os, glob, gzip, re, sys
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
SRC, OUT = os.path.join(ROOT, "output", "villa-bake"), os.path.join(ROOT, "assets", "3d", "villa")
size = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 2048
def one(f):
    a, kind = re.match(r"lm(\d)-(\w+)-", os.path.basename(f)).groups(); im = Image.fromarray(np.fromfile(f, np.uint8).reshape(size, size, 3)); half = im.resize((size // 2, size // 2), Image.BOX); o = dict(subsampling="4:4:4", speed=6)
    if kind == "lamp": im.save(os.path.join(OUT, f"lm{a}-lamp.avif"), quality=80, **o); half.save(os.path.join(OUT, f"lm{a}-lamp-s.avif"), quality=76, **o)
    else: half.save(os.path.join(OUT, f"lm{a}-{kind}.avif"), quality=74, **o)
def dat(n): open(os.path.join(OUT, n + ".dat"), "wb").write(gzip.compress(open(os.path.join(SRC, n + ".raw"), "rb").read(), 9))
def probes():
    for f in glob.glob(os.path.join(SRC, "probe-*.rgba")):
        a = np.fromfile(f, np.uint8); a = a.reshape(-1, 768, 4)[:, :, :3]; Image.fromarray(a).save(os.path.join(OUT, os.path.basename(f)[:-5] + ".avif"), quality=88, subsampling="4:4:4", speed=5)
if __name__ == "__main__" and sys.argv[1:] == ["probes"]: probes(); sys.exit()
if __name__ == "__main__":
    with ThreadPoolExecutor(3) as ex: list(ex.map(one, glob.glob(os.path.join(SRC, f"lm*-{size}.rgb")))); list(ex.map(dat, ["villa-a", "villa-b"])); open(os.path.join(OUT, "villa.json"), "wb").write(open(os.path.join(SRC, "villa.json"), "rb").read())
    for f in sorted(os.listdir(OUT)):
        p = os.path.join(OUT, f)
        if os.path.isfile(p): print(f, os.path.getsize(p) // 1024, "KB")
