/* Villa cinema: the shaders of the film renderer.
   RASTER finds which triangle each pixel sees. LIGHT asks from there which lamps reach it and what
   its surroundings throw back (one ray each). GATHER collects those answers from the neighbouring
   frames of the film, CLEAN smooths what is left. RESOLVE paints the picture: every pixel is looked
   at many times, with its own texture, its own reflections (traced) and the clean light. */
export const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D; precision highp sampler2DArray;
uniform sampler2D uNode, uTri, uMat, uSky; uniform usampler2D uVtx; uniform sampler2DArray uC, uN, uLM; uniform mat4 uDY[4], uDI[4]; uniform ivec4 uRoot, uFrom; uniform int uGlass; uniform vec3 uBox[8]; uniform vec4 uSkyK; uniform vec4 uNight; uniform float uLK[5];
uniform vec3 uE, uX, uY, uZ; uniform vec2 uR; // eye, picture axes, size in pixels
const float PI = 3.14159265; uint seed;
ivec2 at(int i) { return ivec2(i & 4095, i >> 12); }
float rnd() { seed = seed * 747796405u + 2891336453u; uint w = ((seed >> ((seed >> 28u) + 4u)) ^ seed) * 277803737u; return float(((w >> 22u) ^ w) >> 8) / 16777216.; }
uint mixs(uint a) { a ^= a >> 16; a *= 0x7feb352du; a ^= a >> 15; a *= 0x846ca68bu; return a ^ a >> 16; }
float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
vec3 un5(uint v) { return vec3(v & 511u, v >> 9 & 511u, v >> 18 & 511u) * exp2(float(v >> 27) - 24.); }
vec3 unoct(uint v) { vec2 f = vec2(int(v << 16) >> 16, int(v) >> 16) / 32767.; vec3 n = vec3(f, 1. - abs(f.x) - abs(f.y)); float t = max(-n.z, 0.); n.x += n.x >= 0. ? -t : t; n.y += n.y >= 0. ? -t : t; return normalize(n); }
float packN(vec3 n) { n /= abs(n.x) + abs(n.y) + abs(n.z); vec2 f = n.xy; if (n.z < 0.) f = (1. - abs(n.yx)) * vec2(n.x < 0. ? -1. : 1., n.y < 0. ? -1. : 1.); vec2 q = floor((f * .5 + .5) * 4095. + .5); return q.x * 4096. + q.y; }
vec3 unpackN(float v) { vec2 f = vec2(floor(v / 4096.), mod(v, 4096.)) / 4095. * 2. - 1.; vec3 n = vec3(f, 1. - abs(f.x) - abs(f.y)); float t = max(-n.z, 0.); n.x += n.x >= 0. ? -t : t; n.y += n.y >= 0. ? -t : t; return normalize(n); }
vec3 rayDir(vec2 px) { vec2 q = px / uR * 2. - 1.; return uZ + uX * q.x + uY * q.y; }
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
float h3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
// Leaves are cards: a twig with pairs of small leaves, a single leaf, or a picture with holes.
bool hole(int ia, int ib, int ic, vec2 b) {
  uvec4 A = texelFetch(uVtx, at(ia * 2), 0), B = texelFetch(uVtx, at(ib * 2), 0), C = texelFetch(uVtx, at(ic * 2), 0); vec2 uv = uintBitsToFloat(A.yz) * (1. - b.x - b.y) + uintBitsToFloat(B.yz) * b.x + uintBitsToFloat(C.yz) * b.y; float layer = texelFetch(uMat, ivec2(2, int(A.w >> 24)), 0).x;
  if (layer >= 0.) return textureLod(uC, vec3(uv, layer), 1.).a < .45; if (uv.x < 1.5) return false; float u = fract(uv.x), s = abs(u * 2. - 1.), y = uv.y;
  if (uv.x < 3.5) { float a = step(.5, u), r = (y - s * .19 + a * .085) * 5.6, i = floor(r), t = s * .41 / (.41 - .13 * abs(i - 1.8) * .5), q = abs(fract(r) - .5) * .157; return i < 0. || i > 4.5 || (q > .2 * sqrt(t) * (1. - t) && s > .03) || t > 1.; } return s > 2.6 * sqrt(y) * (1. - y); }
// 0 garden and front, 1 ground floor, 2 upper floor, 3 street, 4 sign.
int lampOf(vec3 p) { if (p.z > 10.3) return 3; if (p.z > 8.9 && p.x > 3.2 && p.x < 6.6 && p.y > .6 && p.y < 1.85) return 4; if (abs(p.x) < 8. && p.z < 1.97 && p.z > -10.) return p.y < 3.75 ? 1 : p.y < 7.2 ? 2 : 0; return 0; }
vec3 moon() { return normalize(vec3(-.5, .32, -.74)); }
vec3 skyAt(vec3 d, bool sharp) {
  vec3 c; float el = max(d.y, .0015); vec2 uv = vec2(atan(d.z, d.x) / 6.2831853 + .5, pow(asin(min(1., el)) / 1.5707963, .55)); c = textureLod(uSky, uv, sharp ? 0. : 4.).rgb; float n = uSkyK.w;
  if (n > 0.) { vec3 k = c * uSkyK.rgb; float open = smoothstep(.85, .5, c.r / max(c.b, .001)); vec3 night = mix(vec3(.052, .062, .1), vec3(.008, .012, .03), smoothstep(0., .5, el)) + c * .1 + vec3(.05, .026, .012) * exp(-el * 14.); c = mix(k, night * uNight.x, n);
    if (sharp) { vec3 g = d * 190., i = floor(g); float s = h3(i), r = length(fract(g) - .5); c += n * n * open * step(.9965, s) * smoothstep(.32, .0, r) * (.4 + 1.8 * fract(s * 911.)) * smoothstep(.02, .3, el);
      vec3 m = moon(); float a = dot(d, m); c += n * (.05 * pow(max(a, 0.), 500.) + .012 * pow(max(a, 0.), 40.));
      if (a > .9996) { vec3 e = normalize(cross(m, vec3(0, 1, 0))); vec2 k2 = vec2(dot(d, e), dot(d, cross(e, m))) / .0215; float z = sqrt(max(0., 1. - dot(k2, k2))); vec2 b = k2 / (.62 + .38 * z); float sea = smoothstep(.4, .66, .62 * vnoise(b * 1.9 + 4.3) + .28 * vnoise(b * 4.3 + 9.1) + .1 * vnoise(b * 10.)); c = mix(c, vec3(1.25, 1.18, 1.03) * mix(1., .42, sea) * (.62 + .38 * z) * (.86 + .28 * vnoise(b * 17.)) * uNight.y, n * smoothstep(.0, .22, z)); } } }
  else c *= uSkyK.rgb; return d.y < 0. ? mix(c, vec3(.05, .04, .045) * uSkyK.rgb * (1. - .7 * n), min(1., -d.y * 9.)) : c; }
`;
// The part that follows rays through the villa.
export const TRACE = `
bool tri(int i, vec3 o, vec3 d, inout float t, inout vec2 uv, bool lampsToo) {
  vec4 A = texelFetch(uTri, at(i * 3), 0), B = texelFetch(uTri, at(i * 3 + 1), 0), C = texelFetch(uTri, at(i * 3 + 2), 0); if (!lampsToo && A.w < 0.) return false;
  vec3 p = cross(d, C.xyz); float det = dot(B.xyz, p); if (abs(det) < 1e-13) return false; float k = 1. / det; vec3 s = o - A.xyz; float u = dot(s, p) * k; if (u < 0. || u > 1.) return false;
  vec3 q = cross(s, B.xyz); float v = dot(d, q) * k; if (v < 0. || u + v > 1.) return false; float x = dot(C.xyz, q) * k; if (x < 1e-4 || x >= t) return false; if (B.w < 0. && hole(int(abs(A.w)) - 1, -int(B.w) - 1, int(C.w), vec2(u, v))) return false; t = x; uv = vec2(u, v); return true; }
