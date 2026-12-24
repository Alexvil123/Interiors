/* Galaxy Interiors: renderer of the 3D villa tour. WebGL 2, no libraries.
   The villa, its textures and all of its light were computed ahead of time by
   scripts/villa-studio; this file only loads the result and films it.

   Everything of one kind is drawn together: all colour textures live in one texture
   array, all surface textures in another, and each vertex knows the number of its
   material. Light comes in two layers, lamps and evening sky, so the house can
   switch its lights on and the evening can turn to night. */
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp samplerCube; precision highp sampler2DArray;
layout(std140) uniform Frame { mat4 VP; mat4 DY[4]; vec4 eye, sky, on, res, fog, mis; };
layout(std140) uniform Draw { vec4 bo, bs, uvt, ex, pa, pb, b0, b1; };
layout(std140) uniform Mats { vec4 mt[576]; };
// The lights come on as a wave that rolls from the street to the back of the house.
// Seen from the street, the rooms glow a little stronger, the way evening photographs show them.
float lampK(vec3 p) { return smoothstep(0., 1., (on.x - (9.6 - p.z) * .8 - abs(p.x) * .22) * on.y) * (1. + ex.z * mis.z); }
float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
vec3 dec(vec3 c) { return c * c * c * 8.; }
// Bright lamps are kept squeezed until the film step, so their edges stay smooth when samples are averaged.
vec3 sq(vec3 c) { return c / (1. + mis.y * max(c.r, max(c.g, c.b))); }
vec3 un(vec3 c) { return c / max(.04, 1. - mis.y * max(c.r, max(c.g, c.b))); }
`;
const VS = COMMON + `
layout(location=0) in vec4 aP; layout(location=1) in vec4 aN; layout(location=2) in vec2 aU; layout(location=3) in vec4 aC;
#ifdef LM
layout(location=4) in vec2 aU2; centroid out vec2 vU2;
#endif
#if defined(VX) || defined(INST)
layout(location=5) in vec4 aL; layout(location=6) in vec4 aS; layout(location=7) in vec4 aD; centroid out vec3 vL, vS, vD;
#endif
#ifdef INST
layout(location=8) in vec4 iA; layout(location=9) in vec4 iR; uniform float uS;
vec3 rot(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
#endif
out vec3 vW, vC; centroid out vec3 vN; out vec2 vU; out float vI; invariant gl_Position;
void main() {
#ifdef INST
  vI = ex.x; vec3 c = iA.xyz * bs.xyz + bo.xyz, p = aP.xyz; vec4 q = normalize(iR); float ph = dot(c, vec3(1.7, .9, 1.3));
  if (ex.y > 1.5) p.y += sin(eye.w * .8 + ph) * .035 * p.x * p.x; else if (ex.y > .5) p.xz += vec2(sin(eye.w * 1.7 + ph), cos(eye.w * 1.3 + ph * 1.7)) * .05 * p.y;
  p = rot(q, p * iA.w * bs.w * uS) + c; vec3 n = rot(q, aN.xyz);
#else
  vI = floor(aN.w * 127. + .5); vec3 p = aP.xyz * bs.xyz + bo.xyz, n = aN.xyz; int dy = int(bo.w); if (dy > 0) { p = (DY[dy] * vec4(p, 1.)).xyz; n = mat3(DY[dy]) * n; }
#endif
#ifdef SHEER
  p.z += sin(eye.w * .9 + p.x * 2.6) * .022 * (1. - fract((p.y - .3) / 3.6)) * sin(eye.w * .31 + 1.);
#endif
  vW = p; vN = n; vC = aC.rgb * 2.55; vU = aU * uvt.zw + uvt.xy;
#ifdef LM
  vU2 = aU2;
#endif
#if defined(VX) || defined(INST)
  vL = dec(aL.rgb); vS = dec(aS.rgb); vD = aD.xyz;
#endif
  gl_Position = VP * vec4(p, 1.);
}`;
const ENV = `
uniform samplerCube tE, tF;
vec3 cube(samplerCube t, vec3 d, float l) { return dec(textureLod(t, d, l).rgb); }
float boxK(vec3 p, vec3 r) { vec3 i = 1. / r, k = max((b1.xyz - p) * i, (b0.xyz - p) * i); return max(min(min(k.x, k.y), k.z), 0.); }
vec3 env(vec3 p, vec3 r, float rough) {
  float l = sqrt(rough) * 4.4 - .4; vec3 d = p + r * boxK(p, r); float w = pb.w > .5 ? smoothstep(-4.9, -3.3, p.z) : 1.;
  vec3 a = vec3(0); if (w > 0.) a = w * cube(tE, d - pa.xyz, l); if (w < 1.) a += (1. - w) * cube(tF, d - pb.xyz, l); return a * mis.x * mix(.12, 1., lampK(p));
}`;
// Walls, floors, furniture: baked light, normal maps, reflections.
const FS = COMMON + `
in vec3 vW, vC; centroid in vec3 vN; in vec2 vU; in float vI;
#ifdef LM
centroid in vec2 vU2; uniform sampler2D tL, tS, tD;
#else
centroid in vec3 vL, vS, vD;
#endif
uniform sampler2DArray tC, tN; uniform sampler2D tR;` + ENV + `
layout(location=0) out vec4 o;
vec3 bump(vec3 N, vec3 P, vec2 uv, vec2 n) {
  vec3 p1 = dFdx(P), p2 = dFdy(P); vec2 u1 = dFdx(uv), u2 = dFdy(uv); vec3 a = cross(p2, N), b = cross(N, p1), T = a * u1.x + b * u2.x, B = a * u1.y + b * u2.y;
  float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); return normalize(N * sqrt(max(.05, 1. - dot(n, n))) + (T * n.x + B * n.y) * k);
}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
void main() { int vM = int(vI + .5) * 6;
  vec4 tint = mt[vM], m0 = mt[vM + 1], m1 = mt[vM + 2], m2 = mt[vM + 3], m3 = mt[vM + 5]; vec2 cu = vU;
#ifdef FX
  if (m3.y > .5) { vec2 q = (vU - .5) * vec2(1.78, 1.); float a = sin(eye.w * .012) * .5; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q * (.74 + .05 * cos(eye.w * .05)); cu = q / vec2(1.78, 1.) + .5; } // the galaxy on the TV turns slowly
#endif
  vec4 C = texture(tC, vec3(cu, max(tint.w, 0.)), mis.w); if (tint.w < 0.) C = vec4(1); vec3 alb = C.rgb * tint.rgb * vC, N0 = normalize(vN); if (!gl_FrontFacing) N0 = -N0;
#ifdef LM
  vec3 L = dec(texture(tL, vU2).rgb), S = dec(texture(tS, vU2).rgb);
#else
  vec3 L = vL, S = vS;
#endif
  float k = lampK(vW); L *= k; S *= sky.rgb;
#ifdef LITE
  vec3 c = alb * (1. - m0.y * .6) * (L + S) + (m2.x * C.rgb * tint.rgb + m2.y * C.a * vec3(1., .66, .36)) * k; float dist = length(eye.xyz - vW);
  o = vec4(sq(mix(fog.rgb, c, exp(-dist * fog.w))), 1);
#else
#ifdef LM
  vec3 D = texture(tD, vU2).rgb * 2. - 1.;
#else
  vec3 D = vD;
#endif
  vec3 V = eye.xyz - vW; float dist = length(V); V /= dist; vec3 N = N0; float rough = m0.x, pud = 0.;
  vec3 t = texture(tN, vec3(vU * m0.w, max(m2.w, 0.)), mis.w).rgb;
  if (m0.z > 0.) { vec2 n = (t.rg * 2. - 1.) * m0.z; rough *= t.b;
#ifdef FX
    if (m1.y > 0.) { float w = vnoise(vW.xz * vec2(.34, .8)) * .65 + vnoise(vW.xz * vec2(1.3, 2.7)) * .35; pud = smoothstep(.6 - .2 * m1.y, .82 - .2 * m1.y, w) * smoothstep(46., 22., dist); rough = mix(rough * .62, .05, pud); n *= mix(.8, .04, pud); alb *= mix(.62, .38, pud); }
#endif
    N = bump(N0, vW, vU, n); }
  vec3 dx = dFdx(N), dy = dFdy(N); rough = clamp(sqrt(rough * rough + min(.16, .6 * (dot(dx, dx) + dot(dy, dy)))), .02, 1.);
  float d0 = dot(N0, D) * .9 + .35, d1 = dot(N, D) * .9 + .35; vec3 E = (L + S) * clamp(d1 / max(d0, .14), .18, 2.3);
  float nv = clamp(dot(N, V), .001, 1.), met = m0.y; vec3 F0 = mix(vec3(.04), alb, met), c = alb * (1. - met) * E, R = reflect(-V, N);
  // Mirror-like light from the surroundings.
  vec4 q = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); vec2 AB = vec2(-1.04, 1.04) * (min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y) + q.zw;
  vec3 e = env(vW, normalize(mix(R, N, rough * rough * .6)), rough); float le = lum(L + S), so = clamp(1. + 1.4 * dot(R, N0), 0., 1.) * mix(clamp(.45 + le * 2.4, 0., 1.), clamp(le * 3.4, .04, 1.25), rough);
