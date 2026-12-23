"""Texture set for the 3D villa tour (home hero).

Every surface gets two images in assets/3d/villa/tex:
  <name>_c.webp  colour (sRGB)
  <name>_n.webp  R,G = tangent normal, B = roughness (linear)
Stone, marble, rugs, art and fabrics are generated here; wood, velvet, linen,
plaster, asphalt, grass and parquet are graded from the Poly Haven CC0 scans
already in assets/3d/textures. Run:  python make_textures.py [name ...]
"""
import glob, re, os, sys
import numpy as np, cv2
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
SRC = os.path.join(ROOT, "assets", "3d", "textures")
OUT = os.path.join(ROOT, "assets", "3d", "villa", "tex")
KEEP = os.path.join(ROOT, "output", "villa-bake", "tex")  # pictures only this studio needs (see encode.py tidy)

def rng(seed): return np.random.default_rng(seed)
def norm01(a): a = a - a.min(); return a / (a.max() + 1e-9)
def fbm(n, seed, beta=2.0, lo=1, hi=None, ax=1.0, ay=1.0):
    """Tileable spectral noise, zero mean, unit variance. ax/ay stretch it."""
    f = np.fft.fft2(rng(seed).standard_normal((n, n)))
    fy = np.fft.fftfreq(n)[:, None] * n * ay; fx = np.fft.fftfreq(n)[None, :] * n * ax
    r = np.hypot(fx, fy); r[0, 0] = 1
    amp = r ** (-beta / 2); amp[r < lo] = 0
    if hi: amp *= np.exp(-(r / hi) ** 4)
    amp[0, 0] = 0
    a = np.real(np.fft.ifft2(f * amp)); return a / (a.std() + 1e-9)
def warp(img, dx, dy):
    h, w = img.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    return cv2.remap(img.astype(np.float32), ((x + dx) % w).astype(np.float32), ((y + dy) % h).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
def hexc(h): h = h.lstrip("#"); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255
def ramp(t, stops):
    t = np.clip(t, 0, 1); xs = [s[0] for s in stops]; cs = np.array([hexc(s[1]) for s in stops])
    return np.stack([np.interp(t, xs, cs[:, i]) for i in range(3)], -1)
def mix(a, b, t): return a + (b - a) * (t[..., None] if np.ndim(t) == 2 else t)
def normal(hm, s):
    """Height map (in texels) to tangent normal, tileable, y up."""
    dx = (np.roll(hm, -1, 1) - np.roll(hm, 1, 1)) * .5 * s; dy = (np.roll(hm, -1, 0) - np.roll(hm, 1, 0)) * .5 * s
    l = np.sqrt(dx * dx + dy * dy + 1); return np.stack([-dx / l, dy / l, 1 / l], -1)
def steep(n, k):
    """Makes a shallow scan stand out in low light."""
    v = np.stack([n[..., 0] * k, n[..., 1] * k, n[..., 2]], -1); return v / np.linalg.norm(v, axis=-1, keepdims=True)
def lum(c): return c[..., 0] * .2126 + c[..., 1] * .7152 + c[..., 2] * .0722
def save(name, c=None, nrm=None, rough=None, q=84, size=None, alpha=None):
    if c is not None:
        im = np.clip(c, 0, 1)
        if alpha is not None: im = np.dstack([im, np.clip(alpha, 0, 1)])
        im = Image.fromarray((im * 255 + .5).astype(np.uint8))
        if size: im = im.resize((size, size) if np.isscalar(size) else size, Image.LANCZOS)
        im.save(os.path.join(OUT, name + "_c.webp"), quality=q, method=5)
    if nrm is not None:
        r = np.full(nrm.shape[:2], .5) if rough is None else (np.full(nrm.shape[:2], rough) if np.isscalar(rough) else rough)
        im = np.dstack([nrm[..., 0] * .5 + .5, nrm[..., 1] * .5 + .5, np.clip(r, 0.02, 1)])
        im = Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8))
        if size: im = im.resize((size, size) if np.isscalar(size) else size, Image.LANCZOS)
        im.save(os.path.join(OUT, name + "_n.webp"), quality=84, method=5)
def scan(name):
    g = lambda f: np.asarray(Image.open(os.path.join(SRC, name, f + ".webp")).convert("RGB"), np.float32) / 255
    n = g("nor") * 2 - 1; return g("diff"), n, g("rough")[..., 1]
def grade(c, target, contrast=1.0, sat=1.0):
    """Moves the mean colour of a scan to target and keeps its detail."""
    l = lum(c)[..., None]; c = l + (c - l) * sat; m = c.mean((0, 1)); t = hexc(target)
    return np.clip(t * (1 + (c / m - 1) * contrast), 0, 1)

T = {}
def tex(f): T[f.__name__] = f; return f

# ---- Graded scans ----
@tex
def walnut():
    c, n, r = scan("walnut_veneer"); s = fbm(1024, 5, 2.6, 1, 60, ax=.3, ay=5)
    c = grade(c, "#6d4a33", 1.45, .95) * (1 + .07 * s)[..., None]; save("walnut", c, n, .34 + .3 * r)
@tex
def teak():
    c, n, r = scan("teak_veneer"); save("teak", grade(c, "#9c6a40", 1.2, .9), n, .4 + .3 * r)
@tex
def oak():
    c, n, r = scan("herringbone_parquet"); save("oak", grade(c, "#a98563", .95, .72), n, .26 + .34 * r)
@tex
def velvet():
    c, n, r = scan("velour_velvet"); l = lum(c); c = np.repeat((.86 * (1 + 1.5 * (l / l.mean() - 1)))[..., None], 3, 2); save("velvet", c, n, .75 + .2 * r, q=78)
