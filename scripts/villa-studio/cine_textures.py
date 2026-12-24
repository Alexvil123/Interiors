"""Surface pictures that only the villa film uses (output/villa-film/tex). Run: python cine_textures.py [name ...]"""
import os, sys
import numpy as np, cv2
import make_textures as M
from make_textures import fbm, warp, ramp, mix, normal, norm01, rng, ROOT
M.OUT = os.path.join(ROOT, "output", "villa-film", "tex"); os.makedirs(M.OUT, exist_ok=True)
def rock():
    """Split-face stone: chipped facets, thin layers, a little rust and lichen grey. One metre wide."""
    n = 1024; R = rng(71); y, x = np.mgrid[0:n, 0:n].astype(np.float32); x2, y2 = (x + fbm(n, 1, 2.4, 2, 60) * 7) % n, (y + fbm(n, 2, 2.4, 2, 60) * 7) % n
    k = 420; P = R.random((k, 2)) * n; G = R.normal(0, 1, (k, 2)) * [.35, .8]; C = R.random(k); best = np.full((n, n), 1e9, np.float32); idx = np.zeros((n, n), np.int32)
    for i, (px, py) in enumerate(P):
        dx = np.abs(x2 - px); dx = np.minimum(dx, n - dx); dy = np.abs(y2 - py); dy = np.minimum(dy, n - dy) * 1.9; d = dx * dx + dy * dy; m = d < best; best[m] = d[m]; idx[m] = i
    dx = (x2 - P[idx, 0] + n / 2) % n - n / 2; dy = (y2 - P[idx, 1] + n / 2) % n - n / 2; h = dx * G[idx, 0] + dy * G[idx, 1]; h = np.clip(h, -14, 14); h = cv2.GaussianBlur(np.pad(h.astype(np.float32), 16, mode="wrap"), (0, 0), 1.6)[16:-16, 16:-16]
    layer = np.sin((y + fbm(n, 5, 2.2, 2, 90) * 9) * .19 + fbm(n, 6, 2, 1, 20) * 2.5); rough = fbm(n, 3, 1.5, 6); ridge = np.abs(fbm(n, 4, 2.0, 5, 200, 1, 2.4)); hm = h * .55 + layer * 1.1 + rough * 1.5 - np.exp(-ridge * 16) * 2.6
    tone = norm01(fbm(n, 8, 2.3, 1, 60, 1, 2.2) + (C[idx] - .5) * 1.4 + layer * .16); c = ramp(tone, [(0, "#9a8e7f"), (.3, "#b5a896"), (.5, "#c8bba8"), (.7, "#d7ccba"), (.86, "#c6bdb0"), (1, "#e6dccb")]); rust = np.clip(fbm(n, 9, 2.4, 2, 50, 1, 2) - .9, 0, 1) * .4; c = mix(c, np.array([.74, .60, .42], np.float32), rust)
    c = c * (1 + np.clip(rough, -2.5, 2.5) * .045)[..., None] * (1 - np.exp(-ridge * 16) * .38)[..., None] * (1 + np.clip(cv2.Laplacian(hm.astype(np.float32), cv2.CV_32F), -2, 2) * -.03)[..., None]
    M.save("rock", np.clip(c, 0, 1), normal(hm, .62), np.clip(.8 + rough * .04, .6, 1), q=90)
def polish():
    """Machine-polished stone: almost flat, only the faint waviness real slabs have."""
    n = 1024; hm = fbm(n, 21, 2.6, 2, 14) * 5; M.save("polish", None, normal(hm, .05), np.full((n, n), 1., np.float32))
