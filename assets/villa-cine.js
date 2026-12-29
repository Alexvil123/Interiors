/* Galaxy Interiors: plays the villa film in the home hero.
   Every picture of the film was calculated ahead of time with real light (scripts/villa-studio/cine.mjs).
   With it comes the exact shape of everything it shows. So the graphics card can draw any view between two pictures,
   every thing whole and sharp: the tour glides at every scroll speed and answers the mouse. Until the shape is here,
   and where a browser cannot use it, the depth below each picture has to do. */
const sleep = ms => new Promise(r => setTimeout(r, ms));
// A request can get lost: ask again, a little later each time. Only a missing file ends it, or the signal to stop.
async function get(url, read, how = {}, tries = 7) {
  for (let n = 0; ; n++) {
    try { const r = await fetch(url, n ? {...how, cache: "reload"} : how); if (r.ok) return await read(r); throw Object.assign(new Error(`${url} ${r.status}`), {gone: r.status === 404 || r.status === 410}); }
    catch (e) { if (e.gone || n >= tries || how.signal && how.signal.aborted) throw e; await sleep(Math.min(8000, 300 * 2 ** n)); }
  }
}
// A piece of the film comes in bit by bit: n bytes of it are here, more() is told whenever that has grown.
const fill = P => async r => { const rd = r.body.getReader(), size = +r.headers.get("content-length") || 0; let at = 0;
  for (let v; !(v = await rd.read()).done;) { const b = v.value, e = at + b.length; if (e > P.buf.length) { const big = new Uint8Array(Math.max(e, size, 2 * P.buf.length)); big.set(P.buf); P.buf = big; } P.buf.set(b, at); at = e; if (at > P.n) { P.n = at; P.more(); } } };

const VS = `#version 300 es
out vec2 vP; void main() { vP = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(vP, 0, 1); }`;
// Once for each picture, when it arrives: its depth as a picture of its own, then a
// rough one: the nearest and the farthest thing around each place.
const UNPACK = `#version 300 es
precision highp float; precision highp int; uniform sampler2D uT; uniform ivec3 uS; out vec4 o; // half width and half height of the depth, first row
void main() { ivec2 p = min(ivec2(gl_FragCoord.xy), ivec2(uS.x, uS.y * 2) - 1); int s = p.y < uS.y ? 0 : 1; o = vec4(dot(texelFetch(uT, ivec2(p.x + s * uS.x, p.y - s * uS.y + uS.z), 0).rgb, vec3(.2126, .7152, .0722)), 0, 0, 1); }`;
const ROUGH = `#version 300 es
precision highp float; precision highp int; uniform sampler2D uT; uniform int uN; out vec4 o; // uN 8: blocks of the depth; 3: each block with its neighbours
void main() { ivec2 p = ivec2(gl_FragCoord.xy), e = textureSize(uT, 0) - 1; float a = 1., b = 0.; for (int y = 0; y < uN; y++) for (int x = 0; x < uN; x++) { vec2 v = texelFetch(uT, clamp(uN == 8 ? p * 8 + ivec2(x, y) : p + ivec2(x, y) - 1, ivec2(0), e), 0).rg; b = max(b, v.r); a = min(a, uN == 8 ? v.r : v.g); } o = vec4(b, a, 0, 1); }`;
// Where in a picture does the thing lie that the new camera sees here? The line of sight is walked from the
// nearest thing outwards until it meets the surface that the picture shows; the answer is the nearness
// (1 / distance from the new camera) of that place and how sure we are of it.
// Behind an edge, where the picture cannot know, the background next to the edge is taken; beyond the frame, its mirror image.
const SEEK = `#version 300 es
precision highp float; precision highp int;
in vec2 vP; out vec4 o;
uniform sampler2D uAd, uBd, uAr, uBr; uniform vec3 uMix;   // depth and rough depth of both pictures; share of B, fade, grain
uniform vec2 uCrop, uFilm;                                 // part of the film in view, size of a picture
uniform mat3 uMA, uMB; uniform vec3 uPA[3], uPB[3];        // for each picture: line of sight for a point of the screen; way the camera moved, depth seen from the new camera, (greatest nearness, how far it went ahead)
#define AT(k) ((D.xy + P[0].xy * (k)) / max(D.z + P[0].z * (k), 1e-3))
#define VIEW(g, q) ((g) / max(P[2].y * (g) + dot(P[1], vec3(q, 1)), 1e-3))
#define DEEP(q) (g = textureLod(T, (q) * vec2(.5, -.5) + .5, 0.).r, VIEW(g, q))
vec2 seek(sampler2D T, sampler2D R, vec3 D, vec3 P[3]) {
  float g, K = P[2].x, L = length((AT(K) - AT(0.)) * uFilm) * .5, px = K / max(L, 1e-3), k1 = 0., k0 = 0., z = 0., z1 = 0.;
  // The rough depth tells which stretch of the sight can hold anything at all.
  float n0 = clamp(ceil(L / 30.), 1., 8.); for (float i = 0.; i < n0; i++) { float e = K * (1. - i / n0), f = K * (1. - (i + 1.) / n0); vec2 q = AT((e + f) * .5), r = textureLod(R, q * vec2(.5, -.5) + .5, 0.).rg; float far = VIEW(r.y, q) * .97 - 1e-4; if (k1 == 0. && VIEW(r.x, q) * 1.03 + 1e-4 >= f) k1 = min(e, VIEW(r.x, q) * 1.03 + 1e-4); if (far >= f) { k0 = min(far, e); break; } }
  k1 = max(k1, k0); float lo = max(k0, 0.), hi = k1, N = clamp(ceil((hi - lo) / px / 5.), 1., 24.); vec2 q = AT(hi); z1 = DEEP(q);
  if (z1 >= hi) { k0 = hi; z = z1; } else for (float i = 1.; i <= N; i++) { k0 = mix(hi, lo, i / N); q = AT(k0); z = DEEP(q); if (z >= k0) break; k1 = k0; z1 = z; }
  float sure = mix(.008, 1., smoothstep(1.03, 1., max(abs(q.x), abs(q.y))));
  if (z - z1 < .05 * z) { // one smooth surface: straight to the place
    float k = k0; for (int i = 0; i < 2; i++) { float a = max(z - k0, 0.), c = max(k1 - z1, 0.); k = mix(k0, k1, a / max(a + c, 1e-7)); q = AT(k); float y = DEEP(q); if (y >= k) { k0 = k; z = y; } else { k1 = k; z1 = y; } } return vec2(k, sure); }
  for (int i = 0; i < 5; i++) { float k = (k0 + k1) * .5; q = AT(k); float y = DEEP(q); if (y >= k) { k0 = k; z = y; } else k1 = k; }
  // Beside a near thing its depth fades into the background within a few points: a hit on that slope is none.
  // Where the sight leaves the thing, the background lies a little further on; where it enters, the picture cannot know it.
  float K0 = k0, y = DEEP(AT(k1 + 3. * px)), u = DEEP(AT(max(k0 - 3. * px, 0.))); bool lost = u - z > .16 * u; if (y - z > .16 * y && !lost) { K0 = DEEP(AT(max(k0 - 6. * px, 0.))); K0 = min(K0, k0); z = DEEP(AT(K0)); }
  float miss = length((AT(min(z, K)) - AT(K0)) * uFilm) * .5; lost = lost || miss > 2.; return vec2(lost ? k1 + 6. * px : K0, lost ? .0005 : max(.0005, exp(-miss * miss * .25) * sure)); }
`;
// First on a coarse grid of the screen ...
const FIND = SEEK + `void main() { vec3 m = vec3(vP * uCrop, 1); o = vec4(uMix.x < .8 ? seek(uAd, uAr, uMA * m, uPA) : vec2(0), uMix.x > .2 ? seek(uBd, uBr, uMB * m, uPB) : vec2(0)); }`;
// A picture of the film in the uniforms' size: uFilm, in a texture of uTex. m: place in it, -1 to 1.
const PIC = `// Catmull-Rom: keeps the picture as sharp as it was rendered.
vec3 pic(sampler2D T, vec2 m) {
  m = mix(m, sign(m) * 2. - m, step(1., abs(m))); vec2 s = uTex, p = clamp((vec2(m.x, -m.y) * .5 + .5) * uFilm, vec2(1.), uFilm - 1.), c = floor(p - .5) + .5, f = p - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w12 = w1 + w2, a = (c - 1.) / s, b = (c + w2 / w12) / s, d = min(c + 2., uFilm - .5) / s;
  vec4 r = vec4(textureLod(T, b, 0.).rgb, 1) * w12.x * w12.y + vec4(textureLod(T, vec2(b.x, a.y), 0.).rgb, 1) * w12.x * w0.y + vec4(textureLod(T, vec2(a.x, b.y), 0.).rgb, 1) * w0.x * w12.y + vec4(textureLod(T, vec2(d.x, b.y), 0.).rgb, 1) * w3.x * w12.y + vec4(textureLod(T, vec2(b.x, d.y), 0.).rgb, 1) * w12.x * w3.y;
  return max(r.rgb / r.a, 0.); }
vec3 plain(sampler2D T, vec2 m) { return textureLod(T, clamp((vec2(m.x, -m.y) * .5 + .5) * uFilm, vec2(1.), uFilm - 1.) / uTex, 0.).rgb; }`;
// What moves while the film stands still: clouds, leaves, water, the galaxy on the screen in the living room. found(q): the nearness of what is seen at q.
const LIVING = `float found(vec2 q);
uniform vec3 uE, uRX, uRY, uRZ; uniform float uTime, uOut; uniform int uLeaves; uniform vec4 uLeaf[6]; uniform vec2 uWind[6]; // eye and lines of sight; seconds (below 0: all stands still); 1 outdoors; crowns: place and size on screen, nearness; how far they bend
vec2 go = vec2(0), go2 = vec2(0); float turn = 0., cloud = 0.;
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
vec2 sway(vec2 q) { vec2 o = vec2(0); float s = length(uRX) / length(uRY); for (int i = 0; i < 6; i++) { if (i >= uLeaves) break; vec4 L = uLeaf[i]; vec2 d = (q - L.xy) * vec2(s, 1) / L.z; float r = length(d); if (r > 1.) continue; float w = smoothstep(1., .62, r), k = L.w; for (int j = 0; j < 5; j++) w *= step(found(q + (j < 1 ? vec2(0) : vec2(j < 3 ? .035 : -.035, (j & 1) == 0 ? .05 : -.05))), k);
    o += w * uWind[i] * vec2(sin(uTime * 1.15 + d.x * 2.3 + float(i) * 2.1) + .45 * sin(uTime * 2.6 + d.x * 6. + d.y * 4.), .7 * sin(uTime * 1.45 + d.x * 4.2 - d.y * 2. + float(i)) + .3 * sin(uTime * 3.1 + d.y * 7.)); } return o; }
// Slope of the water: small waves, and now and then a drop from the trees.
vec2 waves(vec2 x) { vec2 g = vec2(0); for (int i = 0; i < 4; i++) { float s = float(i), a = s * 2.1 + .4; vec2 d = vec2(cos(a), sin(a)); g += d * cos(dot(d, x) * (3.1 + s * 2.7) + uTime * (1.2 + s * .55) + s * 1.7); } g *= .0008 * (.35 + 1.3 * vnoise(x * .4 + uTime * .13));
  vec2 c = floor(x / 1.3); float n = uTime * .2 + h2(c + 3.1) * 7., k = floor(n), t = fract(n) * 5.; if (h2(c + k * 1.7) > .5 && t < 2.2) { vec2 v = x - (c + .3 + .4 * vec2(h2(c + k * 2.3), h2(c - k * 1.9))) * 1.3; float r = length(v) + 1e-4, z = (r - t * .2) / .03; g += v / r * sin(z * 1.7) * exp(-z * z * .3 - t * 1.7) * .012 * smoothstep(0., .08, t); } return g; }
// The moon stays where it is.
float sky(vec3 d) { return uOut * (1. - smoothstep(.993, .9982, dot(normalize(d), vec3(-.5271, .3374, -.7801)))); }
void ground(vec3 d, float n) { float lx = length(uRX), ly = length(uRY); // wet road, drive, pool
  if (d.y < -.004) for (int i = 0; i < 3; i++) { float k = (uE.y - (i == 0 ? .012 : i == 1 ? .05 : .09)) / -d.y, w = 0.; if (abs(n * k - 1.) > .025) continue; vec2 x = uE.xz + d.xz * k;
    if (i == 2) w = step(abs(x.x - 6.25), 2.9) * step(abs(x.y - 6.16), 1.5) * 1.6; else { float o = i == 0 ? step(abs(x.y - 14.75), 3.8) : step(abs(x.x + .6), 3.) * step(abs(x.y - 7.1), 2.36), a = i == 0 ? .4 : .43; if (o > 0.) w = smoothstep(a, a + .22, vnoise(x * vec2(.34, .8)) * .65 + vnoise(x * vec2(1.3, 2.7)) * .35) * smoothstep(40., 20., k); }
    if (w > 0.) { vec2 g = waves(x) * w, f = normalize(d.xz); go = vec2(dot(g, vec2(-f.y, f.x)) * .35 / lx, dot(g, f) / ly) * 2.; } return; } }
void screen(vec3 d, float n) { float lx = length(uRX), ly = length(uRY);
  float k = (-7.674 - uE.x) / min(d.x, -1e-4); if (d.x < -.1 && k > 0. && abs(n * k - 1.) < .03) { vec3 P = uE + d * k; vec2 a = vec2(-1.181 - P.z, P.y - 1.85), e = vec2(.82, -.57), f = vec2(.57, .82); if (abs(a.x + .091) < .93 && abs(a.y) < .5) {
    vec2 u = vec2(dot(a, e), dot(a, f) / .48); float r = length(u), p1 = fract(uTime * .09), p2 = fract(p1 + .5), s = .62 / (1. + r * 5.) * smoothstep(1.05, .7, r); for (int i = 0; i < 2; i++) { float t = ((i == 0 ? p1 : p2) - .5) * s; vec2 v = vec2(u.x * cos(t) - u.y * sin(t), u.x * sin(t) + u.y * cos(t)) - u, b = e * v.x + f * v.y * .48; vec3 D = vec3(0, b.y, -b.x); vec2 m = vec2(dot(D, uRX) / (lx * lx), dot(D, uRY) / (ly * ly)) / k; if (i == 0) go = m; else go2 = m; } turn = abs(p1 * 2. - 1.); } } }
void alive(vec2 q, float n) { vec3 d = uRZ + uRX * q.x + uRY * q.y; if (n < .004) { cloud = sky(d); return; } if (d.y < -.004) ground(d, n); if (go == vec2(0)) screen(d, n); }`;
// ... then every point takes what the grid found, looks whether it is true there, and searches itself where it is not.
const FS = SEEK + `uniform sampler2D uA, uB, uG; uniform vec2 uTex; // pictures, the grid; size of the texture a picture lies in
` + PIC + `
` + LIVING + `
float found(vec2 q) { vec4 g = textureLod(uG, q / uCrop * .5 + .5, 0.); return uMix.x < .5 ? g.x : g.z; }
// Clouds: two pictures of the sky slide along and take turns. Close to leaves and roofs, and around the moon, the sky keeps still.
float drift(sampler2D R, vec2 q) { float w = 0.; if (cloud > .01) for (int i = 0; i < 8; i++) { float a = float(i) * .785398; w += step(textureLod(R, (q + vec2(cos(a), sin(a) * 1.7) * (i % 2 == 0 ? .022 : .05)) * vec2(.5, -.5) + .5, 0.).r, .002); } return w * .125 * cloud; }
vec4 look(sampler2D S, sampler2D T, sampler2D R, vec3 D, vec3 P[3], vec2 G, float other, float share) {
  if (G.y < .02 && other > .98) return vec4(0); // hidden in this picture, in plain sight in the other one
  float g, w = 1.; vec2 q = AT(G.x); if (G.y < .98 || abs(DEEP(q) - G.x) > .01 * P[2].x) { vec2 r = seek(T, R, D, P); q = AT(r.x); w = r.y; G.x = r.x; }
  w *= share; vec3 k; float s = G.x < .004 * P[2].x ? drift(R, q) : 0.; if (s > .01) { float a = fract(uTime * .05), b = fract(a + .5); vec2 v = vec2(.1, .01) * s; k = mix(plain(S, q + v * (a - .5)), plain(S, q + v * (b - .5)), abs(a * 2. - 1.)); } else { k = pic(S, q + go); if (turn > 0.) k = mix(k, pic(S, q + go2), turn); } return vec4(k * w, w); }
void main() {
  vec3 m = vec3(vP * uCrop, 1); if (uTime >= 0. && uLeaves > 0) m.xy += sway(m.xy); vec4 G = textureLod(uG, m.xy / uCrop * .5 + .5, 0.), c = vec4(0); float t = smoothstep(.2, .8, uMix.x); if (uTime >= 0.) alive(m.xy, t < .5 ? G.x : G.z);
  if (t < 1.) c += look(uA, uAd, uAr, uMA * m, uPA, G.xy, t > 0. ? G.w : 0., 1. - t);
  if (t > 0.) c += look(uB, uBd, uBr, uMB * m, uPB, G.zw, t < 1. ? G.y : 0., t);
  c.rgb /= max(c.a, 1e-5); uvec2 g = uvec2(gl_FragCoord.xy) + uvec2(uMix.z * 7919., uMix.z * 6007.); g = 1103515245u * ((g >> 1u) ^ g.yx); uint h = 1103515245u * (g.x ^ (g.y >> 3u)); float n = float(h >> 8) / 16777216. - .5;
  o = vec4((c.rgb + n * mix(.022, .01, dot(c.rgb, vec3(.3)))) * uMix.y, 1); }`;