@tex
def linen():
    c, n, r = scan("rough_linen"); l = lum(c); c = np.repeat((.86 * (1 + 1.6 * (l / l.mean() - 1)))[..., None], 3, 2); save("linen", c, steep(n, 5), .8 + .15 * r)
@tex
def plaster():
    c, n, r = scan("white_plaster_02"); l = lum(c); l = l / cv2.GaussianBlur(l, (0, 0), 90); b = fbm(1024, 3, 2.6, 1, 18)
    c = np.repeat((.9 * (1 + .5 * (l - 1)) + .012 * b)[..., None], 3, 2); save("plaster", c, steep(n, 4.5), .78 + .18 * r, q=80)
@tex
def asphalt():
    n = 1024; g = fbm(n, 21, .25, 120); m = fbm(n, 22, .9, 30, 260); b = fbm(n, 23, 2.6, 1, 14)
    c = hexc("#46474a") * (1 + .13 * g + .1 * m + .07 * b)[..., None]; st = np.clip(g - 2.1, 0, 1); c = mix(c, hexc("#8f8c86"), st * .8); save("asphalt", c, normal(.7 * m + .5 * g, .55), np.clip(.8 + .06 * m, .5, 1))
@tex
def grass():
    c, n, r = scan("leafy_grass"); l = lum(c); c = ramp(norm01(cv2.GaussianBlur(l, (0, 0), 1)), [(0, "#121a0c"), (.4, "#2c3d1a"), (.7, "#4a5f2a"), (1, "#7c8f4a")]); save("grass", c, n, .92)

# ---- Stone ----
def veins(n, seed, freq, width, amp=60):
    """Branching diagonal veins: zero set of a sheared, warped field, 1 on the vein."""
    y, x = np.mgrid[0:n, 0:n].astype(np.float32); w1, w2 = fbm(n, seed, 3.3, 1, 12), fbm(n, seed + 1, 3.3, 1, 12)
    f = fbm(n, seed + 2, 3.0, 1, freq * 2.2, ax=.55, ay=1.9); f = warp(f, w1 * amp * .8 + 2.5 * fbm(n, seed + 4, 2.2, 6, 90), x + w2 * amp + 2.5 * fbm(n, seed + 5, 2.2, 6, 90))
    g = np.hypot(np.roll(f, -1, 0) - f, np.roll(f, -1, 1) - f) + 2e-4; d = np.abs(f) / g
    return np.exp(-(d / width) ** 1.2)
def slab(n, seed, base, tone, vein, fine, k=1.0):
    cloud = fbm(n, seed + 9, 3.0, 1, 30); c = mix(np.broadcast_to(hexc(base), (n, n, 3)), hexc(tone), np.clip(.35 + .22 * cloud, 0, 1))
    mod = np.clip(.5 + .5 * fbm(n, seed + 7, 3, 1, 6), 0, 1)
    a = veins(n, seed + 20, 3, 5 * n / 1024, 70) * mod; wide = veins(n, seed + 20, 3, 26 * n / 1024, 70) * mod
    b = veins(n, seed + 40, 9, 1.6 * n / 1024, 40) * np.clip(.25 + .4 * fbm(n, seed + 8, 3, 1, 8), 0, 1)
    c = mix(c, hexc(fine), np.clip(wide * .42 * k, 0, 1)); c = mix(c, hexc(vein), np.clip(a * .8 * k, 0, 1)); c = mix(c, hexc(fine), np.clip(b * .6 * k, 0, 1))
    return c * (1 + .012 * fbm(n, seed + 3, 1.2, 40))[..., None]