def field(w, h, seed, beta=2.2, lo=.6, hi=None, ax=1., ay=1.):
    """Noise on a sheet of w x h pixels (not tileable: slabs meet as mirror images). Zero mean, unit variance; lo, hi in waves per sheet width."""
    p = 128; W, H = w + p, h + p; f = np.fft.rfft2(rng(seed).standard_normal((H, W)).astype(np.float32)); fy = np.fft.fftfreq(H)[:, None] * w * ay; fx = np.fft.rfftfreq(W)[None, :] * w * ax; r = np.hypot(fx, fy); r[0, 0] = 1; amp = r ** (-beta / 2 - .5); amp[r < lo] = 0
    if hi: amp *= np.exp(-(r / hi) ** 4)
    amp[0, 0] = 0; a = np.fft.irfft2(f * amp, s=(H, W))[p // 2:p // 2 + h, p // 2:p // 2 + w]; return ((a - a.mean()) / (a.std() + 1e-9)).astype(np.float32)
def statuario():
    """One slab of white marble with bold grey and gold veins, 1.45 x 3.3 m, squeezed into a square. Neighbours are mirrored (bookmatch)."""
    w, h = 1024, 2330; y, x = np.mgrid[0:h, 0:w].astype(np.float32) / w; F = lambda sd, **k: field(w, h, sd, **k)
    wx, wy = F(1, beta=2.8, hi=6) * .055, F(2, beta=2.8, hi=6) * .055; fine = F(3, beta=2., lo=4, hi=90) * .0085
    def family(ang, freq, seed, thick, keep):
        c, s = np.cos(ang), np.sin(ang); t = (x + wx) * c + (y + wy) * s + fine; q = t * freq + F(seed, beta=3, hi=3) * .24; d = np.abs(q - np.round(q)) / freq; on = np.clip(F(seed + 1, beta=2.4, hi=7) * .55 + keep, 0, 1); wd = thick * (.35 + 1.1 * np.clip(F(seed + 2, beta=2.2, hi=14) * .5 + .5, 0, 1.6)) * on + 1e-5; return d, wd, on
    base = np.ones((h, w, 3), np.float32) * np.array([.945, .935, .915], np.float32); cloud = np.clip(F(5, beta=2.6, hi=12) * .5 + .3, 0, 1); base = mix(base, np.array([.86, .855, .85], np.float32), cloud * .45)
    out = base; gold = np.array([.72, .53, .27], np.float32); grey = np.array([.47, .455, .45], np.float32)
    for ang, freq, sd, th, keep, g in ((.66, 1.15, 11, .034, .72, .62), (.9, 2.3, 21, .011, .42, .7), (-.35, 1.6, 31, .007, .25, .4), (.72, 5.5, 41, .0026, .36, .3), (-.55, 4.6, 51, .002, .18, .2)):
        d, wd, on = family(ang, freq, sd, th, keep); halo = np.exp(-(d / (wd * 5 + .004)) ** 1.3) * on; core = np.exp(-(d / (wd + 6e-4)) ** 2) * np.clip(on * 1.6, 0, 1); lace = np.clip(F(sd + 5, beta=1.6, lo=5, hi=160) * .35 + .75, .1, 1.15); gm = np.clip(F(sd + 6, beta=2.4, hi=9) * .6 + g, 0, 1)
        out = mix(out, np.array([.74, .72, .70], np.float32), np.clip(halo * .5 * lace, 0, 1)); out = mix(out, mix(np.broadcast_to(grey, out.shape), gold, gm), np.clip(core * lace * .86, 0, 1))
    out = out + (F(7, beta=1., lo=30) * .006)[..., None]; im = cv2.resize(np.clip(out, 0, 1), (1024, 1024), interpolation=cv2.INTER_AREA); M.save("statuario", im, q=92)
def onyxw():
    """Honey onyx, light and creamy, to be lit from behind: the amber slab in paler tones."""
    from PIL import Image
    im = np.asarray(Image.open(os.path.join(M.KEEP, "onyx_c.webp")).convert("RGB"), np.float32) / 255; t = norm01(M.lum(im)); c = ramp(t, [(0, "#a8743a"), (.16, "#d3a566"), (.36, "#edd09a"), (.6, "#fae8c4"), (.85, "#fff7e6"), (1, "#fffaf0")]); M.save("onyxw", np.clip(c, 0, 1), q=92)
def deco():
    """Cushion silk: ivory with fine gold fans."""
    n = 1024; k = 6; y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n * k; c = np.ones((n, n, 3), np.float32) * np.array([.90, .86, .78], np.float32); val = np.zeros((n, n), np.float32)
    for row in range(-3, 4 * k + 4):
        cy = row * .25; ox = (row % 2) * .5; dx = (x - ox + .5) % 1 - .5; d = np.hypot(dx, y - cy); m = d < .5; ln = np.minimum.reduce([np.abs(d - r) for r in (.485, .4, .315, .23, .145, .06)]); val = np.where(m, ln, val)
    g = np.exp(-(val / .011) ** 2); g = cv2.GaussianBlur(g.astype(np.float32), (0, 0), .8); weave = fbm(n, 5, .6, 60); c = mix(c, np.array([.66, .49, .24], np.float32), np.clip(g, 0, 1) * .92); c *= (1 + weave * .018)[..., None]; M.save("deco", np.clip(c, 0, 1), normal(g * 2.2 + weave * .25, .7), np.clip(.62 - g * .3, .2, 1), q=90)
def old(name):
    """A picture of the live tour, to be refined for the film."""
    from PIL import Image
    for d in (M.KEEP, os.path.join(ROOT, "assets", "3d", "villa", "tex")):
        p = os.path.join(d, name + "_c.webp")
        if os.path.exists(p): return np.asarray(Image.open(p).convert("RGB"), np.float32) / 255
def calm(c, sat, tint=(1, 1, 1), gain=1., gamma=1.):
    l = M.lum(c)[..., None]; return np.clip(((l + (c - l) * sat) * np.array(tint, np.float32)) ** gamma * gain, 0, 1)
def marblef():
    """Floor: four polished ivory slabs of 1.2 m with soft grey and gold veins and hair-thin joints."""
    n = 1024; m = 512; out = np.zeros((n, n, 3), np.float32); y, x = np.mgrid[0:m, 0:m].astype(np.float32) / m
    for k in range(4):
        F = lambda sd, **q: field(m, m, 900 + k * 100 + sd, **q); wx, wy = F(1, beta=2.8, hi=5) * .07, F(2, beta=2.8, hi=5) * .07; fine = F(3, beta=2., lo=4, hi=80) * .009
        c = np.ones((m, m, 3), np.float32) * np.array([.905, .872, .815], np.float32) * (1 + (rng(k + 5).random() - .5) * .035); c = mix(c, np.array([.83, .79, .73], np.float32), np.clip(F(4, beta=2.5, hi=10) * .5 + .35, 0, 1) * .5); sg = 1 if k in (0, 3) else -1
        for ang, fr, sd, th, keep, g in ((.7 * sg, 1.1, 11, .016, .45, .7), (1.1 * sg, 2.4, 21, .006, .3, .5), (-.4 * sg, 3.6, 31, .003, .2, .4)):
            t = (x + wx) * np.cos(ang) + (y + wy) * np.sin(ang) + fine; q = t * fr + F(sd, beta=3, hi=3) * .25; d = np.abs(q - np.round(q)) / fr; on = np.clip(F(sd + 1, beta=2.4, hi=6) * .55 + keep, 0, 1); wd = th * (.4 + np.clip(F(sd + 2, beta=2.2, hi=12) * .5 + .5, 0, 1.5)) * on + 1e-5
            c = mix(c, np.array([.76, .70, .62], np.float32), np.exp(-(d / (wd * 6 + .004)) ** 1.3) * on * .4); vein = mix(np.broadcast_to(np.array([.58, .55, .51], np.float32), c.shape), np.array([.72, .55, .31], np.float32), np.clip(F(sd + 6, beta=2.4, hi=8) * .6 + g, 0, 1)); c = mix(c, vein, np.exp(-(d / (wd + 8e-4)) ** 2) * np.clip(on * 1.5, 0, 1) * .72)
        yy, xx = (k // 2) * m, (k % 2) * m; out[yy:yy + m, xx:xx + m] = c
    for e in (0, m):
        for o, f in ((-1, .82), (0, .7)): out[(e + o) % n, :] *= f; out[:, (e + o) % n] *= f
    M.save("marblef", np.clip(out, 0, 1), q=92)
def calac():
    """White marble of worktops and tables: the grey veins turn to gold in places."""
    c = old("calac"); n = c.shape[0]; l = M.lum(c); v = np.clip((.86 - l) / .5, 0, 1); g = np.clip(fbm(n, 77, 2.4, 1, 14) * .55 + .55, 0, 1); gold = np.array([.70, .51, .25], np.float32); c = mix(c, mix(np.broadcast_to(np.array([.42, .41, .40], np.float32), c.shape), gold, g), np.clip(v * 1.5, 0, 1) * .85); M.save("calac", np.clip(c * np.array([1, .995, .985], np.float32), 0, 1), q=92)
def ledge(): M.save("ledge", calm(old("ledge"), .5, (1.02, 1., .95), 1.02, .84), q=90)
def walnut(): M.save("walnut", calm(old("walnut"), .84, (1., 1., 1.), .98, 1.03), q=92)
def oak(): M.save("oak", calm(old("oak"), .62, (1.0, 1.0, .98), 1.0, 1.0), q=90)
def teak(): M.save("teak", calm(old("teak"), .8, (1, 1, 1), .92, 1.), q=90)
T = {f.__name__: f for f in (rock, polish, statuario, onyxw, deco, marblef, calac, ledge, walnut, teak, oak)}
if __name__ == "__main__":
    for k in (sys.argv[1:] or T): T[k](); print(k, "ok", flush=True)