// ---- The exact shape ----
// The film comes with the shape of everything it shows (cine_shape.py). The card draws it for the view on screen and for the
// two pictures: then every point knows at once where it lies in them and whether they see it, and edges stay as they were rendered.
const NEAR = ".05", SOLID_VS = `#version 300 es
precision highp float; layout(location=0) in vec3 aP; uniform mat3 uL; uniform vec3 uT, uE, uU, uV, uW; // a moving part's turn and place; eye, lines of sight
void main() { vec3 v = uL * aP + uT - uE; float z = dot(v, uW); gl_Position = vec4(dot(v, uU), dot(v, uV), z - 2. * ${NEAR}, z); }`;
const SOLID_FS = `#version 300 es
precision mediump float; uniform float uWho; out vec4 o; void main() { o = vec4(uWho); }`;
// The soft rim of a thing belongs to it: beside an edge the nearer side counts. Even surfaces have none, there nearness runs straight.
const POINTS = `precision highp sampler2D; float near(sampler2D T, vec2 u) { return (1. - textureLod(T, u, 0.).r) / ${NEAR}; } // 1 / distance
// Something nearer begins between here and there: it is a jump, and the other side does not go down as steeply, as it does where a round thing turns away.
#define BEGINS(there, other) (there - own > max(lim, 2. * (own - other)))
vec3 rim(sampler2D T, vec2 p, vec2 e, out float own) { own = near(T, p); vec3 r = vec3(own, p); vec2 x = vec2(e.x, 0), y = vec2(0, e.y); float a = near(T, p - x), b = near(T, p + x), c = near(T, p - y), d = near(T, p + y), lim = .02 * own + 1e-4;
  if (BEGINS(a, b)) r = vec3(a, p - x); if (b > r.x && BEGINS(b, a)) r = vec3(b, p + x); if (c > r.x && BEGINS(c, d)) r = vec3(c, p - y); if (d > r.x && BEGINS(d, c)) r = vec3(d, p + y); return r; }
`;
// Once for each picture: its nearness, every thing with its rim, three points wide, where the colours of two things run together.
// Smoothed between two points it fits no thing at all just there, so that such places are taken from the other picture.
// The light around a candle flame belongs to the flame as well, or it would stay behind when the candle moves on.
// Beside it the nearness without rims: for places that no picture shows any better.
const LAYER = `#version 300 es
precision highp float; ` + POINTS + `uniform sampler2D uZ; uniform vec2 uPt; uniform vec4 uGlow[3]; out vec4 o; void main() { vec2 p = gl_FragCoord.xy * uPt; float own = near(uZ, p), r = own, lim = .02 * own + 1e-4;
  for (int i = 0; i < 4; i++) { vec2 e = uPt * (i == 0 ? vec2(1, 0) : i == 1 ? vec2(0, 1) : i == 2 ? vec2(3, 0) : vec2(0, 3)); float a = near(uZ, p - e), b = near(uZ, p + e); if (BEGINS(a, b)) r = max(r, a); if (BEGINS(b, a)) r = max(r, b); }
  for (int i = 0; i < 3; i++) if (uGlow[i].z > own * 1.04 && length((p - uGlow[i].xy) / uPt * vec2(1, .62)) < uGlow[i].w) r = max(r, uGlow[i].z); o = vec4(r, own, 0, 1); }`;