@tex
def marblef():
    """Ivory marble floor, four 1.2 m slabs with hairline joints (2.4 m tile)."""
    n = 1024; c = np.zeros((2 * n, 2 * n, 3), np.float32); h = np.ones((2 * n, 2 * n), np.float32)
    for i in range(4):
        s = slab(n, 100 + i * 61, "#e9e1d3", "#d9ccb8", "#a88f70", "#c2ad90", .8); s = np.rot90(s, i % 3) * (1 + (i - 1.5) * .012)
        c[(i // 2) * n:(i // 2 + 1) * n, (i % 2) * n:(i % 2 + 1) * n] = s
    for a in (0, n):
        for o, k in ((-2, .5), (-1, 1), (0, 1), (1, .5)):
            j = (a + o) % (2 * n); c[j] = mix(c[j], hexc("#8d7c66"), k * .7); c[:, j] = mix(c[:, j], hexc("#8d7c66"), k * .7); h[j] -= k; h[:, j] -= k
    save("marblef", c, normal(h, .5), .1 + .035 * np.clip(fbm(2 * n, 4, 2.4, 1, 90), -2, 2), q=82, size=1536)
@tex
def calac():
    c = slab(1024, 700, "#f4f1ec", "#e6e1d9", "#8c7a63", "#b8b0a6", 1.15); save("calac", c, normal(np.zeros((1024, 1024)), 1), .1)
@tex
def nero():
    n = 1024; c = np.broadcast_to(hexc("#14120f"), (n, n, 3)) * (1 + .35 * fbm(n, 31, 2.4, 2, 200))[..., None]; m = np.clip(.45 + .5 * fbm(n, 33, 3, 1, 5), 0, 1)
    c = mix(c, hexc("#d8c7a8"), np.clip(veins(n, 805, 4, 2.4, 60) * m * .85, 0, 1)); c = mix(c, hexc("#8d7a5c"), np.clip(veins(n, 850, 10, 1.1, 40) * m * .5, 0, 1)); save("nero", c, normal(np.zeros((n, n)), 1), .12)
@tex
def trav():
    """Vein-cut travertine: strata along x, open pores."""
    n = 1024; w = fbm(n, 60, 3, 1, 12) * 16; s = warp(fbm(n, 61, 1.7, 1, 220, ax=14, ay=1), 0 * w, w); f = fbm(n, 62, 1.4, 8, None, ax=8, ay=1)
    c = ramp(.5 + .2 * s + .05 * f, [(0, "#a98d68"), (.35, "#c9b18c"), (.65, "#dccbad"), (1, "#eadfc9")])
    p = warp(fbm(n, 64, .9, 12, 200, ax=5, ay=1), 0 * w, w); pore = np.clip((p + .5 * s - 2.15) * 1.6, 0, 1); pore = cv2.GaussianBlur(pore.astype(np.float32), (0, 0), .8)
    c = mix(c, hexc("#7a6040"), pore * .75); save("trav", c, normal(-pore * 3 + .05 * f, .7), .42 + .4 * pore)
@tex
def ledge():
    """Split-face ledgestone: thin strips of many lengths, each standing out by its own amount, with the soft shadows that light from above gives them."""
    n = 1024; r = rng(71); L = np.zeros((n, n), np.int32); S = []; y = 0; hs = []
    while y < n:
        h = int(r.integers(24, 58)); h = n - y if n - y - h < 24 else h; hs.append((y, h)); y += h
    for y, h in hs:
        x0 = int(r.integers(0, n)); x = 0
        while x < n:
            w = int(r.integers(110, 390)); w = n - x if n - x - w < 110 else w; L[y:y + h, (np.arange(x, x + w) + x0) % n] = len(S); S.append((y + h / 2, (x + x0 + w / 2) % n, r.random(), r.normal(0, 1), r.normal(0, 1), r.random(), r.random())); x += w
    gy, gx = np.mgrid[0:n, 0:n].astype(np.float32); wx, wy = 4.5 * fbm(n, 72, 3.2, 2, 12) + .8 * fbm(n, 77, .8, 50, 260), 2.6 * fbm(n, 73, 3.2, 2, 10) + .75 * fbm(n, 78, .8, 40, 260); P = lambda a, k=24: np.pad(a.astype(np.float32), k, mode="wrap"); blur = lambda a, q, k=48: cv2.GaussianBlur(P(a, k), (0, 0), q)[k:-k, k:-k]
    L = L[np.mod(np.round(gy + wy), n).astype(int), np.mod(np.round(gx + wx), n).astype(int)]; e = (L != np.roll(L, 1, 0)) | (L != np.roll(L, 1, 1)); d = cv2.distanceTransform(np.pad((~e).astype(np.uint8), 64, mode="wrap"), cv2.DIST_L2, 5)[64:-64, 64:-64]
    A = np.array(S, np.float32)[L]; dx = (gx - A[..., 1] + n / 2) % n - n / 2; dy = gy - A[..., 0]; o = A[..., 5] * 900; f1 = fbm(n, 74, 2.5, 5, 90, ax=.6, ay=1.5); f2 = fbm(n, 79, 2.2, 8, 160, ax=.8, ay=1.6); fine = fbm(n, 75, 1.0, 60, 400); big = fbm(n, 76, 2.8, 1, 30); chip = 1 - np.abs(np.where(A[..., 6] > .5, f1, f2)); split = np.where(A[..., 6] > .5, f2, f1)
    h = 17 * A[..., 2] + dx * A[..., 3] * .02 + dy * A[..., 4] * .11 + 3.4 * split + 2.2 * np.clip(chip, -1, 1) + .55 * fine + 5.5 * np.clip(d / 6, 0, 1) ** .5; h = blur(h, .7)
    sh = np.zeros((n, n), np.float32)
    for k in range(1, 22): sh = np.maximum(sh, np.roll(h, k, 0) - h - k * .62)
    shade = 1 - .5 * blur(np.clip(sh / 7, 0, 1), 1.1); ao = np.clip(1.04 - (blur(h, 10) - h) * .032, .5, 1.14); top = np.clip((h - np.roll(h, 2, 0)) * .035, -.06, .12)
    c = ramp(np.clip(A[..., 5] * .84 + .06 * split + .08, 0, 1), [(0, "#7d7368"), (.22, "#968a7c"), (.5, "#ab9e8d"), (.78, "#bfb29e"), (1, "#cbbda6")]); c = mix(c, hexc("#a88058"), np.clip((A[..., 6] - .8) * 3, 0, .5)); c = mix(c, hexc("#8d6f52"), np.clip(fbm(n, 83, 2.6, 3, 60) - 1.05, 0, .5) * .6)
    c = c * (1 + .05 * big + .045 * fine + .05 * split)[..., None] * (shade * ao + top)[..., None] * (.62 + .38 * np.clip(d / 1.8, 0, 1))[..., None]
    save("ledge", np.clip(c * 1.06, 0, 1), normal(h, .5), .86 + .05 * np.clip(fine, -1, 1), q=82)
@tex
def paver():
    """Honed granite slabs 1.2 x 0.6 m, running bond (2.4 m tile)."""
    n = 1024; sp = fbm(n, 81, .3, 80); cl = fbm(n, 82, 2.8, 1, 20); c = hexc("#8b867e") * (1 + .07 * sp + .05 * cl)[..., None]; h = np.zeros((n, n), np.float32); r = rng(8)
    for row in range(4):
        y0, y1 = row * 256, (row + 1) * 256; off = 256 * (row % 2)
        for k in range(2): x = (np.arange(512) + off + k * 512) % n; c[y0:y1][:, x] *= 1 + r.uniform(-.09, .07)
        for o in (-2, -1, 0, 1, 2): w = 1 - abs(o) / 3.; h[(y0 + o) % n] -= w; [h[y0:y1].__setitem__((slice(None), (off + k * 512 + o) % n), h[y0:y1][:, (off + k * 512 + o) % n] - w) for k in range(2)]
    c = mix(c, hexc("#2b2926"), np.clip(-h, 0, 1) * .85); save("paver", c, normal(h * 2 + .12 * sp, .8), .5 + .06 * sp + .3 * np.clip(-h, 0, 1))
@tex
def onyx():
    n = 512; f = warp(fbm(n, 91, 2.6, 1, 60, ax=1, ay=.4), fbm(n, 92, 3, 1, 10) * 30, fbm(n, 93, 3, 1, 10) * 30)
    c = ramp(.5 + .22 * f, [(0, "#6e3510"), (.3, "#b86d28"), (.55, "#e2a95c"), (.8, "#f7dba6"), (1, "#fff3d6")]); save("onyx", c)

# ---- Fabric ----
@tex
def boucle():
    n = 1024; a = fbm(n, 201, .4, 34, 90); b = fbm(n, 202, .4, 34, 90); h = np.sqrt(a * a + b * b); h = np.clip(h, 0, 2.6); c = .8 + .075 * (h - 1.2) + .02 * fbm(n, 203, 2.4, 1, 30)
    save("boucle", np.repeat(c[..., None], 3, 2), normal(h * 3.2, .8), .96)
@tex
def knit():
    n = 512; y, x = np.mgrid[0:n, 0:n] / n; k = 10; u = x * k; col = np.floor(u); fx = u - col; v = y * k * 1.4 + (np.abs(fx - .5)) * 1.1
    lobe = np.abs(np.sin(np.pi * v)) ** .6 * np.sqrt(np.clip(1 - (np.abs(np.abs(fx - .5) - .25) / .25) ** 2, 0, 1)); f = fbm(n, 5, .5, 60)
    save("knit", np.repeat((.66 + .24 * lobe + .02 * f)[..., None], 3, 2), normal(lobe * 11 + .3 * f, .8), .95)
@tex
def leather():
    n = 1024; r = rng(77); p = r.random((5200, 2)) * n; img = np.full((n, n), 255, np.uint8); ip = p.astype(int) % n; img[ip[:, 1], ip[:, 0]] = 0; big = np.tile(img, (3, 3)); d, lab = cv2.distanceTransformWithLabels(big, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    d = d[n:2 * n, n:2 * n]; h = np.clip(1 - d / 11, 0, 1) ** .6; b = fbm(n, 78, 2.8, 1, 20); save("leather", np.repeat((.82 + .07 * h + .05 * b)[..., None], 3, 2), normal(h * 2.4, .7), .46 + .1 * b.clip(-2, 2) * .5, size=512)
def rug(name, n, base, line, deep, seed, bands, border):
    y, x = np.mgrid[0:n, 0:n]; f = warp(fbm(n, seed, 3.4, 1, 7), fbm(n, seed + 1, 3, 1, 12) * 14, fbm(n, seed + 2, 3, 1, 12) * 14); g = np.hypot(*np.gradient(f)) + 1e-5
    ph = f * bands; d = np.abs(ph - np.round(ph)) / (g * bands); ln = np.exp(-(d / 3.4) ** 2); wear = np.clip(.75 + .3 * fbm(n, seed + 3, 1.4, 6), .1, 1)
    c = mix(np.broadcast_to(hexc(base), (n, n, 3)), hexc(deep), np.clip(.22 + .2 * fbm(n, seed + 4, 2.4, 1, 60), 0, .7)); c = mix(c, hexc(line), ln * wear * .5)
    e = np.minimum.reduce([x, y, n - 1 - x, n - 1 - y]).astype(np.float32); m = np.clip((e - border) / 2, 0, 1) * np.clip((border + 7 - e) / 2, 0, 1); c = mix(c, hexc(line), m * .9)
    pile = fbm(n, seed + 5, .2, 90) + .5 * fbm(n, seed + 6, .8, 20, 220); c = c * (1 + .06 * pile)[..., None]; save(name, c)
@tex
def rug1(): rug("rug1", 1024, "#d9cfbf", "#6e6052", "#c3b49d", 300, 5, 38)
@tex
def rug2(): rug("rug2", 1024, "#c9c6c1", "#5f6a7c", "#a9adb4", 340, 4, 30)

# ---- Pictures ----
def galaxy(n=1024, h=576, seed=5):
    y, x = np.mgrid[0:h, 0:n].astype(np.float32); X = (x - n * .55) / h; Y = (y - h * .5) / h; a = -.45; u = X * np.cos(a) - Y * np.sin(a); v = (X * np.sin(a) + Y * np.cos(a)) * 2.5; r = np.hypot(u, v) + 1e-4; th = np.arctan2(v, u)
    nz = fbm(n, seed, 2.3, 1)[:h]; n2 = fbm(n, seed + 1, 1.7, 3)[:h]; arm = .5 + .5 * np.cos(2 * (th - 3.1 * np.log(r + .05)) + .7 * nz); disc = np.exp(-r * 3.1); core = np.exp(-(r / .085) ** 1.3)
    d = disc * (.25 + 1.5 * arm ** 2.2) * np.clip(1 + .4 * n2, .1, 3); c = d[..., None] * np.array([.62, .72, 1.25]) + (disc * arm ** 6 * np.clip(n2, 0, 3) * .55)[..., None] * np.array([1.4, .45, .75]) + core[..., None] * np.array([1.5, 1.18, .78])
    c += np.clip(.03 + .025 * nz, 0, 1)[..., None] * np.array([.35, .4, .9]); s = rng(seed).random((h, n)); st = np.where(s > .9983, (s - .9983) / .0017, 0) ** 3; st = st + cv2.GaussianBlur(st.astype(np.float32), (0, 0), 1.1) * 2.2
    return 1 - np.exp(-1.55 * (c + st[..., None] * np.array([1, .96, .9])))
@tex
def tv(): save("tv", galaxy(), q=86)
@tex
def art():
    """Two canvases side by side in one image: gold orbit on navy, sand strata."""
    n = 768; y, x = np.mgrid[0:n, 0:n] / n; br = fbm(n, 401, 1.6, 2, None, ax=6, ay=1); g = fbm(n, 402, 2.4, 1, 40)
    a = ramp(.45 + .16 * br + .14 * g, [(0, "#0d1524"), (.5, "#1c2c49"), (1, "#3b5277")]); r = np.hypot(x - .52, y - .45)
    for R, w, k in ((.3, .017, .95), (.225, .004, .7), (.37, .0025, .5)): a = mix(a, hexc("#d6a944") * (1 + .1 * br.clip(-2, 2))[..., None], np.clip(1.4 * np.exp(-((r - R) / w) ** 4), 0, 1) * k * np.clip(.85 + .35 * fbm(n, 403, 1.5, 6), 0, 1))
    a = mix(a, hexc("#ecdfc6"), np.exp(-(np.hypot(x - .73, y - .25) / .035) ** 6)); ly = y + .035 * fbm(n, 405, 3, 1, 5); b = np.broadcast_to(hexc("#e8dfd0"), (n, n, 3)).copy()
    for lv, col in ((.42, "#d9c3a0"), (.55, "#c08a5a"), (.64, "#8d5a3a"), (.74, "#2c3a55"), (.86, "#1b2438")): b = mix(b, hexc(col), 1 / (1 + np.exp(-(ly - lv) * 160)))
    b = mix(b, hexc("#d6a944"), np.exp(-((ly - .555) / .004) ** 2) * .9); b *= (1 + .045 * br)[..., None]; save("art", np.concatenate([a, b], 1), normal(np.concatenate([br, br], 1) * .8, .5), .7, size=(1024, 512))
@tex
def jaali():
    """Backlit lattice: alpha is the light coming through."""
    n = 512; y, x = np.mgrid[0:n, 0:n] / n * 2; u, v = np.abs((x % 1) - .5), np.abs((y % 1) - .5); d1 = np.abs(np.hypot(u, v) - .36); d2 = np.abs(np.hypot(.5 - u, .5 - v) - .36); d3 = np.abs(np.maximum(u, v) * .72 + (u + v) * .42 - .3)
    d = np.minimum(np.minimum(d1, d2), d3); bar = np.clip((.036 - d) / .012, 0, 1); c = mix(np.broadcast_to(hexc("#f0b264"), (n, n, 3)), hexc("#6b4426"), bar); save("jaali", c, normal(np.clip((.045 - d) / .03, 0, 1) * 8, .8), .5, alpha=1 - bar)
@tex
def water():
    n = 512; h = fbm(n, 501, 2.6, 2, 60) + .35 * fbm(n, 502, 2.0, 10, 90); save("water", None, normal(h * 5, .5), .03 + .5 * norm01(fbm(n, 503, 3.0, 1, 10)))
@tex
def brushed():
    n = 512; f = fbm(n, 601, .7, 2, None, ax=.04, ay=1); save("brushed", None, normal(f * .35, .8), .26 + .05 * f.clip(-2, 2))

@tex
def pile():
    n = 512; h = fbm(n, 205, .2, 60) + .6 * fbm(n, 206, .8, 14, 120); save("pile", None, normal(h * 1.5, .8), .97)
@tex
def windows():
    """Four lit windows of the houses across the street: curtains, a lamp, plants, mullions."""
    n = 256; O = np.zeros((512, 512, 3), np.float32); v, u = np.mgrid[0:n, 0:n].astype(np.float32) / n; r = rng(9)
    for k in range(4):
        warm = np.array([(1, .74, .42), (1, .8, .55), (1, .68, .36), (.92, .86, .74)][k], np.float32); g = .34 + .5 * np.exp(-((u - [.3, .62, .5, .7][k]) ** 2 * 5 + (v - .3) ** 2 * 7)) - .16 * v; c = g[..., None] * warm
        w = [.24, .33, .14, .4][k]; pl = .62 + .3 * np.sin(u * 150 + 3 * np.sin(v * 3 + k)); cur = np.clip((w - np.minimum(u, 1 - u)) * 40, 0, 1); c = mix(c, (pl * (.78 - .25 * v))[..., None] * warm * [.62, .5, .7, .55][k], cur)
        if k in (0, 2):
            m = np.exp(-(((u - .56) / .055) ** 2 + ((v - .46) / .05) ** 2) ** 2); c = c + m[..., None] * np.array([1, .85, .55]) * .7; c = mix(c, c * .25, ((np.abs(u - .56) < .01) & (v > .51)).astype(np.float32))
        if k in (1, 3):
            for _ in range(26):
                a, l = r.uniform(-1.2, 1.2), r.uniform(.12, .3); t = np.clip(((u - .6) * np.sin(a) - (v - .8) * np.cos(a)) / l, 0, 1); dd = np.hypot(u - .6 - np.sin(a) * l * t, v - .8 + np.cos(a) * l * t); c = mix(c, c * .22, np.clip((.012 * np.sin(np.pi * np.clip(t, .05, 1)) + .002 - dd) * 300, 0, 1))
        c = mix(c, c * .3, (v > .86).astype(np.float32) * .7); f = (np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) < .035) | (np.abs(u - .5) < .012) | ((np.abs(v - .27) < .01) if k % 2 == 0 else np.zeros_like(u, bool)); c[f] = (.012, .011, .012); O[(k // 2) * n:(k // 2 + 1) * n, (k % 2) * n:(k % 2 + 1) * n] = c
    save("windows", np.clip(O, 0, 1) ** (1 / 2.2), q=82)

@tex
def art3():
    """Large canvas for the bedroom wall: sand dunes in linen, ochre and ink under a pale sun."""
    w, h = 1024, 640; y, x = np.mgrid[0:h, 0:w].astype(np.float32); X = x / h; Y = y / h; f = lambda s, k: np.interp(x[0], np.arange(1024), fbm(1024, s, 3.0, 1, k)[7]); g = fbm(1024, 90, .4, 40)[:h, :w]; c = ramp(Y * 1.1, [(0, "#e8dfcf"), (.5, "#dfcfb4"), (1, "#cdb490")]); c = mix(c, hexc("#f4ead6"), np.clip((.135 - np.hypot(X - 1.08, Y - .3)) * 220, 0, 1)); cols = ["#cbb08a", "#b98f58", "#8f6236", "#4c4a52", "#1e2740"]
    for i, q in enumerate(cols):
        e = .46 + i * .105 + .05 * f(91 + i, 4) + .012 * np.sin(X[0] * 5 + i); k = np.clip((Y - e) * 260, 0, 1); s = 1 + .22 * np.exp(-(Y - e) * 14) - .1 * (Y - e); c = mix(c, hexc(q) * s[..., None], k); c = mix(c, hexc("#caa25c"), np.exp(-((Y - e) * 330) ** 2) * (.8 if i in (1, 3) else 0))
    save("art3", np.clip(c * (1 + .035 * g)[..., None], 0, 1), q=84)

@tex
def towers():
    """Apartment towers at dusk, 24 bays by 16 floors: piers, slabs, balconies, curtains, a third of the homes awake."""
    n = 1024; r = rng(12); y, x = np.mgrid[0:n, 0:n].astype(np.float32); U = (x + .5) / n * 24; V = (y + .5) / n * 16; i = U.astype(int); j = V.astype(int); u = U - i; v = V - j
    wall = (.052 * (1 + .1 * fbm(n, 61, 1.8, 2, 60)) * (1 - .1 * v))[..., None] * np.array([1, 1.02, 1.42], np.float32); wall = mix(wall, wall * 1.5, (((i % 4 == 0) & (u < .13)) | (v < .06)).astype(np.float32)); wall = mix(wall, wall * .55, ((v >= .06) & (v < .1)).astype(np.float32))
    bal = np.isin(np.arange(24) % 8, (2, 3))[i]; core = (np.arange(24) == 13)[i]; key = np.where(bal, i - (i % 8 - 2), i); a = r.random((16, 24)); warm = r.random((16, 24)); lev = .45 + .75 * r.random((16, 24)); cur = r.random((16, 24)); pos = .2 + .6 * r.random((16, 24)); a[:, 13] = .1; A, W, L, C, P = a[j, key], warm[j, key], lev[j, key], cur[j, i], pos[j, i]; lit = A < .3
    tone = np.array([(1, .64, .3), (1, .74, .42), (1, .84, .6), (.72, .85, 1)], np.float32)[np.clip((W * 3.35).astype(int), 0, 3)]; glow = .45 + .75 * np.exp(-((u - P) ** 2 * 7 + (v - .32) ** 2 * 8)); inside = (glow * L * 1.05)[..., None] * tone
    pl = (np.minimum(u, 1 - u) < .12 + .3 * C) & (C > .35); inside = mix(inside, inside * (.5 + .12 * np.sin(u * 95))[..., None], pl.astype(np.float32)); inside = mix(inside, inside * .4, ((C < .16) & (v < .55)).astype(np.float32)); dark = (.05 * (1.35 - v))[..., None] * np.array([.62, .75, 1.35], np.float32) * (.7 + .6 * W)[..., None]
    pane = np.where(lit[..., None], inside, dark); pane = mix(pane, wall * .35, ((np.abs(u - .52) < .025) | (np.abs(v - .34) < .014)).astype(np.float32)); edge = lambda q, a0, a1: np.clip((q - a0) * 40, 0, 1) * np.clip((a1 - q) * 40, 0, 1)
    g = mix(wall, pane, edge(u, .17, .9) * edge(v, .2, .86) * ~bal * ~core); recess = mix(np.where(lit[..., None], inside * .55 + .3 * wall, wall * .4), pane, edge(u, .1, .92) * edge(v, .16, .95)); g = mix(g, recess, edge(u, -.1, 1.1) * edge(v, .1, .99) * bal); g = mix(g, wall * 1.15 + .12 * g, ((v > .64) & (v < .97) & bal).astype(np.float32) * .8); g = mix(g, wall * 1.9, ((np.abs(v - .64) < .016) & bal).astype(np.float32))
    c0 = (np.array([.55, .62, .6], np.float32) * (.5 + .5 * (v > .15))[..., None]); g = mix(g, c0 * .8, edge(u, .3, .7) * edge(v, .12, .97) * core); save("towers", np.clip(g, 0, 1) ** (1 / 2.2), q=86)

@tex
def sign():
    """Sign on the gate wall: the logo's own letters, lit from inside, on a dark bronze plate. Drawn in millimetres for the
    face in villa.js (3.1 x .9 m). Alpha for the engine: .9 and more is solid, .5 to .9 a shadow on the wall."""
    from PIL import ImageDraw, ImageFont
    W, H = 3100, 900; lin = lambda h: hexc(h) ** 2.2; im = Image.new("L", (W, H), 0); d = ImageDraw.Draw(im)
    def line(word, cap, y, gap, kern={}):
        f = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", round(cap / .716)); s = f.size; x, at = 0, []
        for i, ch in enumerate(word): at.append(x); x += d.textlength(ch, font=f) + (gap + kern.get(word[i:i + 2], 0)) * s
        x0 = (W - (x - gap * s)) / 2; up = f.getbbox("H")[1]
        for ch, p in zip(word, at): d.text((x0 + p, y - up), ch, font=f, fill=255)
    line("GALAXY", 400, 134, .05, {"LA": -.05, "AX": -.03, "XY": -.03}); line("INTERIORS", 142, 628, .4)
    a = np.asarray(im, np.float32) / 255; blur = lambda m, k: cv2.GaussianBlur(m, (0, 0), k); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    inset = np.minimum.reduce([xx - 40, W - 41 - xx, yy - 36, H - 37 - yy]); plate = np.clip(inset + .5, 0, 1); rnd = np.random.default_rng(4)
    grain = cv2.GaussianBlur(rnd.normal(0, 1, (H, W)).astype(np.float32), (0, 0), sigmaX=60, sigmaY=1.2); grain /= grain.std()
    c = lin("#231d18")[None, None] * ((.8 - .5 * yy / H) * (1 + .12 * grain))[..., None]; c = c + lin("#d9b27a") * (np.clip(1 - np.abs(inset - 27) / 4.5, 0, 1) * .3 + np.clip(1 - np.abs(yy - 40) / 4, 0, 1) * .3)[..., None]
    c = c + lin("#ffcf94") * (blur(a, 14) * .035 + blur(a, 50) * .018)[..., None]; c = c * (1 - a[..., None]) + lin("#ffe9c9") * .62 * a[..., None]
    drop = np.zeros_like(plate); drop[16:] = plate[:-16]; drop = np.clip(blur(drop, 9), 0, 1) * .7; t = np.clip(drop, 0, 1); t = .5 - np.sin(np.arcsin(1 - 2 * t) / 3); al = np.where(plate > 0, .5 + .5 * plate, .5 + .4 * t); al = np.maximum(al, .5 + .4 * t); p = c * plate[..., None] * al[..., None]
    p, al = (cv2.resize(v.astype(np.float32), (1024, 512), interpolation=cv2.INTER_AREA) for v in (p, al)); save("sign", np.clip(p / al[..., None], 0, 1) ** (1 / 2.2), alpha=al, q=96)
    os.makedirs(os.path.join(OUT, "s"), exist_ok=True); im = Image.open(os.path.join(OUT, "sign_c.webp")); im.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, "s", "sign_c.webp"), quality=94, method=6)
def pack(model, mat, size=512, alpha=False):
    p = os.path.join(ROOT, "assets", "3d", "models", model, "textures", mat); c = Image.open(p + "_diff_1k.webp"); n = np.asarray(Image.open(p + "_nor_gl_1k.webp").convert("RGB"), np.float32) / 255 * 2 - 1; a = p + ("_arm_1k.webp" if os.path.exists(p + "_arm_1k.webp") else "_rough_1k.webp"); r = np.asarray(Image.open(a).convert("RGB"), np.float32)[..., 1] / 255
    if r.shape != n.shape[:2]: r = cv2.resize(r, n.shape[1::-1])
    if alpha: c = np.asarray(c.convert("RGBA"), np.float32) / 255; save("m_" + mat, c[..., :3], n, r, size=size, alpha=c[..., 3])
    else: save("m_" + mat, np.asarray(c.convert("RGB"), np.float32) / 255, n, r, size=size)
@tex
def models():
    pack("pachira_aquatica_01", "pachira_aquatica_01_bark"); pack("pachira_aquatica_01", "pachira_aquatica_01_leaves"); pack("potted_plant_02", "potted_plant_02_pot"); pack("potted_plant_02", "potted_plant_02_leaves", 1024, True); pack("calathea_orbifolia_01", "calathea_orbifolia_01", 1024, True); pack("shrub_02", "shrub_02", 512, True)
    for m in ("ceramic_vase_01", "ceramic_vase_03", "mid_century_lounge_chair", "side_table_01", "brass_diya_lantern", "dining_chair_02"): pack(m, m, 1024 if "chair" in m else 512)
    pack("brass_vase_01", "brass_vase_01"); pack("brass_candleholders", "brass_candleholders_01"); pack("brass_candleholders", "brass_candleholders_02")
@tex
def sky():
    """Dusk panorama painted by `node studio.mjs sky` (cloud volumes). Width = azimuth, height = elevation as v^(1/.55), stored / 1.6."""
    f = sorted(glob.glob(os.path.join(ROOT, "output", "villa-bake", "sky-*.u16")), key=os.path.getmtime)[-1]; W, H = map(int, re.findall(r"(\d+)x(\d+)", f)[0])
    c = (np.fromfile(f, np.uint16).reshape(H, W, 3).astype(np.float32) / 65535) ** 2 * 4; im = np.clip(c / 1.6, 0, 1) ** (1 / 2.2); im += (rng(3).random(im.shape) - .5) / 255
    im = Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)); im.save(os.path.join(OUT, "sky.webp"), quality=90, method=5); im.resize((2048, 512), Image.LANCZOS).save(os.path.join(OUT, "sky_s.webp"), quality=84, method=5)

