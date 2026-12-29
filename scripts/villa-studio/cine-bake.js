/* Villa cinema, step 1: lights the whole villa once with a coarse bake (the light a ray finds
   where it lands) and stores everything the film renderer needs in output/villa-film/scene.bin. */
import "./bake.js";
import {Pack, addFace, addMesh, addInst, e5, lin, FP} from "./cine-scene.js";
import {pathAt} from "/assets/villa-path.js";
const V = window.villa, W = V.W, now = () => performance.now(), save = (n, d) => fetch("/__film/" + n, {method: "POST", body: d}), log = (...a) => console.log(...a);
const lumi = (a, i) => a[i] * .2126 + a[i + 1] * .7152 + a[i + 2] * .0722, calm = l => l < .3 ? 1 : (.3 + .55 * (1 - Math.exp((.3 - l) / .55))) / l;

// How near the camera ever comes to a wall or floor decides how fine its light is stored.
function distances() {
  const E = []; for (const tall of [false, true]) for (let i = 0; i <= 260; i++) E.push(pathAt(i / 260, tall).slice(0, 3));
  for (const f of W.faces) { let d = 1e9; for (const r of f.rects) for (const c of E) { const v = [c[0] - f.o[0], c[1] - f.o[1], c[2] - f.o[2]], u = Math.max(r[0], Math.min(r[1], v[0] * f.U[0] + v[1] * f.U[1] + v[2] * f.U[2])), t = Math.max(r[2], Math.min(r[3], v[0] * f.V[0] + v[1] * f.V[1] + v[2] * f.V[2])), q = FP(f, u, t), k = (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2 + (q[2] - c[2]) ** 2; if (k < d) d = k; } f.dist = Math.min(9, Math.sqrt(d)); }
}
// Corners that share a place and a direction share one light value; the noise is spread along the surface.
function meshLight(m) {
  const O = W.out, p = m.g.attributes.position, q = m.g.attributes.normal, n = p.count, I = m.g.index.array; if (m.s0 === undefined) return; const id = new Map(), w = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = `${Math.round(p.getX(i) * 5e3)},${Math.round(p.getY(i) * 5e3)},${Math.round(p.getZ(i) * 5e3)},${Math.round(q.getX(i) * 4)},${Math.round(q.getY(i) * 4)},${Math.round(q.getZ(i) * 4)}`; if (!id.has(k)) id.set(k, id.size); w[i] = id.get(k); }
  const N = id.size, R = new Float32Array(N * 6), ct = new Float32Array(N), ok = new Uint8Array(N), Q = new Float32Array(N * 3); for (let i = 0; i < n; i++) { const o = w[i]; Q[o * 3] = q.getX(i); Q[o * 3 + 1] = q.getY(i); Q[o * 3 + 2] = q.getZ(i); for (let s = 0; s < m.sides; s++) { const k = (m.s0 + s * n + i) * 4; if (O.lamp[k + 3] > .5) continue; ct[o]++; for (let a = 0; a < 3; a++) { R[o * 6 + a] += O.lamp[k + a] + O.ind[k + a]; R[o * 6 + 3 + a] += O.sky[k + a]; } } } for (let o = 0; o < N; o++) if (ct[o]) { ok[o] = 1; for (let a = 0; a < 6; a++) R[o * 6 + a] /= ct[o]; }
  const nb = Array.from({length: N}, () => new Set()); for (let i = 0; i < I.length; i += 3) for (const [a, c] of [[0, 1], [1, 2], [2, 0]]) { const x = w[I[i + a]], y = w[I[i + c]]; if (x !== y) { nb[x].add(y); nb[y].add(x); } }
  for (let it = 0; it < 6; it++) { const T = R.slice(), k2 = ok.slice(), t = new Float32Array(6); for (let i = 0; i < N; i++) { if (ok[i] && it > 3) continue; let u = ok[i] ? 1 : 0; t.fill(0); if (ok[i]) for (let a = 0; a < 6; a++) t[a] = R[i * 6 + a]; for (const j of nb[i]) { if (!ok[j]) continue; const d = Q[i * 3] * Q[j * 3] + Q[i * 3 + 1] * Q[j * 3 + 1] + Q[i * 3 + 2] * Q[j * 3 + 2], e = ok[i] ? Math.max(0, d) ** 5 * .6 : 1; u += e; for (let a = 0; a < 6; a++) t[a] += R[j * 6 + a] * e; } if (u > 0) { k2[i] = 1; for (let a = 0; a < 6; a++) T[i * 6 + a] = t[a] / u; } } R.set(T); ok.set(k2); }
  m.L = new Uint32Array(n); m.S = new Uint32Array(n); for (let i = 0; i < n; i++) { const o = w[i] * 6, k = W.B.mats[m.mat].fol ? calm(lumi(R, o)) : 1; m.L[i] = e5(R[o] * k, R[o + 1] * k, R[o + 2] * k); m.S[i] = e5(R[o + 3], R[o + 4], R[o + 5]); }
}
function instLight(I) { const O = W.out; if (I.s0 === undefined) return; I.L = new Uint32Array(I.list.length); I.S = new Uint32Array(I.list.length); I.list.forEach((l, j) => { const X = [0, 0, 0], Y = [0, 0, 0]; for (let k = 0; k < 3; k++) for (let s = 0; s < I.sides; s++) { const o = (I.s0 + j * I.sides + s) * 4; X[k] += (O.lamp[o + k] + O.ind[o + k]) / I.sides; Y[k] += O.sky[o + k] / I.sides; } const f = calm(lumi(X, 0)); I.L[j] = e5(X[0] * f, X[1] * f, X[2] * f); I.S[j] = e5(...Y); }); }