#ifdef FX
  float pl = m1.x * res.w * step(abs(vW.y - res.z), .13) * smoothstep(.72, .3, rough);
  if (pl > 0.) { vec2 uv = gl_FragCoord.xy * res.xy + (N - N0).xz * vec2(.16, -.22) / (1. + dist * .12); vec3 r = un(textureLod(tR, uv, clamp(rough * 9. - .6, 0., 4.)).rgb); e = mix(e, r, min(1., pl)); so = mix(so, 1., min(1., pl)); }
#else
  const float pl = 0.;
#endif
  c += e * so * (F0 * AB.x + AB.y) * (1. + pl * .9);
  // Highlight of the strongest baked light.
  float dl = length(D), f = smoothstep(.6, .96, dl); if (f > 0.) { vec3 l = D / dl, h = normalize(l + V); float a = max(rough * rough, .035), a2 = a * a, nh = max(dot(N, h), 0.), lh = max(dot(l, h), .15), dn = nh * nh * (a2 - 1.) + 1.; c += L * min(14., f * a2 / (dn * dn) * .25 / (lh * lh) * smoothstep(0., .15, dot(N, l))) * (F0 + (1. - F0) * pow(1. - lh, 5.)); }
  c += alb * E * m1.z * pow(1. - nv, 2.6) * 1.6;
  c += (m2.x * C.rgb * tint.rgb * (1. - .35 * pow(1. - nv, 2.)) + m2.y * C.a * vec3(1., .66, .36)) * k;
  o = vec4(sq(mix(fog.rgb, c, exp(-dist * fog.w))), 1);
