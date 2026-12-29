"""Second finish for the rendered parts of the villa film: python cine_edges.py <from> <to>   (folders in output/villa-film)
A few rays per point leave the rim of everything bright a little ragged. Here every picture is smoothed along its edges,
never across them, so lines come out clean and nothing gets softer. Parts that are done already are left alone."""
import os, shutil, subprocess, sys, time
import cv2, numpy as np
import imageio_ffmpeg
FF = imageio_ffmpeg.get_ffmpeg_exe(); FILM = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "output", "villa-film")
def smooth(a, reach=3, lo=.04, hi=.12, busy=(.13, .24)):
    """a: h x w x 3, 8 bit. Finds the direction of the edges and takes the mean of a few points along it."""
    g = cv2.GaussianBlur(cv2.cvtColor(a, cv2.COLOR_RGB2GRAY).astype(np.float32) / 255, (0, 0), .8); x, y = cv2.Scharr(g, cv2.CV_32F, 1, 0, scale=1 / 16), cv2.Scharr(g, cv2.CV_32F, 0, 1, scale=1 / 16)
    xx, xy, yy = (cv2.GaussianBlur(cv2.multiply(p, q), (9, 9), 1.7) for p, q in ((x, x), (x, y), (y, y))); s, m = cv2.add(xx, yy), cv2.subtract(xx, yy); d = cv2.sqrt(cv2.add(cv2.multiply(m, m), cv2.multiply(xy, xy, scale=4)))
    at = np.nonzero((s + d > 2 * lo * lo) & (d > .48 * s)); s, m, d, t = (v[at] for v in (s, m, d, xy)); k = np.clip((np.sqrt(.5 * (s + d)) - lo) / (hi - lo), 0, 1); k = k * k * (3 - 2 * k) * np.clip((d / (s + 1e-9) - .48) / .32, 0, 1)
    c = np.clip(m / (d + 1e-9), -1, 1); tx, ty = -np.sqrt((1 - c) / 2) * np.where(t < 0, -1, 1), np.sqrt((1 + c) / 2); Y, X = (v.astype(np.float32) for v in at); f = a[at].astype(np.float32); sum_, n = f.copy(), 1.; W = 4096; pad = -len(X) % W; put = lambda v: np.pad(v, (0, pad)).reshape(-1, W).astype(np.float32); src = a.astype(np.float32)
    for i in range(1, reach + 1):
        q = 1. if i < reach else .6
        for o in (-i, i): sum_ += q * cv2.remap(src, put(X + tx * o), put(Y + ty * o), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).reshape(-1, 3)[:len(X)]; n += q
    # Leaves, stars and cut glass: there the mean changes points everywhere, not only along a line. They stay as they are.
    new = sum_ / n; L = src.mean(2); c = np.zeros_like(L); c[at] = np.abs(new - f).mean(1); box = lambda v: cv2.blur(v, (9, 9)); S = np.sqrt(np.maximum(box(L * L) - box(L) ** 2, 0)); r = np.clip((box(c)[at] / (S[at] + 3) - busy[0]) / (busy[1] - busy[0]), 0, 1); k = k * (1 - r * r * (3 - 2 * r))
    out = a.copy(); out[at] = np.clip(f + (new - f) * k[:, None] + .5, 0, 255).astype(np.uint8); return out
def part(src, dst, w, h):
    t = time.time(); H = h + h // 4; size = w * H * 3; r = subprocess.Popen([FF, "-hide_banner", "-loglevel", "error", "-threads", "2", "-i", src, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE, bufsize=size)
    o = subprocess.Popen([FF, "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{H}", "-r", "30", "-i", "-", "-c:v", "ffv1", "-level", "3", "-slices", "4", "-pix_fmt", "gbrp", dst + ".tmp.mkv"], stdin=subprocess.PIPE, bufsize=size); n = 0
    while True:
        b = r.stdout.read(size)
        if len(b) < size: break
        a = np.frombuffer(b, np.uint8).reshape(H, w, 3).copy(); a[:h] = smooth(a[:h]); o.stdin.write(a.tobytes()); n += 1
    o.stdin.close(); r.wait(); o.wait()
    if r.returncode or o.returncode or not n: raise SystemExit(f"{src}: failed")
    os.replace(dst + ".tmp.mkv", dst); print(os.path.basename(src), n, "pictures,", round(time.time() - t, 1), "s", flush=True)
if __name__ == "__main__":
    import json; cv2.setNumThreads(2)
    a, b = (os.path.join(FILM, v) for v in sys.argv[1:3]); os.makedirs(b, exist_ok=True); shutil.copyfile(os.path.join(a, "survey.json"), os.path.join(b, "survey.json")); F = json.load(open(os.path.join(a, "survey.json")))["F"]
    for f in sorted(v for v in os.listdir(a) if v.startswith("part-") and not v.endswith(".tmp.mkv")):
        s, d = os.path.join(a, f), os.path.join(b, f)
        if not os.path.exists(d) or os.path.getmtime(d) < os.path.getmtime(s): part(s, d, F["w"], F["h"])