int walk(int nd, vec3 o, vec3 d, inout float t, inout vec2 uv, bool any, bool lampsToo) {
  vec3 iv = 1. / (d + vec3(equal(d, vec3(0.))) * 1e-9); int st[40]; int sp = 0, hit = -1;
  for (int it = 0; it < 900; it++) {
    int k = nd * 4; vec4 a = texelFetch(uNode, at(k), 0), b = texelFetch(uNode, at(k + 1), 0), c = texelFetch(uNode, at(k + 2), 0), e = texelFetch(uNode, at(k + 3), 0);
    vec3 p = (a.xyz - o) * iv, q = (b.xyz - o) * iv, mn = min(p, q), mx = max(p, q); float n0 = max(max(mn.x, mn.y), max(mn.z, 0.)), f0 = min(min(mx.x, mx.y), min(mx.z, t));
    p = (c.xyz - o) * iv; q = (e.xyz - o) * iv; mn = min(p, q); mx = max(p, q); float n1 = max(max(mn.x, mn.y), max(mn.z, 0.)), f1 = min(min(mx.x, mx.y), min(mx.z, t)); bool h0 = n0 <= f0, h1 = n1 <= f1;
    if (h0 && b.w > 0.) { int s = int(a.w); for (int j = 0; j < int(b.w); j++) if (tri(s + j, o, d, t, uv, lampsToo)) { hit = s + j; if (any) return hit; } h0 = false; }
    if (h1 && e.w > 0.) { int s = int(c.w); for (int j = 0; j < int(e.w); j++) if (tri(s + j, o, d, t, uv, lampsToo)) { hit = s + j; if (any) return hit; } h1 = false; }
    if (h0 && h1) { bool nr = n0 < n1; st[sp++] = nr ? int(c.w) : int(a.w); nd = nr ? int(a.w) : int(c.w); } else if (h0) nd = int(a.w); else if (h1) nd = int(c.w); else { if (sp == 0) break; nd = st[--sp]; }
  } return hit; }
// The villa, then its three moving parts: for those the ray moves instead.
int shoot(vec3 o, vec3 d, inout float t, inout vec2 uv, bool any, bool lampsToo) { int hit = -1;
  for (int k = 0; k < 4; k++) { int r = uRoot[k]; if (r < 0) continue; vec3 a = o, b = d; if (k > 0) { a = (uDI[k] * vec4(o, 1.)).xyz; b = mat3(uDI[k]) * d; vec3 iv = 1. / (b + vec3(equal(b, vec3(0.))) * 1e-9), p = (uBox[k * 2] - a) * iv, q = (uBox[k * 2 + 1] - a) * iv, mn = min(p, q), mx = max(p, q); if (max(max(mn.x, mn.y), max(mn.z, 0.)) > min(min(mx.x, mx.y), min(mx.z, t))) continue; }
    int h = walk(r, a, b, t, uv, any, lampsToo); if (h >= 0) { hit = h; if (any) return hit; } } return hit; }
vec3 cosine(vec3 n, float r1, float r2) { float a = 6.2831853 * r1, r = sqrt(r2); vec3 u = normalize(abs(n.y) < .9 ? cross(n, vec3(0, 1, 0)) : cross(n, vec3(1, 0, 0))), v = cross(n, u); return normalize(u * cos(a) * r + v * sin(a) * r + n * sqrt(max(0., 1. - r2))); }
`;
// What a surface is made of at the place a ray met it.
export const SURFACE = `
struct Surf { vec3 p, g, n, s, alb, em, lamp, sky; vec2 uv; float r, m, sh, sheer, wet, refl; int fl, id, k; float a; };
int groupOf(int h) { return h >= uFrom[3] && uRoot[3] >= 0 ? 3 : h >= uFrom[2] && uRoot[2] >= 0 ? 2 : h >= uFrom[1] && uRoot[1] >= 0 ? 1 : 0; }
// Where a ray meets the plane of a triangle that is known to be hit.
void meet(int h, vec3 o, vec3 d, out float t, out vec2 b) { int k = groupOf(h); vec3 a = o, e = d; if (k > 0) { a = (uDI[k] * vec4(o, 1.)).xyz; e = mat3(uDI[k]) * d; } vec3 A = texelFetch(uTri, at(h * 3), 0).xyz, B = texelFetch(uTri, at(h * 3 + 1), 0).xyz, C = texelFetch(uTri, at(h * 3 + 2), 0).xyz, p = cross(e, C); float det = dot(B, p); det = abs(det) < 1e-13 ? 1e-13 : det; vec3 s = a - A, q = cross(s, B); b = vec2(dot(s, p), dot(e, q)) / det; t = dot(C, q) / det; b = clamp(b, 0., 1.); if (b.x + b.y > 1.) b /= b.x + b.y; }
void surf(int h, vec2 b, vec3 o, vec3 d, float t, float cone, vec3 dx, vec3 dy, bool fine, out Surf s) {
  vec4 A = texelFetch(uTri, at(h * 3), 0), E = texelFetch(uTri, at(h * 3 + 1), 0), G = texelFetch(uTri, at(h * 3 + 2), 0); int ia = int(abs(A.w)) - 1, ib = int(abs(E.w)) - 1, ic = int(G.w), k = groupOf(h); vec3 e1 = E.xyz, e2 = G.xyz, w = vec3(1. - b.x - b.y, b); uvec4 a = texelFetch(uVtx, at(ia * 2), 0), c = texelFetch(uVtx, at(ib * 2), 0), e = texelFetch(uVtx, at(ic * 2), 0);
  vec3 n = unoct(a.x) * w.x + unoct(c.x) * w.y + unoct(e.x) * w.z; if (k > 0) { mat3 M = mat3(uDY[k]); e1 = M * e1; e2 = M * e2; n = M * n; } vec3 g = cross(e1, e2); float ar = max(length(g), 1e-12); vec3 ng = g; g /= ar; n = dot(n, n) < 1e-6 ? g : normalize(n); s.p = o + d * t; if (dot(g, d) > 0.) g = -g; if (dot(n, g) < 0.) n = -n; s.g = g; s.n = n; s.s = n; s.k = k; s.id = h;
  vec2 ua = uintBitsToFloat(a.yz), u1 = uintBitsToFloat(c.yz) - ua, u2 = uintBitsToFloat(e.yz) - ua, uv = ua + u1 * b.x + u2 * b.y; s.uv = uv; int m = int(a.w >> 24); vec3 tint = vec3(a.w & 255u, a.w >> 8 & 255u, a.w >> 16 & 255u) * w.x + vec3(c.w & 255u, c.w >> 8 & 255u, c.w >> 16 & 255u) * w.y + vec3(e.w & 255u, e.w >> 8 & 255u, e.w >> 16 & 255u) * w.z; tint *= .01;
  vec4 m0 = texelFetch(uMat, ivec2(0, m), 0), m1 = texelFetch(uMat, ivec2(1, m), 0), m2 = texelFetch(uMat, ivec2(2, m), 0), m3 = texelFetch(uMat, ivec2(3, m), 0), m4 = texelFetch(uMat, ivec2(4, m), 0); s.fl = int(m4.w); s.r = m0.w; s.m = m1.w; s.sh = m3.z; s.sheer = m4.z; s.wet = m3.y; s.refl = m3.x; float det = u1.x * u2.y - u2.x * u1.y, lod = 0.; vec2 gx = vec2(0), gy = vec2(0);
  if (fine) { vec3 px = d + dx, py = d + dy; float q = dot(s.p - o, g), tx = q / min(dot(px, g), -1e-4), ty = q / min(dot(py, g), -1e-4); px = clamp(o + px * tx - s.p, -2., 2.); py = clamp(o + py * ty - s.p, -2., 2.); vec3 g1 = cross(e2, ng), g2 = cross(ng, e1); g1 /= dot(e1, g1); g2 /= dot(e2, g2); gx = u1 * dot(px, g1) + u2 * dot(px, g2); gy = u1 * dot(py, g1) + u2 * dot(py, g2); } else lod = log2(max(cone * t * sqrt(abs(det) / ar) * float(textureSize(uC, 0).x), 1.));
  vec4 C = vec4(1); vec2 cu = uv; if ((s.fl & 128) != 0 && (s.fl & 1) == 0) { vec2 q = (uv - .5) * vec2(1.78, 1.) * .78; cu = q / vec2(1.78, 1.) + .5; } if (m2.x >= 0.) C = fine ? textureGrad(uC, vec3(cu, m2.x), gx, gy) : textureLod(uC, vec3(cu, m2.x), lod); s.alb = C.rgb * m0.rgb * tint; s.a = C.a; s.em = m1.rgb * tint * C.rgb + m4.x * C.rgb * m0.rgb + m4.y * C.a * vec3(1., .66, .36);
  if (m3.w > 0. && (m1.r + m1.g + m1.b) > 0.) { float nv = abs(dot(n, d)); s.em *= 1. - m3.w + m3.w * nv * nv; } if ((s.fl & 16) != 0) { s.em = C.rgb * m4.y; }
  if (m2.y >= 0. && (s.fl & 64) == 0) { vec2 q = uv * m2.w; vec3 T = fine ? textureGrad(uN, vec3(q, m2.y), gx * m2.w, gy * m2.w).rgb : textureLod(uN, vec3(q, m2.y), lod).rgb; vec2 nn = (T.rg * 2. - 1.) * m2.z; s.r *= T.b;
    if (m3.y > 0.) { float w0 = vnoise(s.p.xz * vec2(.34, .8)) * .65 + vnoise(s.p.xz * vec2(1.3, 2.7)) * .35, pud = smoothstep(.6 - .2 * m3.y, .82 - .2 * m3.y, w0) * smoothstep(46., 22., t); s.r = mix(s.r * .62, .04, pud); nn *= mix(.8, .03, pud); s.alb *= mix(.62, .38, pud); }
    if (abs(det) > 1e-12) { vec3 tu = (e1 * u2.y - e2 * u1.y) / det, tv = (e2 * u1.x - e1 * u2.x) / det; tu = normalize(tu - n * dot(n, tu)); tv = normalize(tv - n * dot(n, tv)); s.s = normalize(n * sqrt(max(.05, 1. - dot(nn, nn))) + tu * nn.x + tv * nn.y); } }
  uvec4 a2 = texelFetch(uVtx, at(ia * 2 + 1), 0), c2 = texelFetch(uVtx, at(ib * 2 + 1), 0), d2 = texelFetch(uVtx, at(ic * 2 + 1), 0);
  if (a2.w > 0u) { vec2 q = (vec2(a2.z & 65535u, a2.z >> 16) * w.x + vec2(c2.z & 65535u, c2.z >> 16) * w.y + vec2(d2.z & 65535u, d2.z >> 16) * w.z) / 65535.; float l = float(a2.w) - 1.; s.lamp = textureLod(uLM, vec3(q, l), 0.).rgb; s.sky = textureLod(uLM, vec3(q, l + 3.), 0.).rgb; } else { s.lamp = un5(a2.x) * w.x + un5(c2.x) * w.y + un5(d2.x) * w.z; s.sky = un5(a2.y) * w.x + un5(c2.y) * w.y + un5(d2.y) * w.z; }
  { float k5 = uLK[lampOf(s.p - s.g * .01)]; s.lamp *= k5; s.em *= k5; } s.sky *= uSkyK.rgb; }