#endif
}`;
// Leaves, grass, pebbles and thin curtains: many small things, so the shading is light.
const FS_LEAF = COMMON + `
in vec3 vW, vC; centroid in vec3 vN; in vec2 vU; in float vI; centroid in vec3 vL, vS, vD; uniform sampler2DArray tC; uniform float uW; layout(location=0) out vec4 o;
void main() { int vM = int(vI + .5) * 6;
  vec4 tint = mt[vM], m0 = mt[vM + 1], m1 = mt[vM + 2], m2 = mt[vM + 3]; vec4 C = texture(tC, vec3(vU, max(tint.w, 0.))); if (tint.w < 0.) C = vec4(1); float al = 1.;
#ifdef INST
  float k = 1.; if (vU.x > 1.5) { // cards become leaves: a twig with pairs of small ones, or a single one
    float u = fract(vU.x), s = abs(u * 2. - 1.), y = vU.y;
    if (vU.x < 3.5 && fwidth(y) < .09) { float a = step(.5, u), r = (y - s * .19 + a * .085) * 5.6, i = floor(r), t = s * .41 / (.41 - .13 * abs(i - 1.8) * .5), q = abs(fract(r) - .5) * .157; if (i < 0. || i > 4.5 || (q > .2 * sqrt(t) * (1. - t) && s > .03) || t > 1.) discard; k = .74 + .5 * fract(sin(i * 12.9 + a * 41.3 + vC.r * 91.) * 437.5) + .22 * smoothstep(.0, .03, q); }
    else { if (s > 2.6 * sqrt(y) * (1. - y)) discard; k = .86 + .24 * smoothstep(.0, .22, s); } }
#endif
#ifdef CUT
  al = clamp((C.a - .42) / max(fwidth(C.a), 1e-3) + .5, 0., 1.); if (al < uW) discard;
#endif
  vec3 V = eye.xyz - vW; float dist = length(V); V /= dist; vec3 N = normalize(vN); if (dot(N, V) < 0.) N = -N; float nv = dot(N, V); vec3 E = vL * lampK(vW) + vS * sky.rgb;
  vec3 c = C.rgb * tint.rgb * vC * E * (clamp(dot(N, vD) * 1.1 + .55, .35, 1.7) + vec3(.27, .25, .12) * m1.w) + E * (1. - m0.x) * .12 * (.25 + pow(1. - nv, 3.)); 
#ifdef INST
  c *= k;
#endif
  c = sq(mix(fog.rgb, c, exp(-dist * fog.w)));
#ifdef SHEER
  al = clamp(m2.z * (.72 + 1.1 * pow(1. - nv, 1.5)), 0., .95); c *= al;
#endif
  o = vec4(c, al);
}`;
// Things that shine by themselves, and lettering that glows on a wall.
const FS_EM = COMMON + `
in vec3 vW, vC; centroid in vec3 vN; in vec2 vU; in float vI; uniform sampler2DArray tC; layout(location=0) out vec4 o;
void main() { int vM = int(vI + .5) * 6; vec4 tint = mt[vM], m0 = mt[vM + 1], m2 = mt[vM + 3], em = mt[vM + 4], m3 = mt[vM + 5]; vec4 C = texture(tC, vec3(vU, max(tint.w, 0.))); if (tint.w < 0.) C = vec4(1);
  float k = (m3.z > 2.5 ? on.w : lampK(vW)) * (1. + m3.y * .22 * sin(eye.w * 11. + vW.x * 9.) * sin(eye.w * 7.3 + vW.z * 5.)), dist = length(eye.xyz - vW);
#ifdef DECAL
  // The sign has to stay readable from the street: many fine samples across every pixel, instead of one blurred one.
  vec2 gx = dFdx(vU) * .7, gy = dFdy(vU) * .7; C = vec4(0); for (int i = 0; i < 16; i++) { vec4 s = textureGrad(tC, vec3(vU + gx * (float(i & 1) * .5 - .25) + gy * (float(i >> 1) * .125 - .4375), tint.w), gx * .5, gy * .125); C += vec4(s.rgb * s.a, s.a) * .0625; }
  o = vec4(sq(C.rgb * (m2.y * k + .02 + sky.rgb * .3)), smoothstep(.5, .9, C.a));
#else
  vec3 V = (eye.xyz - vW) / dist; float nv = abs(dot(normalize(vN), V)); vec3 c = em.rgb * vC * C.rgb * k * (1. - m0.z + m0.z * nv * nv); o = vec4(sq(mix(fog.rgb, c + .012, exp(-dist * fog.w * .5))), 1);
#endif
}`;
const FS_GLASS = COMMON + `
in vec3 vW, vC; centroid in vec3 vN; in vec2 vU; in float vI;` + ENV + `
layout(location=0) out vec4 o;
void main() { int vM = int(vI + .5) * 6; vec4 tint = mt[vM], m0 = mt[vM + 1], m2 = mt[vM + 3]; vec3 V = normalize(eye.xyz - vW), N = normalize(vN); if (dot(N, V) < 0.) N = -N; float nv = max(dot(N, V), .02);
  if (m2.z > .5) { float a = vW.x * 114.24; N = normalize(N + vec3(cos(a) * .7, 0, 0)); }
  float F = .04 + .96 * pow(1. - nv, 5.); vec3 e = env(vW, reflect(-V, N), m0.x); float a0 = min(.9, F + (m2.z > .5 ? .28 : .035));
  // Until the rooms have loaded (on.z), the windows of the front are dark: nobody is home yet.
  float shut = (1. - on.z) * step(1.2, vW.z) * step(vW.z, 2.5); o = vec4(sq(e * min(1., F * 1.5) + tint.rgb * .0015 + vec3(.013, .012, .016) * shut), mix(a0, 1., shut)); }`;
const FS_WATER = COMMON + `
in vec3 vW, vC; centroid in vec3 vN; in vec2 vU; centroid in vec2 vU2; in float vI; uniform sampler2DArray tN; uniform sampler2D tR, tL, tS;` + ENV + `
layout(location=0) out vec4 o;
void main() { int vM = int(vI + .5) * 6; float y = mt[vM + 3].w, t = eye.w; vec3 V = eye.xyz - vW; float dist = length(V); V /= dist; vec2 p = vW.xz;
  vec2 n = (texture(tN, vec3(p * .33 + vec2(t * .011, t * .017), y)).rg + texture(tN, vec3(p.yx * .71 - vec2(t * .019, t * .013), y)).rg - 1.) * .11 / (1. + dist * .05); vec3 N = normalize(vec3(n.x, 1., n.y));
  float nv = max(dot(N, V), .02), F = .03 + .97 * pow(1. - nv, 5.); vec3 r = res.w > .5 && res.z < .2 ? un(textureLod(tR, gl_FragCoord.xy * res.xy + N.xz * vec2(.35, -.5) / (1. + dist * .08), 0.).rgb) : env(vW, reflect(-V, N), .02);
  vec3 L = dec(texture(tL, vU2).rgb) * lampK(vW), S = dec(texture(tS, vU2).rgb) * sky.rgb; vec2 q = p * 2.1 + n * 9.; float tile = min(1., smoothstep(.0, .06, abs(fract(q.x) - .5) - .44) + smoothstep(.0, .06, abs(fract(q.y) - .5) - .44));
  // Light patterns wander over the tiles; the edges glow.
  float c1 = texture(tN, vec3(p * .21 + n * .6 + vec2(t * .021, -t * .013), y)).r + texture(tN, vec3(p.yx * .27 - n * .5 + vec2(-t * .017, t * .019), y)).g - 1., ca = pow(clamp(1. - abs(c1) * 5.5, 0., 1.), 5.), ed = min(min(p.x - 3.32, 9.18 - p.x), min(p.y - 4.62, 7.7 - p.y));
  vec3 c = mix(vec3(.03, .075, .08), vec3(.012, .03, .034), tile) * (L * 1.6 + S * 2.) + (vec3(.004, .05, .062) * (.4 + 2.2 * exp(-2.1 * ed)) + vec3(.05, .21, .2) * ca * (.35 + 1.1 * exp(-1.4 * ed))) * lampK(vW) * (1. - .4 * tile); o = vec4(sq(c * (1. - F) + r * min(1., F * 1.6 + .03)), 1); }`;
// Light that hangs in the evening air under a street lamp.
const FS_BEAM = COMMON + `
in vec3 vW, vC; centroid in vec3 vN; in vec2 vU; in float vI; layout(location=0) out vec4 o;
void main() { int vM = int(vI + .5) * 6; vec3 V = eye.xyz - vW; float d = length(V), n = abs(dot(normalize(vN), V / d)), t = clamp(vU.y, 0., 1.); o = vec4(mt[vM + 4].rgb * n * n * n * pow(1. - t, 2.1) * (.06 + .5 * exp(-t * 6.)) * smoothstep(1.5, 7., d) * lampK(vW), 0.); }`;
const FS_Z = `#version 300 es
precision mediump float; void main() {}`;
const VS_FULL = `#version 300 es
out vec2 uv; void main() { uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2. - 1., 1., 1.); }`;
const FS_SKY = COMMON + `
in vec2 uv; uniform sampler2D tB; uniform vec3 uX, uY, uZ; layout(location=0) out vec4 o;
float h3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h3(vec3(i, 1)), h3(vec3(i + vec2(1, 0), 1)), f.x), mix(h3(vec3(i + vec2(0, 1), 1)), h3(vec3(i + 1., 1)), f.x), f.y); }
void main() { vec3 d = normalize(uZ + uX * (uv.x * 2. - 1.) + uY * (uv.y * 2. - 1.)); float el = max(d.y, .0015); vec2 q = vec2(atan(d.z, d.x) / 6.2831853 + .5 + .012 * sin(eye.w * .03), pow(asin(min(1., el)) / 1.5707963, .55));
  vec2 gx = dFdx(q), gy = dFdy(q); gx.x -= floor(gx.x + .5); gy.x -= floor(gy.x + .5); vec3 c = textureGrad(tB, q, gx, gy).rgb * 1.6; float n = sky.w, open = smoothstep(.85, .5, c.r / max(c.b, .001));
  vec3 night = mix(vec3(.052, .062, .1), vec3(.008, .012, .03), smoothstep(0., .5, el)) + c * .1 + vec3(.05, .026, .012) * exp(-el * 14.); c = mix(c, night, n);
  if (n > .02) { vec3 g = d * 190., i = floor(g); float s = h3(i), r = length(fract(g) - .5); c += n * n * open * step(.9965, s) * smoothstep(.32, .0, r) * (.4 + 1.8 * fract(s * 911.)) * smoothstep(.02, .3, el) * (.75 + .25 * sin(eye.w * 2. + s * 900.));
    vec3 m = normalize(vec3(-.5, .32, -.74)); float a = dot(d, m); c += n * (.05 * pow(max(a, 0.), 500.) + .012 * pow(max(a, 0.), 40.));
    // The moon is a ball with dark seas, a few bright craters and a softer edge.
    if (a > .9996) { vec3 e = normalize(cross(m, vec3(0, 1, 0))); vec2 k = vec2(dot(d, e), dot(d, cross(e, m))) / .0215; float z = sqrt(max(0., 1. - dot(k, k))); vec2 b = k / (.62 + .38 * z); float sea = smoothstep(.4, .66, .62 * vn(b * 1.9 + 4.3) + .28 * vn(b * 4.3 + 9.1) + .1 * vn(b * 10.)); c = mix(c, vec3(1.25, 1.18, 1.03) * mix(1., .42, sea) * (.62 + .38 * z) * (.86 + .28 * vn(b * 17.)), n * smoothstep(.0, .22, z)); } }
  o = vec4(sq(d.y < 0. ? mix(c, fog.rgb, min(1., -d.y * 9.)) : c), 1); }`;
// A small flock crosses the evening sky behind the house, flapping and gliding.
const VS_BIRD = COMMON + `
const vec2 B[15] = vec2[](vec2(0, .15), vec2(0, -.13), vec2(.46, .19), vec2(.46, .19), vec2(0, -.13), vec2(.45, -.07), vec2(.46, .19), vec2(.45, -.07), vec2(1, -.05), vec2(0, .38), vec2(0, -.34), vec2(.06, .08), vec2(0, -.3), vec2(0, -.52), vec2(.1, -.48));
void main() {
  int k = gl_VertexID % 30, j = k % 15; float i = float(gl_VertexID / 30), t = eye.w, s = mod(t * .042 + .2, 2.6) - .2; vec3 h = fract(sin(vec3(i * 12.99 + 1., i * 78.2 + 2., i * 37.7 + 3.)) * 43758.5);
  vec3 c = vec3(mix(-88., 88., s), 54. + 6. * s + 1.4 * sin(t * .4), -104.) + vec3((h.x - .5) * 34., (h.y - .5) * 10. + sin(t * .7 + i * 2.1) * .8, (h.z - .5) * 24.);
  float f = sin(t * (7. + 2.5 * h.z) + i * 1.9) * mix(.22, 1., smoothstep(-.4, .4, sin(t * .55 + i * 2.7))) * .8 + .1, g = f * 1.25 - .3; vec2 b = B[j];
  vec2 w = b.x < .3 ? vec2(b.x, 0) : b.x < .7 ? .46 * vec2(cos(f), sin(f)) : .46 * vec2(cos(f), sin(f)) + .54 * vec2(cos(g), sin(g)); vec3 d = normalize(vec3(1, .06, .5)), r = normalize(vec3(-d.z, 0, d.x));
  gl_Position = VP * vec4(c + (d * b.y + r * w.x * (k < 15 ? 1. : -1.) + vec3(0, w.y, 0)) * (1.05 + .3 * h.x), 1); }`;
const FS_BIRD = COMMON + `
layout(location=0) out vec4 o; void main() { o = vec4(sq(mix(fog.rgb, vec3(.014, .011, .018), .8)), 1); }`;
// Glow of the lights: shrink the picture step by step, then blend the sizes back together.
const FS_DOWN = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D tB; uniform vec4 uK; layout(location=0) out vec4 o;
vec3 s(vec2 d) { vec3 c = textureLod(tB, min(uv * uK.zw + d * uK.xy, uK.zw - uK.xy * .5), 0.).rgb;
#ifdef FILM
  c *= c;
#endif
#ifdef FIRST
  c /= max(.04, 1. - max(c.r, max(c.g, c.b)));
#endif
  return c; }
#ifdef FIRST
void main() { vec4 a = vec4(0); for (int i = 0; i < 9; i++) { vec3 c = s((vec2(i % 3, i / 3) - 1.) * 1.5); float w = 1. / (1. + max(c.r, max(c.g, c.b)) * .35); a += vec4(c * w, w); } o = vec4(a.rgb / a.w, 1); }
#else
void main() { o = vec4((s(vec2(0)) * 4. + s(vec2(1)) + s(vec2(-1)) + s(vec2(1, -1)) + s(vec2(-1, 1))) / 8., 1); }
#endif`;
const FS_UP = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D tB, tL; uniform vec4 uK; uniform float uW; layout(location=0) out vec4 o;
vec3 s(vec2 d) { return textureLod(tB, uv + d * uK.xy, 0.).rgb; }
void main() { vec3 c = (s(vec2(2, 0)) + s(vec2(-2, 0)) + s(vec2(0, 2)) + s(vec2(0, -2)) + 2. * (s(vec2(1)) + s(vec2(-1)) + s(vec2(1, -1)) + s(vec2(-1, 1)))) / 12.; o = vec4(mix(textureLod(tL, uv, 0.).rgb, c, uW), 1); }`;
// Many frames become one photograph: every frame looks through slightly different points of
// each pixel, and what earlier frames saw is carried along to where it is now.
const FS_TAA = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 uv; uniform sampler2D tB, tL, tS; uniform mat4 uM; uniform vec4 uK, uG; layout(location=0) out vec4 o; // tB this frame, tL earlier, tS depth  uK shift, size  uG 1/screen, frame, fresh
vec3 old(vec2 u) { // sharp lookup, so nothing gets softer from frame to frame
  vec2 q = u / uG.xy, b = floor(q - .5) + .5, f = q - b, g = f * f, h = g * f, w0 = g - .5 * (h + f), w3 = .5 * (h - g), w = 1. - w0 - w3, m = (b + (.5 * f + 2. * g - 1.5 * h) / w) * uG.xy, a = (b - 1.) * uG.xy, z = (b + 2.) * uG.xy;
  float n = w0.x * w.y, e = w3.x * w.y, t = w.x * w0.y, k = w.x * w3.y, c = w.x * w.y;
  return max((textureLod(tL, m, 0.).rgb * c + textureLod(tL, vec2(a.x, m.y), 0.).rgb * n + textureLod(tL, vec2(z.x, m.y), 0.).rgb * e + textureLod(tL, vec2(m.x, a.y), 0.).rgb * t + textureLod(tL, vec2(m.x, z.y), 0.).rgb * k) / (c + n + e + t + k), 0.); }
void main() {
  vec2 P = uv * uK.zw - uK.xy; ivec2 c = clamp(ivec2(P), ivec2(1), ivec2(uK.zw) - 2); vec2 f = clamp(P - vec2(c) - .5, -.5, .5);
  vec3 s = texelFetch(tB, c, 0).rgb, e = texelFetchOffset(tB, c, 0, ivec2(1, 0)).rgb, w = texelFetchOffset(tB, c, 0, ivec2(-1, 0)).rgb, n = texelFetchOffset(tB, c, 0, ivec2(0, 1)).rgb, t = texelFetchOffset(tB, c, 0, ivec2(0, -1)).rgb;
  vec3 z = vec3(0, 0, texelFetch(tS, c, 0).r); float v = texelFetchOffset(tS, c, 0, ivec2(1, 1)).r; if (v < z.z) z = vec3(1, 1, v); v = texelFetchOffset(tS, c, 0, ivec2(-1, 1)).r; if (v < z.z) z = vec3(-1, 1, v); v = texelFetchOffset(tS, c, 0, ivec2(1, -1)).r; if (v < z.z) z = vec3(1, -1, v); v = texelFetchOffset(tS, c, 0, ivec2(-1, -1)).r; if (v < z.z) z = vec3(-1, -1, v);
  vec3 cur = s + f.x * (f.x > 0. ? e - s : s - w) + f.y * (f.y > 0. ? n - s : s - t); vec2 u = (vec2(c) + z.xy + .5 + uK.xy) / uK.zw; vec4 h = uM * vec4(u, z.z, 1.); vec2 go = u - h.xy / h.w, at = uv - go;
  if (uG.w < .5 && at == clamp(at, 0., 1.)) {
    float still = 1. - smoothstep(.2, 3., length(go / uG.xy)); vec3 lo = min(s, min(min(e, w), min(n, t))), hi = max(s, max(max(e, w), max(n, t))), wide = (hi - lo) * .25 * still + .0006, G = old(at); G *= G; vec3 H = clamp(G, lo - wide, hi + wide); float lost = dot(abs(G - H), vec3(1)) * (1. - still);
    cur = mix(cur, s, still); f /= max(uK.zw * uG.xy, .1); cur = mix(H, cur, max(min(.6, lost * 5.), mix(.16, .08, still) * mix(.35, 1., 1. / (1. + 3. * dot(f, f))) * (1. - .45 * min(1., 3. * abs(cur.g - H.g))))); }
  o = vec4(sqrt(cur) + (fract(52.9829189 * fract(dot(gl_FragCoord.xy + uG.z, vec2(.06711056, .00583715)))) - .5) / 1023., 1); }`;
