/* Galaxy Interiors: the camera film of the 3D villa tour.
   Each key: [progress, camera position, look-at point, vertical field of view].
   Shared by the tour (villa-film.js) and the light bake (scripts/villa-studio). */
export const KEYS = [
  // Street, gate, driveway, door
  [0.000, [2.0, 1.0, 23.8], [0.3, 3.4, 0], 42],
  [0.055, [1.55, 1.25, 19.6], [0.4, 3.3, 0], 42],
  [0.105, [0.95, 1.5, 13.6], [0.6, 2.8, 1], 45],
  [0.150, [0.55, 1.62, 8.6], [0.8, 2.3, 1], 49],
  [0.190, [0.72, 1.62, 5.2], [0.85, 1.8, 0], 51],
  [0.222, [0.88, 1.62, 2.6], [0.62, 1.6, -3], 54],
  // Living room: past the open door, along the console, then an orbit around the sofa
  [0.248, [1.0, 1.6, 0.72], [-0.3, 1.5, -3.2], 55],
  [0.274, [0.68, 1.6, 0.05], [-3.1, 1.42, -1.7], 55],
  [0.300, [-0.22, 1.59, 0.36], [-5.2, 1.31, -1.35], 54],
  [0.335, [-1.2, 1.62, 0.15], [-6.5, 1.25, -1.3], 52],
  [0.365, [-1.55, 1.66, -1.55], [-6.2, 1.15, -1.2], 52],
  [0.400, [-2.55, 1.68, -3.0], [-5.2, 1.0, -1.0], 53],
  [0.435, [-4.6, 1.62, -3.42], [-4.1, 0.95, -0.9], 54],
  [0.470, [-6.5, 1.5, -3.2], [-3.5, 0.98, -0.75], 54],
  [0.500, [-6.85, 1.5, -3.15], [-3.4, 1.1, -3.5], 54],
  // Dining and kitchen
  [0.535, [-6.6, 1.55, -3.2], [-3.7, 1.12, -7.2], 54],
  [0.570, [-4.3, 1.62, -3.35], [-4.0, 1.2, -8.2], 54],
  [0.605, [-1.4, 1.58, -4.4], [-4.7, 1.25, -7.8], 53],
  [0.635, [-0.2, 1.58, -4.6], [-4.6, 1.3, -7.2], 53],
  // Indoor garden and stair
  [0.665, [0.35, 1.58, -4.0], [2.9, 1.5, -6.4], 53],
  [0.695, [1.9, 1.6, -1.9], [5.6, 1.75, -2.6], 55],
  [0.720, [5.2, 1.62, 0.75], [7.0, 2.5, -1.8], 57],
  [0.742, [6.8, 1.85, 0.95], [7.0, 3.2, -3.2], 58],
  [0.772, [6.98, 3.3, -1.5], [6.95, 4.4, -5.4], 57],
  [0.800, [6.9, 5.1, -4.3], [5.9, 5.45, -8.4], 55],
  // Bedroom
  [0.820, [6.1, 5.5, -5.35], [1.2, 5.32, -4.6], 54],
  [0.840, [4.3, 5.48, -4.95], [-2.6, 5.0, -3.1], 54],
  [0.865, [0.9, 5.42, -4.35], [-6.0, 4.82, -2.5], 53],
  [0.890, [-2.3, 5.3, -3.6], [-7.2, 4.72, -2.35], 52],
  [0.910, [-3.05, 5.26, -3.0], [-7.4, 4.74, -1.95], 52],
  [0.930, [-2.7, 5.36, -1.3], [-4.7, 5.0, 2.6], 53],
  // Balcony, then out over the garden and down for the last look back
  [0.946, [-1.85, 5.5, 1.0], [-1.0, 5.05, 12], 53],
  [0.960, [-1.2, 5.95, 4.9], [5.6, 4.2, 13.5], 53],
  [0.977, [3.6, 6.6, 12.8], [3.4, 3.2, 3.4], 51],
  [1.000, [7.9, 2.9, 17.7], [0.35, 3.55, 0], 47]
];
// Portrait screens: further back outside (but never behind the trees across the street) and a taller lens.
export const TALL = {
  0: [[2.0, 1.3, 23.5], [1.35, 4.35, 0], 52], 0.055: [[1.6, 1.35, 20.5], [1.05, 3.9, 0], 51], 0.105: [[0.9, 1.6, 15.6], [0.7, 3.0, 1], 47],
  0.977: [[4.6, 7.4, 16.8], [2.3, 3.4, 2.6], 52], 1: [[9.8, 2.75, 22.1], [0.6, 4.7, 0], 50]
};
const build = tall => {
  const K = KEYS.map(k => tall && TALL[k[0]] ? [k[0], ...TALL[k[0]]] : k), n = K.length, V = K.map(k => [...k[1], ...k[2], k[3]]);
  // Monotone tangents (Fritsch-Carlson): smooth moves that never overshoot a key.
  const S = i => (j => (V[i + 1][j] - V[i][j]) / (K[i + 1][0] - K[i][0]));
  const M = V.map((v, i) => v.map((_, j) => { if (i === 0 || i === n - 1) return 0; const a = S(i - 1)(j), b = S(i)(j), h0 = K[i][0] - K[i - 1][0], h1 = K[i + 1][0] - K[i][0]; if (a * b <= 0) return (a * h1 + b * h0) / (h0 + h1) * .35; const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0; return (w0 + w1) / (w0 / a + w1 / b); }));
  return {K, V, M};
};
const SETS = [build(false), build(true)];
// Fills out = [px, py, pz, lx, ly, lz, fov].
export function pathAt(p, tall, out = []) {
  const {K, V, M} = SETS[tall ? 1 : 0]; let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++;
  const h = K[i + 1][0] - K[i][0], t = Math.max(0, Math.min(1, (p - K[i][0]) / h)), t2 = t * t, t3 = t2 * t;
  for (let j = 0; j < 7; j++) out[j] = V[i][j] * (2 * t3 - 3 * t2 + 1) + M[i][j] * h * (t3 - 2 * t2 + t) + V[i + 1][j] * (3 * t2 - 2 * t3) + M[i + 1][j] * h * (t3 - t2);
  return out;
}
// Vertical field of view for a screen shape: portrait needs a taller lens to keep the room in frame.
export const lens = (fov, aspect) => aspect >= 1.5 ? fov : aspect >= 1 ? fov + (1.5 - aspect) * 14 : Math.min(76, fov + 7 + (1 - aspect) * 26);
// Where the camera is, and the height of the shiny floor it can see itself in.
export const zoneOf = (x, y, z) => z > 1.95 || y > 7 || x < -7.8 || x > 7.8 ? "ext" : y > 3.75 ? x < 4.4 ? "f1" : "st" : x > 5.9 ? "st" : "gf";
// Outside: the stone across the street lies a hand higher than the road.
export const planeOf = (x, y, z) => { if (zoneOf(x, y, z) !== "ext") return y < 3.75 ? .3 : 3.9; const t = Math.max(0, Math.min(1, (z - 15.5) / 4)); return .118 * t * t * (3 - 2 * t); };
export const BUCKETS = 160;
