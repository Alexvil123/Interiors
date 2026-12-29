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
def onyxw(S=1400):
    """Honey onyx lit from behind, 1.55 x 2.36 m, squeezed into a square: two halves of one slab opened like a book, grown in bands, with clouds of milk and hairlines of rust."""
    w, h = 768, 2340; y, x = np.mgrid[0:h, 0:w].astype(np.float32) / 991; F = lambda sd, **k: field(w, h, S + sd, **k)
    t = .62 * y + .5 * x + F(1, beta=3.1, lo=.3, hi=2.2) * .23 + F(2, beta=2.8, lo=1, hi=9) * .034 + F(3, beta=2.2, lo=6, hi=60) * .006; t = t - t.min(); n = 16384; u = np.clip(t / (t.max() + 1e-6), 0, 1) * (n - 1); a = u.astype(np.int32); fr = u - a; b = np.minimum(a + 1, n - 1)
    R = rng(S + 31); f = np.fft.rfft(R.standard_normal(n)); k = np.arange(len(f), dtype=np.float64); k[0] = 1; amp = k ** -.62; amp[k < 2] = 0; amp *= np.exp(-(k / 210) ** 2); g = np.fft.irfft(f * amp, n); g = (g - g.mean()) / g.std(); g = np.tanh(g * 1.1); g = (g - g.min()) / np.ptp(g) # the bands: years of growth, some broad, some thin as a hair
    v = (g[a] * (1 - fr) + g[b] * fr).astype(np.float32); soft = np.clip(F(4, beta=2.6, lo=.6, hi=7) * .5 + .5, 0, 1); v = v * (.45 + .55 * soft) + (1 - soft) * .55 * .62 + F(5, beta=2.4, lo=1, hi=26) * .028
    c = ramp(np.clip(v, 0, 1), [(0, "#7d4519"), (.13, "#ad6b2b"), (.3, "#d0954b"), (.47, "#e3b76f"), (.64, "#eecb8d"), (.82, "#f5dfb3"), (1, "#f8ead0")])
    milk = np.clip(F(6, beta=2.7, lo=.8, hi=14) * .7 - .35, 0, 1) * np.clip(F(7, beta=1.8, lo=5, hi=90) * .3 + .8, 0, 1.2); c = mix(c, np.array([.965, .905, .80], np.float32), np.clip(milk * .8, 0, .85))
    for ang, fq, sd, th, keep in ((.5, 2.1, 20, .0032, .28), (1.35, 3.1, 30, .0019, .2), (2.3, 2.7, 40, .0015, .16)):
        q = ((x + F(sd, beta=2.7, lo=.5, hi=6) * .06) * np.cos(ang) + (y + F(sd + 1, beta=2.7, lo=.5, hi=6) * .06) * np.sin(ang) + F(sd + 2, beta=1.9, lo=8, hi=160) * .003) * fq; d = np.abs(q - np.round(q)) / fq; on = np.clip(F(sd + 3, beta=2.4, lo=.6, hi=9) * .6 + keep, 0, 1); wd = th * (.3 + on); vein = np.exp(-(d / wd) ** 1.5) * np.clip(on * 1.5, 0, 1); glow = np.exp(-(d / (wd * 7 + .006)) ** 1.2) * on
        c = mix(c, np.array([.80, .53, .25], np.float32), np.clip(glow * .5, 0, 1)); c = mix(c, np.array([.40, .19, .075], np.float32), np.clip(vein * .78, 0, 1))
    c = c * (1 + F(8, beta=1.2, lo=26, hi=420) * .022 + F(9, beta=2.4, lo=1, hi=5) * .035)[..., None]; c = np.concatenate([c[:, ::-1], c], 1); W = c.shape[1]; e = np.minimum(np.arange(W), W - 1 - np.arange(W)) / 991; e2 = np.minimum(np.arange(h), h - 1 - np.arange(h)) / 991
    c = c * (.8 + .2 * np.clip(e / .16, 0, 1) ** .6)[None, :, None] * (.8 + .2 * np.clip(e2 / .18, 0, 1) ** .6)[:, None, None]; c[:, W // 2 - 1:W // 2 + 1] *= .72; M.save("onyxw", cv2.resize(np.clip(c, 0, 1).astype(np.float32), (1024, 1024), interpolation=cv2.INTER_AREA), q=94)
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
            c = mix(c, np.array([.76, .70, .62], np.float32), np.exp(-(d / (wd * 6 + .004)) ** 1.3) * on * .4); vein = mix(np.broadcast_to(np.array([.63, .60, .56], np.float32), c.shape), np.array([.74, .62, .43], np.float32), np.clip(F(sd + 6, beta=2.4, hi=8) * .6 + g, 0, 1)); c = mix(c, vein, np.exp(-(d / (wd + 8e-4)) ** 2) * np.clip(on * 1.5, 0, 1) * .5)
        yy, xx = (k // 2) * m, (k % 2) * m; out[yy:yy + m, xx:xx + m] = c
    for e in (0, m):
        for o, f in ((-1, .82), (0, .7)): out[(e + o) % n, :] *= f; out[:, (e + o) % n] *= f
    M.save("marblef", np.clip(out, 0, 1), q=92)
def ring(n, seed, beta=2.2, lo=.6, hi=None):
    """Noise that repeats at the edges, so that slabs of any size can be cut from it. Zero mean, unit variance."""
    f = np.fft.rfft2(rng(seed).standard_normal((n, n)).astype(np.float32)); fy = np.fft.fftfreq(n)[:, None] * n; fx = np.fft.rfftfreq(n)[None, :] * n; r = np.hypot(fx, fy); r[0, 0] = 1; amp = r ** (-beta / 2 - .5); amp[r < lo] = 0
    if hi: amp *= np.exp(-(r / hi) ** 4)
    amp[0, 0] = 0; a = np.fft.irfft2(f * amp, s=(n, n)); return ((a - a.mean()) / (a.std() + 1e-9)).astype(np.float32)
def calac():
    """Calacatta gold for worktops, splashback and tables: warm white, drifting grey clouds, a few bold veins that break up into gold and lace."""
    n = 1536; y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n; F = lambda sd, **k: ring(n, 700 + sd, **k)
    wx, wy = F(1, beta=2.7, hi=7) * .075 + F(2, beta=2.2, lo=6, hi=40) * .012, F(3, beta=2.7, hi=7) * .075 + F(4, beta=2.2, lo=6, hi=40) * .012; fine = F(5, beta=1.9, lo=10, hi=160) * .0042
    c = np.ones((n, n, 3), np.float32) * np.array([.955, .945, .925], np.float32); cl = np.clip(F(6, beta=2.9, hi=9) * .5 + .25, 0, 1); c = mix(c, np.array([.84, .835, .83], np.float32), cl * .55); c = mix(c, np.array([.93, .885, .80], np.float32), np.clip(F(7, beta=2.8, hi=6) * .55 - .25, 0, 1) * .5)
    grey, gold, dark = (np.array(v, np.float32) for v in ([.56, .545, .53], [.735, .575, .335], [.40, .385, .37]))
    for a, b, sd, th, keep, g in ((1, 1, 10, .021, .62, .35), (1, 2, 20, .0085, .42, .62), (2, -1, 30, .0045, .22, .5), (3, 4, 40, .0022, .2, .45), (5, 3, 50, .0014, .16, .2)):
        L = np.hypot(a, b); q = a * (x + wx) + b * (y + wy) + fine * L + F(sd, beta=2.8, hi=4) * .16; d = np.abs(q - np.round(q)) / L; on = np.clip(F(sd + 1, beta=2.4, hi=9) * .6 + keep, 0, 1); wd = th * (.25 + 1.25 * np.clip(F(sd + 2, beta=2., hi=26) * .5 + .45, 0, 1.7)) * on + 1e-5
        lace = np.clip(F(sd + 3, beta=1.5, lo=8, hi=220) * .38 + .72, .05, 1.1); side = np.exp(-(d / (wd * 4.2 + .006)) ** 1.15) * on; core = np.exp(-(d / (wd * .55 + 5e-4)) ** 1.6) * np.clip(on * 1.4, 0, 1); gm = np.clip(F(sd + 4, beta=2.4, hi=10) * .7 + g, 0, 1); c = mix(c, np.array([.80, .785, .765], np.float32), np.clip(side * .62 * lace, 0, 1)); c = mix(c, mix(np.broadcast_to(mix(np.broadcast_to(grey, c.shape), dark, np.clip(F(sd + 5, beta=2.2, hi=20) * .5 + .2, 0, 1)), c.shape), gold, gm), np.clip(core * lace * .8, 0, 1))
    c = c + (F(8, beta=.9, lo=60) * .006)[..., None]; M.save("calac", cv2.resize(np.clip(c, 0, 1), (1024, 1024), interpolation=cv2.INTER_AREA), q=93)
def plaster():
    """Lime plaster: the trowel marks stay, the clouds in it become faint."""
    c = old("plaster"); m = cv2.GaussianBlur(c, (0, 0), c.shape[0] / 40, borderType=cv2.BORDER_REFLECT); M.save("plaster", np.clip(c.mean((0, 1)) + (c - m) * .9 + (m - c.mean((0, 1))) * .28, 0, 1), q=90)
    # The relief is painted here and kept without loss: the lamps on the walls graze it, and a squeezed one shows squares and worms.
    n = 1024; R = rng(93); steep = lambda h, k: h * (k / np.hypot(np.roll(h, -1, 0) - h, np.roll(h, -1, 1) - h).std()); own = norm01(fbm(n, 94, 2.6, 1, 6)); hand = fbm(n, 95, 2.0, 3, 90, 1, 3.2) * own + fbm(n, 96, 2.0, 3, 90, 2.6, 1) * (1 - own)
    hm = steep(fbm(n, 97, 3.0, 2, 14), .012) + steep(hand, .02) + steep(fbm(n, 98, 1.1, 24, 330), .034) * (.55 + .9 * norm01(fbm(n, 99, 2.2, 2, 20))); pit = np.zeros((n, n), np.float32)
    for x, y, r in zip(R.integers(0, n, 420), R.integers(0, n, 420), R.gamma(2.2, .55, 420) + .7): q = np.mgrid[-6:7, -6:7].astype(np.float32); g = np.exp(-((q[0] * (1 + .5 * R.random())) ** 2 + q[1] ** 2) / (r * r)) * min(r, 2.4) * .2; pit[np.ix_((np.arange(-6, 7) + y) % n, (np.arange(-6, 7) + x) % n)] += g
    v = normal(hm - pit, 1.); im = np.dstack([v[..., 0] * .5 + .5, v[..., 1] * .5 + .5, np.clip(.93 + own * .04 - .02, 0, 1)]); M.Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(M.OUT, "plaster_n.webp"), lossless=True)
def ledge(): M.save("ledge", calm(old("ledge"), .5, (1.02, 1., .95), 1.02, .84), q=90)
def walnut(): M.save("walnut", calm(old("walnut"), .84, (1., 1., 1.), .98, 1.03), q=92)
def oak(): M.save("oak", calm(old("oak"), .62, (1.0, 1.0, .98), 1.0, 1.0), q=90)
def teak(): M.save("teak", calm(old("teak"), .8, (1, 1, 1), .92, 1.), q=90)
T = {f.__name__: f for f in (plaster, rock, polish, statuario, onyxw, deco, marblef, calac, ledge, walnut, teak, oak)}
if __name__ == "__main__":
    for k in (sys.argv[1:] or T): T[k](); print(k, "ok", flush=True)
