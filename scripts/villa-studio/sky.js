/* Villa studio: paints the dusk sky once, with real cloud volumes, on the graphics card.
   Width = azimuth atan2(z, x), height = elevation 0..90 degrees as v^(1/.55). Sun just set behind the villa (-z). */
const VS = `#version 300 es
in vec2 a; out vec2 uv; uniform vec4 uT; void main() { uv = uT.xy + (a * .5 + .5) * uT.zw; gl_Position = vec4(a, 0, 1); }`;
const FS = `#version 300 es
precision highp float; in vec2 uv; uniform vec2 uJ; uniform float uS; out vec4 o;
const vec3 L = normalize(vec3(.42, .045, -1.));
float h1(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6. - 15.) + 10.); vec2 e = vec2(0, 1);
  return mix(mix(mix(h1(i), h1(i + e.yxx), f.x), mix(h1(i + e.xyx), h1(i + e.yyx), f.x), f.y), mix(mix(h1(i + e.xxy), h1(i + e.yxy), f.x), mix(h1(i + e.xyy), h1(i + 1.), f.x), f.y), f.z); }
const mat3 R = mat3(.0, .8, .6, -.8, .36, -.48, -.6, -.48, .64);
float fb(vec3 p, int n) { float a = .5, s = 0., w = 0.; for (int i = 0; i < n; i++) { s += a * vn(p); w += a; p = R * p * 2.03 + 7.1; a *= .5; } return s / w; }
const float H0 = 1., H1 = 1.42;
// Broken layer of soft clouds. d.y runs from the flat base to the round tops.
float cover(vec2 q) { float c = fb(vec3(q * .19 + vec2(3.7, floor(uS)), 2.2), 4); return smoothstep(.35, .62, c); }
float dens(vec3 p, int n) {
  float y = (p.y - H0) / (H1 - H0); if (y < 0. || y > 1.) return 0.; float c = cover(p.xz); if (c < .02) return 0.;
  vec3 q = vec3(p.x * 1.05 + p.z * .35, p.y * 2.1, p.z * 1.25 - p.x * .2); float b = fb(q * 1.45 + vec3(11.3, 0., floor(uS) * 3.), n);
  float prof = smoothstep(0., .16, y) * (1. - smoothstep(.25 + .6 * c, .55 + .5 * c, y)); return clamp((b - (.70 - .27 * c)) * 6.5, 0., 1.) * prof; }
vec3 gradient(float e, float near) {
  const float A[6] = float[](0., 4., 9., 17., 32., 90.); const vec3 W[6] = vec3[](vec3(1.28, .56, .2), vec3(1.14, .53, .25), vec3(.78, .45, .33), vec3(.38, .32, .42), vec3(.14, .18, .37), vec3(.035, .06, .17));
  const float B[5] = float[](0., 5., 12., 28., 90.); const vec3 C[5] = vec3[](vec3(.27, .25, .36), vec3(.31, .25, .38), vec3(.2, .2, .36), vec3(.085, .12, .28), vec3(.032, .055, .16));
  vec3 w = W[5], c = C[4]; for (int i = 4; i >= 0; i--) if (e < A[i + 1]) w = mix(W[i], W[i + 1], smoothstep(0., 1., clamp((e - A[i]) / (A[i + 1] - A[i]), 0., 1.)) * .35 + .65 * clamp((e - A[i]) / (A[i + 1] - A[i]), 0., 1.));
  for (int i = 3; i >= 0; i--) if (e < B[i + 1]) c = mix(C[i], C[i + 1], clamp((e - B[i]) / (B[i + 1] - B[i]), 0., 1.)); return mix(c, w, near); }
float hg(float m, float g) { return (1. - g * g) / pow(1. + g * g - 2. * g * m, 1.5) * .0796; }
void main() {
  vec2 q = uv + uJ; float az = (q.x - .5) * 6.2831853, el = pow(clamp(q.y, 0., 1.), 1. / .55) * 1.5707963, e = degrees(el);
  vec3 d = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az)); float mu = dot(normalize(d.xz + 1e-6), normalize(L.xz)), near = pow(.5 + .5 * mu, 2.2) * mix(1., .55, smoothstep(30., 80., e)); vec3 sky = gradient(e, near), c = sky;
  float up = d.y + .035;
  // High thin ice clouds, combed by the wind across the view.
  { float a = .95 + fract(uS) * 2.4; vec2 p = d.xz / up * 2.6 + fract(uS) * 60.; p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p; vec2 w = vec2(fb(vec3(p * .16, 4.), 3), fb(vec3(p * .16 + 9., 8.), 3)) - .5; p += w * 5.; float f = fb(vec3(p.x * .16, p.y * .95, 1.5), 6) * .62 + fb(vec3(p.x * .5, p.y * 2.6, 5.5), 5) * .38, m = fb(vec3(p * .075 + 2.4, 7.), 3);
    float k = smoothstep(.5, .86, f + (m - .5) * .9); k *= smoothstep(1.5, 9., e) * .62; vec3 lit = mix(vec3(.17, .145, .27), mix(vec3(1.05, .46, .33), vec3(.42, .245, .35), smoothstep(10., 42., e)), .16 + .84 * near); c = mix(c, lit, k); }
  // Lower broken clouds: light travels almost level through them from the horizon.
  float t0 = H0 / up, t1 = H1 / up, T = 1.; const int N = 72; float dt = (t1 - t0) / float(N), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uJ * 9e4, vec2(.06711056, .00583715)))); vec3 S = vec3(0); float far = 0., wf = 0.; float ph = hg(dot(d, L), .62) * .55 + hg(dot(d, L), .12) * .75 + .02;
  int oct = t0 > 14. ? 3 : t0 > 7. ? 4 : 6; float fade = smoothstep(1.2, 5., e);
  if (fade > 0.) for (int i = 0; i < N; i++) { float t = t0 + (float(i) + j) * dt; vec3 p = vec3(d.x, up, d.z) * t; float s = dens(p, oct); if (s < .004) continue;
    float x = 0., l = .05; vec3 g = p; for (int k = 0; k < 7; k++) { g += L * l; x += dens(g, 3) * l; l *= 1.5; }
    float y = (p.y - H0) / (H1 - H0), sun = exp(-x * 7.5) + .42 * exp(-x * 2.1) + .16 * exp(-x * .55); vec3 amb = mix(vec3(.105, .07, .115), vec3(.10, .12, .25), y) + sky * .14;
    vec3 col = mix(vec3(2.2, .78, .62), vec3(3.1, 1.0, .40), near) * sun * ph * (1.3 + 1.1 * (1. - y)) * (.4 + .6 * near) + amb * .5; float a = 1. - exp(-s * dt * 9.5); S += T * a * col; far += T * a * t; wf += T * a; T *= 1. - a; if (T < .015) break; }
  if (wf > 0.) { far /= wf; vec3 cl = S / max(wf, 1e-4); cl = mix(cl, sky * vec3(1., .94, .97), 1. - exp(-far * .042)); c = mix(c, cl, wf * fade); }
  o = vec4(c, 1); }`;