`;
export const VS_FULL = `#version 300 es
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0, 1); }`;
export const RASTER_VS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D uTri; uniform mat4 uVP; uniform vec2 uJ; flat out int vT; flat out int vCut; out vec2 vB; ivec2 at(int i) { return ivec2(i & 4095, i >> 12); }
void main() { int i = gl_VertexID / 3, c = gl_VertexID - i * 3; vec3 p = texelFetch(uTri, at(i * 3), 0).xyz; vec4 e = texelFetch(uTri, at(i * 3 + 1), 0); if (c == 1) p += e.xyz; else if (c == 2) p += texelFetch(uTri, at(i * 3 + 2), 0).xyz; vT = i; vCut = e.w < 0. ? 1 : 0; vB = c == 1 ? vec2(1, 0) : c == 2 ? vec2(0, 1) : vec2(0); gl_Position = uVP * vec4(p, 1.); gl_Position.xy += uJ * gl_Position.w; }`;
export const RASTER_FS = COMMON + `
flat in int vT; flat in int vCut; in vec2 vB; layout(location=0) out uint o; void main() { if (vCut == 1 && hole(int(abs(texelFetch(uTri, at(vT * 3), 0).w)) - 1, -int(texelFetch(uTri, at(vT * 3 + 1), 0).w) - 1, int(texelFetch(uTri, at(vT * 3 + 2), 0).w), vB)) discard; o = uint(vT + 1); }`;

