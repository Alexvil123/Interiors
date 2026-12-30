/* Villa cinema: the camera of the film. One take: street, gate, door, living room, kitchen, stair,
   bedroom, and backwards out over the garden. The keys only say where and how; the time each part
   gets follows from how much the picture changes, so the speed always feels the same. */
export const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x, smooth = x => x * x * (3 - 2 * x), ramp = (p, a, b) => smooth(clamp01((p - a) / (b - a)));
// [name, eye, look at, vertical field of view, how much longer than normal]
const KEYS = [
  ["street", [3.9, .85, 22.8], [-1.6, 3.5, 0], 38, 3.2], ["", [2.4, 1.0, 18.6], [-1.0, 3.2, 0], 39, 2.6], ["gate", [.4, 1.2, 13.2], [-.2, 2.75, 0], 41, 2.4], ["drive", [-.75, 1.36, 8.3], [-.35, 2.2, 1], 44, 2.3], ["door", [.35, 1.5, 4.9], [.7, 1.68, -2], 44, 1.8],
  ["", [.86, 1.56, 2.4], [.72, 1.6, -2.6], 46, 1], ["", [.82, 1.55, .7], [-.6, 1.5, -3.2], 47, 1], ["", [.3, 1.52, -.12], [-4.6, 1.38, -1.7], 47, 1], ["living", [-.62, 1.5, .12], [-6.4, 1.3, -1.5], 46, 1.7], ["", [-2.3, 1.48, 1.08], [-6.4, 1.2, -1.9], 47, 1], ["open", [-4.6, 1.5, 1.15], [-4.5, 1.12, -4.2], 48, 1.4],
  ["", [-6.4, 1.42, .72], [-3.4, 1.05, -2.2], 47, 1], ["sofa", [-6.98, 1.3, -.7], [-2.9, 1.18, -1.45], 46, 1.8], ["", [-6.95, 1.46, -2.3], [-3.0, 1.2, -3.6], 47, 1], ["dining", [-6.72, 1.6, -3.25], [-3.5, 1.15, -7.3], 47, 1.5], ["", [-4.3, 1.62, -3.3], [-4.2, 1.2, -8.0], 47, 1],
  ["kitchen", [-1.35, 1.55, -4.75], [-4.9, 1.25, -7.95], 45, 1.8], ["", [-.2, 1.55, -3.9], [-.6, 1.42, -8.4], 47, .8], ["", [.6, 1.55, -2.7], [3.3, 1.6, -6.2], 48, .8], ["hall", [2.5, 1.56, -1.75], [6.9, 2.2, -2.4], 50, 1.1], ["", [4.8, 1.6, .55], [6.9, 2.75, -1.9], 52, 1],
  ["foot", [6.75, 1.95, 1.5], [7.0, 3.3, -3.0], 50, 1.2], ["stair", [6.95, 3.35, -1.4], [6.98, 4.5, -5.4], 50, 1.4], ["", [6.92, 5.1, -4.3], [6.2, 5.45, -8.6], 49, 1], ["", [6.2, 5.48, -5.35], [1.6, 5.35, -4.8], 48, 1], ["", [4.1, 5.46, -4.9], [-3.4, 5.05, -3.1], 46, 1],
  ["bedroom", [.9, 5.4, -4.2], [-6.6, 4.85, -2.45], 45, 1.5], ["bed", [-2.3, 5.22, -3.35], [-7.5, 4.74, -2.2], 46, 1.8], ["", [-2.0, 5.3, -1.0], [-6.2, 4.85, -2.6], 48, 1], ["", [-1.75, 5.5, 1.7], [-4.0, 5.1, -2.8], 49, 1], ["", [-1.5, 5.75, 4.6], [-2.2, 5.0, -1.5], 47, 1.6], ["", [0, 6.5, 9.4], [-.7, 4.5, 0], 45, 2.3], ["", [3.6, 5.6, 16], [.1, 3.9, 0], 41, 2.4], ["home", [5.4, 2.0, 20.6], [-.5, 3.75, 0], 39, 3]
];
// Upright screens stand further back and look a little higher.
const TALL = {street: [[3.4, 1.05, 24.8], [2.8, 4.3, 0], 56], gate: [[.3, 1.35, 14.6], [0, 3.1, 0], 48], home: [[5.5, 2.1, 25], [1.9, 4.3, 0], 50]};
const N = 2400;
function build(tall) {
  const K = KEYS.map(k => tall && TALL[k[0]] ? [k[0], ...TALL[k[0]], k[4]] : k), n = K.length, V = K.map(k => [...k[1], ...k[2], k[3]]), m = 60, P = [];
  // Through all keys (centripetal Catmull-Rom), then softened so that no corner is felt.
  const T = [0]; for (let i = 1; i < n; i++) T.push(T[i - 1] + Math.sqrt(Math.hypot(...[0, 1, 2].map(j => V[i][j] - V[i - 1][j])) + .35 * Math.hypot(...[3, 4, 5].map(j => V[i][j] - V[i - 1][j])) + .05));
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < m; s++) { const t = s / m, h = T[i + 1] - T[i], o = [], d = (a, b, c, j) => { const l = T[b] - T[a], r = T[c] - T[b]; return ((V[b][j] - V[a][j]) / l * r + (V[c][j] - V[b][j]) / r * l) / (l + r); }; for (let j = 0; j < 7; j++) { const p0 = V[i][j], p1 = V[i + 1][j], a = i ? d(i - 1, i, i + 1, j) * h : 0, b = i < n - 2 ? d(i, i + 1, i + 2, j) * h : 0, t2 = t * t, t3 = t2 * t; o.push(p0 * (2 * t3 - 3 * t2 + 1) + a * (t3 - 2 * t2 + t) + p1 * (3 * t2 - 2 * t3) + b * (t3 - t2)); } const w = smooth(t); o.push(K[i][4] + (K[i + 1][4] - K[i][4]) * w); P.push(o); }
  P.push([...V[n - 1], K[n - 1][4]]); const blur = (A, r, js) => A.map((v, i) => { const o = v.slice(); for (const j of js) { let s = 0, w = 0; for (let k = -r * 2; k <= r * 2; k++) { const g = Math.exp(-k * k / (r * r)), q = i + k < 0 ? 2 * A[0][j] - A[-(i + k)][j] : i + k >= A.length ? 2 * A[A.length - 1][j] - A[2 * A.length - 2 - i - k][j] : A[i + k][j]; s += q * g; w += g; } o[j] = s / w; } return o; });
  const Q = blur(P, 16, [0, 1, 2, 3, 4, 5, 6]), C = [0], dir = v => { const d = [v[3] - v[0], v[4] - v[1], v[5] - v[2]], l = Math.hypot(...d); return [d[0] / l, d[1] / l, d[2] / l, l]; };
  // Cost of a step: how far things in the middle distance move on the screen, plus the turn of the head.
  for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], b = Q[i], x = dir(a), y = dir(b), mv = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / Math.max(1.8, Math.min(4.6, y[3] * .5)), tn = Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); C.push(C[i - 1] + (mv * .8 + tn * .95 + 6e-4) * b[7]); }
  const L = C[C.length - 1]; const at = C.map(c => c / L), out = []; let i = 0; for (let k = 0; k <= N; k++) { const p = k / N; while (i < at.length - 2 && at[i + 1] < p) i++; const t = clamp01((p - at[i]) / Math.max(1e-9, at[i + 1] - at[i])); out.push(Q[i].map((v, j) => v + (Q[i + 1][j] - v) * t)); }
  const S = blur(out, 14, [0, 1, 2, 3, 4, 5, 6]), mark = {}; KEYS.forEach((k, q) => { if (k[0]) mark[k[0]] = at[Math.min(at.length - 1, q * m)]; }); return {S, mark};
}
const SETS = [build(false), build(true)];
export const marks = tall => SETS[tall ? 1 : 0].mark;
export function pathAt(p, tall) { const S = SETS[tall ? 1 : 0].S, x = clamp01(p) * N, i = Math.min(N - 1, Math.floor(x)), t = x - i; return S[i].map((v, j) => v + (S[i + 1][j] - v) * t); }
const turn = (a, x, z) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x - x * c - z * s, 0, z + x * s - z * c, 1]; }, move = x => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, 0, 1];
// The air is clear: haze between the lamps and the eye (fog, air) lay over the picture like mist and took the black out of it.
export function shotAt(p, aspect) {
  const tall = aspect < 1, k = pathAt(p, tall), M = marks(tall), mix = (a, b, x, y) => ramp(p, M[a] + (x || 0) * (M[b] - M[a]), M[a] + (y ?? 1) * (M[b] - M[a])), out = 1 - mix("drive", "living", .5, .9) + mix("bed", "home", .3, .5), night = mix("bed", "home", .05, .55), sk = 1.05 + .55 * Math.min(1, out);
  const fov = tall ? Math.min(74, k[6] + 12 + (1 - aspect) * 10) : aspect < 1.5 ? k[6] + (1.5 - aspect) * 14 : k[6], g = Math.min(1, out), up = mix("hall", "bedroom", .3, .9) * (1 - mix("bed", "home", .2, .45));
  return {eye: k.slice(0, 3), at: k.slice(3, 6), fov, night, skyc: [sk * .66 * (1 - .66 * night), sk * .85 * (1 - .57 * night), sk * 1.08 * (1 - .36 * night)], fogc: [.16 - .13 * night, .115 - .085 * night, .12 - .07 * night], fog: 0, exposure: 1.4, bloom: .035 + .01 * g, vignette: .32, air: [0, 0], lens: 2.4 - g, lamps: [1 + .25 * g, 1 + 1.1 * g, 1 + 1.1 * g, 1 + .2 * g, 1],
    wb: [.95 + .05 * g, 1, 1.32 - .16 * g + .04 * up], look: [1.52 - .05 * g, 1.13 + .04 * g, 0, .22 - .01 * g], bias: 1.44 + .14 * (1 - g), dyn: [null, turn(1.5 * mix("drive", "door", .05, 1), 0, 1.9), move(-6.3 * mix("street", "gate", .1, .8)), move(-2.2 * mix("bedroom", "bed", 0, .8))]};
}
// The opening, t from 0 to 1: from a hand above the wet road, where the house lies in a puddle, back and up, while it lights up group by group.
export function opening(t, aspect) {
  const s = shotAt(0, aspect), k = smooth(smooth(clamp01(t)) * .5 + clamp01(t) * .5), tall = aspect < 1, from = tall ? [[1.2, .26, 18.2], [-.4, 1.5, 6], 0] : [[1.6, .22, 17.6], [-1.2, .6, 8], 12]; const m = (a, b) => a.map((v, i) => v + (b[i] - v) * k);
  s.eye = m(from[0], s.eye); s.at = m(from[1], s.at); s.fov += from[2] * (1 - k); const on = (a, b) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
  s.lamps = [.04 + .96 * on(.07, .36), .02 + .98 * on(.2, .52), .015 + .985 * on(.32, .64), .14 + .86 * on(0, .2), .03 + .97 * on(.46, .74)].map((v, i) => v * s.lamps[i]); return s;
}