// Film look: glow, motion blur, soft focus close to the lens, white balance, exposure, AgX tone curve, vignette, fine grain.
const FS_FINAL = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D tB, tL; uniform vec4 uK, uG, uF; uniform vec3 uX; layout(location=0) out vec4 o; // uG exposure, glow, time, sharpen  uF fade, vignette, warmth, aspect
vec3 px(vec2 q) { vec3 c = textureLod(tB, clamp(q, vec2(0), vec2(1)) * uK.zw, 0.).rgb;
#ifdef FILM
  c *= c;
#endif
  return c / max(.04, 1. - max(c.r, max(c.g, c.b))); }
vec3 agx(vec3 v) {
  v = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104) * v;
  v = clamp((log2(max(v, 1e-6)) + 12.47393) / 16.5, 0., 1.); vec3 a = v * v, b = a * a;
  v = 15.5 * b * a - 40.14 * b * v + 31.96 * b - 6.868 * a * v + .4298 * a + .1191 * v - .00232;
  float l = dot(v, vec3(.2126, .7152, .0722)); v = pow(max(v, 0.), vec3(1.3)) * 1.045; v = l + 1.28 * (v - l);
  return mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116) * v;
}
#ifdef FILM
uniform sampler2D tS, tD, tR; uniform mat4 uM; uniform vec4 uY; uniform float uW; // depth, two sizes of blur  uY depth to metres (2), near blur, shutter  uW size of the depth picture
float near(vec2 q) { return clamp(((textureLod(tS, q * uW, 0.).r - uY.y) / uY.x - .66) * uY.z, 0., 13.); }
vec3 wide(sampler2D t, float k) { vec2 e = uK.xy * k; return (textureLod(t, uv + e, 0.).rgb + textureLod(t, uv - e, 0.).rgb + textureLod(t, uv + vec2(e.x, -e.y), 0.).rgb + textureLod(t, uv + vec2(-e.x, e.y), 0.).rgb) * .25; }
#endif
void main() {
  vec2 d = uv - .5; float r2 = dot(d * vec2(1., .8), d * vec2(1., .8)), g = fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(uG.z * vec2(7.13, 3.77)) * 61., vec2(.06711056, .00583715)))) - .5, sharp = uG.w; vec3 c;
#ifdef FILM
  vec4 was = uM * vec4(uv, textureLod(tS, uv * uW, 0.).r, 1.); vec2 go = (uv - was.xy / was.w) * uY.w; float mv = length(go / uK.xy); sharp *= 1. - smoothstep(.4, 1.6, mv);
  if (mv > 1.) { go *= min(1., 20. / mv); vec2 a = uv + go * g * .22; c = (px(a) + px(a + go * .22) + px(a - go * .22) + px(a + go * .44) + px(a - go * .44)) * .2; } else
#endif
  { vec2 ca = d * r2 * .0042; c = vec3(px(uv + ca).r, px(uv).g, px(uv - ca).b); }
  if (sharp > 0.) { vec3 a = px(uv + vec2(uK.x, 0)) + px(uv - vec2(uK.x, 0)) + px(uv + vec2(0, uK.y)) + px(uv - vec2(0, uK.y)); vec3 h = c / (1. + c), m = a * .25; m = m / (1. + m); h = clamp(h + (h - m) * sharp, 0., .98); c = h / (1. - h); }
#ifdef FILM
  vec2 e = uK.xy * uY.z * .42; float n = (near(uv) * 2. + near(uv + vec2(e.x, 0)) + near(uv - vec2(e.x, 0)) + near(uv + vec2(e.x * .5, e.y * .87)) + near(uv - vec2(e.x * .5, e.y * .87)) + near(uv + vec2(-e.x * .5, e.y * .87)) + near(uv - vec2(-e.x * .5, e.y * .87))) * .125;
  if (n > .3) c = mix(c, mix(wide(tD, 1.6), wide(tR, 3.4), smoothstep(4.5, 11., n)), smoothstep(.3, 3.2, n));