export const LIGHT = COMMON + TRACE + SURFACE + `
uniform usampler2D uVis; uniform sampler2D uLight, uCell; uniform int uF, uS; uniform vec3 uCMin; uniform ivec3 uCN; uniform float uCS;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3; // lamps seen, light thrown back, main direction, distance and normal
vec3 lampAt(vec3 p, vec3 n, out vec3 wi, out float dist) {
  ivec3 c = clamp(ivec3(floor((p - uCMin) / uCS)), ivec3(0), uCN - 1); int ci = c.x + uCN.x * (c.y + uCN.y * c.z); ivec2 at0 = ivec2((ci % 128) * 16, ci / 128); float W = 0., pw = 1.; dist = 0.; vec3 pick = vec3(0); wi = n; int all = int(texelFetch(uCell, at0 + ivec2(15, 0), 0).w), more = all - 24;
  for (int i = 0; i < 27; i++) { int j = i; float share = 1.; if (i > 23) { if (more < 1) break; if (more < 4) { if (i - 24 >= more) break; } else { j = 24 + min(more - 1, int((float(i - 24) + rnd()) / 3. * float(more))); share = float(more) / 3.; } } if (j >= all) break;
    int li = int(texelFetch(uCell, at0 + ivec2(j / 4, 0), 0)[j % 4]); vec4 a = texelFetch(uLight, ivec2(0, li), 0), b = texelFetch(uLight, ivec2(1, li), 0), I = texelFetch(uLight, ivec2(2, li), 0), e = texelFetch(uLight, ivec2(3, li), 0); int ty = int(a.w); vec3 q = a.xyz; float lobe = 1.;
    if (ty < 2) { float z = rnd() * 2. - 1., f = rnd() * 6.2831853, r = sqrt(1. - z * z); q += b.w * vec3(r * cos(f), z, r * sin(f)); } else if (ty == 2) q += e.xyz * rnd(); else { vec3 f = texelFetch(uLight, ivec2(4, li), 0).xyz; q += e.xyz * (rnd() * 2. - 1.) + f * (rnd() * 2. - 1.); }
    vec3 v = q - p; float d2 = dot(v, v), d = sqrt(d2); v /= d; float cs = dot(v, n); if (cs <= 0.) continue; if (ty == 1) lobe = smoothstep(e.w, I.w, dot(-v, b.xyz)); else if (ty >= 2 && dot(b.xyz, b.xyz) > .1) lobe = max(0., dot(-v, b.xyz));
    vec3 L = I.rgb * uLK[int(texelFetch(uLight, ivec2(4, li), 0).w)] * share * lobe * cs / (PI * max(d2, 9e-4 + b.w * b.w)); float w = lum(L); W += w; if (rnd() * W < w) { pick = L; pw = w; wi = v; dist = d; } }
  return W <= 0. ? vec3(0) : pick * (W / pw); }
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); int h = int(texelFetch(uVis, px, 0).r) - 1; o0 = o1 = o2 = vec4(0); o3 = vec4(-1, 0, 0, 0); if (h < 0) return; vec3 d = normalize(rayDir(gl_FragCoord.xy)); float t; vec2 b; meet(h, uE, d, t, b); float cone = 2. * length(uY) / uR.y; Surf s; surf(h, b, uE, d, t, cone, vec3(0), vec3(0), false, s);
  o3 = vec4(t, packN(s.n), 0, 0); if ((s.fl & 1024) != 0 || dot(s.em, vec3(1)) > 0. && (s.fl & 16) == 0 && s.lamp.r + s.sky.r <= 0.) return; uint hs = mixs(uint(px.x) + uint(px.y) * 8192u); float j1 = float(hs & 0xffffu) / 65536., j2 = float(hs >> 16) / 65536.; vec3 p = s.p + s.g * (.0012 + t * 1.5e-4), n = s.n, L = vec3(0), I = vec3(0), D = vec3(0);
  for (int i = 0; i < uS; i++) { int q = uF * uS + i; seed = hs ^ uint(q) * 1597334677u; vec3 wi, c; float ds; c = lampAt(p, n, wi, ds); vec3 w = cosine(n, fract(j1 + float(q & 4095) * .7548776662), fract(j2 + float(q & 4095) * .5698402910)); if (dot(w, s.g) < .01) w = normalize(w - s.g * (dot(w, s.g) - .01) * 1.02);
    for (int k = 0; k < 2; k++) { bool sh = k == 0; if (sh && dot(c, c) <= 0.) continue; float tt = sh ? ds - .012 : 1e5; vec2 u; if (sh && tt <= 0.) { L += c; D += wi * lum(c); continue; } int hh = shoot(p, sh ? wi : w, tt, u, sh, false);
      if (sh) { if (hh < 0) { L += c; D += wi * lum(c); } continue; }
      vec3 r; if (hh < 0) r = skyAt(w, false); else { Surf z; surf(hh, u, p, w, tt, .06, vec3(0), vec3(0), false, z); r = z.alb * (1. - z.m * .25) * (z.lamp + z.sky) + ((z.fl & 512) != 0 ? z.em : vec3(0)); } r = min(r, vec3(5)); I += r; D += w * lum(r); } }
  float k = 1. / float(uS); o0 = vec4(L * k, 1); o1 = vec4(I * k, 1); o2 = vec4(D * k, float(s.k)); }`;

// uK: number of stored frames; each layer is one of them, layer uC0 is the frame being painted.
const SHOWN = `
uniform sampler2DArray uL0, uL1, uL2, uL3; const int M = 17; uniform int uK, uC0; uniform vec3 uEk[M], uXk[M], uYk[M], uZk[M]; uniform float uWk[M]; uniform mat4 uMk[M * 3];
vec3 P, N; float grp, far, tol; // the place in this pixel
bool place(ivec2 px, out vec4 g) { g = texelFetch(uL3, ivec3(px, uC0), 0); if (g.x < 0.) return false; vec3 d = normalize(uZk[uC0] + uXk[uC0] * (gl_FragCoord.x / uR.x * 2. - 1.) + uYk[uC0] * (gl_FragCoord.y / uR.y * 2. - 1.)); P = uEk[uC0] + d * g.x; N = unpackN(g.y); grp = texelFetch(uL2, ivec3(px, uC0), 0).w; far = g.x; tol = .004 + g.x * .0035; return true; }
// Does frame k show the same place, and in which of its pixels?
bool shown(int k, out ivec2 c, out vec4 f) { int gi = int(grp + .5); vec3 Q = P, NN = N; if (gi > 0) { mat4 m = uMk[k * 3 + gi - 1]; Q = (m * vec4(P, 1.)).xyz; NN = mat3(m) * N; } vec3 v = Q - uEk[k]; float z = dot(v, uZk[k]); if (z < .02) return false; vec2 q = vec2(dot(v, uXk[k]) / dot(uXk[k], uXk[k]), dot(v, uYk[k]) / dot(uYk[k], uYk[k])) / z * .5 + .5; c = ivec2(floor(q * uR)); if (c.x < 0 || c.y < 0 || c.x >= int(uR.x) || c.y >= int(uR.y)) return false; vec4 e = texelFetch(uL3, ivec3(c, k), 0); if (e.x < 0.) return false;
  vec3 r = normalize(uZk[k] + uXk[k] * ((float(c.x) + .5) / uR.x * 2. - 1.) + uYk[k] * ((float(c.y) + .5) / uR.y * 2. - 1.)); vec3 pk = uEk[k] + r * e.x; if (abs(dot(pk - Q, NN)) > tol || dot(unpackN(e.y), NN) < .88 || dot(pk - Q, pk - Q) > far * far * 4e-4 + 4e-4) return false; f = texelFetch(uL2, ivec3(c, k), 0); return abs(f.w - grp) < .5; }
`;
// Places that only few of the frames show: they get more looks of their own (light() draws nothing but these).
export const FEW = COMMON + SHOWN + `
uniform usampler2D uVis; uniform float uLeast; layout(location=0) out uint o;
void main() { ivec2 px = ivec2(gl_FragCoord.xy), c; o = 0u; vec4 g, f; if (!place(px, g)) return; float W = 0.; for (int k = 0; k < uK; k++) if (uWk[k] > 0. && shown(k, c, f)) W += uWk[k]; if (W < uLeast) o = texelFetch(uVis, px, 0).r; }`;
export const GATHER = COMMON + SHOWN + `
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
void main() { ivec2 px = ivec2(gl_FragCoord.xy), c; vec4 g, f; o0 = o1 = o2 = vec4(0); bool any = place(px, g); o3 = g; if (!any) return; vec3 A = vec3(0), B = vec3(0), D = vec3(0); float W = 0., sa = 0., sb = 0.;
  for (int k = 0; k < uK; k++) { float w = uWk[k]; if (w <= 0. || !shown(k, c, f)) continue; vec3 a = texelFetch(uL0, ivec3(c, k), 0).rgb, b = texelFetch(uL1, ivec3(c, k), 0).rgb; A += a * w; B += b * w; D += f.xyz * w; float la = lum(a), lb = lum(b); sa += la * la * w; sb += lb * lb * w; W += w; }
  if (W <= 0.) return; A /= W; B /= W; D /= W; float la = lum(A), lb = lum(B); float few = 1. / max(W, .35); o0 = vec4(A, max(sa / W - la * la, 0.) * few + .02 * few * la * la); o1 = vec4(B, max(sb / W - lb * lb, 0.) * few + .02 * few * lb * lb); o2 = vec4(D, grp); }`;
