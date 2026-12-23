"""Packs the raw bake (output/villa-bake) into the files the tour loads (assets/3d/villa).
After a new bake also renew the still pictures a slow line shows first: open view.html, shot(0, {time: 9}),
and save it as poster.webp (1600 x 794) and, with ?phone, poster-tall.webp (820 x 1640), quality 74."""
import os, glob, gzip, io, json, re, sys, time
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
SRC, OUT = os.path.join(ROOT, "output", "villa-bake"), os.path.join(ROOT, "assets", "3d", "villa")
size = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 2048
def put(p, f):
    """Another program (virus scanner, editor) may hold a file for a moment: try again."""
    for i in range(12):
        try: return f(p)
        except OSError:
            if i == 11: raise
            time.sleep(1)
def one(f):
    a, kind = re.match(r"lm(\d)-(\w+)-", os.path.basename(f)).groups(); im = Image.fromarray(np.fromfile(f, np.uint8).reshape(size, size, 3)); half = im.resize((size // 2, size // 2), Image.BOX); o = dict(subsampling="4:4:4", speed=6)
    if kind == "lamp": put(os.path.join(OUT, f"lm{a}-lamp.avif"), lambda p: im.save(p, quality=80, **o)); put(os.path.join(OUT, f"lm{a}-lamp-s.avif"), lambda p: half.save(p, quality=76, **o))
    else: put(os.path.join(OUT, f"lm{a}-{kind}.avif"), lambda p: half.save(p, quality=74, **o))
def dat(n): z = gzip.compress(open(os.path.join(SRC, n + ".raw"), "rb").read(), 9); put(os.path.join(OUT, n + ".dat"), lambda p: open(p, "wb").write(z))
def probes():
    for f in glob.glob(os.path.join(SRC, "probe-*.rgba")):
        a = np.fromfile(f, np.uint8); a = a.reshape(-1, 768, 4)[:, :, :3]; put(os.path.join(OUT, os.path.basename(f)[:-5] + ".avif"), lambda p, a=a: Image.fromarray(a).save(p, quality=88, subsampling="4:4:4", speed=5))
def tidy():
    """Pictures only the studio needs (single originals of the shared sheets) leave the website's folder;
    the heavy ones that stay are packed tighter."""
    j = json.load(open(os.path.join(OUT, "villa.json"))); need = {f"{n}_{k}.webp" for k in "cn" for n in j["tex"][k]} | {"sky.webp", "sky_s.webp"}; n = 0
    for sub in ("", "s"):
        d, to = os.path.join(OUT, "tex", sub), os.path.join(SRC, "tex", sub); os.makedirs(to, exist_ok=True)
        for f in os.listdir(d):
            if f.endswith(".webp") and f not in need: os.replace(os.path.join(d, f), os.path.join(to, f)); n += 1
    print(n, "pictures moved to", os.path.join(SRC, "tex")); d = os.path.join(OUT, "tex"); was = now = 0
    for f in os.listdir(d):
        p = os.path.join(d, f)
        if not f.endswith(".webp") or f.startswith("sky"): continue
        im = Image.open(p); im.load(); a = os.path.getsize(p); was += a
        if a > 90000 and im.mode == "RGB":
            b = io.BytesIO(); im.save(b, "webp", quality=70, method=6)
            if len(b.getvalue()) < a * .85: put(p, lambda p, b=b: open(p, "wb").write(b.getvalue()))
        now += os.path.getsize(p)
    print("tour pictures", was // 1024, "->", now // 1024, "KB")
if __name__ == "__main__" and sys.argv[1:] in (["probes"], ["tidy"]): {"probes": probes, "tidy": tidy}[sys.argv[1]](); sys.exit()
if __name__ == "__main__":
    with ThreadPoolExecutor(3) as ex: list(ex.map(one, glob.glob(os.path.join(SRC, f"lm*-{size}.rgb")))); list(ex.map(dat, ["villa-a", "villa-b"])); open(os.path.join(OUT, "villa.json"), "wb").write(open(os.path.join(SRC, "villa.json"), "rb").read())
    for f in sorted(os.listdir(OUT)):
        p = os.path.join(OUT, f)
        if os.path.isfile(p): print(f, os.path.getsize(p) // 1024, "KB")