// Leaves, water and clouds are worked out on a coarse grid: how far the leaves bend there, then below the horizon
// where the water bends the light to, above it how freely the clouds may drift (not close to leaves and roofs).
const LIFE = `#version 300 es
precision highp float; precision highp int; ` + POINTS + `in vec2 vP; out vec4 o; uniform sampler2D uZ, uAl, uBl; uniform vec2 uCrop; uniform mat3 uNA[4], uNB[4];
` + LIVING + `
float found(vec2 q) { return near(uZ, q / uCrop * .5 + .5); }
void main() { vec2 q = vP * uCrop, x = vec2(0); vec3 d = uRZ + uRX * q.x + uRY * q.y; if (d.y < -.004) for (int i = 0; i < 3 && go == vec2(0); i++) { ground(d, -d.y / (uE.y - (i == 0 ? .012 : i == 1 ? .05 : .09))); x = go; }
  else if (found(q) < .004) { float w = 1.; vec3 a = uNA[0] * vec3(q, 1), b = uNB[0] * vec3(q, 1); for (int i = 0; i < 36; i++) { float k = float(i / 6); vec2 e = vec2((i % 2 == 0 ? .012 : -.012) * k, float(i % 6 / 2 - 1) * .012); // as far as nothing stands in their way in either picture
      if (max(textureLod(uAl, (a.xy / a.z + e) * .5 + .5, 0.).r, textureLod(uBl, (b.xy / b.z + e) * .5 + .5, 0.).r) > .004) w = min(w, max(0., k - 1.) * .2); } x.x = w * sky(d); }
  o = vec4(uLeaves > 0 ? sway(q) : vec2(0), x); }`;
const SHARP = `precision highp float; precision highp int; ` + POINTS + `in vec2 vP; out vec4 o;
uniform sampler2D uA, uB, uZ, uAl, uBl; // two pictures, A counts more; the shape in this view; nearness in the pictures
uniform bool uFast; uniform vec4 uMix; uniform vec2 uCrop, uFilm, uTex, uPt; // share of B, fade, grain, how nearly the view is A itself; part of the film in view, size of a picture, of the texture it lies in, of a point
uniform mat3 uNA[4], uNB[4]; uniform vec3 uQA[4], uQB[4]; // for what stands still, door, gate, window: line of sight in the picture for a point of the screen, way the camera moved
` + PIC + `
#ifdef LIVELY
uniform sampler2D uWho, uLife; uniform vec4 uBox; ` + LIVING + `
float found(vec2 q) { return 0.; }
vec3 colour(sampler2D S, vec2 q) { if (cloud > 0.) return mix(plain(S, q + go), plain(S, q + go2), turn); vec3 c = pic(S, q + go); if (turn > 0.) c = mix(c, pic(S, q + go2), turn); return c; }
vec3 second(sampler2D S, vec2 q) { return uFast && cloud <= 0. && turn <= 0. ? plain(S, q + go) : colour(S, q); }
#else
#define colour pic
vec3 second(sampler2D S, vec2 q) { return uFast ? plain(S, q) : pic(S, q); }
#endif
// Does a picture show the place at q, whose nearness there is z?
float sees(sampler2D L, vec2 q, float z) { float e = max(abs(q.x), abs(q.y)), d = .012 * z + 3e-4; if (e > 1.) return .004; vec2 l = abs(textureLod(L, q * .5 + .5, 0.).rg - z); return l.x < d ? smoothstep(1., .98, e) + .004 : l.y < d ? 2e-5 : 0.; } // the last: only beside the edge of something else
// No picture shows the place clean. Half: this one shows it, but right beside the edge of something nearer. That is right where the edge has hardly moved;
// else it is clean a few points aside, and through a narrow gap at the same place of the gap. Otherwise that thing hides it:
// what it stands before comes from the nearest place beside it, on either side of the way it has moved. d: how badly the answer fits.
#define FITS(q, c) (abs(textureLod(L, (q) * .5 + .5, 0.).c - z) < .02 * z)
vec2 beyond(sampler2D L, mat3 A, vec3 a, vec3 M, vec2 q, float z, bool half_, out float d) { vec3 v = A * M + a * textureLod(L, q * .5 + .5, 0.).r; vec2 e = v.xy / v.z, s = e - q; float l = length(s * uFilm); vec2 u = s / max(l, 1e-3); d = .02;
  if (half_ && (l < 6. || FITS(q + 2.8 * u, g) && FITS(q - 2.8 * u, g) && !FITS(q + 8. * u, r) && !FITS(q - 8. * u, r))) return q;
  d = .01; for (float k = 8.; k < (half_ ? 9. : 140.); k *= 2.) { if (FITS(q + k * u, r)) return q + k * u; if (FITS(q - k * u, r)) return q - k * u; }
  d = .02; if (FITS(e, g)) return e; if (half_) return q; d = 1.; return e + 8. * u; } // at last whatever begins beyond its edge
void main() {
  vec3 m = vec3(vP * uCrop, 1); float own;
#ifdef LIVELY
  vec4 L = uTime < 0. ? vec4(0) : textureLod(uLife, vP * .5 + .5, 0.); m.xy += L.xy;
#endif
  vec2 p = m.xy / uCrop * .5 + .5; vec3 r = rim(uZ, p, uPt, own);
#ifdef LIVELY
  if (uTime >= 0.) { vec3 d = uRZ + uRX * m.x + uRY * m.y; if (r.x < .004) { if (d.y > 0. && L.z > .01) { // clouds: two pictures of the sky slide along and take turns
      float f = fract(uTime * .05); vec2 v = vec2(.1, .01) * L.z; cloud = L.z; go = v * (f - .5); go2 = v * (fract(f + .5) - .5); turn = abs(f * 2. - 1.); } } else if (abs(uE.y + d.y / r.x - .05) < .06) go = L.zw; else screen(d, r.x); }
#endif
  // The thing in front first. On its rim its colour has run into what lay behind it in the picture: there comes what lies behind it now.
  float share = smoothstep(.2, .8, uMix.x); vec2 off = (p - r.yz) * 7. * uCrop; bool edge = r.x != own; vec3 c, front, last;
  for (int n = 0; n < 2; n++) { mat3 A = uNA[0], B = uNB[0]; vec3 a = uQA[0], b = uQB[0], M = vec3((r.yz * 2. - 1.) * uCrop, 1), v; float wa, wb = 0., za, zb; vec2 qa, qb;
#ifdef LIVELY
    if (all(lessThan(abs(p - uBox.xy), uBox.zw))) { int g = int(textureLod(uWho, r.yz, 0.).r * 3. + .5); if (g > 0) { A = uNA[g]; B = uNB[g]; a = uQA[g]; b = uQB[g]; } }
#endif
    v = A * M + a * r.x; za = 1. / v.z; qa = v.xy * za; za *= r.x; wa = max(sees(uAl, qa, za), uMix.w); if (edge) { v = A * m + a * r.x; qa = v.xy / v.z; }
    if (share > 0. || wa < .9) { v = B * M + b * r.x; zb = 1. / v.z; qb = v.xy * zb; zb *= r.x; wb = sees(uBl, qb, zb); if (edge) { v = B * m + b * r.x; qb = v.xy / v.z; } }
    if (wa + wb < 1e-4) { if (edge) { if (wa + wb == 0.) { r = vec3(own, p); edge = false; n = -1; continue; } } else { // the rim is not to be seen there at all
      float da = 9., db = 9.; vec2 ea = qa, eb = qb; bool none = wa + wb == 0.; if (none || wa > 0.) ea = beyond(uAl, A, a, M, qa, za, !none, da); if (none || wb > 0.) eb = beyond(uBl, B, b, M, qb, zb, !none, db);
      bool fits = min(da, db) < .03; if (n == 1 && !fits) { c = front; break; } if (fits || none) { qa = ea; qb = eb; wa = da < .015 ? 1. : da < .03 ? .002 : 0.; wb = db < .015 ? 1. : db < .03 ? .002 : 0.; if (!fits) wa = 1.; } } }
    if (wa * wb > 0. || uMix.w > 0.) { wa *= 1. - share; wb *= max(share, .002); }
    c = vec3(0); if (wa > .015 * wb) c = wa * colour(uA, qa); else wa = 0.; if (wb > .015 * wa) c += wb * second(uB, qb); else wb = 0.; c /= wa + wb;
    if (n == 1) { c = clamp(front + .75 * (1. - uMix.w) * (c - last), min(front, c), max(front, c)); break; } if (!edge || own < .004 || uMix.w > .99) break;
    { v = A * m + a * own; vec3 w = B * m + b * own; if (max(length((v.xy / v.z - qa) * uFilm), share > 0. ? length((w.xy / w.z - qb) * uFilm) : 0.) < 4.) break; } // it has hardly moved against the thing
    front = c; qa += off; qb += off; wa = wa > 0. ? wa * step(textureLod(uAl, qa * .5 + .5, 0.).r, za * .96) : 0.; wb = wb > 0. ? wb * step(textureLod(uBl, qb * .5 + .5, 0.).r, zb * .96) : 0.; if (wa + wb == 0.) break; // what lay behind it cannot be told
    last = ((wa > 0. ? wa * plain(uA, qa) : vec3(0)) + (wb > 0. ? wb * plain(uB, qb) : vec3(0))) / (wa + wb); r = vec3(own, p); edge = false; }
  vec2 g = fract((gl_FragCoord.xy + uMix.z * vec2(79.2, 60.1)) * vec2(.7548777, .5698403)); g += dot(g, g.yx + 19.19); o = vec4((c + (fract(g.x * g.y * 95.43) - .5) * mix(.022, .01, dot(c, vec3(.3)))) * uMix.y, 1); }`;