@tex
def goldleaf():
    """Hand-laid squares of gold leaf: every leaf catches the light a little differently."""
    n = 512; k = 64; r = rng(41); yy, xx = np.mgrid[0:n, 0:n]; w = 2.2 * fbm(n, 42, 1.6, 2, 30); X = (xx + w) / k; Y = (yy + np.roll(w, 90, 0)) / k; i, j = np.floor(X).astype(int) % 8, np.floor(Y).astype(int) % 8
    t = r.random((8, 8))[j, i]; tx, ty = (r.random((8, 8)) - .5)[j, i], (r.random((8, 8)) - .5)[j, i]; e = np.minimum(np.minimum(X % 1, 1 - X % 1), np.minimum(Y % 1, 1 - Y % 1)) * k; seam = np.exp(-(e / 1.3) ** 2); cr = np.abs(fbm(n, 43, 1.5, 6, 120)); fine = fbm(n, 44, .6, 40, 250)
    v = .8 * (1 + .2 * (t - .5) - .16 * seam + .05 * fine - .08 * np.exp(-(cr / .06) ** 2)); c = np.dstack([v, v * (.985 + .03 * t), v * (.95 + .1 * t)]); nr = normal(.9 * seam - .7 * np.exp(-(cr / .08) ** 2) + .16 * fine, .5); nr[..., 0] += tx * .09; nr[..., 1] += ty * .09
    save("goldleaf", c, nr / np.linalg.norm(nr, axis=-1, keepdims=True), np.clip(.27 + .1 * t + .1 * seam + .03 * fine, .1, 1), q=80)
