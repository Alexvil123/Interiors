/* Villa studio: the "book" that collects everything in the scene.
   faces   flat rectangles, lit by lightmap textures (walls, floors, joinery)
   meshes  curved or soft things, lit per vertex (sofas, curtains, lamps)
   insts   many copies of one small shape (leaves, grass, pebbles)
   lights  what the light bake shoots rays at
   All units are metres. */
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const AX = {x: 0, y: 1, z: 2};
export class Book {
  constructor(THREE) {
    Object.assign(this, {THREE, faces: [], meshes: [], insts: [], lights: [], solids: [], mats: {}, zone: "ext", dens: 1, k: 1});
  }
  rnd() { return hash(this.k++); }
  mat(name, d) { this.mats[name] = {r: 1, m: 0, ns: 1, tile: 1, nt: 1, t: "#ffffff", ...d}; return name; }
  // One flat rectangle: corner o, unit axes U and V (normal = U x V), size w x h.
  face(o, U, V, w, h, mat, q = {}) {
    if (w < 1e-4 || h < 1e-4) return;
    const M = this.mats[mat]; if (!M) throw new Error("no material " + mat);
    this.faces.push({o, U, V, w, h, mat, zone: q.zone || this.zone, dens: (q.dens || 1) * this.dens, rects: q.rects || null, tint: q.tint || null, dyn: q.dyn || null,
      cast: q.cast !== false && !M.em, uv: q.fit ? "fit" : (q.g || M.g || ""), off: q.off || (M.rand && q.off !== 0 ? [this.rnd() * 7, this.rnd() * 7] : [0, 0]), keep: !!q.keep});
  }
  box(x0, x1, y0, y1, z0, z1, mat, q = {}) {
    if (x1 < x0) [x0, x1] = [x1, x0]; if (z1 < z0) [z0, z1] = [z1, z0]; if (y1 < y0) [y0, y1] = [y1, y0];
    const M = this.mats[mat], r = q.bev || 0, s = q.skip || "", off = q.off !== undefined ? q.off : M.rand ? [this.rnd() * 7, this.rnd() * 7] : 0;
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, tint = q.tint || (q.vary ? (v => [v, v, v])(1 + (this.rnd() - .5) * q.vary) : null), Q = {...q, off, tint};
    if (!s.includes("X")) this.face([x1, y0 + r, z1 - r], [0, 0, -1], [0, 1, 0], d - 2 * r, h - 2 * r, mat, Q);
    if (!s.includes("x")) this.face([x0, y0 + r, z0 + r], [0, 0, 1], [0, 1, 0], d - 2 * r, h - 2 * r, mat, Q);
    if (!s.includes("Y")) this.face([x0 + r, y1, z1 - r], [1, 0, 0], [0, 0, -1], w - 2 * r, d - 2 * r, q.top || mat, Q);
    if (!s.includes("y")) this.face([x0 + r, y0, z0 + r], [1, 0, 0], [0, 0, 1], w - 2 * r, d - 2 * r, q.bot || mat, Q);
    if (!s.includes("Z")) this.face([x0 + r, y0 + r, z1], [1, 0, 0], [0, 1, 0], w - 2 * r, h - 2 * r, mat, Q);
    if (!s.includes("z")) this.face([x1 - r, y0 + r, z0], [-1, 0, 0], [0, 1, 0], w - 2 * r, h - 2 * r, mat, Q);
    if (r) this.bevel(x0, x1, y0, y1, z0, z1, r, mat, Q);
    if (!q.ghost && !q.dyn && !M.em && !M.gl) this.solids.push([x0, x1, y0, y1, z0, z1]);
  }
  bevel(x0, x1, y0, y1, z0, z1, r, mat, q) {
    const P = [], N = [], T = [], I = [], lo = [x0, y0, z0], hi = [x1, y1, z1];
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3, c = (a + 2) % 3, L = hi[a] - lo[a] - 2 * r, n = Math.max(1, Math.min(14, Math.round(L / .3)));
      for (const sb of [0, 1]) for (const sc of [0, 1]) {
        const base = P.length / 3;
        for (let i = 0; i <= n; i++) for (const e of [0, 1]) {
          const p = [0, 0, 0], m = [0, 0, 0]; p[a] = lo[a] + r + L * i / n;
          p[b] = sb ? hi[b] - (e ? r : 0) : lo[b] + (e ? r : 0); p[c] = sc ? hi[c] - (e ? 0 : r) : lo[c] + (e ? 0 : r);
          if (e) m[c] = sc ? 1 : -1; else m[b] = sb ? 1 : -1;
          P.push(...p); N.push(...m); T.push(p[a], p[b] + p[c]);
        }
        for (let i = 0; i < n; i++) { const k = base + i * 2, f = sb ^ sc; f ? I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) : I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      }
    }
    const g = new this.THREE.BufferGeometry(); g.setAttribute("position", new this.THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new this.THREE.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new this.THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
    this.mesh(g, mat, {zone: q.zone, tint: q.tint, dyn: q.dyn, cast: false, fixwind: true});
  }
  // Wall along x (axis "x", at = z) or along z (axis "z", at = x). holes: [a0, a1, y0, y1].
  wall(axis, at, t, a0, a1, y0, y1, neg, pos, holes = [], q = {}) {
    const as = [...new Set([a0, a1, ...holes.flatMap(h => [Math.max(a0, h[0]), Math.min(a1, h[1])])])].sort((a, b) => a - b), rects = [], X = axis === "x";
    const zp = {...q, zone: q.zp || q.zone, rects}, zn = {...q, zone: q.zn || q.zone, rects}, S = (a, b, c, d) => { rects.push([a - a0, b - a0, c - y0, d - y0]); this.solids.push(X ? [a, b, c, d, at - t / 2, at + t / 2] : [at - t / 2, at + t / 2, c, d, a, b]); };
    for (let i = 0; i < as.length - 1; i++) {
      const a = as[i], b = as[i + 1], m = (a + b) / 2, hs = holes.filter(h => m > h[0] && m < h[1]).sort((p, q) => p[2] - q[2]); let y = y0;
      for (const h of hs) { if (h[2] > y + 1e-4) S(a, b, y, h[2]); y = Math.max(y, h[3]); }
      if (y < y1 - 1e-4) S(a, b, y, y1);
    }
    const w = a1 - a0, h = y1 - y0, flip = rects.map(r => [w - r[1], w - r[0], r[2], r[3]]);
    if (X) {
      if (pos) this.face([a0, y0, at + t / 2], [1, 0, 0], [0, 1, 0], w, h, pos, {...zp, rects});
      if (neg) this.face([a1, y0, at - t / 2], [-1, 0, 0], [0, 1, 0], w, h, neg, {...zn, rects: flip});
    } else {
      if (pos) this.face([at + t / 2, y0, a1], [0, 0, -1], [0, 1, 0], w, h, pos, {...zp, rects: flip});
      if (neg) this.face([at - t / 2, y0, a0], [0, 0, 1], [0, 1, 0], w, h, neg, {...zn, rects});
    }
    const rv = q.reveal || pos || neg, z0 = at - t / 2, z1 = at + t / 2;
    for (const [a, b, c, d] of holes) {
      const F = (o, U, V, w, h) => this.face(o, U, V, w, h, rv, {...q, zone: q.zr || q.zone});
      if (X) { if (c > y0) F([a, c, z1], [1, 0, 0], [0, 0, -1], b - a, t); if (d < y1) F([a, d, z0], [1, 0, 0], [0, 0, 1], b - a, t); F([a, c, z1], [0, 0, -1], [0, 1, 0], t, d - c); F([b, c, z0], [0, 0, 1], [0, 1, 0], t, d - c); }
      else { if (c > y0) F([z0, c, b], [1, 0, 0], [0, 0, -1], t, b - a); if (d < y1) F([z0, d, a], [1, 0, 0], [0, 0, 1], t, b - a); F([z0, c, a], [1, 0, 0], [0, 1, 0], t, d - c); F([z1, c, b], [-1, 0, 0], [0, 1, 0], t, d - c); }
    }
    if (q.ends) for (const e of q.ends) {
      if (X) e === "0" ? this.face([a0, y0, z0], [0, 0, 1], [0, 1, 0], t, h, rv, q) : e === "1" ? this.face([a1, y0, z1], [0, 0, -1], [0, 1, 0], t, h, rv, q) : this.face([a0, y1, z1], [1, 0, 0], [0, 0, -1], w, t, rv, q);
      else e === "0" ? this.face([z1, y0, a0], [-1, 0, 0], [0, 1, 0], t, h, rv, q) : e === "1" ? this.face([z0, y0, a1], [1, 0, 0], [0, 1, 0], t, h, rv, q) : this.face([z0, y1, a1], [1, 0, 0], [0, 0, -1], t, w, rv, q);
    }
  }
  // Horizontal sheet with holes, facing up or down. holes: [x0, x1, z0, z1].
  sheet(x0, x1, z0, z1, y, up, mat, holes = [], q = {}) {
    const xs = [...new Set([x0, x1, ...holes.flatMap(h => [h[0], h[1]])])].filter(v => v >= x0 && v <= x1).sort((a, b) => a - b), R = [], w = x1 - x0, h = z1 - z0;
    for (let i = 0; i < xs.length - 1; i++) {
      const m = (xs[i] + xs[i + 1]) / 2, hs = holes.filter(k => m > k[0] && m < k[1]).sort((a, b) => a[2] - b[2]); let z = z0; const add = (a, b) => R.push(up ? [xs[i] - x0, xs[i + 1] - x0, z1 - b, z1 - a] : [xs[i] - x0, xs[i + 1] - x0, a - z0, b - z0]);
      for (const k of hs) { if (k[2] > z) add(z, k[2]); z = Math.max(z, k[3]); } if (z < z1) add(z, z1);
    }
    up ? this.face([x0, y, z1], [1, 0, 0], [0, 0, -1], w, h, mat, {...q, rects: R}) : this.face([x0, y, z0], [1, 0, 0], [0, 0, 1], w, h, mat, {...q, rects: R});
  }
  solid(...b) { this.solids.push(b); }
  // A curved or soft mesh. uvs scales the geometry's own uv to metres.
  mesh(geo, mat, q = {}) {
    if (!this.mats[mat]) throw new Error("no material " + mat);
    const T = this.THREE, g = geo.clone(), m = new T.Matrix4();
    m.compose(new T.Vector3(...(q.p || [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(q.r || [0, 0, 0]), q.order || "XYZ")), Array.isArray(q.s) ? new T.Vector3(...q.s) : new T.Vector3().setScalar(q.s || 1));
    if (q.m) m.premultiply(q.m); g.applyMatrix4(m);
    const M = this.mats[mat], d = q.uvs; if (d && g.attributes.uv) for (let i = 0; i < g.attributes.uv.count; i++) g.attributes.uv.setXY(i, g.attributes.uv.getX(i) * d[0], g.attributes.uv.getY(i) * d[1]);
    this.meshes.push({g, mat, zone: q.zone || this.zone, tint: q.tint || null, dyn: q.dyn || null, cast: q.cast !== false && !M.em && !M.gl, two: !!(q.two || M.two), fixwind: !!q.fixwind});
    return m;
  }
  inst(proto, mat, list, q = {}) { this.insts.push({g: proto, mat, list, zone: q.zone || this.zone, cast: q.cast !== false, dyn: q.dyn || null, up: !!q.up}); }
  // ---- Lights: c is a colour, I the intensity ----
  sph(p, r, I, c) { this.lights.push({t: 0, p, r, d: [0, -1, 0], c: c.map(v => v * I), a: 0, b: 0, e: [0, 0, 0], zone: this.zone, k: this.kind}); }
  spot(p, d, deg, I, c, soft = .35, r = .03) { const l = Math.hypot(...d), o = deg * Math.PI / 360; this.lights.push({t: 1, p, r, d: d.map(v => v / l), c: c.map(v => v * I), a: Math.cos(o * (1 - soft)), b: Math.cos(o), e: [0, 0, 0], zone: this.zone, k: this.kind}); }
  seg(a, b, d, I, c) { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(L / 1.6)); for (let i = 0; i < n; i++) { const p = a.map((v, k) => v + (b[k] - v) * i / n), e = a.map((v, k) => (b[k] - v) / n), l = d ? Math.hypot(...d) : 1; this.lights.push({t: 2, p, r: .006, d: d ? d.map(v => v / l) : [0, 0, 0], c: c.map(v => v * I * L / n), a: 0, b: 0, e, zone: this.zone, k: this.kind}); } }
  rect(p, u, v, d, I, c) { this.lights.push({t: 3, p, r: .01, d, c: c.map(x => x * I), a: 0, b: 0, e: u, f: v, zone: this.zone, k: this.kind}); }
}