#endif
  c = mix(c, textureLod(tL, uv, 0.).rgb, uG.y) * uX; c *= uG.x * (1. - uF.y * smoothstep(.08, .62, r2)); c = clamp(agx(c), 0., 1.);
  float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(c, c * vec3(.93, .985, 1.07), (1. - smoothstep(0., .42, l)) * .8); c = mix(c, c * vec3(1.035, 1.005, .955), smoothstep(.35, .95, l) * uF.z); c = mix(c, c * c * (3. - 2. * c), .16);
  c += g * (.022 * (1. - l) + 1. / 255.); o = vec4(c * uF.x, 1);
}`;

// ---------- Small maths ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const mulD = (a, b) => { const o = []; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o.push(a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]); return o; };
const inv = m => { const [a, b, c, d, e, f, g, h, i, j, k, l, n, o, p, q] = m, A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, E = b * h - d * f, F = c * h - d * g, G = i * o - j * n, H = i * p - k * n, I = i * q - l * n, J = j * p - k * o, K = j * q - l * o, L = k * q - l * p, t = 1 / (A * L - B * K + C * J + D * I - E * H + F * G);
  return [f * L - g * K + h * J, c * K - b * L - d * J, o * F - p * E + q * D, k * E - j * F - l * D, g * I - e * L - h * H, a * L - c * I + d * H, p * C - n * F - q * B, i * F - k * C + l * B, e * K - f * I + h * G, b * I - a * K - d * G, n * E - o * C + q * A, j * C - i * E - l * A, f * H - e * J - g * G, a * J - b * H + c * G, o * B - n * D - p * A, i * D - j * B + k * A].map(v => v * t); };
const HALF = [.5, 0, 0, 0, 0, .5, 0, 0, 0, 0, 1, 0, .5, .5, 0, 1], TWICE = [2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, -1, -1, -1, 1], halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }, SHIFT = Array.from({length: 16}, (_, i) => [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5]);
const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
export const persp = (fov, aspect, n, f) => { const t = 1 / Math.tan(fov * Math.PI / 360), k = 1 / (n - f); return [t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * k, -1, 0, 0, 2 * f * n * k, 0]; };
export function viewOf(eye, at, roll = 0, up = [0, 1, 0]) {
  const z = unit(sub(eye, at)); let x = unit(cross(up, z)), y = cross(z, x); if (roll) { const c = Math.cos(roll), s = Math.sin(roll), X = x.map((v, i) => v * c + y[i] * s); y = y.map((v, i) => v * c - x[i] * s); x = X; }
  return {m: [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1], x, y, z};
}
const ATLAS = {ext: 0, far: 0, gf: 1, st: 2, f1: 2};
// Where the reflection probes stand, and the room each one belongs to.
export const PROBES = {ext: {p: [.4, 2.4, 7], b: [-26, 0, -20, 26, 16, 24]}, gf: {p: [-3.6, 1.7, -1.4], b: [-7.75, .3, -9.75, 5.9, 3.6, 1.75]}, gk: {p: [-3.4, 1.75, -5.6], b: [-7.75, .3, -9.75, 5.9, 3.6, 1.75]}, st: {p: [6.2, 3.7, -1.2], b: [4.5, .3, -9.75, 7.75, 7, 2.95]}, f1: {p: [-2.4, 5.3, -2.3], b: [-7.75, 3.9, -6.35, 4.3, 7, 1.75]}};
const ZP = {ext: ["ext"], far: ["ext"], gf: ["gf", "gk"], st: ["st"], f1: ["f1"]};
const LITE = {LM: "LMr", LMF: "LMr", VX: "VXr", INST: "INST", CUT: "CUT", EM: "EM", EMI: "EMI", DECAL: "DECAL"};

export async function createVilla(canvas, opt = {}) {
  const base = opt.base || "/assets/3d/villa/", ver = opt.ver ? "?v=" + opt.ver : "", phone = !!opt.phone;
  const gl = canvas.getContext("webgl2", {antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance"}); if (!gl) throw new Error("WebGL 2 missing");
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no HDR targets");
  const di = gl.getExtension("WEBGL_debug_renderer_info"), card = String(gl.getParameter(di ? di.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ""); if (opt.tune) Object.assign(opt, opt.tune(card));
  gl.getExtension("OES_texture_float_linear"); const par = gl.getExtension("KHR_parallel_shader_compile"), ani = gl.getExtension("EXT_texture_filter_anisotropic"), aniso = ani ? Math.min(opt.aniso || (phone ? 4 : 8), gl.getParameter(ani.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 0;
  const taa = opt.taa ?? !phone, HDR = gl.R11F_G11F_B10F, NAP = () => new Promise(r => setTimeout(r, 0)), mark = n => performance.mark("villa " + n); mark("start");
  let lost = false; canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; opt.onLost && opt.onLost(); }, {once: true});

  // ---------- Programs ----------
  const progs = {}, UNIT = {tC: 0, tN: 1, tL: 2, tS: 3, tD: 4, tR: 5, tE: 6, tF: 7, tB: 8}, SPARE = 9;
  const make = (name, vs, fs, defs = []) => {
    const d = defs.map(x => `#define ${x} 1\n`).join(""), sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s.replace(/^#version 300 es\n/, "#version 300 es\n" + d)); gl.compileShader(o); return o; };
    const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); progs[name] = {p, a, b, u: {}};
  };
  make("LM", VS, FS, ["LM"]); make("LMF", VS, FS, ["LM", "FX"]); make("VX", VS, FS, ["VX"]); make("WATER", VS, FS_WATER, ["LM"]); make("GLASS", VS, FS_GLASS); make("LMr", VS, FS, ["LM", "LITE"]); make("VXr", VS, FS, ["VX", "LITE"]);
  make("INST", VS, FS_LEAF, ["INST"]); make("CUT", VS, FS_LEAF, ["VX", "CUT"]); make("SHEER", VS, FS_LEAF, ["VX", "SHEER"]); make("EM", VS, FS_EM); make("EMI", VS, FS_EM, ["INST"]); make("DECAL", VS, FS_EM, ["DECAL"]); make("BEAM", VS, FS_BEAM); make("Z", VS, FS_Z); make("SHEERZ", VS, FS_Z, ["VX", "SHEER"]);
  make("SKY", VS_FULL, FS_SKY); make("BIRD", VS_BIRD, FS_BIRD); make("DOWN1", VS_FULL, FS_DOWN, taa ? ["FIRST", "FILM"] : ["FIRST"]); make("DOWN", VS_FULL, FS_DOWN); make("UP", VS_FULL, FS_UP); if (taa) make("TAA", VS_FULL, FS_TAA); make("FINAL", VS_FULL, FS_FINAL, taa ? ["FILM"] : []);
  const linked = async () => {
    for (const n in progs) { const P = progs[n]; if (par) while (!gl.getProgramParameter(P.p, par.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 12)); else await NAP();
      if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) throw new Error(n + ": " + (gl.getShaderInfoLog(P.a) || "") + (gl.getShaderInfoLog(P.b) || "") + gl.getProgramInfoLog(P.p));
      gl.useProgram(P.p); for (const s in UNIT) { const l = gl.getUniformLocation(P.p, s); if (l) gl.uniform1i(l, UNIT[s]); } for (const s of ["uS", "uK", "uW", "uG", "uF", "uX", "uY", "uZ", "uM"]) P.u[s] = gl.getUniformLocation(P.p, s);
      ["Frame", "Draw", "Mats"].forEach((b, i) => { const k = gl.getUniformBlockIndex(P.p, b); if (k !== gl.INVALID_INDEX) gl.uniformBlockBinding(P.p, k, i); }); }
    mark("programs ready");
  };

  // ---------- Textures ----------
  const jobs = [], job = f => new Promise((r, x) => jobs.push(() => { if (lost) return r(); try { r(f()); } catch (e) { x(e); } })); let total = 0, done = 0; const count = p => { total++; return p.then(v => { done++; return v; }); };
  // A busy server or a weak line drops a request now and then, and one lost picture must not cost the visitor the
  // whole tour: ask again, a little later each time, for about half a minute.
  const get = async (url, read) => { for (let i = 0; ; i++) { let gone = false; try { const r = await fetch(base + url + ver); gone = r.status === 404 || r.status === 410; if (!r.ok) throw new Error(url + " " + r.status); return await read(r); } catch (e) { if (gone || i > 7) throw e; } await new Promise(r => setTimeout(r, Math.min(8e3, 250 * 2 ** i) * (.7 + .6 * Math.random()))); } };
  const bitmap = (url, o) => get(url, async r => createImageBitmap(await r.blob(), {premultiplyAlpha: "none", colorSpaceConversion: "none", ...o}));
  const bind = (u, t, target = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(target, t); };
  const raw = () => { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); };
  const filter = (T, min, clamp) => { gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(T, k, clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT); };
  const plain = (url, {srgb, flip, mips, wrap}) => { const h = {t: gl.createTexture()}; bind(SPARE, h.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); filter(gl.TEXTURE_2D, gl.LINEAR, true);
    h.job = count(bitmap(url, {imageOrientation: flip ? "flipY" : "none"}).then(b => job(() => { bind(SPARE, h.t); raw(); gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, b); if (mips) gl.generateMipmap(gl.TEXTURE_2D); filter(gl.TEXTURE_2D, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, true); if (wrap) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); b.close(); }))); return h; };
  // One array for colours, one for surfaces. Each picture gets its own layer, sizes included.
  const SZ = phone ? 512 : 1024, LV = Math.log2(SZ) + 1, arr = {c: null, n: null}, layers = {}, copyFB = gl.createFramebuffer(); let list = null;
  const layer = (k, i) => layers[k + i] || (layers[k + i] = count(bitmap(`tex/${phone ? "s/" : ""}${list[k][i]}_${k}.webp`, {imageOrientation: "flipY", resizeWidth: SZ, resizeHeight: SZ, resizeQuality: "medium"}).then(b => job(() => {
    const t = gl.createTexture(), f = k === "c" ? gl.SRGB8_ALPHA8 : gl.RGBA8; bind(SPARE, t); raw(); gl.texStorage2D(gl.TEXTURE_2D, LV, f, SZ, SZ); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, b); gl.generateMipmap(gl.TEXTURE_2D); b.close();
    gl.bindFramebuffer(gl.FRAMEBUFFER, copyFB); bind(SPARE, arr[k], gl.TEXTURE_2D_ARRAY); for (let l = 0; l < LV; l++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, l); gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, i, 0, 0, SZ >> l, SZ >> l); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteTexture(t); }))));
  const cubes = {}; const cubeTex = name => { if (cubes[name]) return cubes[name]; const h = cubes[name] = {t: gl.createTexture()}; bind(SPARE, h.t, gl.TEXTURE_CUBE_MAP); for (let i = 0; i < 6; i++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([60, 60, 64, 255])); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    h.job = count(bitmap(`probe-${name}.avif`).then(b => job(() => { fillCube(h, b, b.width / 6); b.close(); })).catch(() => {})); return h; };
  // The strip holds six faces per row, one row per roughness level.
  function fillCube(h, src, S) { const c = new OffscreenCanvas(S * 6, S), x = c.getContext("2d", {willReadFrequently: true}); bind(SPARE, h.t, gl.TEXTURE_CUBE_MAP); raw(); let y = 0; for (let l = 0, s = S; l < 5; l++, s >>= 1) { x.clearRect(0, 0, S * 6, S); x.drawImage(src, 0, y, s * 6, s, 0, 0, s * 6, s); y += s; for (let f = 0; f < 6; f++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, l, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, x.getImageData(f * s, 0, s, s)); } gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAX_LEVEL, 4); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
  const LMAP = [null, null, null], lightmap = A => LMAP[A] || (LMAP[A] = ["lamp", "sky", "dir"].map(k => plain(`lm${A}-${k}${k === "lamp" && phone ? "-s" : ""}.avif`, {})));

  // ---------- Materials ----------
  let matUBO = null, book = null; const table = J => { book = J; list = J.tex; const M = new Float32Array(576 * 4);
    J.mats.forEach((m, i) => M.set([...m.t, m.c ?? -1, m.r, m.m, m.em ? m.rim ?? .28 : m.n === undefined ? 0 : m.ns, m.nt, m.refl || 0, m.wet || 0, m.sh || 0, m.fol || 0, m.emc || 0, m.ema || 0, m.sheer || (m.flg ? 1 : 0), m.n ?? -1, ...(m.em || [0, 0, 0]), 0, m.two ? 1 : 0, m.mv || 0, m.far ? 3 : 0, 0], i * 24));
    matUBO = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, matUBO); gl.bufferData(gl.UNIFORM_BUFFER, M, gl.STATIC_DRAW);
    for (const k of ["c", "n"]) { arr[k] = gl.createTexture(); bind(SPARE, arr[k], gl.TEXTURE_2D_ARRAY); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, LV, k === "c" ? gl.SRGB8_ALPHA8 : gl.RGBA8, SZ, SZ, list[k].length); filter(gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR, false); if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, ani.TEXTURE_MAX_ANISOTROPY_EXT, aniso); } };

  // ---------- Geometry ----------
  const draws = [], slot = Math.max(256, gl.getParameter(gl.UNIFORM_BUFFER_OFFSET_ALIGNMENT)), blocks = []; let drawUBO = null;
  const bits = s => { const o = new Uint8Array(s.length * 4); for (let i = 0; i < s.length; i++) { const v = parseInt(s[i], 16); for (let k = 0; k < 4; k++) o[i * 4 + k] = v >> k & 1; } return o; };
  // Files store differences, high and low bytes apart, because that packs much smaller.
  const wide = (r, o, n, st, big) => { const a = big ? new Uint32Array(n * st) : new Uint16Array(n * st), pl = big ? 4 : 2; for (let k = 0, p = o; k < st; k++, p += n * pl) { let v = 0; for (let i = 0, j = k; i < n; i++, j += st) { let d = r[p + i] | r[p + n + i] << 8; if (big) d |= r[p + 2 * n + i] << 16 | r[p + 3 * n + i] << 24; a[j] = v = v + (d >>> 1 ^ -(d & 1)) | 0; } } return new Uint8Array(a.buffer); };
  const narrow = (r, o, n, st) => { const a = new Uint8Array(n * 4); for (let k = 0, p = o; k < st; k++, p += n) { let v = 0; for (let i = 0, j = k; i < n; i++, j += 4) a[j] = v = v + r[p + i] & 255; } return a; };
  async function pack(name) {
    let b = await get(name + ".dat", r => r.arrayBuffer()); mark(name + " fetched"); const h = new Uint8Array(b, 0, 2); if (h[0] === 31 && h[1] === 139) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    const n0 = new Uint32Array(b, 0, 2)[1], J = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n0))), R = new Uint8Array(b, 8 + n0), F = gl.FLOAT, U8 = gl.UNSIGNED_BYTE, S8 = gl.BYTE, U16 = gl.UNSIGNED_SHORT, S16 = gl.SHORT; mark(name + " unpacked"); let t0 = performance.now(); const mine = [];
    const attr = (l, n, t, norm, div = 0) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, norm, 0, 0); if (div) gl.vertexAttribDivisor(l, div); }, buf = (data, target = gl.ARRAY_BUFFER) => { gl.bindBuffer(target, gl.createBuffer()); gl.bufferData(target, data, gl.STATIC_DRAW); };
    for (const e of [...J.g, ...J.i]) {
      const inst = !!e.N, big = !inst && e.n >= 65536, va = gl.createVertexArray(); gl.bindVertexArray(va); if (inst && phone && e.N > 900) e.N = Math.round(e.N * .5);
      if (inst) { const f = (o, n) => R.subarray(o, o + n); buf(f(e.P, e.n * 12)); attr(0, 3, F, false); buf(f(e.Q, e.n * 12)); attr(1, 3, F, false); buf(f(e.U, e.n * 8)); attr(2, 2, F, false); buf(f(e.A, e.N * 8)); attr(8, 4, U16, true, 1); buf(f(e.R, e.N * 8)); attr(9, 4, S16, true, 1); [[e.C, 3, U8], [e.L, 5, U8], [e.S, 6, U8], [e.D, 7, S8]].forEach(([o, l, t]) => { buf(f(o, e.N * 4)); attr(l, 4, t, true, 1); }); buf(f(e.I, e.ni * 2), gl.ELEMENT_ARRAY_BUFFER); }
      else { buf(wide(R, e.P, e.n, 4)); attr(0, 4, U16, true); buf(narrow(R, e.N0, e.n, 4)); attr(1, 4, S8, true); buf(wide(R, e.U, e.n, 2)); attr(2, 2, U16, true); buf(narrow(R, e.C, e.n, 3)); attr(3, 4, U8, true); if (e.U2 !== undefined) { buf(wide(R, e.U2, e.n, 2)); attr(4, 2, U16, true); } if (e.L !== undefined) [[e.L, 5, U8], [e.S, 6, U8], [e.D, 7, S8]].forEach(([o, l, t]) => { buf(narrow(R, o, e.n, 3)); attr(l, 4, t, true); }); buf(wide(R, e.I, e.ni, 1, big), gl.ELEMENT_ARRAY_BUFFER); }
      const m = inst ? book.mats[e.m] : null, prog = inst ? m.em ? "EMI" : "INST" : e.p, dy = {door: 1, gate: 2, slider: 3}[e.d] || 0, lo = e.b[0], sz = e.b[1], pad = inst ? e.d === "palm" ? 3.2 : .4 : dy ? 7 : 0, P = ZP[e.z], p0 = PROBES[P[0]], p1 = PROBES[P[1]];
      const d = {va, n: e.ni, type: big ? gl.UNSIGNED_INT : U16, inst: e.N || 0, prog, lite: LITE[prog], z: e.z, P, A: ATLAS[e.z], lm: /^LM|WATER/.test(prog), two: inst ? !!m.two : !!e.two, blend: /GLASS|SHEER|DECAL|BEAM/.test(prog), order: prog === "DECAL" ? 0 : 1, vis: bits(e.v), visR: bits(e.w), slot: blocks.length, lo: lo.map(v => v - pad), hi: lo.map((v, i) => v + sz[i] + pad), mid: lo.map((v, i) => v + sz[i] / 2), rank: inst ? e.z === "far" ? 7 : 5.5 : prog === "CUT" ? 5.4 : prog === "WATER" ? 6 : prog === "LMF" ? 6 : prog === "LM" ? e.r ? 6 : 4 : 2, on: false};
      blocks.push([...lo, dy, ...sz, inst ? e.s : 1, ...(inst ? [0, 0, 1, 1] : [...e.u[0], ...e.u[1]]), inst ? e.m : 0, inst ? e.d === "palm" ? 2 : m.fol ? 1 : 0 : 0, e.z === "ext" || e.z === "far" ? 0 : 1, 0, ...p0.p, 0, ...(p1 ? p1.p : [0, 0, 0]), p1 ? 1 : 0, ...p0.b.slice(0, 3), 0, ...p0.b.slice(3), 0]); mine.push(d); draws.push(d);
      if (performance.now() - t0 > 12) { await NAP(); t0 = performance.now(); }
    }
    gl.bindVertexArray(null); const D = new Float32Array(blocks.length * slot / 4); blocks.forEach((b, i) => D.set(b, i * slot / 4)); const old = drawUBO; drawUBO = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, drawUBO); gl.bufferData(gl.UNIFORM_BUFFER, D, gl.STATIC_DRAW); if (old) gl.deleteBuffer(old); mark(name + " uploaded"); return mine;
  }
  const part = async (name, k) => { const N = book.need[k], waits = [...N.c.map(i => layer("c", i)), ...N.n.map(i => layer("n", i)), ...N.lm.flatMap(A => lightmap(A).map(h => h.job)), ...N.pr.map(p => cubeTex(p).job)], mine = await pack(name); await Promise.all(waits); mine.forEach(d => d.on = true); mark(name + " ready"); };

  // ---------- Render targets ----------
  const RT = {}; let W = 0, H = 0, before = null, turn = 0; const samples = Math.min(opt.msaa ?? 4, gl.getParameter(gl.MAX_SAMPLES));
  const target = (w, h, mips, form = HDR) => { const t = gl.createTexture(), f = gl.createFramebuffer(); bind(SPARE, t); gl.texStorage2D(gl.TEXTURE_2D, mips || 1, form, w, h); filter(gl.TEXTURE_2D, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, true); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return {t, f, w, h, mips}; };
  const depth = (R, s = 0) => { R.d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, R.d); s ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, R.w, R.h) : gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, R.w, R.h); gl.bindFramebuffer(gl.FRAMEBUFFER, R.f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, R.d); return R; };
  const depthTex = R => { R.z = gl.createTexture(); bind(SPARE, R.z); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, R.w, R.h); filter(gl.TEXTURE_2D, gl.NEAREST, true); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, R.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, R.z, 0); return R; };
  const drop = R => { if (!R) return; R.t && gl.deleteTexture(R.t); R.z && gl.deleteTexture(R.z); R.c && gl.deleteRenderbuffer(R.c); R.d && gl.deleteRenderbuffer(R.d); gl.deleteFramebuffer(R.f); };
  function resize(w, h) {
    if (w === W && h === H) return; W = w; H = h; canvas.width = w; canvas.height = h; for (const k in RT) Array.isArray(RT[k]) ? RT[k].forEach(drop) : drop(RT[k]);
    RT.main = target(w, h); if (taa) { depthTex(RT.main); RT.film = [target(w, h, 1, gl.RGB10_A2), target(w, h, 1, gl.RGB10_A2)]; before = null; } if (samples > 1) { const R = RT.ms = {f: gl.createFramebuffer(), c: gl.createRenderbuffer(), w, h}; gl.bindFramebuffer(gl.FRAMEBUFFER, R.f); gl.bindRenderbuffer(gl.RENDERBUFFER, R.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, HDR, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, R.c); depth(R, samples); } else if (!taa) depth(RT.main);
    const k = opt.mirror || .5, rw = Math.max(64, Math.round(w * k)), rh = Math.max(64, Math.round(h * k)); RT.mir = depth(target(rw, rh, 5)); RT.dn = []; RT.up = []; let a = w >> 1, b = h >> 1; for (let i = 0; i < 5; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); RT.dn.push(target(a, b)); if (i < 4) RT.up.push(target(a, b)); }
  }

  // ---------- Drawing ----------
  const frameUBO = gl.createBuffer(), FR = new Float32Array(16 * 5 + 4 * 6); gl.bindBuffer(gl.UNIFORM_BUFFER, frameUBO); gl.bufferData(gl.UNIFORM_BUFFER, FR.byteLength, gl.DYNAMIC_DRAW); const empty = gl.createVertexArray(), stats = {draws: 0, tris: 0};
  const planes = m => { const P = []; for (let i = 0; i < 6; i++) { const s = i & 1 ? -1 : 1, r = i >> 1; P.push([0, 1, 2, 3].map(c => m[c * 4 + 3] + s * m[c * 4 + r])); } return P; };
  const seen = (P, d) => { for (const p of P) if (p[0] * (p[0] > 0 ? d.hi[0] : d.lo[0]) + p[1] * (p[1] > 0 ? d.hi[1] : d.lo[1]) + p[2] * (p[2] > 0 ? d.hi[2] : d.lo[2]) + p[3] < 0) return false; return true; };
  let skyT = null;
  function sky(V, P) { const S = progs.SKY; gl.useProgram(S.p); const a = 1 / P[0], b = 1 / P[5], F = V.z.map((v, i) => -v + V.x[i] * P[8] * a + V.y[i] * P[9] * b); gl.uniform3f(S.u.uX, V.x[0] * a, V.x[1] * a, V.x[2] * a); gl.uniform3f(S.u.uY, V.y[0] * b, V.y[1] * b, V.y[2] * b); gl.uniform3f(S.u.uZ, ...F); bind(8, skyT.t); gl.bindVertexArray(empty); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); }
  /* q: {V, P, eye, time, sky, night, on, far, fogc, fog, env, plane, mirror(bool), bucket, dyn, w, h, zone, zones} */
  function scene(q) {
    const VP = mul(q.P, q.V.m); FR.set(VP, 0); for (let i = 0; i < 4; i++) FR.set(q.dyn && q.dyn[i] || ID, 16 + i * 16); FR.set([...q.eye, q.time, ...q.sky, q.night, q.on, .32, q.rooms ?? 1, q.far ?? 1, 1 / q.w, 1 / q.h, q.plane ?? 0, q.mirror || q.plane === undefined ? 0 : 1, ...q.fogc, q.fog, q.env ?? 1, q.squeeze ?? 1, q.glow || 0, q.mirror ? 0 : q.bias || 0], 80);
    gl.bindBuffer(gl.UNIFORM_BUFFER, frameUBO); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, FR); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, frameUBO); gl.bindBufferBase(gl.UNIFORM_BUFFER, 2, matUBO); bind(0, arr.c, gl.TEXTURE_2D_ARRAY); bind(1, arr.n, gl.TEXTURE_2D_ARRAY); bind(5, q.mirror ? null : RT.mir.t);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(q.flip ? gl.CW : gl.CCW);
    const PL = planes(VP), key = q.mirror ? "visR" : "vis", list = [], glassy = [], garden = d => d.z === "ext" || d.z === "far"; for (const d of draws) { if (!d.on || q.mirror && (!d.lite || d.blend) || q.zones && !q.zones.includes(d.z)) continue; if (q.bucket >= 0 && !d[key][Math.min(d[key].length - 1, q.bucket)]) continue; if (!seen(PL, d)) continue; (d.blend ? glassy : list).push(d); }
    const rank = {ext: 2, far: 3, gf: 1, st: 1, f1: 1}; rank[q.zone] = 0; if (q.zone === "ext") rank.gf = rank.st = rank.f1 = 2.5; list.sort((a, b) => rank[a.z] - rank[b.z] || a.rank - b.rank || a.slot - b.slot); for (const d of glassy) d.far = d.order * 1000 - Math.hypot(d.mid[0] - q.eye[0], d.mid[1] - q.eye[1], d.mid[2] - q.eye[2]); glassy.sort((a, b) => a.far - b.far);
    let pr = "", at = -1, pb = "", cu = true, a2c = false;
    const put = (d, zed) => { const nm = zed === 2 ? "SHEERZ" : zed === true ? "Z" : q.mirror ? d.lite : d.prog; if (nm !== pr) { pr = nm; gl.useProgram(progs[nm].p); const ac = !q.mirror && nm === "CUT" && samples > 1 && !q.single; if (ac !== a2c) { a2c = ac; ac ? gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE) : gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); } if (nm === "CUT") gl.uniform1f(progs[nm].u.uW, ac ? .1 : .5); }
      if (!(zed === true || zed === 2)) { if (d.lm && at !== d.A) { at = d.A; LMAP[at].forEach((h, i) => bind(2 + i, h.t)); } if (pb !== d.P[0]) { pb = d.P[0]; bind(6, cubes[pb].t, gl.TEXTURE_CUBE_MAP); bind(7, cubes[d.P[1] || pb].t, gl.TEXTURE_CUBE_MAP); } }
      if (cu === d.two) { cu = !d.two; cu ? gl.enable(gl.CULL_FACE) : gl.disable(gl.CULL_FACE); } gl.bindBufferRange(gl.UNIFORM_BUFFER, 1, drawUBO, d.slot * slot, 128); gl.bindVertexArray(d.va);
      // Far leaves are fewer and larger; behind glass and in reflections even more so.
      let n = d.inst; if (d.inst > 500) { const x = Math.hypot(...[0, 1, 2].map(k => Math.max(0, d.lo[k] - q.eye[k], q.eye[k] - d.hi[k]))), f = Math.max(.3, Math.min(1, 1.3 - x * .045)) * (opt.leaf || 1) * (q.mirror ? .5 : 1) * (garden(d) && q.zone !== "ext" ? .6 : 1); n = Math.max(200, d.inst * f | 0); } if (d.inst) gl.uniform1f(progs[nm].u.uS, Math.min(1.8, (n / d.inst) ** -.45)); n ? gl.drawElementsInstanced(gl.TRIANGLES, d.n, d.type, 0, n) : gl.drawElements(gl.TRIANGLES, d.n, d.type, 0); stats.draws++; stats.tris += d.n / 3 * (n || 1); };
    if ((q.pre ?? opt.pre) && !q.mirror) { gl.colorMask(false, false, false, false); for (const d of list) if (/^LM|VX/.test(d.prog)) put(d, true); gl.colorMask(true, true, true, true); pr = ""; }
    for (const d of list) put(d); if (a2c) { gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); a2c = false; } gl.enable(gl.CULL_FACE); gl.frontFace(gl.CCW); sky(q.V, q.P);
    if (q.zone === "ext" && !q.mirror && !q.single && q.night < .4) { gl.disable(gl.CULL_FACE); gl.useProgram(progs.BIRD.p); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 330); gl.enable(gl.CULL_FACE); }
    gl.frontFace(q.flip ? gl.CW : gl.CCW); pr = ""; cu = true;
    if (glassy.length) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); for (const d of glassy) { if (d.prog === "SHEER") { gl.depthMask(true); gl.colorMask(false, false, false, false); put(d, 2); gl.colorMask(true, true, true, true); gl.depthMask(false); } put(d); } gl.depthMask(true); gl.disable(gl.BLEND); } gl.bindVertexArray(null); gl.frontFace(gl.CCW);
  }
  const full = (n, R, src, set) => { const P = progs[n]; gl.bindFramebuffer(gl.FRAMEBUFFER, R ? R.f : null); gl.viewport(0, 0, R ? R.w : W, R ? R.h : H); gl.useProgram(P.p); bind(8, src); set(P.u); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  // First use of programs and textures happens out of sight.
  function warm(s) { if (lost || !W) return; const w = 96, h = 54, V = viewOf(s.eye, s.at, 0), P = persp(s.fov, 1.78, .06, 420); gl.bindFramebuffer(gl.FRAMEBUFFER, (RT.ms || RT.main).f); gl.viewport(0, 0, w, h); scene({...s, V, P, w, h, sky: s.skyc, plane: undefined}); }
  // How long the graphics card really needs for a frame, where the browser can tell.
  const tq = gl.getExtension("EXT_disjoint_timer_query_webgl2"), open = []; let tick = null, gpu = 0;
  function clock() { if (!tq) return; while (open.length && gl.getQueryParameter(open[0], gl.QUERY_RESULT_AVAILABLE)) { const q = open.shift(), ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; if (!gl.getParameter(tq.GPU_DISJOINT_EXT) && ms > 0 && ms < 400) gpu = gpu ? gpu + (ms - gpu) * .25 : ms; gl.deleteQuery(q); } if (open.length < 5) { tick = gl.createQuery(); open.push(tick); gl.beginQuery(tq.TIME_ELAPSED_EXT, tick); } }
  const stop = () => { if (tick) { gl.endQuery(tq.TIME_ELAPSED_EXT); tick = null; } };
  /* One film frame. s: {eye, at, fov, roll, time, night, on, dyn, bucket, zone, plane, scale, exposure, bloom, fade, vignette, warm, wb} */
  function render(s) {
    if (lost || !W) return; clock(); stats.draws = stats.tris = 0; const k = s.scale || 1, w = Math.round(W * k), h = Math.round(H * k), V = viewOf(s.eye, s.at, s.roll), P0 = persp(s.fov, W / H, .06, 420), P = P0.slice(), J = taa ? SHIFT[turn++ % 16] : [0, 0]; P[8] += 2 * J[0] / w; P[9] += 2 * J[1] / h; const q = {...s, V, P, w, h, bias: taa ? Math.log2(k) - .35 : 0, sky: s.skyc || [1, 1, 1], fogc: s.fogc || [.1, .09, .1], fog: s.fog ?? .004};
    if (s.plane !== undefined) { // the room upside down, seen in the polished floor
      const y = s.plane, M = mul(V.m, [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * y, 0, 1]), e = [s.eye[0], 2 * y - s.eye[1], s.eye[2]], N = [M[4], M[5], M[6]], p0 = [0, 1, 2].map(i => M[4 + i] * (y - .004) + M[12 + i]), C = [...N, -dot(N, p0)], O = P.slice(), Q = [(Math.sign(C[0]) + O[8]) / O[0], (Math.sign(C[1]) + O[9]) / O[5], -1, (1 + O[10]) / O[14]], sc = 2 / (C[0] * Q[0] + C[1] * Q[1] + C[2] * Q[2] + C[3] * Q[3]); O[2] = C[0] * sc; O[6] = C[1] * sc; O[10] = C[2] * sc + 1; O[14] = C[3] * sc;
      const f = v => [v[0], -v[1], v[2]], R = RT.mir; gl.bindFramebuffer(gl.FRAMEBUFFER, R.f); gl.viewport(0, 0, R.w, R.h); gl.clearColor(...q.fogc, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); scene({...q, V: {m: M, x: f(V.x), y: f(V.y), z: f(V.z)}, P: O, eye: e, w: R.w, h: R.h, mirror: true, flip: true}); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); bind(SPARE, R.t); gl.generateMipmap(gl.TEXTURE_2D);
    }
    const R = RT.ms || RT.main; gl.bindFramebuffer(gl.FRAMEBUFFER, R.f); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); scene(q);
    if (RT.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, RT.main.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, taa ? gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT : gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, R.f); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); if (s.raw) return stop(); let src = RT.main, sx = w / W, sy = h / H, move = null;
    if (taa) { const now = mulD(P0, V.m), [N, O] = RT.film, fresh = !before || Math.hypot(...[0, 1, 2].map(i => s.eye[i] - before.eye[i])) > 1.5; bind(2, O.t); bind(3, RT.main.z); move = new Float32Array(mulD(HALF, mulD(mulD(fresh ? now : before.m, inv(now)), TWICE))); full("TAA", N, RT.main.t, u => { gl.uniformMatrix4fv(u.uM, false, move); gl.uniform4f(u.uK, J[0], J[1], w, h); gl.uniform4f(u.uG, 1 / W, 1 / H, turn % 64 * 5.588238, fresh ? 1 : 0); }); before = {m: now, eye: [...s.eye]}; RT.film.reverse(); src = N; sx = sy = 1; } const pic = src; RT.dn.forEach((D, i) => { full(i ? "DOWN" : "DOWN1", D, src.t, u => gl.uniform4f(u.uK, 1 / src.w, 1 / src.h, i ? 1 : sx, i ? 1 : sy)); src = D; }); for (let i = 3; i >= 0; i--) { bind(2, RT.dn[i].t); full("UP", RT.up[i], src.t, u => { gl.uniform4f(u.uK, 1 / src.w, 1 / src.h, 1, 1); gl.uniform1f(u.uW, .62); }); src = RT.up[i]; }
    if (taa) { bind(4, RT.dn[0].t); bind(5, RT.dn[1].t); }
    bind(2, src.t); full("FINAL", null, pic.t, u => { if (taa) { gl.uniformMatrix4fv(u.uM, false, move); gl.uniform1f(u.uW, k); gl.uniform4f(u.uY, P0[14] / 2, (1 - P0[10]) / 2, (s.near ?? 15) * W / 1366, s.shutter ?? .5); } gl.uniform4f(u.uK, 1 / (taa ? W : w), 1 / (taa ? H : h), sx, sy); gl.uniform4f(u.uG, s.exposure ?? 1, s.bloom ?? .09, s.time % 61, s.sharpen ?? (taa ? .55 : k < .99 ? .5 : .22)); gl.uniform3f(u.uX, ...(s.wb || [1, 1, 1])); gl.uniform4f(u.uF, s.fade ?? 1, s.vignette ?? .55, s.warm ?? 1, W / H); }); stop();
  }

  // ---------- Loading ----------
  // Before the first picture everything loads at full speed; afterwards a few milliseconds per frame.
  let busy = true, early = true; const pump = ms => { const t = performance.now(); while (jobs.length && performance.now() - t < ms) jobs.shift()(); }, spin = () => { if (lost) return; pump(early ? 24 : 6); if (busy || jobs.length) early || document.hidden ? setTimeout(spin, early ? 1 : 16) : requestAnimationFrame(spin); };
  const outside = (async () => { skyT = plain(`tex/${phone ? "sky_s" : "sky"}.webp`, {srgb: true, flip: true, mips: true, wrap: true}); table(await get("villa.json", r => r.json())); await Promise.all([linked(), part("villa-a", "a"), skyT.job]); early = false; })();
  const inside = outside.then(() => part("villa-b", "b")); inside.then(() => { busy = false; }, () => { busy = false; }); spin();
  return {gl, card, RT, render, warm, scene, resize, outside, inside, stats, draws, progs, arr, target, depth, fillCube, cubes, bind, get size() { return [W, H]; }, get progress() { return total ? done / total : 0; }, get lost() { return lost; }, get gpu() { return gpu; }};
}