@tex
def treeline():
    """A row of evening trees with leafy edges, repeats sideways."""
    W, H = 2048, 1024; r = rng(77); d = np.full((H, W), -1.0, np.float32); sh = np.zeros((H, W), np.float32); Y = np.arange(H, dtype=np.float32)[:, None]
    def blob(x, y, s, q):
        x0, x1, y0, y1 = int(x - s) - 1, int(x + s) + 2, max(0, int(y - s) - 1), min(H, int(y + s) + 2)
        if y1 <= y0: return
        ix = np.arange(x0, x1); X = ix.astype(np.float32); e = 1 - ((X - x) ** 2 + ((Y[y0:y1] - y) * 1.15) ** 2) / (s * s); c = ix % W; o = d[y0:y1][:, c]; m = e > o
        k = .55 + .45 * np.clip((Y[y0:y1] - y) / s * .8 + (X - x) / s * .25, -1, 1); t = sh[y0:y1][:, c]; t[m] = (k * q)[m]; o[m] = e[m]; d[y0:y1, c] = o; sh[y0:y1, c] = t
    for i in range(19):
        cx, top = (i + r.random() * .9) / 19 * W, H * (.4 + .54 * r.random() ** 1.2); R = top * (.24 + .1 * r.random()); cy = top - R * .95; lean = (r.random() - .5) * .12
        for y in np.arange(0, cy, 6): blob(cx + lean * (y - cy), y, 9 + 5 * (1 - y / cy), .25)
        for j in range(95):
            a, q = r.random() * 6.283, np.sqrt(r.random()); blob(cx + np.cos(a) * q * R * 1.05, cy + np.sin(a) * q * R * .9, R * (.09 + .13 * r.random()), .6 + .7 * r.random())
    for i in range(150): blob(r.random() * W, r.random() * H * .1, H * (.05 + .06 * r.random()), .55 + .4 * r.random())
    f = np.concatenate([fbm(1024, 78, .6, 24, 420), fbm(1024, 79, .6, 24, 420)], 1); g = np.concatenate([fbm(1024, 80, 1.2, 40, 300)] * 2, 1); m = np.concatenate([fbm(1024, 81, .9, 14, 190)] * 2, 1); a = np.clip((d + .2 * f + .42 * m + .02) * 5, 0, 1); a[d < -.45] = 0; a[:int(H * .05)] = 1
    c = hexc("#46562c") * (.35 + .75 * np.clip(sh, 0, 1.3) + .16 * g + .1 * f)[..., None]; c = cv2.GaussianBlur(np.where(a[..., None] > .3, c, c.mean((0, 1))), (0, 0), .7); save("treeline", c[::-1], alpha=a[::-1], q=78, size=(1024, 1024))
