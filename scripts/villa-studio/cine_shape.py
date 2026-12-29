"""The exact shape of what the film shows, small enough for the page: python cine_shape.py wide|tall [out folder]
Between two pictures of the film the page has to know where every edge lies, to a point of the screen. So it gets the
triangles the camera ever sees (output/villa-film/seen-<name>.bin, see seen() in cine.js) as <name>.geo, and in <name>.json
which of them belong to which piece of the film (shape), and how far door, gate and window stand open in each picture (moves)."""
import json, struct, sys, zlib, pathlib
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]; FILM = ROOT / "output" / "villa-film"
name = sys.argv[1]; out = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "assets" / "3d" / "villa" / "film"
UNIT = 4096      # steps of the finest grid in a metre
GROUPS = 110     # the most pieces of work the graphics card gets for all triangles together

with open(FILM / "scene.bin", "rb") as f: magic, n = struct.unpack("<II", f.read(8)); head = json.loads(f.read(n))
bits = np.fromfile(FILM / f"seen-{name}.bin", "<u4"); at = head["parts"]["tris"][0]
T = np.array(np.memmap(FILM / "scene.bin", "<f4", "r", 8 + n + at, (len(bits), 12)))
who = np.zeros(len(bits), np.int64)                                     # 0 stands still, 1 door, 2 gate, 3 window
for i, r in enumerate(head["root"]):
    if 2 <= i <= 4: who[r["t"][0]:r["t"][0] + r["t"][1]] = i - 1
keep = bits > 0; T, bits, who = T[keep], bits[keep], who[keep]; print(f"{len(T)} triangles")

# Patterns of pieces: many rare ones, joined until few are left; a triangle is then drawn in some pieces that do not need it.
pop = lambda v: bin(v).count("1")
groups = {}
for i, k in enumerate(zip(who.tolist(), bits.tolist())): groups.setdefault(k, []).append(i)
L = [[w, b, len(v), [k]] for k, v in groups.items() for w, b in [k]]
while len(L) > GROUPS:
    L.sort(key=lambda g: g[2]); a = L.pop(0); best = min((g for g in L if g[0] == a[0]), key=lambda g: a[2] * pop(g[1] & ~a[1]) + g[2] * pop(a[1] & ~g[1]), default=None)
    if best is None: L.append(a); a[2] = 10 ** 9; continue
    best[1] |= a[1]; best[2] += a[2]; best[3] += a[3]
order, ranges = [], []
for g in sorted(L, key=lambda g: (g[0], g[1] & -g[1], -g[1])):
    ids = sorted(i for k in g[3] for i in groups[k]); ranges.append([len(order) * 3, len(ids) * 3, g[1], g[0]]); order += ids
T = T[order]; load = [sum(r[1] for r in ranges if r[2] >> p & 1) // 3 for p in range(16)]; print(f"{len(ranges)} groups, triangles per piece {load}")

# Corners: a grid as fine as the camera ever comes near, a third of a point of the screen.
P = np.stack([T[:, 0:3], T[:, 0:3] + T[:, 4:7], T[:, 0:3] + T[:, 8:11]], 1).reshape(-1, 3); Q = np.round(P * UNIT).astype(np.int64)
U, first, inv = np.unique(np.stack([Q[:, 0] << 22 | (Q[:, 1] + (1 << 21)), Q[:, 2]], 1), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
V = Q[first].astype(np.float64) / UNIT; info = json.loads((out / f"{name}.json").read_text()); cams = np.array(info["cams"], np.float32)[:, :3]; d = np.full(len(V), 1e9, np.float32); v32 = V.astype(np.float32)
for e in cams[::3]: q = v32 - e; d = np.minimum(d, np.einsum("ij,ij->i", q, q))
step = 2 ** np.clip(np.floor(np.log2(np.maximum(np.sqrt(d), .5) / .5)), 0, 9).astype(np.int64)
W = (np.round(Q[first] / step[:, None]) * step[:, None]).astype(np.int64)
seen, rank = np.full(len(U), -1, np.int64), 0; I = inv; fo = np.full(len(U), len(I), np.int64); np.minimum.at(fo, I, np.arange(len(I))); by = np.argsort(fo, kind="stable"); seen[by] = np.arange(len(U)); I = seen[I]; W = W[by]
print(f"{len(W)} corners")

# Small numbers squeeze well: each corner as the way from the one before, each triangle corner as how long ago it was new.
planes = lambda a, k: b"".join(((a >> 8 * i) & 255).astype(np.uint8).tobytes() for i in range(k))
zig = lambda a: np.where(a < 0, -2 * a - 1, 2 * a); top = np.maximum.accumulate(I); new = np.concatenate([[-1], top[:-1]]) + 1; back = new - I
D = np.diff(np.concatenate([[[0, 0, 0]], W]), axis=0); raw = b"".join(planes(zig(D[:, k]), 3) for k in range(3)) + planes(back, 3)
z = zlib.compressobj(9, zlib.DEFLATED, -15); blob = z.compress(raw) + z.flush(); (out / f"{name}.geo").write_bytes(blob)
box = lambda g: (lambda c: [[round(float(v), 3) for v in c.min(0)], [round(float(v), 3) for v in c.max(0)]])(V[inv.reshape(-1, 3)[np.concatenate([np.arange(r[0] // 3, (r[0] + r[1]) // 3) for r in ranges if r[3] == g])].reshape(-1)])
info["shape"] = {"v": len(W), "i": len(I), "unit": UNIT, "size": len(blob), "boxes": [box(1), box(2), box(3)], "ranges": ranges}
mv = FILM / f"moves-{name}.json"
if mv.exists(): info["moves"] = json.loads(mv.read_text())
(out / f"{name}.json").write_text(json.dumps(info, separators=(",", ":"))); print(f"{name}.geo {len(blob) / 1048576:.2f} MB (corners {len(zlib.compress(raw[:9 * len(W)], 9)) / 1048576:.2f})")