// Light that lives: crystals flash as the camera passes, lamps glow through the haze, flames flicker, dust floats in the rooms.
// Each is a small quad at its real place in the villa; the depth of the picture says whether anything stands in front of it.
const GLINT_VS = `#version 300 es
precision highp float; precision highp int; layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; // place, seed; colour, kind (0 crystal, 1 lamp, 2 flame, 3 dust) + group of lamps / 10
uniform vec3 uE, uU, uV, uW, uIn; uniform vec2 uHalf; uniform float uTime, uLamp[5]; uniform sampler2D uG; uniform vec3 uMix; out vec2 vQ; flat out vec4 vC; // eye, right, up, ahead; fade, how much indoors; half the size of the canvas
float seen(vec2 n, float k) { float s = 0.; vec2 e = 4. / uHalf; for (int i = 0; i < 5; i++) { vec4 g = textureLod(uG, (n + (i < 1 ? vec2(0) : vec2(i < 3 ? e.x : -e.x, (i & 1) == 0 ? e.y : -e.y))) * .5 + .5, 0.); s += step(uMix.x < .5 ? g.x : g.z, k); } return s * .2; }
void main() { int kind = int(aC.w), id = gl_VertexID; vec3 p = aP.xyz, c = aC.rgb; float s = aP.w, near = .05;
  if (kind == 3) { vec3 L = vec3(4.6, 2.8, 4.6), o = uE + uW * 2.1; p = o + (fract(p + vec3(.011, .006 + .006 * s, .009) * uTime + .03 * sin(uTime * vec3(.31, .23, .27) + s * 40.) - o / L) - .5) * L; near = 0.; } else if (kind == 1) near = .14;
  vec3 v = p - uE; float z = dot(v, uW); vec2 n = vec2(dot(v, uU), dot(v, uV)) / max(z, .01), R = vec2(0); float b = 0., px = uHalf.y / 540.; vQ = vec2(id & 1, id >> 1) * 2. - 1.; vC = vec4(0); gl_Position = vec4(2, 2, 2, 1); if (z < .22 || abs(n.x) > 1.12 || abs(n.y) > 1.12) return;
  float size = dot(uV, uV) > 0. ? length(uV) * uHalf.y / z : 0.; // points of the canvas for one metre at this place
  if (kind == 0) { vec3 d = normalize(v); float t = fract(dot(d, vec3(sin(s * 91.), cos(s * 57.), sin(s * 33. + 1.))) * 46. + uTime * (.05 + .09 * s) + s * 17.), f = exp(-pow((t - .5) * 18., 2.)); b = f * (.55 + 1.1 * s * s) * smoothstep(26., 6., z); R = vec2(clamp(size * (.03 + .045 * s * s), 4.5 * px, 30. * px) * (.5 + .5 * f)); c = mix(vec3(1, .93, .82), .55 + .45 * cos(6.283 * (s * 7. + dot(d, vec3(9)) + vec3(0, .33, .67))), .38); }
  else if (kind == 1) { b = uLamp[int(fract(aC.w) * 10. + .5)] * .5 * (.96 + .04 * sin(uTime * 1.3 + s * 50.)) * smoothstep(.25, 1.4, z); float r = clamp(size * .26, 7. * px, 120. * px); R = vec2(r * 1.9, r); }
  else if (kind == 2) { float f = .72 + .2 * sin(uTime * 9.1 + s * 50.) * sin(uTime * 5.3 + s * 20.) + .12 * sin(uTime * 17. + s * 70.); b = f * .6; R = vec2(clamp(size * .085, 5. * px, 90. * px)) * (.9 + .2 * f); }
  else { float blur = abs(1. / z - .5) * 5.5; R = vec2((.9 + size * .0011 + blur) * px); b = uIn.y * (.3 + .5 * s) / (1. + blur * blur * .16) * smoothstep(.22, .6, z) * smoothstep(3.6, 2.4, z) * (.7 + .3 * sin(uTime * .6 + s * 60.)); }
  if (b < .004) return; b *= seen(n, 1.04 / max(z - near, .05) + .004) * uIn.x; if (b < .004) return; vC = vec4(c * b, float(kind)); gl_Position = vec4(n + vQ * R / uHalf, 0, 1); }`;
const GLINT_FS = `#version 300 es
precision mediump float; in vec2 vQ; flat in vec4 vC; out vec4 o;
void main() { vec2 q = abs(vQ); float r = length(vQ), a = 0.; int k = int(vC.w + .5);
  if (k == 0) a = exp(-r * r * 26.) + (exp(-q.x * 30.) * max(0., 1. - q.y) + exp(-q.y * 30.) * max(0., 1. - q.x)) * .5 * max(0., 1. - r); else if (k == 1) { float h = max(0., 1. - length(vQ * vec2(1.9, 1.))); a = h * h * h * .8 + exp(-q.y * 46.) * pow(max(0., 1. - q.x), 3.) * .35; } else if (k == 2) { float h = max(0., 1. - r); a = h * h * h; } else a = smoothstep(1., .55, r);
  o = vec4(min(vC.rgb * a, 1.), 1); }`;

const GLINT_VS2 = GLINT_VS.replace("out vec2 vQ;", "out vec2 vQ; " + POINTS).replace(/vec4 g = textureLod\(uG, ([^;]*?), 0\.\); s \+= step\(uMix\.x < \.5 \? g\.x : g\.z, k\);/, "s += step(near(uG, $1), k);");

