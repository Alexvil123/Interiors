/* Galaxy Interiors: plays the villa film in the home hero.
   Every picture of the film was calculated ahead of time with real light (scripts/villa-studio/cine.mjs).
   Below each picture lies its depth. With it the graphics card can draw any view between two pictures,
   so the tour glides at every scroll speed, answers the mouse, and stays sharp all the way. */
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
// ... then every point takes what the grid found, looks whether it is true there, and searches itself where it is not.
const FS = SEEK + `uniform sampler2D uA, uB, uG; uniform vec2 uTex; // pictures, the grid; size of the texture a picture lies in
// Catmull-Rom: keeps the picture as sharp as it was rendered.
vec3 pic(sampler2D T, vec2 m) {
  m = mix(m, sign(m) * 2. - m, step(1., abs(m))); vec2 s = uTex, p = clamp((vec2(m.x, -m.y) * .5 + .5) * uFilm, vec2(1.), uFilm - 1.), c = floor(p - .5) + .5, f = p - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w12 = w1 + w2, a = (c - 1.) / s, b = (c + w2 / w12) / s, d = min(c + 2., uFilm - .5) / s;
  vec4 r = vec4(textureLod(T, b, 0.).rgb, 1) * w12.x * w12.y + vec4(textureLod(T, vec2(b.x, a.y), 0.).rgb, 1) * w12.x * w0.y + vec4(textureLod(T, vec2(a.x, b.y), 0.).rgb, 1) * w0.x * w12.y + vec4(textureLod(T, vec2(d.x, b.y), 0.).rgb, 1) * w3.x * w12.y + vec4(textureLod(T, vec2(b.x, d.y), 0.).rgb, 1) * w12.x * w3.y;
  return max(r.rgb / r.a, 0.); }
vec4 look(sampler2D S, sampler2D T, sampler2D R, vec3 D, vec3 P[3], vec2 G, float other, float share) {
  if (G.y < .02 && other > .98) return vec4(0); // hidden in this picture, in plain sight in the other one
  float g, w = 1.; vec2 q = AT(G.x); if (G.y < .98 || abs(DEEP(q) - G.x) > .01 * P[2].x) { vec2 r = seek(T, R, D, P); q = AT(r.x); w = r.y; }
  w *= share; return vec4(pic(S, q) * w, w); }
void main() {
  vec3 m = vec3(vP * uCrop, 1); vec4 G = textureLod(uG, vP * .5 + .5, 0.), c = vec4(0); float t = smoothstep(.2, .8, uMix.x);
  if (t < 1.) c += look(uA, uAd, uAr, uMA * m, uPA, G.xy, t > 0. ? G.w : 0., 1. - t);
  if (t > 0.) c += look(uB, uBd, uBr, uMB * m, uPB, G.zw, t < 1. ? G.y : 0., t);
  c.rgb /= max(c.a, 1e-5); uvec2 g = uvec2(gl_FragCoord.xy) + uvec2(uMix.z * 7919., uMix.z * 6007.); g = 1103515245u * ((g >> 1u) ^ g.yx); uint h = 1103515245u * (g.x ^ (g.y >> 3u)); float n = float(h >> 8) / 16777216. - .5;
  o = vec4((c.rgb + n * mix(.022, .01, dot(c.rgb, vec3(.3)))) * uMix.y, 1); }`;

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
  // The four programs are built side by side in the background; waiting for them at once would hold up the whole page for a second.
  const side = gl.getExtension("KHR_parallel_shader_compile"), built = [UNPACK, ROUGH, FIND, FS].map(fs => { const p = gl.createProgram(); p.parts = [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); return o; }); gl.linkProgram(p); return p; });
  const [unpack, rough] = built; let uS = null, uN = null, both = null; // see the end: there the programs are finished
  gl.bindVertexArray(gl.createVertexArray()); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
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
  const put = v => { const f = num(v), c = cost(f); if (closed || lost || have.has(f)) return v.close(); let s = ring[0], worst = -1; for (const r of ring) { const k = r.f < 0 ? 1e9 : cost(r.f); if (k > worst) { worst = k; s = r; } } if (c >= worst) return v.close(); if (s.f >= 0) have.delete(s.f); if (!s.tex) { s.tex = texture(0, 0, 0, gl.LINEAR); s.deep = texture(gl.R8, DW, DH, gl.LINEAR); s.deepF = target(s.deep); s.round = texture(gl.RG8, RW, RH, gl.NEAREST); s.roundF = target(s.round); }
    try { bind(7, s.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);
      gl.useProgram(unpack); gl.uniform3i(uS, DW, M.dh, TOP); paint(unpack, s.deepF, DW, DH, s.tex); gl.useProgram(rough); gl.uniform1i(uN, 8); paint(rough, blockF, RW, RH, s.deep); gl.uniform1i(uN, 3); paint(rough, s.roundF, RW, RH, block); s.f = f; have.set(f, s); seen = true; } catch (e) { s.f = -1; } finally { v.close(); } };

  // ---------- Decoder: always one closed group of pictures at a time ----------
  // Decoding and the way up to the card are spread out, a picture or two with each frame on screen: a whole group at once
  // would make the tour stumble. Only when the camera waits for a picture everything goes at once.
  const todo = [], waiting = []; let wake = null; const beaten = () => new Promise(r => wake = r), keep = v => { if (closed) return v.close(); waiting.push(v); if (pace() > 2) beat(); };
  const pace = () => { let n = 0; for (let f = Math.floor(at) + (way > 0 ? 1 : 0); n < 4 && have.has(f); f += way) n++; return n < 1 || !have.has(Math.floor(at)) ? 99 : n < 4 ? 2 : 1; };
  const drop = test => { for (let i = waiting.length; i--;) if (test(num(waiting[i]))) waiting.splice(i, 1)[0].close(); };
  const beat = () => { if (todo.every(v => cost(num(v)) > slots + 8)) todo.length = 0; // the visitor jumped elsewhere
    try { for (let n = pace(); n > 0 && todo.length; n--) dec.decode(todo.shift()); } catch (e) { todo.length = 0; }
    drop(f => (f - at) * way < -1.01 || cost(f) > slots + 8); // the camera has left it behind, or went elsewhere
    for (let k = 0; both && waiting.length && k < pace(); k++) { let i = 0, m = 1e9, w = 0; waiting.forEach((v, j) => { const c = cost(num(v)); if (c < m) { m = c; i = j; } }); for (const r of ring) w = Math.max(w, r.f < 0 ? 1e9 : cost(r.f)); if (m >= w) break; put(waiting.splice(i, 1)[0]); }
    if (both && pace() > 2) drop(() => true); // the others wait for their turn, so that none is decoded twice
    if (wake) { const w = wake; wake = null; w(); } };
  const hide = () => { if (document.hidden) drop(() => true); }; document.addEventListener("visibilitychange", hide); // a phone may take the decoder away meanwhile
  let dec = null, faults = 0, seen = false; const stop = () => { closed = true; for (const job of [early, ...asked.values()]) if (job) job.cut.abort(); document.removeEventListener("visibilitychange", hide); todo.length = 0; for (const v of waiting.splice(0)) v.close(); if (wake) wake(); try { if (dec && dec.state !== "closed") dec.close(); } catch (e) {} dec = null; };
  const decoder = () => { if (dec && dec.state === "configured") return dec; try { if (dec && dec.state !== "closed") dec.close(); } catch (e) {} dec = new VideoDecoder({output: keep, error: () => {}}); dec.configure(config); return dec; };
  // What is here of the film: every piece holds M.per groups; ends: how many bytes it takes until each of them is complete.
  const data = M.pieces.map((p, i) => i ? piece() : first), ends = M.pieces.map(p => { let o = 0; const e = []; p.s.forEach((s, i) => { o += s; if (i % G === G - 1 || i === p.s.length - 1) e.push(o); }); return e; }), bytes = ends.map(e => e[e.length - 1]);
  const groupOf = f => Math.max(0, Math.min(Math.ceil(N / G) - 1, Math.floor(f / G))), here = g => data[Math.floor(g / M.per)].n >= ends[Math.floor(g / M.per)][g % M.per];
  async function group(g) { const p = Math.floor(g / M.per), P = M.pieces[p], i0 = g % M.per * G, d = decoder(); let o = 0; for (let i = 0; i < i0; i++) o += P.s[i]; for (let i = i0; i < Math.min(i0 + G, P.s.length); i++) { todo.push(new EncodedVideoChunk({type: i === i0 ? "key" : "delta", timestamp: (p * SPAN + P.t[i]) * 1000, duration: 1000, data: data[p].buf.subarray(o, o + P.s[i])})); o += P.s[i]; } if (pace() > 2) beat(); while (todo.length) await beaten(); if (closed) return; await d.flush(); while (waiting.length) await beaten(); }
  // The next picture we want and do not have. A full ring takes it only if it is worth more than one it holds.
  const AHEAD = [0, 1, 2, 4, 6, 8, 10, 12, 14], BACK = [1, 0, -1, -3, -5, -7, -9, -11, -13];
  const next = () => { const i0 = Math.floor(at); let worst = 1e9; if (have.size >= slots) { worst = 0; for (const f of have.keys()) worst = Math.max(worst, cost(f)); } for (const k of way > 0 ? AHEAD : BACK) { const f = i0 + k; if (f >= 0 && f < N && !have.has(f) && cost(f) < worst && here(groupOf(f))) return f; } return -1; };
  async function pump() {
    if (busy) return; busy = true;
    for (let f; !closed && (f = next()) >= 0;) { const was = at; let bad = false; try { await group(Math.floor(f / G)); bad = !have.has(f) && at === was; } catch (e) { bad = true; } if (closed) break; if (!bad) faults = 0; else if (++faults > (seen ? 9 : 4)) { stop(); if (seen) onLost(); else if (both) onFail(new Error("the film cannot be decoded here")); } else await sleep(Math.min(3000, 40 * 2 ** faults)); }
    busy = false;
  }

  // ---------- Pieces: from the place the visitor is at, outwards ----------
  // Whoever only looks at the opening gets the first few; the rest comes as soon as the tour begins.
  const asked = new Map(); let lines = 0, most = 1; for (const P of data) P.more = pump;
  const pieceOf = f => Math.max(0, Math.min(M.pieces.length - 1, Math.floor(f / SPAN))), whole = i => data[i].n >= bytes[i], over = i => at >= M.open && (i + 1) * SPAN <= M.open; // over: only the opening needed it
  function ask(i) {
    const job = !i && early || request(data[i], i, i === pieceOf(at)); if (!i) early = null; asked.set(i, job); lines++;
    job.run.then(() => { if (!whole(i)) throw new Error("a piece of the film was cut short"); pump(); })
      .catch(async e => { if (closed || job.cut.signal.aborted) return; if (!have.size) { stop(); return onFail(e); } await sleep(4000); if (asked.get(i) === job) asked.delete(i); })
      .finally(() => { lines--; fetchMore(); });
  }
  function fetchMore() {
    if (closed) return; const c = pieceOf(at);
    // The visitor waits for this piece: it has the line to itself until his place in it is here. What is far from it steps aside.
    if (!whole(c)) {
      for (const [i, job] of asked) { const d = (i - c) * way; if (whole(i) || d >= 0 && d < 3) continue; asked.delete(i); job.cut.abort(); if (!i) document.querySelectorAll(`link[rel="preload"][href="${file(0)}"]`).forEach(l => l.remove()); }
      if (!asked.has(c)) return ask(c); if (data[c].n < bytes[c] / 2 || !here(groupOf(at))) return;
    }
    while (lines < 3 && asked.size < most) { let best = -1, bk = 1e9; for (let i = 0; i < M.pieces.length; i++) { if (asked.has(i) || over(i)) continue; const d = (i - c) * way, k = d >= 0 ? d : -d * 2.5; if (still && d) continue; if (k < bk) { bk = k; best = i; } } if (best < 0) return; ask(best); }
  }
  // How far the film can run from here without a gap, in the direction of b.
  const reach = (a, b) => { const s = b >= a ? 1 : -1, z = groupOf(b); let g = groupOf(a); if (!here(g)) return a; while (g !== z && here(g + s)) g += s; return g === z ? b : s > 0 ? Math.min(b, (g + 1) * G - 1.01) : Math.max(b, g * G); };

  // ---------- Showing ----------
  const cams = M.cams, mixv = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), dot = (a, b, i = 0) => a[i] * b[0] + a[i + 1] * b[1] + a[i + 2] * b[2]; let view = [1, 1];
  const pick = f => { let a = -1, b = -1; for (const j of have.keys()) { if (j <= f && j > a) a = j; if (j > f && (b < 0 || j < b)) b = j; } return [a, b]; };
  const api = {M, N, w: 0, h: 0, reach, 
    // How much is here of the next pictures that are still on their way.
    get progress() { let g = groupOf(at); while (here(g) && g + way >= 0 && g + way <= groupOf(N)) g += way; const p = Math.floor(g / M.per); return Math.min(1, data[p].n / ends[p][g % M.per]); }, get holds() { return [...have.keys()].sort((a, b) => a - b); },
    resize(w, h) { canvas.width = api.w = w; canvas.height = api.h = h; const A = M.w / M.h, a = w / h, z = .985; view = a > A ? [z, z * A / a] : [z * a / A, z]; GRID(Math.max(1, Math.round(w / STEP)), Math.max(1, Math.round(h / STEP))); },
    // The visitor is (or will soon be) at picture f; dir says which way he goes. show: the place on screen meanwhile.
    // quiet: the page is still starting up, only the first piece is fetched. To be called with every frame.
    aim(f, dir = 0, show = -9, quiet = false) { held = Math.floor(show); at = Math.max(0, Math.min(N - 1, f)); if (dir) way = dir > 0 ? 1 : -1; if (!quiet) most = at > M.open + 1 ? 1e3 : Math.max(most, 6); beat(); pump(); fetchMore(); },
    ready(f) { f = Math.max(0, Math.min(N - 1, f)); return have.has(Math.floor(f)) && (f % 1 < .001 || have.has(Math.floor(f) + 1)); },
    // Draws picture f (a fraction means: between two pictures). off: camera moved right and up, in metres.
    draw({f, off = [0, 0], fade = 1, grain = 0, far = 5}) {
      f = Math.max(0, Math.min(N - 1, f)); let [a, b] = pick(f); if (closed || a < 0 && b < 0) return false;
      // Nothing near enough to bend into this view (a very fast scroll): the nearest picture, as it is.
      if (a < 0 || b < 0 || b - a > 4 || f - a < 1e-3) { a = b = a < 0 ? b : b < 0 || f - a < b - f ? a : b; if (Math.abs(a - f) > 2) f = a; }
      const i = Math.min(N - 2, Math.floor(f)), c = mixv(cams[i], cams[i + 1], f - i), t = a === b ? 0 : (f - a) / (b - a);
      const lx = Math.hypot(c[3], c[4], c[5]), ly = Math.hypot(c[6], c[7], c[8]), X = [c[3] / lx, c[4] / lx, c[5] / lx], Y = [c[6] / ly, c[7] / ly, c[8] / ly]; for (let k = 0; k < 3; k++) { const m = X[k] * off[0] + Y[k] * off[1], z = c[9 + k]; c[k] += m; c[9 + k] = z - m / far; c[3 + k] += z * off[0] / far * lx; c[6 + k] += z * off[1] / far * ly; }
      // For both pictures: how the new camera's lines of sight run through them.
      const E = c.slice(0, 3), Z = c.slice(9), way = [a, b].map(j => { const C = cams[j], n = M.near[j], o = [E[0] - C[0], E[1] - C[1], E[2] - C[2]], x = 1 / dot(C, C.slice(3, 6), 3), y = 1 / dot(C, C.slice(6, 9), 6), to = v => [dot(C, v, 3) * x, dot(C, v, 6) * y, dot(C, v, 9)]; return {m: [...to(c.slice(3, 6)), ...to(c.slice(6, 9)), ...to(Z)], q: [...to(o), dot(C, Z, 3) * n, dot(C, Z, 6) * n, dot(C, Z, 9) * n, 1.3 / n, -dot(o, Z), 0]}; });
      [a, b].forEach((j, i) => { const s = have.get(j); bind(i, s.tex); bind(i + 2, s.deep); bind(i + 4, s.round); });
      for (const u of floats ? both : both.slice(1)) { const last = u === both[1]; gl.useProgram(u.p); gl.bindFramebuffer(gl.FRAMEBUFFER, last ? null : grid.f); gl.viewport(0, 0, last ? api.w : grid.w, last ? api.h : grid.h); bind(6, last ? grid.t : null); way.forEach((w, i) => { gl.uniformMatrix3fv(u.m[i], false, w.m); gl.uniform3fv(u.q[i], w.q); }); gl.uniform2f(u.crop, ...view); gl.uniform3f(u.mix, t, fade, grain); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      return true; },
    close() { stop(); for (const r of ring) if (r.tex) { for (const t of [r.tex, r.deep, r.round]) gl.deleteTexture(t); for (const f of [r.deepF, r.roundF]) gl.deleteFramebuffer(f); r.tex = null; } gl.deleteTexture(block); gl.deleteFramebuffer(blockF); if (grid) { gl.deleteTexture(grid.t); gl.deleteFramebuffer(grid.f); } for (const p of built) gl.deleteProgram(p); }};

  // The first pictures are fetched and decoded while the programs are still being built.
  try {
    fetchMore(); if (!(await able).supported) throw new Error("no decoder for " + M.codec);
    for (const p of built) { while (side && !gl.isContextLost() && !gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR)) await sleep(12); if (lost || gl.isContextLost()) throw new Error("the graphics card was taken away"); if (closed) throw new Error("the film cannot be decoded here"); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${gl.getProgramInfoLog(p)} ${p.parts.map(o => gl.getShaderInfoLog(o)).join(" ")}`); }
  } catch (e) { stop(); throw e; }
  uS = gl.getUniformLocation(unpack, "uS"); uN = gl.getUniformLocation(rough, "uN");
  both = built.slice(2).map(p => { const U = n => gl.getUniformLocation(p, n); gl.useProgram(p); ["uA", "uB", "uAd", "uBd", "uAr", "uBr", "uG"].forEach((n, i) => gl.uniform1i(U(n), i)); gl.uniform2f(U("uFilm"), M.w, M.h); gl.uniform2f(U("uTex"), M.w, H); return {p, mix: U("uMix"), crop: U("uCrop"), m: [U("uMA"), U("uMB")], q: [U("uPA[0]"), U("uPB[0]")]}; });
  api.resize(canvas.width, canvas.height); beat(); return api;
}