// Smooths along surfaces, never across an edge; uStep widens from pass to pass.
export const CLEAN = COMMON + `
uniform sampler2D uL0, uL1, uL2, uL3; uniform int uStep; uniform vec2 uSharp; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
void main() { ivec2 px = ivec2(gl_FragCoord.xy), sz = textureSize(uL3, 0); vec4 g = texelFetch(uL3, px, 0); o3 = g; o0 = texelFetch(uL0, px, 0); o1 = texelFetch(uL1, px, 0); o2 = texelFetch(uL2, px, 0); if (g.x < 0.) return; vec3 P = normalize(rayDir(gl_FragCoord.xy)) * g.x, N = unpackN(g.y); float la = lum(o0.rgb), lb = lum(o1.rgb); vec4 A = o0, B = o1; vec3 D = o2.xyz; float wa = 1., wb = 1., wd = 1., tol = (.0025 + g.x * .0022) * (1. + .35 * float(uStep));
  // The spread of the noise itself is noisy: look at it over 3 x 3 pixels.
  float va = 0., vb = 0., wv = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { ivec2 q = clamp(px + ivec2(x, y), ivec2(0), sz - 1); if (texelFetch(uL3, q, 0).x < 0.) continue; va += texelFetch(uL0, q, 0).a; vb += texelFetch(uL1, q, 0).a; wv++; } va /= wv; vb /= wv; float ka = 1. / (uSharp.x * sqrt(va) + .012 * la + 2e-4), kb = 1. / (uSharp.y * sqrt(vb) + .02 * lb + 2e-4);
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { if (x == 0 && y == 0) continue; ivec2 q = px + ivec2(x, y) * uStep; if (q.x < 0 || q.y < 0 || q.x >= sz.x || q.y >= sz.y) continue; vec4 e = texelFetch(uL3, q, 0); if (e.x < 0.) continue; vec3 v = normalize(rayDir(vec2(q) + .5)) * e.x - P; float w = exp(-float(x * x + y * y) * .3 - abs(dot(v, N)) / tol) * pow(max(dot(unpackN(e.y), N), 0.), 48.); if (w < 1e-3) continue; vec4 dd = texelFetch(uL2, q, 0); if (abs(dd.w - o2.w) > .5) continue; vec4 a = texelFetch(uL0, q, 0), b = texelFetch(uL1, q, 0);
    float w0 = w * exp(-abs(lum(a.rgb) - la) * ka), w1 = w * exp(-abs(lum(b.rgb) - lb) * kb); A += vec4(a.rgb * w0, a.a * w0 * w0); wa += w0; B += vec4(b.rgb * w1, b.a * w1 * w1); wb += w1; D += dd.xyz * w; wd += w; }
  o0 = vec4(A.rgb / wa, A.a / (wa * wa)); o1 = vec4(B.rgb / wb, B.a / (wb * wb)); o2 = vec4(D / wd, o2.w); }`;