// The film's own light: less glow from the ceilings, tighter pools below the spots, stronger lamps.
const MOOD = {gf: {cove: [.3], down: [.95, .58], ring: [1.15], lamp: [2.3]}, f1: {cove: [.26], down: [.7, .6], ring: [1], lamp: [2.6]}, st: {down: [.75, .62]}, ext: {wash: [1.6], down: [.8, .7]}};
function mood(B) { for (const l of B.lights) { const m = (MOOD[l.zone] || {})[l.k]; if (!m) continue; l.c = l.c.map(v => v * m[0]); if (m[1] && l.t === 1) { l.a = Math.cos(Math.acos(l.a) * m[1]); l.b = Math.cos(Math.acos(l.b) * m[1]); } } }
export async function run({size = 1024, spp = 32, bounce = 5} = {}) {
  let t0 = now(); const T = s => { log(`${s}: ${((now() - t0) / 1000).toFixed(1)} s`); t0 = now(); }; W.film = 1; await V.prepare(); const B = W.B; distances(); W.insts = B.insts; mood(B);
  // Leaves show their stored light directly, so they go last and get more paths.
  const fol = m => B.mats[m.mat].fol ? 1 : 0; W.meshes = B.meshes.slice().sort((a, b) => fol(a) - fol(b)); V.layout(size); V.samples(); const first = W.meshes.find(m => fol(m) && m.s0 !== undefined); if (first) W.texels = first.s0; T("prepared"); await V.light(spp, bounce); T("light");
  const O = W.out, atlas = new Uint32Array(size * size * 6); for (const A of [0, 1, 2]) { const R4 = [0, 1, 2, 3].map(() => new Float32Array(size * size * 4)), id = new Float32Array(size * size), fs = W.faces.filter(f => f.ax !== undefined && ({ext: 0, far: 0, gf: 1, st: 2, f1: 2})[f.zone] === A), v = (q, l) => Math.max(0, q - l * l) / spp;
    fs.forEach((f, n) => { f.atlas = A; for (let y = 0; y < f.th; y++) for (let x = 0; x < f.tw; x++) { const o = (f.rot ? f.ay + x : f.ay + y) * size + (f.rot ? f.ax + y : f.ax + x), k = (f.s0 + y * f.tw + x) * 4, q = o * 4; id[o] = n + 1; for (let a = 0; a < 3; a++) { R4[0][q + a] = O.lamp[k + a]; R4[1][q + a] = O.ind[k + a]; R4[2][q + a] = O.sky[k + a]; R4[3][q + a] = O.dir[k + a]; } R4[0][q + 3] = v(O.ind[k + 3], lumi(O.lamp, k)); R4[1][q + 3] = v(O.sky[k + 3], lumi(O.ind, k)); R4[2][q + 3] = v(O.dir[k + 3], lumi(O.sky, k)); R4[3][q + 3] = W.pos[k + 3] > .5 && O.lamp[k + 3] < .5 ? 1 : 0; } });
    const R = await W.tr.denoise(size, {t: R4, id}, spp), a0 = A * size * size, a1 = (A + 3) * size * size;
    for (const f of fs) for (let y = -2; y < f.th + 2; y++) for (let x = -2; x < f.tw + 2; x++) { const cx = Math.max(0, Math.min(f.tw - 1, x)), cy = Math.max(0, Math.min(f.th - 1, y)), q = ((f.rot ? f.ay + cx : f.ay + cy) * size + (f.rot ? f.ax + cy : f.ax + cx)) * 4, o = (f.rot ? f.ay + x : f.ay + y) * size + (f.rot ? f.ax + y : f.ax + x); atlas[a0 + o] = e5(R[0][q] + R[1][q], R[0][q + 1] + R[1][q + 1], R[0][q + 2] + R[1][q + 2]); atlas[a1 + o] = e5(R[2][q], R[2][q + 1], R[2][q + 2]); } }
  for (const m of W.meshes) meshLight(m); for (const I of B.insts) instLight(I); T("light cleaned"); await pack(size, atlas); T("packed");
}
async function pack(size, atlas) {
  const B = W.B, names = Object.keys(B.mats), mi = n => names.indexOf(n), DYN = ["", "door", "gate", "slider"], P = [new Pack(1.2e6, 1.4e6), ...DYN.slice(1).map(() => new Pack(4000, 8000))], G = new Pack(12000, 16000), GD = new Pack(8, 16), at = {t: 0, n: 0, v: 0}, out = [], root = [], gl = m => B.mats[m].gl && !B.mats[m].cr || B.mats[m].sheer;
  for (const f of W.faces) addFace(gl(f.mat) ? f.dyn ? GD : G : f.dyn ? P[DYN.indexOf(f.dyn)] : P[0], f, B, mi, null, size);
  for (const m of W.meshes) { if (B.mats[m.mat].beam) continue; addMesh(m.dyn ? P[DYN.indexOf(m.dyn)] : gl(m.mat) ? G : P[0], m, B, mi); }
  for (const I of B.insts) addInst(P[0], I, B, mi);
  for (const X of [P[0], G, ...P.slice(1), GD]) { const F = X.nt ? X.finish(at) : null; if (!F) { root.push({r: -1, t: [at.t, 0]}); continue; } const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let c = 0; c < 2; c++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], F.nodes[c * 8 + k]); hi[k] = Math.max(hi[k], F.nodes[c * 8 + 4 + k]); } root.push({r: at.n, t: [at.t, F.nt], lo, hi}); out.push(F); at.t += F.nt; at.n += F.nn; at.v += F.nv; }
  const cat = (k, T) => { let n = 0; for (const o of out) n += o[k].length; const a = new T(n); n = 0; for (const o of out) { a.set(o[k], n); n += o[k].length; } return a; };
  // Materials as numbers: 6 groups of 4 for each.
  const tex = {c: [], n: []}, layer = (k, n) => { if (!n) return -1; let i = tex[k].indexOf(n); return i < 0 ? tex[k].push(n) - 1 : i; }, FL = {gl: 1, two: 2, fol: 4, cut: 8, dec: 16, beam: 32, wat: 64, mv: 128, flg: 256, far: 512, cr: 1024}, mats = [];
  for (const n of names) { const m = B.mats[n], t = lin(m.t); mats.push(...t, m.r, ...(m.em || [0, 0, 0]), m.m, layer("c", m.c), layer("n", m.n), m.ns, m.nt, m.refl || 0, m.wet || 0, m.sh || 0, m.rim ?? -1, m.emc || 0, m.ema || 0, m.sheer || 0, Object.entries(FL).reduce((a, [k, v]) => a + (m[k] ? v : 0), 0), 0, 0, 0, 0); }
  const parts = {nodes: cat("nodes", Float32Array), tris: cat("tris", Float32Array), verts: cat("verts", Uint32Array), atlas, mats: new Float32Array(mats), lights: W.lit.lights, cells: W.lit.cells.data}, head = {size, names, tex, root, dyn: DYN, cells: {min: W.lit.cells.min, n: W.lit.cells.n, s: W.lit.cells.s, h: W.lit.cells.h}, parts: {}}; let off = 0; const blobs = []; for (const k in parts) { const a = parts[k]; head.parts[k] = [off, a.length, a instanceof Uint32Array ? "u" : "f"]; blobs.push(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); off += a.byteLength; }
  let js = JSON.stringify(head); while (new TextEncoder().encode(js).length & 3) js += " "; const b = new TextEncoder().encode(js); await save("scene.bin", new Blob([new Uint32Array([0x474c4358, b.length]), b, ...blobs])); log(`scene: ${at.t} triangles, ${at.v} corners, ${names.length} materials, ${tex.c.length} + ${tex.n.length} pictures, ${((off + b.length) / 1048576).toFixed(0)} MB`);
}
// What stays alive on the page while the film stands still: where crystals hang, flames burn, lamps shine and leaves move.
export async function points() {
  W.film = 1; await V.prepare(); const B = W.B, r = v => +v.toFixed(3), out = {crystals: [], flames: [], lamps: [], leaves: []}, mid = g => { const p = g.attributes.position; let c = [0, 0, 0]; for (let i = 0; i < p.count; i++) { c[0] += p.getX(i); c[1] += p.getY(i); c[2] += p.getZ(i); } return c.map(v => v / p.count); };
  for (const I of B.insts) {
    if (I.mat === "crystal") { I.g.computeBoundingBox(); const b = I.g.boundingBox, h = b.max.y - b.min.y, y = (b.max.y + b.min.y) / 2; for (const l of I.list) out.crystals.push([r(l[0]), r(l[1] + y * l[7]), r(l[2]), r(h * l[7])]); }
    if (["palm", "green", "greenD", "greenW"].includes(I.mat) && I.list.length) { const C = []; for (const l of I.list) { let c = C.find(c => Math.hypot(c.x / c.n - l[0], c.z / c.n - l[2]) < (I.mat === "palm" ? .5 : 2.2)); if (!c) C.push(c = {x: 0, y: 0, z: 0, n: 0, l: []}); c.x += l[0]; c.y += l[1]; c.z += l[2]; c.n++; c.l.push(l); } for (const c of C) { const x = c.x / c.n, y = c.y / c.n, z = c.z / c.n; out.leaves.push([r(x), r(y), r(z), r(I.mat === "palm" ? 2.9 : Math.max(...c.l.map(l => Math.hypot(l[0] - x, l[1] - y, l[2] - z))) + .15), I.mat, c.n]); } } }
  for (const m of B.meshes) if (m.mat === "flame") out.flames.push(mid(m.g).map(r));
  for (const l of B.lights) if (l.t < 2) out.lamps.push([...l.p.map(r), l.t, ...l.d.map(r), ...l.c.map(r), l.zone, l.k || ""]);
  return JSON.stringify(out);
}
window.cinePoints = points; window.cineBake = run; window.ready = 1;