const gl = document.getElementById("c").getContext("webgl2", {preserveDrawingBuffer: true}); gl.getExtension("EXT_color_buffer_float");
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
window.paint = async (W = 4096, H = 1024, shots = 4, seed = 0, tile = 128) => {
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, tile, tile); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, tile, tile);
  const out = new Float32Array(W * H * 3), px = new Float32Array(tile * tile * 4), u = n => gl.getUniformLocation(p, n); gl.uniform1f(u("uS"), seed);
  gl.enable(gl.BLEND); gl.getExtension("EXT_float_blend"); gl.blendFunc(gl.ONE, gl.ONE);
  for (let y = 0; y < H; y += tile) for (let x = 0; x < W; x += tile) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform4f(u("uT"), x / W, y / H, tile / W, tile / H);
    for (let i = 0; i < shots; i++) { gl.uniform2f(u("uJ"), (((i * .7548776662) % 1) - .5) / W, (((i * .5698402910) % 1) - .5) / H); gl.drawArrays(gl.TRIANGLES, 0, 3); if (i % 2) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); }
    gl.readPixels(0, 0, tile, tile, gl.RGBA, gl.FLOAT, px); for (let j = 0; j < tile && y + j < H; j++) for (let i = 0; i < tile && x + i < W; i++) { const s = (j * tile + i) * 4, d = ((H - 1 - y - j) * W + x + i) * 3; out[d] = px[s] / shots; out[d + 1] = px[s + 1] / shots; out[d + 2] = px[s + 2] / shots; } window.progress = (y * W + x * tile) / (W * H); await new Promise(r => setTimeout(r)); }
  const half = new Uint16Array(out.length); for (let i = 0; i < out.length; i++) half[i] = Math.max(0, Math.min(65535, Math.sqrt(out[i] / 4) * 65535)); const r = await fetch(`/__save/sky-${W}x${H}.u16`, {method: "POST", body: half}); return r.ok;
}; window.skyReady = true;