export const RESOLVE = COMMON + TRACE + SURFACE + `
uniform usampler2D uVis, uGVis; uniform sampler2D uL0, uL1, uL2, uL3; uniform vec2 uJP, uLR; uniform int uF; uniform vec4 uFog, uOpt; // fog colour and density; reflection rays on, brightness of lamps in reflections, clamp
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; // light and colour, reflections, surface for the clean-up
// The clean light at a place, taken from the light picture where it shows the same surface.
bool lit(vec3 p, vec3 n, out vec3 E, out vec3 D) { E = D = vec3(0); vec3 v = p - uE; float z = dot(v, uZ), t = length(v); if (z < .02) return false; vec2 q = (vec2(dot(v, uX) / dot(uX, uX), dot(v, uY) / dot(uY, uY)) / z * .5 + .5) * uLR; if (q.x < 0. || q.y < 0. || q.x > uLR.x || q.y > uLR.y) return false; q -= .5; ivec2 c = ivec2(floor(q)); vec2 f = q - vec2(c); float W = 0., tol = .003 + t * .003;
  for (int i = 0; i < 4; i++) { ivec2 o = ivec2(i & 1, i >> 1), k = clamp(c + o, ivec2(0), ivec2(uLR) - 1); vec4 g = texelFetch(uL3, k, 0); if (g.x < 0.) continue; vec2 m = (vec2(k) + .5) / uLR * 2. - 1.; vec3 u = normalize(uZ + uX * m.x + uY * m.y) * g.x - v; float w = (o.x == 1 ? f.x : 1. - f.x) * (o.y == 1 ? f.y : 1. - f.y) + .02; w *= exp(-abs(dot(u, n)) / tol) * pow(max(dot(unpackN(g.y), n), 0.), 12.); if (w < 1e-4) continue; E += (texelFetch(uL0, k, 0).rgb + texelFetch(uL1, k, 0).rgb) * w; D += texelFetch(uL2, k, 0).xyz * w; W += w; }
  if (W < .012) return false; E /= W; D /= W; return true; }
vec3 ggx(vec3 V, vec3 N, float a, float r1, float r2) { vec3 u = normalize(abs(N.y) < .9 ? cross(N, vec3(0, 1, 0)) : cross(N, vec3(1, 0, 0))), v = cross(N, u); vec3 w = vec3(dot(V, u), dot(V, v), dot(V, N)), h = normalize(vec3(a * w.xy, max(w.z, .001))); float l = dot(h.xy, h.xy); vec3 T1 = l > 0. ? vec3(-h.y, h.x, 0) / sqrt(l) : vec3(1, 0, 0), T2 = cross(h, T1); float r = sqrt(r1), f = 6.2831853 * r2, t1 = r * cos(f), t2 = r * sin(f), s = .5 * (1. + h.z); t2 = (1. - s) * sqrt(1. - t1 * t1) + s * t2; vec3 n = t1 * T1 + t2 * T2 + sqrt(max(0., 1. - t1 * t1 - t2 * t2)) * h; n = normalize(vec3(a * n.xy, max(0., n.z))); return u * n.x + v * n.y + N * n.z; }
vec2 off; vec2 even(int i) { return fract(off + float(i) * vec2(.7548776662, .5698402910)) * vec2(.93, 1.); } // rays of one pixel, spread evenly; the far ends of the lobe are left out, they only sparkle
vec2 envAB(float r, float nv) { vec4 q = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); return vec2(-1.04, 1.04) * (min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y) + q.zw; }
vec3 fogged(vec3 c, float t) { return mix(uFog.rgb, c, exp(-t * uFog.w)); }
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); vec2 q = gl_FragCoord.xy - uJP; vec3 rd = rayDir(q), d = normalize(rd); float rl = 1. / length(rd), cone = 2. * length(uY) / uR.y * rl; vec3 dx = uX * 2. / uR.x * rl, dy = uY * 2. / uR.y * rl; dx -= d * dot(d, dx); dy -= d * dot(d, dy); int h = int(texelFetch(uVis, px, 0).r) - 1, hg = int(texelFetch(uGVis, px, 0).r) - 1; seed = mixs(uint(px.x) + uint(px.y) * 8192u) ^ uint(uF) * 1597334677u; rnd(); { uint o = mixs(uint(px.x) + uint(px.y) * 8192u + uint(uF >> 6) * 2654435769u); off = vec2(float(o & 0xffffu), float(o >> 16)) / 65536.; } int look = uF & 63;
  float t = 1e5, tg = 1e6; vec2 b, bg; if (h >= 0) meet(h, uE, d, t, b); if (hg >= 0) { meet(hg, uE, d, tg, bg); if (tg > t) hg = -1; }
  vec3 A = vec3(0), S = vec3(0); o2 = vec4(d, 0); vec3 ro[2], rw[2]; vec3 rt[2]; float rr[2]; rt[0] = rt[1] = vec3(0); rr[0] = rr[1] = 0.; ro[0] = ro[1] = rw[0] = rw[1] = vec3(0); float more = 1., cF = 0.; bool cry = false; vec3 mN = vec3(0, 1, 0), mV = -d, mG = mN;
  if (h < 0) A = skyAt(d, true); else {
    Surf s; surf(h, b, uE, d, t, cone, dx * .8, dy * .8, true, s); vec3 E, D; bool fol = (s.fl & 4) != 0, got = lit(s.p, s.n, E, D); vec3 V = -d, Eb = s.lamp + s.sky; if (fol) { E = got ? mix(Eb, E, .5) : Eb; } else if (!got) { E = Eb; D = vec3(0); } float le = lum(E), dl = 0.; vec3 dn = s.n; { float l = lum(max(D, vec3(0))); dl = length(D); if (dl > 1e-6) { dn = D / dl; dl = min(1., dl / max(le, 1e-5)); } }
    // Fine relief catches the light that comes from the main direction, the rest comes from all around.
    float k = got && !fol ? (1. - dl) + dl * clamp(max(dot(s.s, dn), 0.) / max(dot(s.n, dn), .12), 0., 3.) : 1.; k *= mix(1., clamp(.5 + .5 * dot(s.s, s.n), 0., 1.), .5); vec3 c = s.alb * (1. - s.m) * E * k; float nv = clamp(dot(s.s, V), .02, 1.);
    if (fol) { c = s.alb * E * (clamp(dot(s.n, dn) * .5 + .75, .4, 1.3) + vec3(.2, .22, .08)); c += E * .03 * (1. - s.r) * pow(1. - abs(dot(s.n, V)), 3.); }
    c += s.alb * E * s.sh * pow(1. - nv, 2.6) * 1.3; c += s.em; A = fogged(c, t);
    if ((s.fl & 64) != 0) { vec2 wp = s.p.xz; vec2 n = (textureLod(uN, vec3(wp * .33, texelFetch(uMat, ivec2(2, int(texelFetch(uVtx, at((int(abs(texelFetch(uTri, at(h * 3), 0).w)) - 1) * 2), 0).w >> 24)), 0).y), 0.).rg + textureLod(uN, vec3(wp.yx * .71, texelFetch(uMat, ivec2(2, int(texelFetch(uVtx, at((int(abs(texelFetch(uTri, at(h * 3), 0).w)) - 1) * 2), 0).w >> 24)), 0).y), 0.).rg - 1.) * .1 / (1. + t * .05); s.s = normalize(vec3(n.x, 1., n.y)); s.r = .02; A = fogged(vec3(.01, .035, .04) * (E * 2. + .02), t); nv = max(dot(s.s, V), .02); }
    if ((s.fl & 1024) != 0) { cry = true; vec3 lit0 = min(Eb, vec3(3.)); A = fogged(lit0 * (.03 + .2 * pow(1. - abs(dot(s.n, V)), 2.)), t); cF = min(1., .06 + .94 * pow(1. - abs(dot(s.n, V)), 5.)); mN = s.n; ro[0] = s.p; rr[0] = .01; rt[0] = vec3(exp(-t * uFog.w)); more = 4.; s.r = .02; fol = true; }
    vec3 F0 = mix(vec3(.04), s.alb, s.m); float r = clamp(s.r, .015, 1.); vec2 ab = envAB(r, nv); vec3 fr = F0 * ab.x + ab.y; bool em = s.lamp.r + s.sky.r <= 0. && dot(s.em, vec3(1)) > 0.;
    if (!em && !fol) { float rough = smoothstep(.42, .62, r) * (1. - s.m); vec3 wide = E * fr * rough; S += wide * exp(-t * uFog.w); if (rough < 1. && uOpt.x > 0.) { if (r > .03 && (s.m > .5 || r < .5)) { more = s.m > .5 ? 4. : s.wet > 0. ? 3. : 2.; mN = s.s; mG = s.g; } vec2 e2 = even(look * int(more)); vec3 H = ggx(V, s.s, r * r, e2.x, e2.y), R = reflect(-V, H); if (dot(R, s.g) < .004) R = normalize(R + s.g * (.02 - dot(R, s.g))); ro[0] = s.p + s.g * (.0015 + t * 2e-4); rw[0] = R; rt[0] = fr * (1. - rough) * exp(-t * uFog.w); rr[0] = r; } }
    o2 = vec4(s.s, r); if (s.sheer > 0.) { } }
  // Glass in front: it mirrors a little and lets the rest through, as if seen through a polarizer: a lit ceiling in the glass wall of the living room looks like smoke. (The balcony's railing, z 4.5, mirrors lamps only faintly: the ones on the gate posts would float in it like white boxes.)
  float pass = 1.; vec3 stain = vec3(1);
  if (hg >= 0) { Surf s; surf(hg, bg, uE, d, tg, cone, dx, dy, true, s); vec3 n = s.n; if (s.sheer > 0.) { float nv = abs(dot(n, d)), a = clamp(s.sheer * (.72 + 1.1 * pow(1. - nv, 1.5)), 0., .95); vec3 E, D; vec3 Eb = s.lamp + s.sky; A = mix(A, s.alb * Eb * 1.25, a); S *= 1. - a; rt[0] *= 1. - a; }
    else { if ((s.fl & 256) != 0) { float a = s.p.x * 114.24; n = normalize(n + vec3(cos(a) * .5, 0, 0)); } float nv = max(abs(dot(n, d)), .02), F = min(1., (.04 + .96 * pow(1. - nv, 5.)) * 1.85) * .6; if (abs(s.p.x) < 7.7 && s.p.z < 1.7 && s.p.z > -9.7) F = min(F * .4, .035) * (abs(s.p.x - 6.27) < .05 ? .12 : 1.); rw[1] = reflect(d, n); if (dot(rw[1], s.g) < 0.) rw[1] = normalize(rw[1] - 2. * s.g * dot(rw[1], s.g)); ro[1] = s.p + s.g * .003; rt[1] = vec3(F) * exp(-tg * uFog.w); rr[1] = .02; pass = 1. - F; stain = (s.fl & 256) != 0 ? vec3(.86, .8, .7) : vec3(.95, .975, .965); A *= pass * stain; S *= pass * stain; rt[0] *= pass * stain; } }
  for (int j = 0; j < 5; j++) { int i = j == 0 ? 0 : j == 1 ? 1 : 0; if (j > 1 && float(j) > more) break; if (dot(rt[i], vec3(1)) < 1e-4 || uOpt.x <= 0.) continue; if (j > 1 && !cry) { vec2 e2 = even(look * int(more) + j - 1); vec3 H = ggx(mV, mN, rr[0] * rr[0], e2.x, e2.y), R = reflect(-mV, H); if (dot(R, mG) < .004) R = normalize(R + mG * (.02 - dot(R, mG))); rw[0] = R; } bool in0 = false; float bend = 1.52; vec3 fire = vec3(1), O = ro[i]; if (cry && i == 0) { int ch = (uF * 4 + max(j - 1, 0)) % 3; bend = 1.51 + .02 * float(ch); fire = ch == 0 ? vec3(1.8, .6, .6) : ch == 1 ? vec3(.6, 1.8, .6) : vec3(.6, .6, 1.8); float pm = clamp(cF * 2., .25, .8); if (rnd() < pm) { rw[0] = reflect(d, mN); O += mN * 4e-4; fire *= cF / pm; } else { rw[0] = refract(d, mN, 1. / bend); O -= mN * 4e-4; in0 = true; fire *= (1. - cF) / (1. - pm); } } float w = i == 0 ? 1. / more : 1., pk = clamp(lum(rt[i]) * 14., .12, 1.); if (pk < 1.) { if (rnd() > pk) continue; w /= pk; } float tt = 1e5; vec2 u; vec3 W = rw[i], c; Surf z; int hh = -1; for (int g = 0; g < 5; g++) { tt = 1e5; hh = shoot(O, W, tt, u, false, true); if (hh < 0) break; surf(hh, u, O, W, tt, cone * (1. + (t + 1.) / max(tt, .2)) + rr[i] * rr[i] * .8, vec3(0), vec3(0), false, z); if ((z.fl & 1024) == 0 || g == 4 || rr[i] > .055) break; vec3 T = refract(W, z.n, in0 ? bend : 1. / bend); if (dot(T, T) < 1e-6) { T = reflect(W, z.n); O = z.p + z.n * 4e-4; } else { in0 = !in0; O = z.p - z.n * 4e-4; } W = T; }
    if (hh < 0) c = skyAt(W, rr[i] < .2); else if ((z.fl & 1024) != 0) c = rr[i] > .055 ? vec3(.5, .42, .33) : vec3(.07, .06, .05) + min(z.lamp + z.sky, vec3(3.)) * .3; else { vec3 E, D; if ((z.fl & 4) != 0 || !lit(z.p, z.n, E, D)) E = z.lamp + z.sky; c = z.alb * (1. - z.m * .3) * E + E * .03 + z.em * uOpt.y * (i == 1 && abs(ro[1].z - 4.5) < .05 ? .08 : 1.); c = fogged(c, tt); }
    c *= rt[i] * w * fire; float l = lum(c), lim = (cry && i == 0 ? 2.6 : 1.) * mix(uOpt.z, uOpt.z * .06, smoothstep(.06, .4, rr[i])) * lum(rt[i]) * w * more + .05; if (l > lim) c *= lim / l; S += c; }
  o0 = vec4(A, 1); o1 = vec4(S, lum(S) * lum(S)); }`;

