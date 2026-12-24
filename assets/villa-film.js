/* Galaxy Interiors: the direction of the villa film. For a point in the tour it
   says where the camera stands, what moves, and how the light is graded. */
import {pathAt, lens, zoneOf, planeOf, BUCKETS} from "./villa-path.js?v=21";
export const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x, smooth = x => x * x * (3 - 2 * x), ramp = (p, a, b) => smooth(clamp01((p - a) / (b - a)));
const K = [], turn = (a, x, z) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x - x * c - z * s, 0, z + x * s - z * c, 1]; }, move = x => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, 0, 1];
// Grade keys: progress, exposure, bloom, vignette, haze, white balance red green blue, sky light.
const GRADE = [
  [0, 2.15, .1, .45, .0045, 1, .985, 1.02, 1.6], [.18, 1.9, .1, .45, .0045, .97, .98, 1.1, 1.5], [.26, 1.34, .085, .45, .0015, .89, .97, 1.48, 1], [.64, 1.32, .085, .45, .0015, .89, .97, 1.5, 1], [.7, 1.4, .09, .45, .0015, .88, .97, 1.54, 1],
  [.8, 1.5, .09, .45, .0015, .88, .97, 1.54, 1], [.85, 2.1, .085, .42, .0015, .88, .97, 1.55, .9], [.925, 2.05, .09, .42, .0015, .88, .97, 1.52, .95], [.952, 2.05, .1, .42, .003, .96, .98, 1.16, 1.4], [1, 2.35, .12, .4, .003, .98, .98, 1.06, 1.6]
];
export function shotAt(p, aspect, time, m = {x: 0, y: 0, roll: 0, calm: false}) {
  const tall = aspect < 1, k = pathAt(p, tall, K), out = zoneOf(k[0], k[1], k[2]) === "ext", sway = out ? 1 : .3, h = m.calm ? 0 : out ? 1 : .55;
  // A steadicam is never perfectly still.
  const bx = (Math.sin(time * .43) * .6 + Math.sin(time * .97 + 2) * .3) * .012 * h, by = (Math.sin(time * .51 + 1) * .6 + Math.sin(time * 1.13) * .3) * .01 * h;
  let i = 0; while (i < GRADE.length - 2 && p > GRADE[i + 1][0]) i++; const a = GRADE[i], b = GRADE[i + 1], t = clamp01((p - a[0]) / (b[0] - a[0])), g = j => a[j] + (b[j] - a[j]) * t;
  const night = ramp(p, .945, 1), sk = g(8), mx = (m.x || 0) * .6 * sway, fx = k[3] - k[0], fz = k[5] - k[2], fl = Math.hypot(fx, fz) || 1, eye = [k[0] - fz / fl * mx + bx, k[1] - (m.y || 0) * .28 * sway + by, k[2] + fx / fl * mx];
  return {eye, at: [k[3] + bx * 2, k[4] + by * 2, k[5]], fov: lens(k[6], aspect), roll: m.roll || 0, time, night, on: 60, far: 1, glow: .6 * (1 - ramp(p, .1, .2)) + .5 * ramp(p, .955, .985),
    skyc: [sk * (1 - .66 * night), sk * (1 - .57 * night), sk * (1 - .36 * night)], fogc: [.16 - .13 * night, .115 - .085 * night, .12 - .07 * night], fog: g(4), exposure: g(1), bloom: g(2), vignette: g(3), wb: [g(5), g(6), g(7)],
    dyn: [null, turn(1.45 * ramp(p, .172, .238), 0, 1.9), move(-6.3 * ramp(p, .025, .122)), move(-2.2 * ramp(p, .898, .927))],
    bucket: Math.min(BUCKETS - 1, Math.floor(p * BUCKETS)), zone: zoneOf(...eye), plane: planeOf(k[0], k[1], k[2])};
}
