/* Villa studio: a small GPU path tracer. Gives it triangles, lights and a list of
   points with normals; gets back lamp light, sky light and the main light direction. */
export function buildBVH(T, n) { // T: Float32Array, 9 per triangle
  const C = new Float32Array(n * 3), Bn = new Float32Array(n * 6), idx = new Uint32Array(n);
  for (let i = 0; i < n; i++) { idx[i] = i; for (let a = 0; a < 3; a++) { const p = T[i * 9 + a], q = T[i * 9 + 3 + a], r = T[i * 9 + 6 + a], lo = Math.min(p, q, r), hi = Math.max(p, q, r); Bn[i * 6 + a] = lo - 1e-4; Bn[i * 6 + 3 + a] = hi + 1e-4; C[i * 3 + a] = (lo + hi) / 2; } }
  const nodes = new Float32Array(n * 16 + 32); let nn = 0; const BINS = 14, area = b => { const x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2]; return x < 0 ? 0 : x * y + y * z + z * x; };
  const bounds = (s, e) => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = s; i < e; i++) { const k = idx[i] * 6; for (let a = 0; a < 3; a++) { if (Bn[k + a] < b[a]) b[a] = Bn[k + a]; if (Bn[k + 3 + a] > b[3 + a]) b[3 + a] = Bn[k + 3 + a]; } } return b; };
  const split = (s, e) => { let best = 1e30, bx = -1, bb = 0, bl = 0, bs = 0; for (let a = 0; a < 3; a++) { let lo = 1e9, hi = -1e9; for (let i = s; i < e; i++) { const c = C[idx[i] * 3 + a]; if (c < lo) lo = c; if (c > hi) hi = c; } if (hi - lo < 1e-6) continue; const k = BINS / (hi - lo) * .9999, cnt = new Array(BINS).fill(0), bs2 = Array.from({length: BINS}, () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
      for (let i = s; i < e; i++) { const t = idx[i], j = Math.floor((C[t * 3 + a] - lo) * k), b = bs2[j]; cnt[j]++; for (let q = 0; q < 3; q++) { if (Bn[t * 6 + q] < b[q]) b[q] = Bn[t * 6 + q]; if (Bn[t * 6 + 3 + q] > b[3 + q]) b[3 + q] = Bn[t * 6 + 3 + q]; } }
      const R = []; let acc = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], c = 0; for (let j = BINS - 1; j > 0; j--) { for (let q = 0; q < 3; q++) { acc[q] = Math.min(acc[q], bs2[j][q]); acc[3 + q] = Math.max(acc[3 + q], bs2[j][3 + q]); } c += cnt[j]; R[j] = area(acc) * c; } acc = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; c = 0;
      for (let j = 0; j < BINS - 1; j++) { for (let q = 0; q < 3; q++) { acc[q] = Math.min(acc[q], bs2[j][q]); acc[3 + q] = Math.max(acc[3 + q], bs2[j][3 + q]); } c += cnt[j]; if (!c || c === e - s) continue; const cost = area(acc) * c + R[j + 1]; if (cost < best) { best = cost; bx = a; bb = j; bl = lo; bs = k; } } }
    if (bx < 0) return (s + e) >> 1; let i = s, j = e - 1; while (i <= j) { if (Math.floor((C[idx[i] * 3 + bx] - bl) * bs) <= bb) i++; else { const t = idx[i]; idx[i] = idx[j]; idx[j--] = t; } } return i === s || i === e ? (s + e) >> 1 : i; };
  const rec = (s, e) => { const me = nn++, m = split(s, e); [[s, m], [m, e]].forEach(([a, b], c) => { const k = me * 16 + c * 8, bb = bounds(a, b); nodes.set([bb[0], bb[1], bb[2]], k); nodes.set([bb[3], bb[4], bb[5]], k + 4); if (b - a <= 3) { nodes[k + 3] = a; nodes[k + 7] = b - a; } else { nodes[k + 7] = 0; nodes[k + 3] = rec(a, b); } }); return me; };
  rec(0, n); return {nodes: nodes.subarray(0, nn * 16), idx, nn};
}
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uPos, uNor, uNode, uTri, uMat, uLight, uCell, uSky; uniform int uFrame, uBounce; uniform vec3 uCMin; uniform ivec3 uCN; uniform float uCS;
layout(location=0) out vec4 oLamp; layout(location=1) out vec4 oInd; layout(location=2) out vec4 oSky; layout(location=3) out vec4 oDir; // direct + buried flag, bounced + direct squared, sky + bounced squared, direction + sky squared
const float PI = 3.14159265; uint seed;
ivec2 at(int i) { return ivec2(i & 4095, i >> 12); }
float rnd() { seed = seed * 747796405u + 2891336453u; uint w = ((seed >> ((seed >> 28u) + 4u)) ^ seed) * 277803737u; return float(((w >> 22u) ^ w) >> 8) / 16777216.; }
float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
bool tri(int i, vec3 o, vec3 d, inout float t) {
  vec3 a = texelFetch(uTri, at(i * 3), 0).xyz, b = texelFetch(uTri, at(i * 3 + 1), 0).xyz, c = texelFetch(uTri, at(i * 3 + 2), 0).xyz;
  vec3 p = cross(d, c); float det = dot(b, p); if (abs(det) < 1e-13) return false; float k = 1. / det; vec3 s = o - a; float u = dot(s, p) * k; if (u < 0. || u > 1.) return false;
  vec3 q = cross(s, b); float v = dot(d, q) * k; if (v < 0. || u + v > 1.) return false; float x = dot(c, q) * k; if (x < 1e-4 || x >= t) return false; t = x; return true;
}
int trace(vec3 o, vec3 d, inout float t, bool any) {
  vec3 iv = 1. / (d + vec3(equal(d, vec3(0.))) * 1e-9); int st[34]; int sp = 0, nd = 0, hit = -1;
  for (int it = 0; it < 700; it++) {
    int k = nd * 4; vec4 a = texelFetch(uNode, at(k), 0), b = texelFetch(uNode, at(k + 1), 0), c = texelFetch(uNode, at(k + 2), 0), e = texelFetch(uNode, at(k + 3), 0);
    vec3 p = (a.xyz - o) * iv, q = (b.xyz - o) * iv, mn = min(p, q), mx = max(p, q); float n0 = max(max(mn.x, mn.y), max(mn.z, 0.)), f0 = min(min(mx.x, mx.y), min(mx.z, t));
    p = (c.xyz - o) * iv; q = (e.xyz - o) * iv; mn = min(p, q); mx = max(p, q); float n1 = max(max(mn.x, mn.y), max(mn.z, 0.)), f1 = min(min(mx.x, mx.y), min(mx.z, t));
    bool h0 = n0 <= f0, h1 = n1 <= f1;
    if (h0 && b.w > 0.) { int s = int(a.w); for (int j = 0; j < int(b.w); j++) if (tri(s + j, o, d, t)) { hit = s + j; if (any) return hit; } h0 = false; }
    if (h1 && e.w > 0.) { int s = int(c.w); for (int j = 0; j < int(e.w); j++) if (tri(s + j, o, d, t)) { hit = s + j; if (any) return hit; } h1 = false; }
    if (h0 && h1) { bool nr = n0 < n1; st[sp++] = nr ? int(c.w) : int(a.w); nd = nr ? int(a.w) : int(c.w); }
    else if (h0) nd = int(a.w); else if (h1) nd = int(c.w); else { if (sp == 0) break; nd = st[--sp]; }
  }
  return hit;
}
vec3 cosine(vec3 n, float r1, float r2) { float a = 6.2831853 * r1, r = sqrt(r2); vec3 u = normalize(abs(n.y) < .9 ? cross(n, vec3(0, 1, 0)) : cross(n, vec3(1, 0, 0))), v = cross(n, u); return normalize(u * cos(a) * r + v * sin(a) * r + n * sqrt(max(0., 1. - r2))); }
vec3 skyAt(vec3 d) { if (d.y < 0.) return vec3(.02, .018, .02); vec2 uv = vec2(atan(d.z, d.x) / 6.2831853 + .5, pow(asin(min(1., d.y)) / 1.5707963, .55)); return texture(uSky, uv).rgb; }
vec3 direct(vec3 p, vec3 n, out vec3 wi) {
  ivec3 c = clamp(ivec3(floor((p - uCMin) / uCS)), ivec3(0), uCN - 1); int ci = c.x + uCN.x * (c.y + uCN.y * c.z); ivec2 at0 = ivec2((ci % 128) * 16, ci / 128); float W = 0., pw = 1., dist = 0.; vec3 pick = vec3(0); wi = n; int all = int(texelFetch(uCell, at0 + ivec2(15, 0), 0).w), more = all - 16;
  for (int i = 0; i < 19; i++) {
    int j = i; float share = 1.; if (i > 15) { if (more < 1) break; if (more < 4) { if (i - 16 >= more) break; } else { j = 16 + min(more - 1, int((float(i - 16) + rnd()) / 3. * float(more))); share = float(more) / 3.; } } if (j >= all) break;
    int li = int(texelFetch(uCell, at0 + ivec2(j / 4, 0), 0)[j % 4]);
    vec4 a = texelFetch(uLight, ivec2(0, li), 0), b = texelFetch(uLight, ivec2(1, li), 0), I = texelFetch(uLight, ivec2(2, li), 0), e = texelFetch(uLight, ivec2(3, li), 0); int ty = int(a.w); vec3 q = a.xyz; float lobe = 1.;
    if (ty < 2) { float z = rnd() * 2. - 1., f = rnd() * 6.2831853, r = sqrt(1. - z * z); q += b.w * vec3(r * cos(f), z, r * sin(f)); } else if (ty == 2) q += e.xyz * rnd(); else { vec3 f = texelFetch(uLight, ivec2(4, li), 0).xyz; q += e.xyz * (rnd() * 2. - 1.) + f * (rnd() * 2. - 1.); }
    vec3 v = q - p; float d2 = dot(v, v), d = sqrt(d2); v /= d; float cs = dot(v, n); if (cs <= 0.) continue;
    if (ty == 1) lobe = smoothstep(e.w, I.w, dot(-v, b.xyz)); else if (ty >= 2 && dot(b.xyz, b.xyz) > .1) lobe = max(0., dot(-v, b.xyz));
    vec3 L = I.rgb * share * lobe * cs / (PI * max(d2, 9e-4 + b.w * b.w)); float w = lum(L); W += w; if (rnd() * W < w) { pick = L; pw = w; wi = v; dist = d; }
  }
  if (W <= 0.) return vec3(0); float t = dist - .012; if (t > 0. && trace(p, wi, t, true) >= 0) return vec3(0); return pick * (W / pw);
}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); vec4 P = texelFetch(uPos, px, 0); oLamp = oInd = oSky = oDir = vec4(0); if (P.w < .5) return;
  vec3 n = texelFetch(uNor, px, 0).xyz, o = P.xyz, T = vec3(1), L = vec3(0), B = vec3(0), S = vec3(0), D = vec3(0), d0 = n; seed = uint(px.x + px.y * 8192) * 2654435761u; float j1 = rnd(), j2 = rnd(), back = 0.; seed ^= uint(uFrame) * 1597334677u + 12345u;
  for (int b = 0; b < uBounce; b++) {
    vec3 wi, c = T * direct(o, n, wi);
    if (b == 0) { D += wi * lum(c) * .5; L = c * .5; c = direct(o, n, wi); D += wi * lum(c) * .5; L += c * .5; } else { c = min(c, vec3(5)); B += c; D += d0 * lum(c); }
    vec3 d = b == 0 ? cosine(n, fract(j1 + float(uFrame) * .7548776662), fract(j2 + float(uFrame) * .5698402910)) : cosine(n, rnd(), rnd()); if (b == 0) d0 = d;
    float t = 1e5; int h = trace(o, d, t, false); if (h < 0) { vec3 s = T * skyAt(d); S += s; D += d0 * lum(s) * .6; break; }
    vec4 v0 = texelFetch(uTri, at(h * 3), 0); vec3 g = normalize(cross(texelFetch(uTri, at(h * 3 + 1), 0).xyz, texelFetch(uTri, at(h * 3 + 2), 0).xyz)); vec4 m = texelFetch(uMat, ivec2(int(v0.w) & 255, int(v0.w) >> 8), 0);
    if (dot(g, d) > 0.) { if (b == 0 && m.w < .5) back = 1.; g = -g; } T *= m.rgb; o += d * t + g * .0025; n = g;
    if (b > 1) { float q = clamp(max(T.r, max(T.g, T.b)) * 1.2, .05, 1.); if (rnd() > q) break; T /= q; }
  }
  oLamp = vec4(L, back); oInd = vec4(B, lum(L) * lum(L)); oSky = vec4(S, lum(B) * lum(B)); oDir = vec4(D, lum(S) * lum(S));
}`;
export class Tracer {
  constructor() {
    const c = this.canvas = document.createElement("canvas"), gl = this.gl = c.getContext("webgl2", {powerPreference: "high-performance"}); if (!gl.getExtension("EXT_color_buffer_float") || !gl.getExtension("EXT_float_blend")) throw new Error("float targets missing"); gl.getExtension("OES_texture_float_linear");
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }, p = this.p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){ gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0, 1); }")); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); gl.useProgram(p); this.u = n => gl.getUniformLocation(p, n); this.unit = 0;
  }
  tex(name, w, h, data, filter) { const gl = this.gl, t = gl.createTexture(), u = this.unit++; gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, data); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter || gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.uniform1i(this.u(name), u); return {t, u, w, h}; }
  pad(a, w = 4096) { const h = Math.ceil(a.length / 4 / w), o = new Float32Array(w * h * 4); o.set(a); return [w, h, o]; }
  scene({nodes, tris, mats, lights, cells, sky}) {
    this.tex("uNode", ...this.pad(nodes)); this.tex("uTri", ...this.pad(tris)); this.tex("uMat", ...this.pad(mats, 256)); this.tex("uLight", 5, lights.length / 20, lights); this.tex("uCell", 2048, cells.h, cells.data); this.tex("uSky", sky.w, sky.h, sky.data, this.gl.LINEAR);
    const gl = this.gl; gl.uniform3f(this.u("uCMin"), ...cells.min); gl.uniform3i(this.u("uCN"), ...cells.n); gl.uniform1f(this.u("uCS"), cells.s);
  }
  /* pos, nor: Float32Array rgba, n points. Yields between tiles so the PC stays usable. */
  async run(pos, nor, n, few, bounce, note, from = n, many = few) {
    const gl = this.gl, W = 1024, out = {lamp: new Float32Array(n * 4), ind: new Float32Array(n * 4), sky: new Float32Array(n * 4), dir: new Float32Array(n * 4)}, per = W * 512; gl.useProgram(this.p); this.uF = this.u("uFrame"); gl.uniform1i(this.u("uBounce"), bounce); this.canvas.width = this.canvas.height = 4; gl.disable(gl.DEPTH_TEST);
    if (!this.fb) { this.P = this.tex("uPos", W, 512, null); this.N = this.tex("uNor", W, 512, null); this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); this.T = [0, 1, 2, 3].map(i => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, W, 512); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); return t; }); gl.drawBuffers([0, 1, 2, 3].map(i => gl.COLOR_ATTACHMENT0 + i)); }
    let tile = this.tile || 64, t0 = performance.now(), last = 0; const sync = async () => { const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); while (true) { const r = gl.clientWaitSync(s, 0, 0); if (r === gl.ALREADY_SIGNALED || r === gl.CONDITION_SATISFIED) break; await new Promise(r => setTimeout(r, 2)); } gl.deleteSync(s); };
    const work = from * few + (n - from) * many; let done = 0;
    for (let b = 0, m = 0; b < n; b += m) { m = Math.min(per, (b < from ? from : n) - b); const spp = b < from ? few : many, H = Math.ceil(m / W), up = (T, a) => { const d = new Float32Array(W * H * 4); d.set(a.subarray(b * 4, (b + m) * 4)); gl.activeTexture(gl.TEXTURE0 + T.u); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.FLOAT, d); }; up(this.P, pos); up(this.N, nor);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, W, 512); gl.disable(gl.SCISSOR_TEST); for (let i = 0; i < 4; i++) gl.clearBufferfv(gl.COLOR, i, [0, 0, 0, 0]); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.SCISSOR_TEST);
      for (let s = 0; s < spp;) { for (let y = 0, h; y < H; y += h) { h = tile; const a = performance.now(); gl.scissor(0, y, W, Math.min(h, H - y)); let k = 0; for (; k < 4 && s + k < spp; k++) { gl.uniform1i(this.uF, s + k); gl.drawArrays(gl.TRIANGLES, 0, 3); } await sync(); const d = performance.now() - a; if (d > 260 && tile > 8) tile >>= 1; else if (d < 90 && tile < 512) tile <<= 1; await new Promise(r => setTimeout(r, Math.min(12, d * .06))); } s += 4; if (performance.now() - last > 4000) { last = performance.now(); note && note((done + m * Math.min(s, spp)) / work, performance.now() - t0); } }
      for (const [i, k] of [[0, "lamp"], [1, "ind"], [2, "sky"], [3, "dir"]]) { gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); const d = new Float32Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, d); for (let i = 0; i < d.length; i++) d[i] /= spp; out[k].set(d.subarray(0, m * 4), b * 4); }
      done += m * spp;
    }
    this.tile = tile; return out;
  }
  /* Cleans one lightmap: an edge-aware blur that never crosses from one wall to another.
     Direct light keeps its shadow edges, bounced light and sky light get a wide blur. */
  async denoise(size, L, spp) {
    const gl = this.gl, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    if (!this.dp) { const p = this.dp = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){ gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0, 1); }")); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D t0, t1, t2, t3, tI; uniform ivec4 k; // step, direct on, direction on, fill
layout(location=0) out vec4 a; layout(location=1) out vec4 b; layout(location=2) out vec4 c; layout(location=3) out vec4 d; float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
void main() { ivec2 p = ivec2(gl_FragCoord.xy), sz = textureSize(tI, 0); float I = texelFetch(tI, p, 0).r; a = texelFetch(t0, p, 0); b = texelFetch(t1, p, 0); c = texelFetch(t2, p, 0); d = texelFetch(t3, p, 0); if (I < .5) return; bool bad = d.a < .5;
  if (k.w == 1) { if (!bad) return; vec4 A = vec4(0), B = A, C = A, D = A; float w = 0.; for (int v = -1; v <= 1; v++) for (int u = -1; u <= 1; u++) { ivec2 q = clamp(p + ivec2(u, v), ivec2(0), sz - 1); vec4 e = texelFetch(t3, q, 0); if (e.a < .5 || texelFetch(tI, q, 0).r != I) continue; A += texelFetch(t0, q, 0); B += texelFetch(t1, q, 0); C += texelFetch(t2, q, 0); D += e; w++; } if (w > 0.) { a = A / w; b = B / w; c = C / w; d = D / w; } return; }
  if (bad) return; float la = lum(a.rgb), lb = lum(b.rgb), lc = lum(c.rgb); vec4 A = vec4(0), B = A, C = A; vec3 D = vec3(0); float wa = 0., wb = 0., wc = 0., wd = 0.;
  for (int v = -2; v <= 2; v++) for (int u = -2; u <= 2; u++) { ivec2 q = p + k.x * ivec2(u, v); if (q.x < 0 || q.y < 0 || q.x >= sz.x || q.y >= sz.y || texelFetch(tI, q, 0).r != I) continue; vec4 e = texelFetch(t3, q, 0); if (e.a < .5) continue; float g = exp(-float(u * u + v * v) * .32);
    if (k.y == 1) { vec4 s = texelFetch(t0, q, 0); float l = lum(s.rgb) - la, w = g * exp(-l * l / (7. * (a.a + s.a) + 1e-7 + 2.5e-4 * la * la)); A += vec4(s.rgb * w, s.a * w * w); wa += w; }
    vec4 s = texelFetch(t1, q, 0); float l = lum(s.rgb) - lb, w = g * exp(-l * l / (14. * (b.a + s.a) + 1e-7 + 2e-3 * lb * lb)); B += vec4(s.rgb * w, s.a * w * w); wb += w;
    s = texelFetch(t2, q, 0); l = lum(s.rgb) - lc; w = g * exp(-l * l / (14. * (c.a + s.a) + 1e-8 + 2e-3 * lc * lc)); C += vec4(s.rgb * w, s.a * w * w); wc += w; if (k.z == 1) { D += e.rgb * g; wd += g; } }
  if (k.y == 1) a = vec4(A.rgb / wa, A.a / (wa * wa)); b = vec4(B.rgb / wb, B.a / (wb * wb)); c = vec4(C.rgb / wc, C.a / (wc * wc)); if (k.z == 1) d.rgb = D / wd; }`)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); }
    gl.useProgram(this.dp); const u = n => gl.getUniformLocation(this.dp, n), mk = (i, f, F, T, d) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + 10 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, f, size, size, 0, F, T, d); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return t; };
    const id = mk(4, gl.R32F, gl.RED, gl.FLOAT, L.id), S = [0, 1].map(s => { const T = [0, 1, 2, 3].map(i => mk(i, gl.RGBA32F, gl.RGBA, gl.FLOAT, s ? null : L.t[i])), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); T.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers([0, 1, 2, 3].map(i => gl.COLOR_ATTACHMENT0 + i)); return {T, f}; });
    ["t0", "t1", "t2", "t3", "tI"].forEach((n, i) => gl.uniform1i(u(n), 10 + i)); gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.viewport(0, 0, size, size); let a = 0; const px = new Float32Array(4);
    const pass = async k => { gl.bindFramebuffer(gl.FRAMEBUFFER, S[1 - a].f); S[a].T.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + 10 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D, id); gl.uniform4i(u("k"), ...k); for (let y = 0; y < size; y += 256) { gl.scissor(0, y, size, 256); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); await new Promise(r => setTimeout(r, 1)); } a = 1 - a; };
    for (const k of [[1, 1, 1, 0], [2, 1, 1, 0], [4, 0, 1, 0], [8, 0, 0, 0]]) await pass(k); for (let i = 0; i < 14; i++) await pass([1, 0, 0, 1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, S[a].f); const out = [0, 1, 2, 3].map(i => { const d = new Float32Array(size * size * 4); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.readPixels(0, 0, size, size, gl.RGBA, gl.FLOAT, d); return d; }); S.forEach(s => { s.T.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(s.f); }); gl.deleteTexture(id); return out;
  }
}