// Reflections of rough things need a gentle clean-up of their own; a single bright point among dark ones is noise.
export const SPEC = COMMON + `
uniform sampler2D uA, uB, uD; uniform float uN1; uniform int uStep; layout(location=0) out vec4 o;
void main() { ivec2 px = ivec2(gl_FragCoord.xy), sz = textureSize(uB, 0); vec4 c = texelFetch(uB, px, 0), g = texelFetch(uD, px, 0) / uN1; if (uStep == 1) c /= uN1; float r = g.w, l = lum(c.rgb), va = 0., top = 0.; o = c; if (r < .028) return; vec3 N = normalize(g.xyz + 1e-6);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec4 e = texelFetch(uB, clamp(px + ivec2(x, y), ivec2(0), sz - 1), 0); if (uStep == 1) e /= uN1; float m = lum(e.rgb); if (x != 0 || y != 0) top = max(top, m); va += max(e.a - (uStep == 1 ? m * m : 0.), 0.) / 9.; } if (uStep == 1) { va /= uN1; if (l > top * 1.15 + 1e-4) { c.rgb *= (top * 1.15 + 1e-4) / l; l = lum(c.rgb); } } float ks = 1. / (sqrt(va) * 2.8 * smoothstep(.02, .07, r) + .01 * l + 1e-4), W = 1.; vec4 A = vec4(c.rgb, uStep == 1 ? va : c.a);
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { if (x == 0 && y == 0) continue; ivec2 q = px + ivec2(x, y) * uStep; if (q.x < 0 || q.y < 0 || q.x >= sz.x || q.y >= sz.y) continue; vec4 e = texelFetch(uB, q, 0), f = texelFetch(uD, q, 0) / uN1; if (uStep == 1) e /= uN1; float w = exp(-float(x * x + y * y) * .35 - abs(f.w - r) * 14.) * pow(max(dot(normalize(f.xyz + 1e-6), N), 0.), 96.) * exp(-abs(lum(e.rgb) - l) * ks); A.rgb += e.rgb * w; A.a += (uStep == 1 ? va : e.a) * w * w; W += w; }
  o = vec4(A.rgb / W, A.a / (W * W)); }`;
// Light in the air: a thin evening haze. Each look goes to some place on the line of sight and asks which lamp shines there.
export const AIR = COMMON + TRACE + SURFACE + `
uniform sampler2D uL3, uLight, uCell; uniform int uS; uniform vec3 uCMin; uniform ivec3 uCN; uniform float uCS; uniform vec4 uAir; // density outside, density inside, how far, how much light goes straight on
layout(location=0) out vec4 o;
bool inside(vec3 p) { return abs(p.x) < 8. && p.z < 1.97 && p.z > -10. && p.y < 7.2; }
vec3 airAt(vec3 p, vec3 d, out vec3 wi, out float dist) {
  ivec3 c = clamp(ivec3(floor((p - uCMin) / uCS)), ivec3(0), uCN - 1); int ci = c.x + uCN.x * (c.y + uCN.y * c.z); ivec2 at0 = ivec2((ci % 128) * 16, ci / 128); float W = 0., pw = 1., g = uAir.w; dist = 0.; vec3 pick = vec3(0); wi = d; int all = int(texelFetch(uCell, at0 + ivec2(15, 0), 0).w);
  for (int j = 0; j < 24; j++) { if (j >= all) break; int li = int(texelFetch(uCell, at0 + ivec2(j / 4, 0), 0)[j % 4]); vec4 a = texelFetch(uLight, ivec2(0, li), 0), b = texelFetch(uLight, ivec2(1, li), 0), I = texelFetch(uLight, ivec2(2, li), 0), e = texelFetch(uLight, ivec2(3, li), 0); int ty = int(a.w); vec3 q = a.xyz; float lobe = 1.;
    if (ty == 2) q += e.xyz * rnd(); else if (ty == 3) { vec3 f = texelFetch(uLight, ivec2(4, li), 0).xyz; q += e.xyz * (rnd() * 2. - 1.) + f * (rnd() * 2. - 1.); }
    vec3 v = q - p; float d2 = dot(v, v), r = sqrt(d2); v /= r; if (ty == 1) lobe = smoothstep(e.w, I.w, dot(-v, b.xyz)); else if (ty >= 2 && dot(b.xyz, b.xyz) > .1) lobe = max(0., dot(-v, b.xyz)); if (lobe <= 0.) continue;
    float ph = (1. - g * g) / (12.566 * pow(max(1. + g * g - 2. * g * dot(v, d), 1e-3), 1.5)); vec3 L = I.rgb * uLK[int(texelFetch(uLight, ivec2(4, li), 0).w)] * lobe * ph / max(d2, .02); float w = lum(L); W += w; if (rnd() * W < w) { pick = L; pw = w; wi = v; dist = r; } }
  return W <= 0. ? vec3(0) : pick * (W / pw); }
void main() { ivec2 px = ivec2(gl_FragCoord.xy); vec3 d = normalize(rayDir(gl_FragCoord.xy)); float t = texelFetch(uL3, ivec2(gl_FragCoord.xy / uR * vec2(textureSize(uL3, 0))), 0).x, z = t < 0. ? uAir.z : min(t, uAir.z); uint hs = mixs(uint(px.x) + uint(px.y) * 8192u); float j0 = float(hs & 0xffffu) / 65536.; vec3 A = vec3(0);
  for (int i = 0; i < uS; i++) { seed = hs ^ uint(i + 1) * 1597334677u; float u = fract(j0 + (float(i) + rnd() * .5) / float(uS)), s = u * z; vec3 p = uE + d * s, wi, c; float ds, k = inside(p) ? uAir.y : uAir.x; c = airAt(p, d, wi, ds) * k * z * exp(-s * k); c = min(c, vec3(3.)); if (lum(c) < 1e-6) continue; float tt = ds - .02; vec2 b; if (tt <= 0. || shoot(p, wi, tt, b, true, false) < 0) A += c; }
  o = vec4(A / float(uS), t < 0. ? 400. : t); }`;
