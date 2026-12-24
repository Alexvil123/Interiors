/* Villa cinema: turns the villa into plain numbers for the film renderer (cine-tracer.js).
   Every triangle becomes 3 texels (corner and two edges, each with a vertex number),
   every vertex 2 texels (normal, picture coordinates, tint and material; stored light).
   What moves (gate, doors, curtains in the draught) is kept apart and packed anew for each frame. */
import * as THREE from "/assets/vendor/three/three.module.min.js";
import {buildBVH} from "./tracer.js";
export const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer); export const fbits = v => { f32[0] = v; return u32[0]; };
const sn = v => Math.round(Math.max(-1, Math.min(1, v)) * 32767) & 0xffff;
export const oct = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let a = x / s, b = y / s; if (z < 0) { const t = a; a = (1 - Math.abs(b)) * (a < 0 ? -1 : 1); b = (1 - Math.abs(t)) * (b < 0 ? -1 : 1); } return (sn(a) | sn(b) << 16) >>> 0; };
// Shared exponent colour: 9 bits each and one exponent, like the graphics card's own RGB9E5.
export const e5 = (r, g, b) => { r = Math.max(0, Math.min(65408, r)); g = Math.max(0, Math.min(65408, g)); b = Math.max(0, Math.min(65408, b)); const m = Math.max(r, g, b); if (!(m > 1e-9)) return 0; let e = Math.max(-16, Math.floor(Math.log2(m))) + 16, d = Math.pow(2, e - 24); if (Math.round(m / d) > 511) { e++; d *= 2; } return (Math.round(r / d) | Math.round(g / d) << 9 | Math.round(b / d) << 18 | e << 27) >>> 0; };
export const FP = (f, u, v, e = 0) => [f.o[0] + f.U[0] * u + f.V[0] * v + f.n[0] * e, f.o[1] + f.U[1] * u + f.V[1] * v + f.n[1] * e, f.o[2] + f.U[2] * u + f.V[2] * v + f.n[2] * e];
const AXI = v => Math.abs(v[0]) > .5 ? 0 : Math.abs(v[1]) > .5 ? 1 : 2;

/* Grows as triangles are added. noShadow: lamps and the like, which light passes. */
export class Pack {
  constructor(tris, verts) { this.T = new Float32Array(tris * 9); this.I = new Int32Array(tris * 3); this.V = new Uint32Array(verts * 8); this.nt = 0; this.nv = 0; }
  room(t, v) { const grow = (A, n) => { if (n <= A.length) return A; const B = new A.constructor(Math.max(n, A.length * 1.6 | 0)); B.set(A); return B; }; this.T = grow(this.T, (this.nt + t) * 9); this.I = grow(this.I, (this.nt + t) * 3); this.V = grow(this.V, (this.nv + v) * 8); }
  vert(nx, ny, nz, u, v, tint, mat, lamp = 0, sky = 0, lmxy = 0, lm = 0) { const o = this.nv * 8, V = this.V; V[o] = oct(nx, ny, nz); V[o + 1] = fbits(u); V[o + 2] = fbits(v); V[o + 3] = tint | mat << 24; V[o + 4] = lamp; V[o + 5] = sky; V[o + 6] = lmxy; V[o + 7] = lm; return this.nv++; }
  tri(a, b, c, ia, ib, ic, ghost, cut) { const o = this.nt * 9, T = this.T, k = this.nt * 3; T[o] = a[0]; T[o + 1] = a[1]; T[o + 2] = a[2]; T[o + 3] = b[0]; T[o + 4] = b[1]; T[o + 5] = b[2]; T[o + 6] = c[0]; T[o + 7] = c[1]; T[o + 8] = c[2]; this.I[k] = ghost ? -ia - 1 : ia + 1; this.I[k + 1] = cut ? -ib - 1 : ib + 1; this.I[k + 2] = ic; this.nt++; }
  // Sorted into a tree: {nodes, tris} ready for the card. from: number of the first triangle, node and vertex there.
  finish(from = {t: 0, n: 0, v: 0}) {
    const n = this.nt, b = buildBVH(this.T, n), tris = new Float32Array(n * 12), T = this.T, I = this.I; for (let i = 0; i < n; i++) { const s = b.idx[i], k = s * 9, o = i * 12; for (let a = 0; a < 3; a++) { tris[o + a] = T[k + a]; tris[o + 4 + a] = T[k + 3 + a] - T[k + a]; tris[o + 8 + a] = T[k + 6 + a] - T[k + a]; } const w = I[s * 3], x = I[s * 3 + 1]; tris[o + 3] = w < 0 ? w - from.v : w + from.v; tris[o + 7] = x < 0 ? x - from.v : x + from.v; tris[o + 11] = I[s * 3 + 2] + from.v; }
    const N = b.nodes; if (from.t || from.n) for (let i = 0; i < b.nn * 2; i++) { const o = i * 8; N[o + 3] += N[o + 7] > 0 ? from.t : from.n; } return {nodes: N, tris, nn: b.nn, nt: n, nv: this.nv, verts: this.V.subarray(0, this.nv * 8)};
  }
}
export const tint8 = c => { const q = v => Math.max(0, Math.min(255, Math.round((v ?? 1) * 100))); return c ? q(c[0]) | q(c[1]) << 8 | q(c[2]) << 16 : 100 | 100 << 8 | 100 << 16; };

