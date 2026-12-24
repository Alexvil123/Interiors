/* Villa studio: soft and organic shapes. Each returns a BufferGeometry with uv in metres. */
import * as THREE from "/assets/vendor/three/three.module.min.js";
import {hash} from "./book.js";
const V3 = THREE.Vector3;
// Smooth value noise in 3D.
const h3 = (x, y, z) => hash(x * 1.13 + y * 57.7 + z * 113.3), sm = t => t * t * (3 - 2 * t), lp = (a, b, t) => a + (b - a) * t;
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = sm(x - i), v = sm(y - j), w = sm(z - k);
  return lp(lp(lp(h3(i, j, k), h3(i + 1, j, k), u), lp(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), lp(lp(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), lp(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w) * 2 - 1;
}
export const fbm = (x, y, z, o = 3) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= .5; } return s; };
export function geo(P, I, T) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g; }
// Normals averaged over vertices that share a position, so uv seams stay invisible.
export function weldNormals(g) {
  g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, m = new Map();
  const key = i => `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), a = m.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); m.set(k, a); }
  for (let i = 0; i < p.count; i++) { const a = m.get(key(i)), l = Math.hypot(...a) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  return g;
}
// Parametric grid: f(u, v) -> [x, y, z], uv in metres = [u * su, v * sv].
export function grid(nu, nv, f, su = 1, sv = 1, flip = false) {
  const P = [], T = [], I = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(...f(i / nu, j / nv)); T.push(i / nu * su, j / nv * sv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; flip ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c); }
  return weldNormals(geo(P, I, T));
}
/* Upholstered block w x h x d centred on 0: rounded edges, domed faces, gentle dents. */
export function soft(w, h, d, r, puff = .02, wob = .006, step = .09, seed = 1, pucker = Math.min(.0022, wob * .5)) {
  const P = [], T = [], I = [], H = [w / 2, h / 2, d / 2]; r = Math.min(r, ...H.map(v => v * .98)); step *= .42;
  // Along a seam the cloth gathers in short irregular creases that fade within a hand's width.
  const seam = (a, b, A, B2, k) => { const da = A - Math.abs(a), db = B2 - Math.abs(b), f = (t, u) => Math.sin(t * 62 + 5 * noise(t * 7 + seed * 3.1, k * 5.3 + u, seed)) * (.45 + .55 * noise(t * 9, k * 3.7 + u, seed * 1.7)); return Math.exp(-da / .035) * f(b, Math.sign(a)) + Math.exp(-db / .035) * f(a, 3 + Math.sign(b)); };
  const line = L => { const n = Math.max(1, Math.round((L - 2 * r) / step)), a = [0, .16, .32, .49, .66, .83].map(k => -L / 2 + r * k); for (let i = 0; i <= n; i++) a.push(-L / 2 + r + (L - 2 * r) * i / n); a.push(...[.83, .66, .49, .32, .16, 0].map(k => L / 2 - r * k)); return a; };
  const G = [line(w), line(h), line(d)];
  for (let ax = 0; ax < 3; ax++) for (const s of [1, -1]) {
    const b = (ax + 1) % 3, c = (ax + 2) % 3, B = G[b], C = G[c], base = P.length / 3;
    for (const vc of C) for (const vb of B) {
      const p = [0, 0, 0]; p[ax] = s * H[ax]; p[b] = vb; p[c] = vc;
      const q = p.map((v, i) => Math.max(-H[i] + r, Math.min(H[i] - r, v))), e = p.map((v, i) => v - q[i]), l = Math.hypot(...e) || 1, o = q.map((v, i) => v + e[i] / l * r);
      // The same for every face that shares the point, so the edges stay closed.
      const D = [0, 1, 2].map(i => 1 - (o[i] / H[i]) ** 2), k = [0, 1, 2].reduce((t, i) => t + (e[i] / l) ** 2 * D[(i + 1) % 3] * D[(i + 2) % 3], 0), fold = 1 - Math.abs(noise(o[0] * 3.1 + o[2] * 1.7 + seed * 4.3, o[1] * 2.6, o[2] * 3.4 - o[0] * 1.2 + seed * 2.9)), nz = fbm(o[0] * 5 + seed * 9.1, o[1] * 5, o[2] * 5 + seed * 3.7) * wob - wob * .55 * fold ** 9 + (pucker ? pucker * [0, 1, 2].reduce((t, i) => t + (e[i] / l) ** 2 * seam(o[(i + 1) % 3], o[(i + 2) % 3], H[(i + 1) % 3], H[(i + 2) % 3], i), 0) : 0);
      for (let i = 0; i < 3; i++) o[i] += e[i] / l * (puff * Math.max(0, k) + nz);
      P.push(...o); T.push(vb, vc);
    }
    const n = B.length; for (let j = 0; j < C.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = base + j * n + i; s > 0 ? I.push(a, a + 1, a + n, a + 1, a + n + 1, a + n) : I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  }
  return weldNormals(geo(P, I, T));
}
// Piping: the round cord sewn into the edge of a cushion made with soft(). side 1 = top, -1 = bottom.
export function piping(w, h, d, r, side = 1, rad = .0055) { const k = Math.SQRT1_2, R = r * k, X = w / 2 - r, Z = d / 2 - r, y = side * (h / 2 - r + R), L = []; for (const [sx, sz, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 5; i++) { const f = (a + i / 5) * Math.PI / 2; L.push(new V3(sx * X + Math.cos(f) * R, y, sz * Z + Math.sin(f) * R)); } const n = L.length, Q = []; for (let i = 0; i < n; i++) { const a = L[i], b = L[(i + 1) % n], m = Math.max(1, Math.round(a.distanceTo(b) / .05)); for (let j = 0; j < m; j++) Q.push(a.clone().lerp(b, j / m)); } const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Q, true), Q.length * 2, rad, 7, true); return g; }
/* Scatter cushion lying in the xy plane, thickness along z, with pulled-in edges and creases. */
export function pillow(w, h, t, seed = 1, n = 44) {
  const P = [], T = [], I = [];
  for (const s of [1, -1]) {
    const base = P.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      let u = -Math.cos(i / n * Math.PI), v = -Math.cos(j / n * Math.PI); u = u * .75 + (i / n * 2 - 1) * .25; v = v * .75 + (j / n * 2 - 1) * .25;
      const x = u * w / 2 * (1 - .085 * (1 - v * v)), y = v * h / 2 * (1 - .085 * (1 - u * u)), f = Math.pow(Math.max(0, 1 - Math.abs(u) ** 2.4), .55) * Math.pow(Math.max(0, 1 - Math.abs(v) ** 2.4), .55);
      const c = fbm(u * 2.6 + seed * 7.3, v * 2.6 + seed, s * 2) * .3 + .12 * Math.sin((u * v) * 9 + seed) * (Math.abs(u * v)), ed = Math.min(1 - Math.abs(u), 1 - Math.abs(v)), al = Math.abs(u) > Math.abs(v) ? v : u, cr = Math.exp(-ed * 5.5) * Math.sin(al * 21 + 4 * noise(al * 3 + seed, s, seed)) * .0045 * Math.min(1, ed * 14), dg = Math.exp(-(((Math.abs(u) - Math.abs(v)) * 7) ** 2)) * Math.max(0, Math.abs(u * v) - .12) * .02 * (1 + noise(u * 3, v * 3, seed)); P.push(x, y, s * Math.max(0, t / 2 * f * (1 + c) + cr - dg)); T.push(x, y);
    }
    const m = n + 1; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = base + j * m + i; s > 0 ? I.push(a, a + 1, a + m, a + 1, a + m + 1, a + m) : I.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); }
  }
  return weldNormals(geo(P, I, T));
}
/* Pleated curtain hanging from y = h to 0, centred on x. */
export function drape(w, h, pleat = .13, depth = .055, seed = 1) {
  const nu = Math.round(w / pleat * 8), k = w / pleat;
  return grid(nu, 14, (u, v) => { const y = v * h, a = u * k * Math.PI * 2, loose = lp(1.12, .8, v), j = noise(u * k * .6, v * 1.2, seed) * .9; return [(u - .5) * w + Math.sin(a * 2 + j) * .012 + noise(u * 3, v * 2, seed + 4) * .02 * (1 - v), y, Math.sin(a + j) * depth * loose + noise(u * 5, v * 2.2, seed + 9) * .02 * (1 - v)]; }, w * 1.7, h);
}
/* Bed cover: flat over the mattress (w along x, d along z) and falling over three sides. */
export function duvet(w, d, fall, seed = 1) {
  // The falls hang in folds that begin at the edge of the mattress and deepen towards the hem.
  const nx = 60, nz = 96, ex = w + fall, ez = d + 2 * fall, fold = (t, n, s) => .62 * Math.sin(t * 19 + n * 6 + s) + .38 * Math.sin(t * 33 + n * 9 + s * 2.7), crease = (a, b) => Math.max(0, 1 - Math.abs(noise(a, b, seed + 11)) * 5) ** 2;
  return grid(nx, nz, (u, v) => {
    const X = u * ex, Z = (v - .5) * ez, ox = Math.max(0, X - w), oz = Math.max(0, Math.abs(Z) - d / 2), sz = Math.sign(Z), R = .07, drop = o => o < R * 1.57 ? [R * Math.sin(o / R), R * (1 - Math.cos(o / R))] : [R, R + (o - R * 1.57)];
    const [ax, dx] = drop(ox), [az, dz] = drop(oz), wave = Math.max(ox, oz) / fall; let x = Math.min(X, w) + ax, z = sz * (Math.min(Math.abs(Z), d / 2) + az), y = -Math.max(dx, dz);
    const n = fbm(X * 2.2 + seed, Z * 2.2, 3, 4), f = Math.sin(X * 2.3 + Z * 5.1 + n * 7) * .007; y += (.021 * n + f * .8 + .006 * crease(X * 1.9 + Z * .8, Z * 2.4 - X * .7)) * (1 - wave); if (oz > .02) z += sz * (.021 * fold(X, n, 1.3) * wave ** .8 + .012); if (ox > .02) x += .021 * fold(Z, n, .4) * wave ** .8 + .012;
    return [x, y, z];
  }, ex, ez, true);
}
// Solid of revolution from [radius, y] pairs, uv in metres.
export function lathe(pts, seg = 40, arc = Math.PI * 2, start = 0) {
  const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(p[0], .0001), p[1])), seg, start, arc), R = Math.max(...pts.map(p => p[0])); let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  for (let i = 0; i < g.attributes.uv.count; i++) g.attributes.uv.setXY(i, g.attributes.uv.getX(i) * R * arc, g.attributes.uv.getY(i) * L); return g;
}
export const tube = (pts, r, seg = 40, rs = 8) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), g = new THREE.TubeGeometry(c, seg, r, rs), L = c.getLength(); for (let i = 0; i < g.attributes.uv.count; i++) g.attributes.uv.setXY(i, g.attributes.uv.getX(i) * L, g.attributes.uv.getY(i) * r * 6.28); return g; };
export const rod = (a, b, r, seg = 8) => { const A = new V3(...a), B = new V3(...b), L = A.distanceTo(B), g = new THREE.CylinderGeometry(r, r, L, seg, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize())); g.translate(...A.lerp(B, .5).toArray()); return g; };
/* Tub chair shell and seat, open towards +z. Returns [shell, seat]. */
export function tub(w, h, seatH, th = .085) {
  const R = w / 2, a0 = Math.PI * .27, a1 = Math.PI * 1.73, prof = 12;
  const shell = grid(46, prof * 2 + 6, (u, v) => {
    const a = Math.PI + (u - .5) * (a1 - a0), back = Math.cos((u - .5) * Math.PI) ** .8, top = lp(h * .7, h, back), e = Math.min(1, Math.min(u, 1 - u) / .05), t = th * (.55 + .45 * Math.sqrt(e)), s = (v * 2 - .5) * Math.PI, c = Math.cos(s), k = Math.sin(s);
    const y = .1 + (top - .1) * (.5 + .5 * Math.sign(k) * Math.pow(Math.abs(k), .32)), rr = R - t / 2 + Math.sign(c) * Math.pow(Math.abs(c), .5) * t / 2 - .035 * (1 - y / h);
    return [Math.sin(a) * rr, y, Math.cos(a) * rr];
  }, R * 4.6, Math.round((h + th) * 4) / 2);
  const s = R - th * .9, seat = lathe([[0, seatH + .012], [s * .5, seatH + .01], [s * .8, seatH], [s * .95, seatH - .02], [s, seatH - .06], [s, seatH - .15], [s * .94, seatH - .19], [0, seatH - .19]].reverse(), 44); return [shell, weldNormals(seat)];
}
// Smooth curve through profile points, for turned shapes.
export function spl(pts, n) { const o = [], P = i => pts[Math.max(0, Math.min(pts.length - 1, i))], m = pts.length - 1; for (let i = 0; i <= n; i++) { const x = i / n * m, k = Math.min(m - 1, Math.floor(x)), t = x - k, a = P(k - 1), b = P(k), c = P(k + 1), d = P(k + 2); o.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); } return o; }
// ---- Plants ----
// A small twig with n folded leaves, two triangles each: dense foliage for few vertices.
// Leaves on a twig. Each is one bent card; the renderer cuts the outline out of it
// (u 2 to 3: a twig with pairs of small leaves, u 4 to 5: one single leaf).
export function spray(n = 6, size = .42, seed = 1, twig = true) {
  const P = [], T = [], I = [], Q = []; for (let i = 0; i < n; i++) { const R = k => hash(seed * 31 + i * 7.3 + k), t = i / n, o = new V3((R(1) - .5) * .25, t * .8, (R(2) - .5) * .25), a = i * 2.4 + R(3), y = new V3(Math.cos(a), .35 + R(4) * .7, Math.sin(a)).normalize(), x = new V3(-Math.sin(a), (R(5) - .5) * .6, Math.cos(a)).normalize(), z = new V3().crossVectors(x, y).normalize(), L = size * (.75 + .5 * R(6)) * (twig ? 1.12 : 1), w = L * (twig ? .36 : .25), b = P.length / 3;
    for (const [u, v, d] of [[-1, 0, 0], [1, 0, 0], [1, 1, -.17], [-1, 1, -.17]]) { const p = o.clone().addScaledVector(x, u * w).addScaledVector(y, v * L).addScaledVector(z, d * L), m = z.clone().addScaledVector(x, u * .4).addScaledVector(y, (v - .4) * .55).normalize(); P.push(p.x, p.y, p.z); Q.push(m.x, m.y, m.z); T.push((twig ? 2.5 : 4.5) + u * .5, v); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = geo(P, I, T); g.setAttribute("normal", new THREE.Float32BufferAttribute(Q, 3)); return g;
}
export function leaf(w = .32, bend = .25) { // unit-length leaf along +y, folded on its midrib
  const P = [], T = [], I = [], n = 4; for (let i = 0; i <= n; i++) { const t = i / n, k = Math.sin(Math.PI * Math.pow(t, .8)) * w / 2, z = -bend * t * t; P.push(-k, t, z + k * .35, 0, t, z, k, t, z + k * .35); T.push(0, t, .5, t, 1, t); }
  for (let i = 0; i < n; i++) { const a = i * 3; for (const o of [0, 1]) I.push(a + o, a + o + 1, a + o + 3, a + o + 1, a + o + 4, a + o + 3); } const g = geo(P, I, T); g.computeVertexNormals(); return g;
}
export function blade() { const P = [], T = [], I = []; for (let k = 0; k < 4; k++) { const a = k * 1.7 + .4, x = Math.cos(a) * .22, z = Math.sin(a) * .22, dx = Math.cos(a + 1) * .05, dz = Math.sin(a + 1) * .05, h = .75 + .25 * hash(k), b = P.length / 3, lx = Math.cos(a * 2.3) * .3, lz = Math.sin(a * 2.3) * .3; P.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x - dx * .6 + lx * .35, h * .6, z - dz * .6 + lz * .35, x + dx * .6 + lx * .35, h * .6, z + dz * .6 + lz * .35, x + lx, h, z + lz); T.push(0, 0, 1, 0, 0, .6, 1, .6, .5, 1); I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4); } const g = geo(P, I, T); g.computeVertexNormals(); return g; }
export function frond(L = 2.7) { // palm frond along +x, arching down, with paired leaflets
  const P = [], T = [], I = [], n = 34, at = t => [L * (t - .1 * t * t), .55 * Math.sin(t * 1.9) * L * .32 - t * t * t * L * .42, 0];
  const tri = (a, b, c, d) => { const k = P.length / 3; P.push(...a, ...b, ...c, ...d); T.push(0, 0, 1, 0, 0, 1, 1, 1); I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); };
  for (let i = 0; i < 10; i++) { const a = at(i / 10), b = at((i + 1) / 10), r = .02 * (1 - i / 11); tri([a[0], a[1] + r, -r], [a[0], a[1] + r, r], [b[0], b[1] + r, -r], [b[0], b[1] + r, r]); }
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const t = .1 + .9 * i / n, a = at(t), len = L * .3 * Math.pow(Math.sin(Math.PI * Math.min(.97, t * .86 + .1)), .7) * (.9 + .2 * hash(i * 2 + s)), w = .026, dx = .52 + .2 * t, dr = .32 + .3 * hash(i + s * 9); tri([a[0] - w, a[1], 0], [a[0] + w, a[1], 0], [a[0] + dx * len * .62 - w * .7, a[1] - dr * len * .3 + .02, s * len * .62], [a[0] + dx * len * .62 + w * .7, a[1] - dr * len * .3 + .02, s * len * .62]); const k = P.length / 3; P.push(a[0] + dx * len, a[1] - dr * len, s * len); T.push(.5, 1); I.push(k - 2, k - 1, k); }
  const g = geo(P, I, T); g.computeVertexNormals(); return g;
}
/* A branching tree. Returns {wood: geometry[], tips: [[pos, dir]]}. */
export function tree(h, spread, levels, seed, r0 = .09) {
  let k = seed * 100; const R = () => hash(k++), wood = [], tips = [];
  const grow = (p, d, len, r, lv) => {
    const pts = [p.clone()]; let q = p.clone(), v = d.clone(); for (let i = 0; i < 4; i++) { v.add(new V3(R() - .5, R() * .22, R() - .5).multiplyScalar(.36)).normalize(); q = q.clone().addScaledVector(v, len / 4); pts.push(q); }
    const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, lv > 2 ? 3 : 6, r, lv > 1 ? 5 : 9), P = g.attributes.position, seg = lv > 2 ? 3 : 6, rs = lv > 1 ? 5 : 9;
    for (let i = 0; i <= seg; i++) { const o = c.getPointAt(i / seg), s = 1 - .42 * i / seg; for (let j = 0; j <= rs; j++) { const a = i * (rs + 1) + j; P.setXYZ(a, o.x + (P.getX(a) - o.x) * s, o.y + (P.getY(a) - o.y) * s, o.z + (P.getZ(a) - o.z) * s); } } wood.push(weldNormals(g));
    if (lv >= levels) { tips.push([q, v.clone()]); tips.push([pts[2], v.clone()]); return; } if (lv >= levels - 1) tips.push([pts[3], v.clone()]);
    const n = lv === 0 ? 4 : 3, off = R() * 6.28; for (let i = 0; i < n; i++) { const a = off + i / n * 6.283 + R() * .7, t = new V3(Math.cos(a), .55 + R() * .6, Math.sin(a)).multiplyScalar(spread); grow(q, v.clone().multiplyScalar(.6).add(t).normalize(), len * (.62 + R() * .22), r * .58, lv + 1); }
  };
  grow(new V3(0, 0, 0), new V3((R() - .5) * .25, 1, (R() - .5) * .25).normalize(), h * .36, r0, 0); return {wood, tips};
}
// Flat tops show their picture straight from above, not wound around the middle.
export function plan(g) { const p = g.attributes.position, t = g.attributes.uv; for (let i = 0; i < p.count; i++) t.setXY(i, p.getX(i), p.getZ(i)); return g; }
export function stone(seed = 1, fine = 2) { const g = new THREE.IcosahedronGeometry(1, fine), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new V3().fromBufferAttribute(p, i), k = 1 + .22 * fbm(v.x * 1.3 + seed * 5, v.y * 1.3, v.z * 1.3); p.setXYZ(i, v.x * k, v.y * k * .62, v.z * k * .85); } const T = []; for (let i = 0; i < p.count; i++) T.push(p.getX(i), p.getZ(i)); g.setAttribute("uv", new THREE.Float32BufferAttribute(T, 2)); return weldNormals(g); }