export const MIST = `#version 300 es
precision highp float; uniform sampler2D uT; uniform int uStep; layout(location=0) out vec4 o;
void main() { ivec2 p = ivec2(gl_FragCoord.xy), z = textureSize(uT, 0) - 1; vec4 c = texelFetch(uT, p, 0), A = vec4(0); float W = 0.; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec4 e = texelFetch(uT, clamp(p + ivec2(x, y) * uStep, ivec2(0), z), 0); float w = exp(-float(x * x + y * y) * .3 - abs(e.a - c.a) / (.05 * c.a + .05)); A += e * w; W += w; } o = vec4(A.rgb / W, c.a); }`;
// Lays the haze over the picture; at edges only haze that belongs to the same distance counts.
export const HAZE = `#version 300 es
precision highp float; uniform sampler2D uT, uL3; uniform vec2 uR; layout(location=0) out vec4 o;
void main() { vec2 uv = gl_FragCoord.xy / uR, s = vec2(textureSize(uT, 0)), q = uv * s - .5, f = fract(q); ivec2 b = ivec2(floor(q)); float t = texelFetch(uL3, ivec2(uv * vec2(textureSize(uL3, 0))), 0).x; if (t < 0.) t = 400.; vec3 A = vec3(0); float W = 0.; for (int i = 0; i < 4; i++) { ivec2 k = ivec2(i & 1, i >> 1); vec4 e = texelFetch(uT, clamp(b + k, ivec2(0), ivec2(s) - 1), 0); float w = (k.x == 1 ? f.x : 1. - f.x) * (k.y == 1 ? f.y : 1. - f.y) * exp(-abs(e.a - t) / (.08 * t + .1)) + 1e-4; A += e.rgb * w; W += w; } o = vec4(A / W, 0); }`;
// The lens: what is nearer or farther than the focus gets soft, bright points become discs.
const FOCUS = `uniform sampler2D uL3; uniform vec3 uX, uY, uZ; uniform vec2 uR; uniform vec4 uD; // nearness in focus, points of blur for each unit of nearness, most points
float nearAt(vec2 uv) { float t = texelFetch(uL3, ivec2(clamp(uv, 0., .9999) * vec2(textureSize(uL3, 0))), 0).x; if (t < 0.) return 0.; vec2 s = uv * 2. - 1.; return 1. / (t * dot(normalize(uZ + uX * s.x + uY * s.y), uZ)); }
float soft(float n) { return clamp(abs(n - uD.x) * uD.y - .35, 0., uD.z); }`;
export const LENS = `#version 300 es
precision highp float; uniform sampler2D uT; layout(location=0) out vec4 o; ` + FOCUS + `
void main() { vec2 p = gl_FragCoord.xy; float n0 = nearAt(p / uR), c0 = soft(n0), W = 1., r = .6, a = fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853; vec3 A = texelFetch(uT, ivec2(p), 0).rgb; for (int i = 0; i < 260; i++) { if (r > uD.z) break; a += 2.39996323; vec2 q = p + r * vec2(cos(a), sin(a)); float n = nearAt(q / uR), s = soft(n); if (n < n0) s = min(s, c0 * 1.6); vec3 e = texelFetch(uT, ivec2(clamp(q, vec2(0), uR - 1.)), 0).rgb; A += mix(A / W, e, smoothstep(r - .6, r + .6, s)); W += 1.; r += .62 / r; } o = vec4(A / W, 1); }`;
export const DOWN = `#version 300 es
precision highp float; uniform sampler2D uT; uniform vec2 uP; uniform float uFirst; layout(location=0) out vec4 o; vec3 s(vec2 d) { return min(textureLod(uT, (gl_FragCoord.xy * 2. + d) * uP, 0.).rgb, vec3(60)); }
void main() { vec3 a = s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1)), b = s(vec2(-2, 0)) + s(vec2(2, 0)) + s(vec2(0, 2)) + s(vec2(0, -2)), c = s(vec2(-2, -2)) + s(vec2(2, -2)) + s(vec2(-2, 2)) + s(vec2(2, 2)), e = s(vec2(0)); o = vec4(a * .125 + b * .0625 + c * .03125 + e * .125, 1); }`;
export const UP = `#version 300 es
precision highp float; uniform sampler2D uT, uB; uniform vec2 uP; uniform float uW; layout(location=0) out vec4 o; vec3 s(vec2 d) { return textureLod(uT, (gl_FragCoord.xy * .5 + d) * uP, 0.).rgb; }
void main() { vec3 c = (s(vec2(0)) * 4. + (s(vec2(1, 0)) + s(vec2(-1, 0)) + s(vec2(0, 1)) + s(vec2(0, -1))) * 2. + s(vec2(1, 1)) + s(vec2(-1, 1)) + s(vec2(1, -1)) + s(vec2(-1, -1))) / 16.; o = vec4(mix(texelFetch(uB, ivec2(gl_FragCoord.xy), 0).rgb, c, uW), 1); }`;
// Reflections are laid over the picture here, so that both can be cleaned on their own.
export const JOIN = `#version 300 es
precision highp float; uniform sampler2D uA, uB; layout(location=0) out vec4 o; void main() { ivec2 p = ivec2(gl_FragCoord.xy); vec4 a = texelFetch(uA, p, 0); o = vec4(max(a.rgb / a.a + texelFetch(uB, p, 0).rgb, 0.), 1); }`;
// The film stock: exposure, glow, white balance, the soft shoulder of film, a little vignette.
export const FILM = `#version 300 es
precision highp float; uniform sampler2D uT, uB; uniform vec4 uG, uW, uLook; uniform vec2 uR; uniform float uSeed, uFlip; layout(location=0) out vec4 o; // exposure, bloom, vignette, -; white balance; contrast, saturation, toe, warmth of the lights
float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
vec3 curve(vec3 x) { vec3 a = x * x, b = a * a; return 15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + .4298 * a + .1191 * x - .00232; }
vec3 agx(vec3 v) { const mat3 m = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104); v = max(m * v, 1e-10); v = clamp((log2(v) + 12.47393) / 16.5, 0., 1.); return curve(v); }
vec3 unagx(vec3 v) { const mat3 m = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116); return m * v; }
vec3 aces(vec3 c) { const mat3 a = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777), b = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602); c = a * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return pow(clamp(b * c, 0., 1.), vec3(1. / 2.2)); }
float h(vec2 p) { p = fract(p * vec2(443.897, 441.423) + uSeed * .137); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
void main() { vec2 f = gl_FragCoord.xy; if (uFlip > .5) f.y = uR.y - f.y; vec3 c = texelFetch(uT, ivec2(f), 0).rgb; vec3 g = textureLod(uB, f / uR, 0.).rgb; c = mix(c, g, uG.y); vec2 q = f / uR - .5; q.x *= mix(1., uR.x / uR.y, .5); c *= 1. - uG.z * smoothstep(.25, 1.15, length(q)); c *= uG.x * uW.rgb; vec3 v = agx(c); float l = lum(v); v = max(vec3(0), l + (v - l) * uLook.y); v = pow(v, vec3(uLook.x)); v = max(unagx(v), 0.); v = clamp(v, 0., 1.); if (uLook.z > 0.) { vec3 w = aces(c * .62); float m = lum(w); w = clamp(m + (w - m) * uLook.y, 0., 1.); w = pow(w, vec3(uLook.x * .84)); v = mix(v, w, uLook.z); } v = mix(v, v * v * (3. - 2. * v), uLook.w); o = vec4(v + (h(f) + h(f + 71.7) - 1.) / 255., 1); }`;
export const DEPTH = `#version 300 es
precision highp float; precision highp int; uniform float uNear, uTop; layout(location=0) out vec4 o; ` + FOCUS + ` // strip: the two halves of the half-size depth picture side by side
void main() { vec2 h = floor(uR * .5), f = vec2(gl_FragCoord.x, gl_FragCoord.y - uTop); vec2 q = f.x < h.x ? f : vec2(f.x - h.x, f.y + h.y * .5); vec2 uv = q / h; uv.y = 1. - uv.y; float n = nearAt(uv); // the soft rim of a near thing moves with it
  for (int i = 0; i < 24; i++) { float r = i < 12 ? 3. : 7., a = float(i) * .5235988; vec2 k = uv + r * vec2(cos(a), sin(a)) / uR; float m = nearAt(k); if (m > n && m > uD.x && soft(m) > r) n = m; }
  o = vec4(vec3(clamp(uNear * n, 0., 1.)), 1); }`;