export async function createFilm(canvas, {name, ver, base = "/assets/3d/villa/film/", still = false, slots = 18, onLost = () => {}, onFail = () => {}}) {
  const q = "?v=" + ver;
  if (!("VideoDecoder" in window && "EncodedVideoChunk" in window)) throw new Error("this browser cannot decode the film");
  const piece = () => ({buf: new Uint8Array(0), n: 0, more: () => {}}), first = piece(), file = i => `${base}${name}-${String(i).padStart(2, "0")}.bin${q}`;
  const request = (P, i, urgent) => { const cut = new AbortController(), run = get(file(i), fill(P), {signal: cut.signal, priority: urgent ? "high" : "low"}); run.catch(() => {}); return {cut, run}; };
  let early = still ? null : request(first, 0, true); // the opening, asked for at once
  const M = await get(base + name + ".json" + q, r => r.json()), N = M.n + M.open, G = M.g, SPAN = G * M.per, TOP = M.h + (M.pad || 0), H = TOP + M.dh;
  const config = {codec: M.codec, codedWidth: M.w, codedHeight: H, colorSpace: {primaries: "bt709", transfer: "iec61966-2-1", matrix: "bt709", fullRange: false}};
  const able = VideoDecoder.isConfigSupported(config), gl = canvas.getContext("webgl2", {alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance"}); if (!gl) { if (early) early.cut.abort(); throw new Error("no WebGL 2"); }

  // ---------- Program and pictures on the card ----------
  // The programs are built side by side in the background; waiting for them at once would hold up the whole page for a second.
  const side = gl.getExtension("KHR_parallel_shader_compile"), program = (vs, fs) => { const p = gl.createProgram(); p.parts = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); return o; }); gl.linkProgram(p); return p; }, built = [UNPACK, ROUGH, FIND, FS, GLINT_FS].map((fs, i) => program(i > 3 ? GLINT_VS : VS, fs));
  const linked = async p => { while (side && !gl.isContextLost() && !gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR)) await sleep(12); return !gl.isContextLost() && gl.getProgramParameter(p, gl.LINK_STATUS); }, faultOf = p => `${gl.getProgramInfoLog(p)} ${p.parts.map(o => gl.getShaderInfoLog(o)).join(" ")}`;
  const [unpack, rough] = built; let uS = null, uN = null, both = null; // see the end: there the programs are finished
  const bare = gl.createVertexArray(); gl.bindVertexArray(bare); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const DW = M.w / 2, DH = M.dh * 2, RW = Math.ceil(DW / 8), RH = Math.ceil(DH / 8), bind = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); };
  const texture = (f, w, h, kind) => { const t = gl.createTexture(); bind(7, t); if (w) gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, kind); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  const target = t => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; }, block = texture(gl.RG8, RW, RH, gl.NEAREST), blockF = target(block);
  // The grid holds a nearness and a certainty for each picture. Without half-float targets every point searches for itself.
  const floats = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float")), STEP = 3; let grid = null; const GRID = (w, h) => { if (grid) { gl.deleteTexture(grid.t); gl.deleteFramebuffer(grid.f); } grid = {w, h, t: texture(floats ? gl.RGBA16F : gl.RGBA8, w, h, floats ? gl.LINEAR : gl.NEAREST)}; grid.f = target(grid.t); };
  const paint = (p, f, w, h, src) => { gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); bind(0, src); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const ring = [...Array(slots)].map(() => ({tex: null, f: -1})), have = new Map(); let lost = false, at = still ? M.open : 0, way = 1, held = -9, busy = false, closed = false;
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); if (!closed) { lost = true; stop(); if (both) onLost(); } });

  // Which pictures are worth keeping: the ones around the camera, more of them ahead than behind.
  const cost = f => { if (f === held || f === held + 1) return 0; const d = (f - at) * way; return d >= -1.01 ? Math.max(0, d) : -d * 2.4; }, num = v => Math.round(v.timestamp / 1000);
  const depth = (s, f) => { gl.useProgram(unpack); gl.uniform3i(uS, DW, M.dh, TOP); paint(unpack, s.deepF, DW, DH, s.tex); gl.useProgram(rough); gl.uniform1i(uN, 8); paint(rough, blockF, RW, RH, s.deep); gl.uniform1i(uN, 3); paint(rough, s.roundF, RW, RH, block); s.deepOf = f; }; // not needed once the exact shape is here
  const put = v => { const f = num(v), c = cost(f); if (closed || lost || have.has(f)) return v.close(); let s = ring[0], worst = -1; for (const r of ring) { const k = r.f < 0 ? 1e9 : cost(r.f); if (k > worst) { worst = k; s = r; } } if (c >= worst) return v.close(); if (s.f >= 0) have.delete(s.f); if (!s.tex) { s.tex = texture(0, 0, 0, gl.LINEAR); s.deep = texture(gl.R8, DW, DH, gl.LINEAR); s.deepF = target(s.deep); s.round = texture(gl.RG8, RW, RH, gl.NEAREST); s.roundF = target(s.round); }
    try { bind(7, s.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);
      s.deepOf = -1; if (!(solid && solid.ready)) depth(s, f); s.f = f; have.set(f, s); seen = true; } catch (e) { s.f = -1; } finally { v.close(); } };

  // ---------- Decoder: always one closed group of pictures at a time ----------
  // It hands out the last pictures of a group only when more follow. A flush would do as well, but after it Chrome on Windows
  // builds its decoder anew, and for 50 ms everything stands still. So the first picture of the group beside comes after them,
  // which is needed next in most cases. A decoder that wants to see even more than that gets its flush.
  // Decoding and the way up to the card are spread out, a picture or two with each frame on screen (one more in fast motion): a whole group at once
  // would make the tour stumble. Only when the camera waits for a picture everything goes at once.
  const todo = [], waiting = []; let wake = null; const beaten = () => new Promise(r => wake = r), keep = v => { if (closed) return v.close(); owed.delete(num(v)); news = performance.now(); waiting.push(v); if (pace() > 2) beat(); };
  const owed = new Set(), fed = {g: -1, i: 0}, halt = () => { for (const c of todo.splice(0)) owed.delete(num(c)); fed.g = -1; }; let stubborn = false, news = 0; // owed: given to the decoder and not back yet; fed: how far it got, group and pictures
  const pace = () => { let n = 0; for (let f = Math.floor(at) + (way > 0 ? 1 : 0); n < 4 && have.has(f); f += way) n++; return n < 1 || !have.has(Math.floor(at)) ? 99 : (n < 4 ? 2 : 1) + (speed > 30 ? 1 : 0); };
  const drop = test => { for (let i = waiting.length; i--;) if (test(num(waiting[i]))) waiting.splice(i, 1)[0].close(); };
  const beat = () => { if (todo.length && todo.every(v => cost(num(v)) > slots + 8)) halt(); // the visitor jumped elsewhere
    try { for (let n = pace(); n > 0 && todo.length; n--) dec.decode(todo.shift()); } catch (e) { halt(); }
    drop(f => (f - at) * way < -1.01 || cost(f) > slots + 8); // the camera has left it behind, or went elsewhere
    for (let k = 0; both && waiting.length && k < pace(); k++) { let i = 0, m = 1e9, w = 0; waiting.forEach((v, j) => { const c = cost(num(v)); if (c < m) { m = c; i = j; } }); for (const r of ring) w = Math.max(w, r.f < 0 ? 1e9 : cost(r.f)); if (m >= w) break; put(waiting.splice(i, 1)[0]); }
    if (both && pace() > 2) drop(() => true); // the others wait for their turn, so that none is decoded twice
    if (wake) { const w = wake; wake = null; w(); } };
  const hide = () => { if (document.hidden) drop(() => true); }; document.addEventListener("visibilitychange", hide); // a phone may take the decoder away meanwhile
  let dec = null, faults = 0, seen = false; const stop = () => { closed = true; for (const job of [early, ...asked.values()]) if (job) job.cut.abort(); document.removeEventListener("visibilitychange", hide); todo.length = 0; for (const v of waiting.splice(0)) v.close(); if (wake) wake(); try { if (dec && dec.state !== "closed") dec.close(); } catch (e) {} dec = null; };
  const decoder = () => { if (dec && dec.state === "configured") return dec; try { if (dec && dec.state !== "closed") dec.close(); } catch (e) {} dec = new VideoDecoder({output: keep, error: () => {}}); dec.configure(config); owed.clear(); fed.g = -1; return dec; };
  // What is here of the film: every piece holds M.per groups; ends: how many bytes it takes until each of them is complete.
  const data = M.pieces.map((p, i) => i ? piece() : first), ends = M.pieces.map(p => { let o = 0; const e = []; p.s.forEach((s, i) => { o += s; if (i % G === G - 1 || i === p.s.length - 1) e.push(o); }); return e; }), bytes = ends.map(e => e[e.length - 1]);
  const groupOf = f => Math.max(0, Math.min(Math.ceil(N / G) - 1, Math.floor(f / G))), here = g => data[Math.floor(g / M.per)].n >= ends[Math.floor(g / M.per)][g % M.per];
  const feed = (g, to) => { const p = Math.floor(g / M.per), P = M.pieces[p], i0 = g % M.per * G, end = Math.min(i0 + to, P.s.length); let o = 0, i = fed.g === g ? i0 + fed.i : i0; for (let k = 0; k < i; k++) o += P.s[k]; for (; i < end; i++) { const f = p * SPAN + P.t[i]; owed.add(f); todo.push(new EncodedVideoChunk({type: i === i0 ? "key" : "delta", timestamp: f * 1000, duration: 1000, data: data[p].buf.subarray(o, o + P.s[i])})); o += P.s[i]; } fed.g = g; fed.i = end - i0; };
  async function group(g) {
    const d = decoder(), due = () => { for (const f of owed) if (groupOf(f) === g) return true; return false; }; if (fed.g === g && fed.i >= G) fed.g = -1; feed(g, G); if (!stubborn) { const k = [g + way, g - way].find(k => k >= 0 && k <= groupOf(N) && here(k)); if (k === undefined) fed.g = -1; feed(k === undefined ? g : k, 1); }
    if (pace() > 2) beat(); while (todo.length) await beaten(); if (closed) return; if (d.state !== "configured") throw new Error("the decoder has gone"); news = performance.now(); let n = 0;
    while (!stubborn && fed.g >= 0 && due()) { await beaten(); if (closed) return; if (d.state !== "configured") throw new Error("the decoder has gone"); if (++n > 12 && performance.now() - news > 400) stubborn = true; }
    if (stubborn) { await d.flush(); owed.clear(); fed.g = -1; } while (waiting.length) await beaten(); }
  // The next picture we want and do not have. A full ring takes it only if it is worth more than one it holds.
  const AHEAD = [0, 1, 2, 4, 6, 8, 10, 12, 14], BACK = [1, 0, -1, -3, -5, -7, -9, -11, -13];
  const next = () => { const i0 = Math.floor(at); let worst = 1e9; if (have.size >= slots) { worst = 0; for (const f of have.keys()) worst = Math.max(worst, cost(f)); } for (const k of way > 0 ? AHEAD : BACK) { const f = i0 + k; if (f >= 0 && f < N && !have.has(f) && cost(f) < worst && here(groupOf(f))) return f; } return -1; };
  async function pump() {
    if (busy) return; busy = true;
    for (let f; !closed && (f = next()) >= 0;) { const was = at; let bad = false; try { await group(Math.floor(f / G)); bad = !have.has(f) && at === was; } catch (e) { bad = true; } if (closed) break; if (!bad) faults = 0; else if (++faults > (seen ? 9 : 4)) { stop(); if (seen) onLost(); else if (both) onFail(new Error("the film cannot be decoded here")); } else await sleep(Math.min(3000, 40 * 2 ** faults)); }
    busy = false;
  }

  // ---------- Pieces: from the place the visitor is at, outwards ----------
  // The first few come with the opening. The rest follows once the house is lit, so that the camera need not wait for a room;
  // on a phone, a slow line or with a data saver only when the tour begins.
  const link = navigator.connection || {}, eager = name === "wide" && !link.saveData && !/2g|3g/.test(link.effectiveType || ""), asked = new Map(); let lines = 0, most = 1; for (const P of data) P.more = pump;
  const pieceOf = f => Math.max(0, Math.min(M.pieces.length - 1, Math.floor(f / SPAN))), whole = i => data[i].n >= bytes[i], over = i => at >= M.open && (i + 1) * SPAN <= M.open; // over: only the opening needed it
  function ask(i) {
    const job = !i && early || request(data[i], i, i === pieceOf(at)); if (!i) early = null; asked.set(i, job); lines++;
    job.run.then(() => { if (!whole(i)) throw new Error("a piece of the film was cut short"); pump(); })
      .catch(async e => { if (closed || job.cut.signal.aborted) return; if (!have.size) { stop(); return onFail(e); } await sleep(4000); if (asked.get(i) === job) asked.delete(i); })
      .finally(() => { lines--; if (!job.cut.signal.aborted) fetchMore(); });
  }
  function fetchMore() {
    if (closed) return; const c = pieceOf(at), stays = i => { const d = (i - c) * way; return d >= 0 && d < 3; }, waits = !whole(c);
    // The visitor waits for this piece: it has the line to itself until his place in it is here. What is far from it steps aside,
    // and is not asked for again until this piece is complete: asking and calling off in turn would never end.
    if (waits) {
      for (const [i, job] of asked) { if (whole(i) || stays(i)) continue; asked.delete(i); job.cut.abort(); if (!i) document.querySelectorAll(`link[rel="preload"][href="${file(0)}"]`).forEach(l => l.remove()); }
      if (!asked.has(c)) return ask(c); if (data[c].n < bytes[c] / 2 || !here(groupOf(at))) return;
    }
    while (lines < 3 && asked.size < most) { let best = -1, bk = 1e9; for (let i = 0; i < M.pieces.length; i++) { if (asked.has(i) || over(i) || waits && !stays(i)) continue; const d = (i - c) * way, k = d >= 0 ? d : -d * 2.5; if (still && d) continue; if (k < bk) { bk = k; best = i; } } if (best < 0) return; ask(best); }
  }
  // How far the film can run from here without a gap, in the direction of b.
  const reach = (a, b) => { const s = b >= a ? 1 : -1, z = groupOf(b); let g = groupOf(a); if (!here(g)) return a; while (g !== z && here(g + s)) g += s; return g === z ? b : s > 0 ? Math.min(b, (g + 1) * G - 1.01) : Math.max(b, g * G); };

  // ---------- The exact shape ----------
  let solid = null, shaping = null; // everything that belongs to it, once it is here; until then the depth in the film has to do
  async function shape() {
    const S = M.shape, z = await get(`${base}${name}.geo${q}`, r => r.arrayBuffer(), {priority: "low"}), raw = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()), nv = S.v, ni = S.i, P = new Float32Array(nv * 3), I = new Uint32Array(ni); if (raw.length !== nv * 9 + ni * 3) throw new Error("the shape was cut short");
    for (let k = 0; k < 3; k++) for (let i = 0, v = 0, o = k * nv * 3; i < nv;) { for (const e = Math.min(nv, i + 150000); i < e; i++) { const d = raw[o + i] | raw[o + nv + i] << 8 | raw[o + 2 * nv + i] << 16; v += d & 1 ? -(d + 1 >> 1) : d >> 1; P[i * 3 + k] = v / S.unit; } await sleep(0); }
    for (let i = 0, top = 0, o = nv * 9; i < ni;) { for (const e = Math.min(ni, i + 200000); i < e; i++) { const b = raw[o + i] | raw[o + ni + i] << 8 | raw[o + 2 * ni + i] << 16; I[i] = top - b; if (!b) top++; } await sleep(0); } if (closed) return;
    const ps = []; for (const [vs, fs] of [[SOLID_VS, SOLID_FS], [GLINT_VS2, GLINT_FS], [VS, LAYER], [VS, LIFE], ...["", "#define LIVELY\n"].map(d => [VS, "#version 300 es\n" + d + SHARP])]) { const p = program(vs, fs); if (!await linked(p)) throw new Error("shape: " + faultOf(p)); ps.push(p); if (closed) return; } // one at a time: all at once they would hold up the opening
    const v = gl.createVertexArray(), pb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, P, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); gl.bindVertexArray(bare);
    const at = p => { const m = {}; gl.useProgram(p); return n => n in m ? m[n] : m[n] = gl.getUniformLocation(p, n); }, U = ps.map(at); for (const i of [3, 4, 5]) { const u = U[i]; gl.useProgram(ps[i]); ["uA", "uB", "uZ", "uAl", "uBl", "uWho", "uLife"].forEach((n, i) => gl.uniform1i(u(n), i)); gl.uniform2f(u("uFilm"), M.w, M.h); gl.uniform2f(u("uTex"), M.w, H); } gl.useProgram(ps[1]); gl.uniform1i(U[1]("uG"), 2); gl.useProgram(ps[2]); gl.uniform1i(U[2]("uZ"), 0); gl.uniform2f(U[2]("uPt"), 1 / M.w, 1 / M.h);
    const floor = (w, h) => { const t = texture(gl.DEPTH_COMPONENT24, w, h, gl.NEAREST), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); return {t, f, w, h}; };
    const made = {ps, U, v, pb, ib, floor, whole: floor(M.w, M.h), maps: [0, 1, 2, 3].map(() => { const t = texture(gl.RG16F, M.w, M.h, gl.LINEAR); return {t, f: target(t), j: -1, used: 0}; }), here: null, turn: 0, ready: false}; solid = made;
    // A card finishes a program only when it draws with it for the first time. That happens here, one after the other and out of sight.
    const t = texture(gl.RGBA8, 4, 4, gl.NEAREST), f = target(t); sizeShape(); for (const p of ps) { await sleep(40); if (closed || lost) break; const j = pieceOf(held) * SPAN; if (p === ps[0]) { form(made.here, cams[j], j, view, true); continue; } gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, 4, 4); for (let k = 0; k < 7; k++) bind(k, made.maps[0].t); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.deleteFramebuffer(f); gl.deleteTexture(t); if (closed || lost) return;
    for (const b of [made.whole.f, made.here.fw, made.here.lf, made.maps[0].f]) { gl.bindFramebuffer(gl.FRAMEBUFFER, b); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("this card cannot draw into them"); } made.ready = true;
  }
  // As large as the canvas: the shape as this view sees it, and what in it moves on its own.
  function sizeShape() { const s = solid; if (!s || s.here && s.here.w === api.w && s.here.h === api.h) return; clearShape(s.here); const h = s.here = s.floor(api.w, api.h); h.who = texture(gl.R8, api.w, api.h, gl.NEAREST); h.fw = target(h.who); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, h.t, 0); h.lw = Math.ceil(api.w / 5); h.lh = Math.ceil(api.h / 5); h.life = texture(gl.RGBA16F, h.lw, h.lh, gl.LINEAR); h.lf = target(h.life); }
  function clearShape(m) { if (m) { for (const t of [m.t, m.who, m.life]) if (t) gl.deleteTexture(t); for (const f of [m.f, m.fw, m.lf]) if (f) gl.deleteFramebuffer(f); } }
  // Door, gate and window: how they stand in picture f (a fraction: between two); the turn about its post and the way along its rail.
  const movesAt = f => { const i = Math.floor(f), a = M.moves[Math.min(N - 1, i)], b = M.moves[Math.min(N - 1, i + 1)]; return a.map((v, k) => v + (b[k] - v) * (f - i)); }, part = (g, m) => { const c = g === 1 ? Math.cos(m[0]) : 1, s = g === 1 ? Math.sin(m[0]) : 0; return {L: [c, 0, -s, 0, 1, 0, s, 0, c], T: g === 1 ? [-1.9 * s, 0, 1.9 - 1.9 * c] : [g > 1 ? m[g - 1] : 0, 0, 0]}; };
  // Draws the shape into its depth: seen with the camera c of picture f, as far as the pieces of the film around it need it.
  function form(to, c, f, crop, who) {
    const s = solid, u = s.U[0], A = c.slice(3, 6).map(v => v * crop[0]), B = c.slice(6, 9).map(v => v * crop[1]), Z = c.slice(9), by = cross(B, Z), D = 1 / dot(A, by), need = 1 << (Math.floor(f) >> 5) | 1 << (Math.min(N - 1, Math.ceil(f)) >> 5), mv = movesAt(f);
    gl.useProgram(s.ps[0]); gl.bindFramebuffer(gl.FRAMEBUFFER, who ? to.fw : to.f); gl.viewport(0, 0, to.w, to.h); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.clearBufferfv(gl.DEPTH, 0, [1]); if (who) gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.bindVertexArray(s.v); gl.uniform3f(u("uE"), c[0], c[1], c[2]); gl.uniform3f(u("uU"), ...by.map(v => v * D)); gl.uniform3f(u("uV"), ...cross(Z, A).map(v => v * D)); gl.uniform3f(u("uW"), ...cross(A, B).map(v => v * D));
    let g = -1, a = 0, n = 0; const go = () => { if (n) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, a * 4); n = 0; }; for (const r of M.shape.ranges) { if (!(r[2] & need)) continue; if (r[3] !== g) { go(); g = r[3]; const m = part(g, mv); gl.uniformMatrix3fv(u("uL"), false, m.L); gl.uniform3f(u("uT"), ...m.T); gl.uniform1f(u("uWho"), g / 3); } if (n && r[0] === a + n) n += r[1]; else { go(); a = r[0]; n = r[1]; } } go();
    gl.bindVertexArray(bare); gl.disable(gl.DEPTH_TEST);
  }
  // The nearness of everything in a picture of the film; the last few are kept.
  const mapOf = (m, j) => { const s = solid; form(s.whole, cams[j], j, [1, 1], false);
    const C = cams[j], glow = (M.sparks ? M.sparks.flames : []).map(p => { const d = [p[0] - C[0], p[1] - C[1], p[2] - C[2]], z = dot(C, d, 9), x = dot(C, C.slice(3, 6), 3), y = dot(C, C.slice(6, 9), 6); return z > .2 ? [dot(C, d, 3) / x / z * .5 + .5, dot(C, d, 6) / y / z * .5 + .5, 1 / z, 5 + .009 * M.w / Math.sqrt(x) / z] : [0, 0, 0, 0]; }).sort((a, b) => b[2] - a[2]);
    gl.useProgram(s.ps[2]); gl.uniform4fv(s.U[2]("uGlow[0]"), [0, 1, 2].flatMap(i => glow[i] || [0, 0, 0, 0])); paint(s.ps[2], m.f, M.w, M.h, s.whole.t); m.j = j; m.used = ++s.turn; };
  const formOf = (j, other) => { const s = solid; let m = s.maps.find(m => m.j === j); if (!m) mapOf(m = s.maps.filter(m => m.j !== other).sort((a, b) => a.used - b.used)[0], j); m.used = ++s.turn; return m; };
  // Is the screen with the galaxy in view?
  const galaxy = (E, X, Y, Z, lx, ly) => { const d = [-7.674 - E[0], 1.85 - E[1], -1.09 - E[2]], z = dot(d, Z); return z > 0 && Math.abs(dot(d, X) / z - dot(Z, X)) / (lx * lx) < 1 + 1.1 / (lx * z) && Math.abs(dot(d, Y) / z - dot(Z, Y)) / (ly * ly) < 1 + 1.1 / (ly * z); };
  // How many pictures a second the camera passes. In fast motion the second picture is taken as it is, that saves time nobody sees.
  let lastF = 0, lastT = 0, speed = 0; const pictures = f => { const now = performance.now(), d = now - lastT; if (d > 0) { speed += (Math.min(99, Math.abs(f - lastF) / d * 1000) - speed) * Math.min(1, d / 80); lastF = f; lastT = now; } return speed; };
  // Does part k (door, gate, window) stand elsewhere in one of the pictures? And the part of the canvas in which such parts lie: middle, half the size.
  const stirs = (k, mt, a, b) => Math.abs(M.moves[a][k] - mt[k]) + Math.abs(M.moves[b][k] - mt[k]) > 1e-5;
  const moving = (c, mt, a, b) => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; const E = c.slice(0, 3), X = c.slice(3, 6), Y = c.slice(6, 9), Z = c.slice(9), lx = dot(X, X), ly = dot(Y, Y); for (let k = 0; k < 3; k++) if (stirs(k, mt, a, b)) { const {L, T} = part(k + 1, mt), [lo, hi] = M.shape.boxes[k];
    for (let i = 0; i < 8; i++) { const v = [0, 1, 2].map(j => i >> j & 1 ? hi[j] : lo[j]), d = [0, 1, 2].map(j => L[j] * v[0] + L[3 + j] * v[1] + L[6 + j] * v[2] + T[j] - E[j]), z = dot(d, Z); if (z < .1) return [.5, .5, 1, 1]; const x = (dot(d, X) / z - dot(Z, X)) / lx / view[0] * .5 + .5, y = (dot(d, Y) / z - dot(Z, Y)) / ly / view[1] * .5 + .5; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    return x1 < x0 ? [0, 0, 0, 0] : [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 + .01, (y1 - y0) / 2 + .01]; };
  // The picture that comes next gets its nearness ahead of time, while the view needs only one picture and the card has time.
  const prepare = (a, b, t) => { const s = solid, j = [a, b, way > 0 ? b + 1 : a - 1].find(j => j >= 0 && j < N && !s.maps.some(m => m.j === j)); if (j === undefined || t > .25 && t < .75 || speed > 36) return; const m = s.maps.filter(m => m.j !== a && m.j !== b).sort((x, y) => x.used - y.used)[0]; mapOf(m, j); };
  // The view c, picture f, out of the pictures a and b (b: t of the way) and the shape; life: what the living things need.
  function sharpen(c, f, a, b, t, fade, grain, calm, life) {
    if (t > .5) { [a, b] = [b, a]; t = 1 - t; } const s = solid, {here, ps, U} = s, E = c.slice(0, 3), mt = movesAt(f), maps = calm === 1 && !life ? s.maps : [formOf(a, b), formOf(b, a)], X = c.slice(3, 6), Y = c.slice(6, 9), Z = c.slice(9);
    const parts = [0, 1, 2].some(k => stirs(k, mt, a, b)), full = life || parts, u = U[full ? 5 : 4]; form(here, c, f, view, parts);
    const sight = [a, b].map(j => { const C = cams[j], x = 1 / dot(C, C.slice(3, 6), 3), y = 1 / dot(C, C.slice(6, 9), 6), to = v => [dot(C, v, 3) * x, dot(C, v, 6) * y, dot(C, v, 9)], mj = M.moves[j], m = [], o = []; // seen from a door that turns, the camera turns
      for (let g = 0; g < 4; g++) { const {L, T} = part(g, g === 1 ? [mj[0] - mt[0]] : mj.map((v, k) => v - mt[k])), by = v => [L[0] * v[0] + L[3] * v[1] + L[6] * v[2], L[1] * v[0] + L[4] * v[1] + L[7] * v[2], L[2] * v[0] + L[5] * v[1] + L[8] * v[2]], e = by(E); m.push(...to(by(X)), ...to(by(Y)), ...to(by(Z))); o.push(...to([e[0] + T[0] - C[0], e[1] + T[1] - C[1], e[2] + T[2] - C[2]])); } return {m, o}; }), use = (i, w) => { gl.useProgram(ps[i]); const u = U[i]; sight.forEach((s, k) => { gl.uniformMatrix3fv(u(k ? "uNB[0]" : "uNA[0]"), false, s.m); if (w) gl.uniform3fv(u(k ? "uQB[0]" : "uQA[0]"), s.o); }); gl.uniform2f(u("uCrop"), ...view); };
    bind(2, here.t); for (const i of [0, 1]) bind(3 + i, maps[i].t); if (life) { use(3, false); life(U[3]); gl.bindFramebuffer(gl.FRAMEBUFFER, here.lf); gl.viewport(0, 0, here.lw, here.lh); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    use(full ? 5 : 4, true); if (full) { gl.uniform4f(u("uBox"), ...moving(c, mt, a, b)); if (life) life(u); else gl.uniform1f(u("uTime"), -1); } gl.uniform4f(u("uMix"), t, fade, grain, calm); gl.uniform1i(u("uFast"), speed > 5); gl.uniform2f(u("uPt"), 1 / api.w, 1 / api.h);
    bind(0, have.get(a).tex); bind(1, have.get(b).tex); bind(5, here.who); bind(6, here.life); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, api.w, api.h); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---------- Showing ----------
  const cams = M.cams, mixv = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), dot = (a, b, i = 0) => a[i] * b[0] + a[i + 1] * b[1] + a[i + 2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; let view = [1, 1];
  const pick = f => { let a = -1, b = -1; for (const j of have.keys()) { if (j <= f && j > a) a = j; if (j > f && (b < 0 || j < b)) b = j; } return [a, b]; };
  const api = {M, N, w: 0, h: 0, reach, get exact() { return !!(solid && solid.ready); }, plain: false, // plain: as if there were no shape (for comparing)

    // How much is here of the next pictures that are still on their way.
    get progress() { let g = groupOf(at); while (here(g) && g + way >= 0 && g + way <= groupOf(N)) g += way; const p = Math.floor(g / M.per); return Math.min(1, data[p].n / ends[p][g % M.per]); }, get holds() { return [...have.keys()].sort((a, b) => a - b); },
    resize(w, h) { canvas.width = api.w = w; canvas.height = api.h = h; const A = M.w / M.h, a = w / h, z = .985; view = a > A ? [z, z * A / a] : [z * a / A, z]; GRID(Math.max(1, Math.round(w / STEP)), Math.max(1, Math.round(h / STEP))); sizeShape(); },
    // The visitor is (or will soon be) at picture f; dir says which way he goes. show: the place on screen meanwhile.
    // quiet: the page is still starting up, only the first piece is fetched. To be called with every frame.
    aim(f, dir = 0, show = -9, quiet = false) { held = Math.floor(show); at = Math.max(0, Math.min(N - 1, f)); if (dir) way = dir > 0 ? 1 : -1; if (!quiet) most = at > M.open + 1 || eager && at >= M.open ? 1e3 : Math.max(most, 6); beat(); pump(); fetchMore(); if (!shaping && !quiet && M.shape && !still && floats && "DecompressionStream" in window && both && whole(0) && whole(pieceOf(Math.max(at, M.open)))) shaping = shape().catch(e => console.warn("Villa film without its shape:", e && e.message || e)); },
    ready(f) { f = Math.max(0, Math.min(N - 1, f)); return have.has(Math.floor(f)) && (f % 1 < .001 || have.has(Math.floor(f) + 1)); },
    // Draws picture f (a fraction means: between two pictures). off: camera moved right and up, in metres; pan: turned a little
    // to the right and up, in halves of the film's width and height (that needs no depth and leaves every edge as it was rendered).
    // time: seconds for everything that lives in the picture (below 0: nothing does). indoors: 0 to 1, how much dust there is.
    draw({f, off = [0, 0], pan = [0, 0], fade = 1, grain = 0, far = 5, time = -1, indoors = 0}) {
      f = Math.max(0, Math.min(N - 1, f)); const v = pictures(f), one = Math.round(f);
      // In very fast motion the film's own pictures follow one another: nobody sees what lies between them then, and the card keeps up.
      if (v > 36 && api.exact && have.has(one)) f = v > 50 ? one : f + (one - f) * (v - 36) / 14;
      let [a, b] = pick(f); if (closed || a < 0 && b < 0) return false;
      // Nothing near enough to bend into this view (a very fast scroll): the nearest picture, as it is.
      const sharp = solid && solid.ready && !api.plain; if (a < 0 || b < 0 || b - a > (sharp ? 12 : 4) || f - a < 1e-3 && !sharp) { a = b = a < 0 ? b : b < 0 || f - a < b - f ? a : b; if (Math.abs(a - f) > (sharp ? 6 : 2)) f = a; }
      const i = Math.min(N - 2, Math.floor(f)), c = mixv(cams[i], cams[i + 1], f - i), t = a === b ? 0 : (f - a) / (b - a);
      const lx = Math.hypot(c[3], c[4], c[5]), ly = Math.hypot(c[6], c[7], c[8]), X = [c[3] / lx, c[4] / lx, c[5] / lx], Y = [c[6] / ly, c[7] / ly, c[8] / ly]; for (let k = 0; k < 3; k++) { const m = X[k] * off[0] + Y[k] * off[1], z = c[9 + k]; c[k] += m; c[9 + k] = z - m / far; c[3 + k] += z * off[0] / far * lx; c[6 + k] += z * off[1] / far * ly; } for (let k = 0; k < 3; k++) c[9 + k] += c[3 + k] * pan[0] + c[6 + k] * pan[1];
      // For both pictures: how the new camera's lines of sight run through them.
      const E = c.slice(0, 3), Z = c.slice(9), way = [a, b].map(j => { const C = cams[j], n = M.near[j], o = [E[0] - C[0], E[1] - C[1], E[2] - C[2]], x = 1 / dot(C, C.slice(3, 6), 3), y = 1 / dot(C, C.slice(6, 9), 6), to = v => [dot(C, v, 3) * x, dot(C, v, 6) * y, dot(C, v, 9)]; return {m: [...to(c.slice(3, 6)), ...to(c.slice(6, 9)), ...to(Z)], q: [...to(o), dot(C, Z, 3) * n, dot(C, Z, 6) * n, dot(C, Z, 9) * n, 1.3 / n, -dot(o, Z), 0]}; });
      if (!sharp) [a, b].forEach((j, i) => { const s = have.get(j); if (s.deepOf !== j) depth(s, j); }); if (!sharp) [a, b].forEach((j, i) => { const s = have.get(j); bind(i, s.tex); bind(i + 2, s.deep); bind(i + 4, s.round); });
      if (!floats && !sharp) time = -1; const LX = Math.hypot(c[3], c[4], c[5]), LY = Math.hypot(c[6], c[7], c[8]), right = c.slice(3, 6), up = c.slice(6, 9), leaves = [];
      if (time >= 0 && M.leaves) for (const [i, l] of M.leaves.entries()) { const d = [l[0] - E[0], l[1] - E[1], l[2] - E[2]], z = dot(d, Z), R = l[3] * 1.25; if (z < R * 1.2) continue; const x = (dot(d, right) / z - dot(Z, right)) / (LX * LX), y = (dot(d, up) / z - dot(Z, up)) / (LY * LY), s = R / (LY * z); if (Math.abs(x) > 1 + s && Math.abs(x) - s * LY / LX > 1 || Math.abs(y) - s > 1) continue; const gust = .7 + .5 * Math.sin(time * .37 + i) * Math.sin(time * .23 + i * 2.3), a = l[4] * gust * (1 - indoors) / z; leaves.push([x, y, s, 1 / Math.max(.5, z - l[3] * 1.15), a / LX, a / LY]); }
      leaves.sort((p, q) => q[2] - p[2]).splice(6);
      if (sharp) sharpen(c, f, a, b, t, fade, grain, Math.max(0, 1 - Math.min(t, 1 - t) * 20 - Math.hypot(...off) * 50), time >= 0 && (indoors < .995 || E[1] < 3.2 && galaxy(E, right, up, Z, LX, LY)) && (u => { gl.uniform1f(u("uTime"), time); gl.uniform1f(u("uOut"), 1 - indoors); gl.uniform3f(u("uE"), ...E); gl.uniform3f(u("uRX"), ...right); gl.uniform3f(u("uRY"), ...up); gl.uniform3f(u("uRZ"), ...Z); gl.uniform1i(u("uLeaves"), leaves.length); if (leaves.length) { gl.uniform4fv(u("uLeaf[0]"), leaves.flatMap(l => l.slice(0, 4))); gl.uniform2fv(u("uWind[0]"), leaves.flatMap(l => l.slice(4))); } }));
      else for (const u of floats ? both : both.slice(1)) { const last = u === both[1]; gl.useProgram(u.p); if (last) { gl.uniform1f(u.time, time); if (time >= 0) { gl.uniform1f(u.out, 1 - indoors); gl.uniform3f(u.e, ...E); gl.uniform3f(u.x, ...right); gl.uniform3f(u.y, ...up); gl.uniform3f(u.z, ...Z); gl.uniform1i(u.nl, leaves.length); if (leaves.length) { gl.uniform4fv(u.leaf, leaves.flatMap(l => l.slice(0, 4))); gl.uniform2fv(u.wind, leaves.flatMap(l => l.slice(4))); } } } gl.bindFramebuffer(gl.FRAMEBUFFER, last ? null : grid.f); gl.viewport(0, 0, last ? api.w : grid.w, last ? api.h : grid.h); bind(6, last ? grid.t : null); way.forEach((w, i) => { gl.uniformMatrix3fv(u.m[i], false, w.m); gl.uniform3fv(u.q[i], w.q); }); gl.uniform2f(u.crop, ...view); gl.uniform3f(u.mix, t, fade, grain); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      if (glint && time >= 0) { const g = sharp ? glint2() : glint, L = f < M.open && M.lamps ? mixv(M.lamps[Math.floor(f)], M.lamps[Math.min(M.open - 1, Math.floor(f) + 1)], f % 1) : [1, 1, 1, 1, 1]; gl.useProgram(g.p); gl.bindVertexArray(g.v); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); if (!sharp) bind(6, grid.t); const A = right.map(v => v * view[0]), B = up.map(v => v * view[1]), by = cross(B, Z), D = 1 / dot(A, by); gl.uniform3f(g.e, ...E); gl.uniform3f(g.x, ...by.map(v => v * D)); gl.uniform3f(g.y, ...cross(Z, A).map(v => v * D)); gl.uniform3f(g.z, ...cross(A, B).map(v => v * D)); gl.uniform3f(g.in, fade, indoors, 0); gl.uniform2f(g.half, api.w / 2, api.h / 2); gl.uniform1f(g.time, time); gl.uniform1fv(g.lamp, L); gl.uniform3f(g.mix, t, fade, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.n); gl.disable(gl.BLEND); gl.bindVertexArray(bare); }
      if (sharp && b > a) prepare(a, b, t); return true; },
    close() { stop(); for (const r of ring) if (r.tex) { for (const t of [r.tex, r.deep, r.round]) gl.deleteTexture(t); for (const f of [r.deepF, r.roundF]) gl.deleteFramebuffer(f); r.tex = null; } gl.deleteTexture(block); gl.deleteFramebuffer(blockF); if (grid) { gl.deleteTexture(grid.t); gl.deleteFramebuffer(grid.f); } for (const p of built) gl.deleteProgram(p);
      if (solid) { const s = solid; solid = null; for (const m of [...s.maps, s.whole, s.here]) clearShape(m); gl.deleteBuffer(s.pb); gl.deleteBuffer(s.ib); gl.deleteVertexArray(s.v); for (const p of s.ps) gl.deleteProgram(p); } }};

  // The first pictures are fetched and decoded while the programs are still being built.
  try {
    fetchMore(); if (!(await able).supported) throw new Error("no decoder for " + M.codec);
    for (const p of built) { while (side && !gl.isContextLost() && !gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR)) await sleep(12); if (lost || gl.isContextLost()) throw new Error("the graphics card was taken away"); if (closed) throw new Error("the film cannot be decoded here"); if (p !== built[4] && !gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(faultOf(p)); }
  } catch (e) { stop(); throw e; }
  uS = gl.getUniformLocation(unpack, "uS"); uN = gl.getUniformLocation(rough, "uN");
  // The living light. Should this program fail on some card, the film runs without it.
  let glint = null, glint2 = null; if (M.sparks && gl.getProgramParameter(built[4], gl.LINK_STATUS)) { const p = built[4], U = n => gl.getUniformLocation(p, n), D = M.sparks, all = []; let k = 0; const seed = () => { const x = Math.sin(++k * 12.9898) * 43758.5453; return x - Math.floor(x); };
    for (let i = 0; i < D.crystals.length; i += 3) all.push(...D.crystals.slice(i, i + 3), seed(), 1, 1, 1, 0); for (const l of D.lamps) all.push(l[0], l[1], l[2], seed(), l[3], l[4], l[5], 1 + l[6] / 10); for (const l of D.flames) all.push(...l, seed(), 1, .62, .26, 2); for (let i = 0; i < 170; i++) all.push(seed(), seed(), seed(), seed(), 1, .84, .6, 3);
    const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(all), gl.STATIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(bare); gl.useProgram(p); gl.uniform1i(U("uG"), 6);
    const names = p => { const U = n => gl.getUniformLocation(p, n); return {p, v, n: all.length / 8, e: U("uE"), x: U("uU"), y: U("uV"), z: U("uW"), in: U("uIn"), half: U("uHalf"), time: U("uTime"), lamp: U("uLamp[0]"), mix: U("uMix")}; }; glint = names(p); glint2 = () => solid.glint || (solid.glint = names(solid.ps[1])); }
  both = built.slice(2, 4).map(p => { const U = n => gl.getUniformLocation(p, n); gl.useProgram(p); ["uA", "uB", "uAd", "uBd", "uAr", "uBr", "uG"].forEach((n, i) => gl.uniform1i(U(n), i)); gl.uniform2f(U("uFilm"), M.w, M.h); gl.uniform2f(U("uTex"), M.w, H); return {p, mix: U("uMix"), crop: U("uCrop"), m: [U("uMA"), U("uMB")], q: [U("uPA[0]"), U("uPB[0]")], time: U("uTime"), out: U("uOut"), e: U("uE"), x: U("uRX"), y: U("uRY"), z: U("uRZ"), nl: U("uLeaves"), leaf: U("uLeaf[0]"), wind: U("uWind[0]")}; });
  api.resize(canvas.width, canvas.height); beat(); return api;
}