# Small pictures that never repeat share one 1024 sheet: [left, bottom, width, height].
SHEETS = {"pk1": {"m_brass_candleholders_01": (0, .5), "m_brass_candleholders_02": (.5, .5), "m_brass_diya_lantern": (0, 0), "m_brass_vase_01": (.5, 0)},
          "pk2": {"m_ceramic_vase_01": (0, .5), "m_ceramic_vase_03": (.5, .5), "m_pachira_aquatica_01_bark": (0, 0), "m_pachira_aquatica_01_leaves": (.5, 0)},
          "pk3": {"m_potted_plant_02_pot": (0, .5), "windows": (.5, .5), "onyx": (0, 0)}, "pkart": {"art": (0, .5, 1, .5), "art3": (0, 0, 1, .5)}}
@tex
def sheets():
    for name, parts in SHEETS.items():
        for k in "cn":
            im = Image.new("RGB", (1024, 1024), (128, 128, 128) if k == "n" else (90, 90, 90))
            for p, r in parts.items():
                x, y, w, h = (*r, .5, .5)[:4]; W, H = int(w * 1024), int(h * 1024); f = next((g for g in (os.path.join(d, f"{q}_{k}.webp") for q in ([p, "art"] if p == "art3" else [p]) for d in (OUT, KEEP)) if os.path.exists(g)), None)
                if f: im.paste(Image.open(f).convert("RGB").resize((W, H), Image.LANCZOS), (int(x * 1024), 1024 - int(y * 1024) - H))
            im.save(os.path.join(OUT, f"{name}_{k}.webp"), quality=86, method=5)
@tex
def small():
    """Half-size set for phones."""
    d = os.path.join(OUT, "s"); os.makedirs(d, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith(("_c.webp", "_n.webp")): im = Image.open(os.path.join(OUT, f)); im.resize((512, 512), Image.LANCZOS).save(os.path.join(d, f), quality=80, method=5)

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for k in (sys.argv[1:] or T): T[k](); print(k, end=" ", flush=True)
    print("| total KB", sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) // 1024)