/* Picture coordinates of a flat face, the same rule the tour uses. */
export function faceUV(f, M, u, v, p) {
  if (f.uv === "fit") { const s = M.sub || [0, 0, 1, 1]; return [s[0] + u / f.w * s[2], s[1] + v / f.h * s[3]]; }
  const a = AXI(f.U), b = AXI(f.V), gi = {x: 0, y: 1, z: 2}[f.uv]; let along = p[a], across = p[b]; if (gi === b) { along = p[b]; across = p[a]; } else if (gi !== a) { along = M.gu ? p[a] : p[b]; across = M.gu ? p[b] : p[a]; }
  const q = gi !== undefined && gi >= 0 ? (M.gu ? [along, across] : [across, along]) : [p[a], p[b]]; return [(q[0] + f.off[0]) / M.tile, (q[1] + f.off[1]) / M.tile];
}
export function addFace(P, f, B, mi, g = null, size = 2048) {
  const M = B.mats[f.mat], m = mi(f.mat), t = tint8(f.tint), ghost = !!M.em || !f.cast && !!M.gl; for (const r of f.rects) { P.room(2, 4); const id = [], ps = []; for (const [u, v] of [[r[0], r[2]], [r[1], r[2]], [r[1], r[3]], [r[0], r[3]]]) { const p = FP(f, u, v), uv = faceUV(f, M, u, v, p); let xy = 0, lm = 0; if (f.ax !== undefined) { const x = (u - f.b[0]) / Math.max(1e-6, f.b[1] - f.b[0]) * (f.tw - 1), y = (v - f.b[2]) / Math.max(1e-6, f.b[3] - f.b[2]) * (f.th - 1); xy = (Math.round((f.ax + (f.rot ? y : x) + .5) / size * 65535) | Math.round((f.ay + (f.rot ? x : y) + .5) / size * 65535) << 16) >>> 0; lm = f.atlas + 1; } const q = g ? g.p(p) : p, n = g ? g.n(f.n) : f.n; id.push(P.vert(n[0], n[1], n[2], uv[0], uv[1], t, m, 0, 0, xy, lm)); ps.push(q); } P.tri(ps[0], ps[1], ps[2], id[0], id[1], id[2], ghost); P.tri(ps[0], ps[2], ps[3], id[0], id[2], id[3], ghost); }
}
export function addMesh(P, m, B, mi, g = null, pos = null, nor = null) {
  const M = B.mats[m.mat], k = mi(m.mat), t = tint8(m.tint), p = m.g.attributes.position, n = m.g.attributes.normal, u = m.g.attributes.uv, co = m.g.attributes.color, I = m.g.index ? m.g.index.array : null, c = p.count, ni = I ? I.length : c, ghost = !!M.em || !!M.gl || !!M.sheer || !!M.far || m.noShadow, cut = !!M.cut; P.room(ni / 3, c); const b = P.nv, Q = new Float32Array(c * 3);
  for (let i = 0; i < c; i++) { let q = pos ? [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]] : [p.getX(i), p.getY(i), p.getZ(i)], w = nor ? [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]] : [n.getX(i), n.getY(i), n.getZ(i)]; if (g) { q = g.p(q); w = g.n(w); } Q[i * 3] = q[0]; Q[i * 3 + 1] = q[1]; Q[i * 3 + 2] = q[2]; P.vert(w[0], w[1], w[2], (u ? u.getX(i) : 0) / M.tile, (u ? u.getY(i) : 0) / M.tile, co ? tint8([co.getX(i), co.getY(i), co.getZ(i)]) : t, k, m.L ? m.L[i] : 0, m.S ? m.S[i] : 0, 0, 0); }
  const at = i => [Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2]]; for (let i = 0; i < ni; i += 3) { const x = I ? I[i] : i, y = I ? I[i + 1] : i + 1, z = I ? I[i + 2] : i + 2; if (x === y || y === z || x === z) continue; P.tri(at(x), at(y), at(z), b + x, b + y, b + z, ghost, cut); }
}
export function addInst(P, I, B, mi, pick = null, bend = null) {
  const M = B.mats[I.mat], k = mi(I.mat), p = I.g.attributes.position, n = I.g.attributes.normal, u = I.g.attributes.uv, X = I.g.index ? I.g.index.array : [...Array(p.count).keys()], c = p.count, q = new THREE.Quaternion(), v = new THREE.Vector3(), ghost = !!M.em || !!M.gl || !!I.noShadow, cut = !!M.cut || !M.c && !!u && Array.from(u.array).some((v, i) => !(i & 1) && v > 1.5);
  I.list.forEach((l, li) => { if (pick && !pick(l, li)) return; P.room(X.length / 3, c); const b = P.nv, s = l[7], t = tint8(l[8] === undefined ? null : [l[8], l[9], l[10]]), Q = new Float32Array(c * 3); q.set(l[3], l[4], l[5], l[6]); const L = I.L ? I.L[li] : 0, S = I.S ? I.S[li] : 0;
    for (let i = 0; i < c; i++) { v.set(p.getX(i), p.getY(i), p.getZ(i)).multiplyScalar(s).applyQuaternion(q); let a = [v.x + l[0], v.y + l[1], v.z + l[2]]; if (bend) a = bend(a, l, li, i); Q[i * 3] = a[0]; Q[i * 3 + 1] = a[1]; Q[i * 3 + 2] = a[2]; v.set(n.getX(i), n.getY(i), n.getZ(i)).applyQuaternion(q); P.vert(v.x, v.y, v.z, u ? u.getX(i) / M.tile : 0, u ? u.getY(i) / M.tile : 0, t, k, L, S, 0, 0); }
    const at = i => [Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2]]; for (let i = 0; i < X.length; i += 3) P.tri(at(X[i]), at(X[i + 1]), at(X[i + 2]), b + X[i], b + X[i + 1], b + X[i + 2], ghost, cut); });
}
// Moves a point and turns a direction with one of the tour's column matrices.
export const mover = m => ({p: ([x, y, z]) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]], n: ([x, y, z]) => [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]});
