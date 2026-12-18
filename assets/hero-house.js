/* Galaxy Interiors: 3D home tour in the home hero.
   A modern two-storey villa at dusk, built in Three.js. The house lights
   switch on when the page opens; scrolling walks the camera from the street,
   through the sliding gate and the front door, into the living room, the
   kitchen, up the stairs and into the bedroom, ending on the balcony view. */
import * as THREE from "/assets/vendor/three/three.module.min.js";
import {RoundedBoxGeometry} from "/assets/vendor/three/RoundedBoxGeometry.js";
import {EffectComposer} from "/assets/vendor/three/EffectComposer.js";
import {RenderPass} from "/assets/vendor/three/RenderPass.js";
import {UnrealBloomPass} from "/assets/vendor/three/UnrealBloomPass.js";
import {OutputPass} from "/assets/vendor/three/OutputPass.js";
import {GTAOPass} from "/assets/vendor/three/GTAOPass.js";
import {GLTFLoader} from "/assets/vendor/three/GLTFLoader.js";
import {HDRLoader} from "/assets/vendor/three/HDRLoader.js";
import {BokehPass} from "/assets/vendor/three/BokehPass.js";
import {mergeGeometries} from "/assets/vendor/three/BufferGeometryUtils.js";

const hero = document.querySelector("main > section:first-child");
const wrap = hero && hero.querySelector(".hero-image-wrap");
if (wrap && !wrap.querySelector(".gx-3d-canvas")) start();

function start() {
  const root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobile = innerWidth < 768;
  const SCROLL_SCREENS = still ? 0 : 10;
  const TOUR_END = 0.88; // the tour finishes here; the rest of the scroll holds the final view

  // ---------- Renderer ----------
  const canvas = document.createElement("canvas");
  canvas.className = "gx-3d-canvas";
  canvas.setAttribute("aria-hidden", "true");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: "high-performance"});
  } catch (e) {
    root.classList.add("gx-no-3d");
    return; // no WebGL: the hero keeps its photo
  }
  const DPR = Math.min(devicePixelRatio || 1, mobile ? 1.25 : 1.75);
  // Loading progress for the interiors (textures, models, HDRI).
  const load = {done: 0, total: 0};
  let lowRes = false;
  THREE.DefaultLoadingManager.onProgress = (u, d, t) => { load.done = d; load.total = t; };
  renderer.setPixelRatio(DPR);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  wrap.prepend(canvas);
  const shade = document.createElement("div");
  shade.className = "gx-3d-shade";
  wrap.append(shade);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(mobile ? 64 : 46, 1, 0.05, 600);

  // ---------- Small helpers ----------
  let seed = 27;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const clamp01 = x => Math.max(0, Math.min(1, x));
  const smooth = x => x * x * (3 - 2 * x);

  function canvasTex(w, h, draw, srgb = true) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  }
  const rep = (tex, x, y) => {
    const t = tex.clone();
    t.repeat.set(x, y);
    t.needsUpdate = true;
    return t;
  };

  // ---------- Real PBR textures (Poly Haven, CC0) ----------
  const A3 = "/assets/3d/";
  const texLoader = new THREE.TextureLoader();
  // tile: metres covered by one repeat (box faces carry world-metre UVs).
  function pbr(name, tile, o = {}) {
    const ld = (f, srgb) => {
      const t = texLoader.load(`${A3}textures/${name}/${f}.webp`);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(1 / tile, 1 / tile);
      t.anisotropy = 8;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const {noMap, ...rest} = o;
    return new THREE.MeshStandardMaterial({map: noMap ? null : ld("diff", true), normalMap: ld("nor"), roughnessMap: ld("rough"), ...rest});
  }

  // ---------- Textures ----------


  const marbleTex = (base, vein, tiles) => canvasTex(1024, 1024, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    for (let v = 0; v < 16; v++) {
      x.strokeStyle = `rgba(${vein},${0.12 + rnd() * 0.25})`;
      x.lineWidth = 0.7 + rnd() * 1.8;
      x.beginPath();
      let px = rnd() * w, py = rnd() * h, a = rnd() * Math.PI * 2;
      x.moveTo(px, py);
      for (let s = 0; s < 46; s++) { a += (rnd() - 0.5) * 0.8; px += Math.cos(a) * 24; py += Math.sin(a) * 24; x.lineTo(px, py); }
      x.stroke();
    }
    if (tiles) {
      x.strokeStyle = "rgba(120,105,85,0.35)"; x.lineWidth = 2;
      for (let i = 0; i <= tiles; i++) {
        x.beginPath(); x.moveTo(i * w / tiles, 0); x.lineTo(i * w / tiles, h); x.stroke();
        x.beginPath(); x.moveTo(0, i * h / tiles); x.lineTo(w, i * h / tiles); x.stroke();
      }
    }
  });
  const TRAV = marbleTex("#d8c7ab", "150,120,85", 0);


  // Soft beam of a wall washer: one cone up, one cone down.
  const BEAM = canvasTex(128, 256, (x, w, h) => {
    const img = x.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
      const dy = (y - h / 2) / (h / 2), dx = (i - w / 2) / (w / 2);
      const spread = 0.12 + Math.abs(dy) * 0.9;
      const across = Math.max(0, 1 - Math.pow(Math.abs(dx) / spread, 2));
      const along = Math.pow(Math.max(0, 1 - Math.abs(dy)), 1.6);
      const v = across * along * 255;
      const k = (y * w + i) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = v; img.data[k + 3] = 255;
    }
    x.putImageData(img, 0, 0);
  });
  // A round soft glow and a vertical streak for wet-road reflections.
  const GLOW = canvasTex(128, 128, (x, w) => {
    const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, "#fff"); g.addColorStop(0.35, "rgba(255,255,255,0.35)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, w, w);
  });
  const STREAK = canvasTex(64, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.2, "rgba(255,255,255,0.9)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const s = x.getImageData(0, 0, w, h);
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
      const k = (y * w + i) * 4, f = Math.max(0, 1 - Math.abs(i - w / 2) / (w / 2));
      s.data[k + 3] = s.data[k + 3] * f * f;
    }
    x.putImageData(s, 0, 0);
  });
  const TV_IMG = canvasTex(512, 288, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#2b3b63"); g.addColorStop(0.55, "#d98a5f"); g.addColorStop(0.62, "#f2c27a"); g.addColorStop(1, "#1d2230");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = "#151a24";
    x.beginPath(); x.moveTo(0, h * 0.7);
    for (let i = 0; i <= 12; i++) x.lineTo(i * w / 12, h * (0.6 + rnd() * 0.12));
    x.lineTo(w, h); x.lineTo(0, h); x.fill();
  });
  const FLUTE = canvasTex(64, 8, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, "#8f8578"); g.addColorStop(0.45, "#f4ead8"); g.addColorStop(0.7, "#d9cdb8"); g.addColorStop(1, "#7d7468");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  const JAALI = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = "#3b2618"; x.fillRect(0, 0, w, h);
    x.strokeStyle = "#e2b45a"; x.lineWidth = 5;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const cx = w / 4 + i * w / 2, cy = h / 4 + j * h / 2, r = w / 8;
      for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { x.beginPath(); x.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); x.stroke(); }
    }
  });
  const ONYX = canvasTex(512, 512, (x, w, h) => {
    const g = x.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.7);
    g.addColorStop(0, "#f6dcb0"); g.addColorStop(1, "#c98f4a");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let v = 0; v < 26; v++) {
      x.strokeStyle = `rgba(${120 + rnd() * 60},${70 + rnd() * 30},30,${0.15 + rnd() * 0.3})`;
      x.lineWidth = 1 + rnd() * 5;
      x.beginPath();
      let px = rnd() * w, py = 0;
      x.moveTo(px, py);
      for (let s = 0; s < 20; s++) { px += (rnd() - 0.5) * 60; py += h / 18; x.lineTo(px, py); }
      x.stroke();
    }
  });
  const SLAB = marbleTex("#f3efe8", "120,108,96", 0);
  const ART = canvasTex(256, 320, (x, w, h) => {
    x.fillStyle = "#1b2430"; x.fillRect(0, 0, w, h);
    x.strokeStyle = "#fdd224"; x.lineWidth = 7;
    x.beginPath(); x.arc(w / 2, h * 0.46, w * 0.28, 0, Math.PI * 2); x.stroke();
    x.fillStyle = "#527db4"; x.fillRect(w * 0.18, h * 0.78, w * 0.64, 4);
  });

  // ---------- Materials ----------
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const M = {
    plaster: pbr("white_plaster_02", 2.5, {color: "#f1e6d6", noMap: true, normalScale: new THREE.Vector2(0.6, 0.6)}),
    plasterIn: pbr("white_plaster_02", 3, {color: "#d3c9bb", noMap: true, normalScale: new THREE.Vector2(0.4, 0.4)}),
    velvetIvory: pbr("velour_velvet", 0.35, {color: "#e9dcc8", noMap: true}),
    trim: std({color: "#f6f1e8", roughness: 0.8}),
    stone: pbr("stone_tile_wall", 1.8, {color: "#8d8984"}),
    stoneIn: pbr("stone_tile_wall", 1.8, {color: "#bdb7ae"}),
    teak: pbr("teak_veneer", 1.4),
    walnut: pbr("walnut_veneer", 0.9),
    walnutBig: pbr("walnut_veneer", 1.4),
    oakFloor: pbr("herringbone_parquet", 1.8, {color: "#d9c2a5"}),
    floor: pbr("marble_01", 1.8, {roughness: 0.45}),
    counter: std({map: rep(SLAB, 0.45, 0.45), roughness: 0.14}),
    trav: std({map: rep(TRAV, 2, 2), roughness: 0.45}),
    paver: pbr("large_grey_tiles", 2.4, {color: "#b8b4ae", roughness: 0.6}),
    porch: pbr("large_grey_tiles", 2.4, {color: "#cfcac2", roughness: 0.6}),
    road: pbr("asphalt_02", 4, {color: "#55575c", roughness: 0.45}),
    kerb: std({color: "#8a8780", roughness: 0.7}),
    granite: std({color: "#3c3e40", roughness: 0.35, metalness: 0.1}),
    ground: pbr("leafy_grass", 1 / 160, {color: "#5d6b50"}),
    bronze: std({color: "#2a221c", roughness: 0.45, metalness: 0.6}),
    black: std({color: "#0d0f12", roughness: 0.3, metalness: 0.4}),
    frame: std({color: "#3a2a1e", roughness: 0.5}),
    glass: new THREE.MeshPhysicalMaterial({color: "#cfe0ea", roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide}),
    rail: std({color: "#1c1c1e", roughness: 0.35, metalness: 0.7}),
    brass: std({color: "#c9a24a", roughness: 0.28, metalness: 0.9}),
    navy: pbr("velour_velvet", 0.35, {color: "#1e2b4f", noMap: true, roughness: 0.95}),
    navyCab: std({color: "#1b2640", roughness: 0.55}),
    linen: pbr("rough_linen", 0.45, {color: "#f3ede3"}),
    ivory: std({color: "#f3eee6", roughness: 0.9}),
    rug: pbr("rough_linen", 0.22, {color: "#a89276"}),
    rug2: pbr("rough_linen", 0.22, {color: "#d4c8b6"}),
    rugEdge: std({color: "#3e3026", roughness: 1}),
    drape: pbr("rough_linen", 0.35, {color: "#e4d8c4", side: THREE.DoubleSide}),
    steel: std({color: "#2c2e33", roughness: 0.32, metalness: 0.85}),
    mirror: std({color: "#d5dade", roughness: 0.03, metalness: 1}),
    fluted: std({map: rep(FLUTE, 22, 1), emissiveMap: rep(FLUTE, 22, 1), emissive: "#ffcf8f", emissiveIntensity: 0, roughness: 0.25, metalness: 0.05}),
    jaali: std({map: rep(JAALI, 1.6, 1.6), emissiveMap: rep(JAALI, 1.6, 1.6), emissive: "#ffb35c", emissiveIntensity: 0, roughness: 0.5}),
    pot: std({color: "#d9d2c6", roughness: 0.7}),
    trunk: std({color: "#7d6d5c", roughness: 1}),
    leaf: std({color: "#4c6b34", roughness: 0.8, side: THREE.DoubleSide}),
    leafDark: std({color: "#2f4a25", roughness: 0.85}),
    curtain: std({color: "#f0dcc0", emissive: "#ffcf8f", emissiveIntensity: 0, transparent: true, opacity: 0.72, roughness: 1, side: THREE.DoubleSide}),
    neighbour: std({color: "#8d8781", roughness: 0.95}),
    art: std({map: ART, roughness: 0.8})
  };

  // ---------- Lights that switch on ----------
  // Each entry fades in after its delay (seconds) once the page opens.
  const powered = [];
  const WARM = "#ffbf73";
  // Lamps are virtual: a small pool of real point lights follows the camera and
  // takes the nearest lamps each frame, so the GPU only ever shades a few.
  const lamps = [];
  const POOL = mobile ? 4 : 6;
  const pool = Array.from({length: POOL}, () => {
    const l = new THREE.SpotLight(WARM, 0, 8, 1.15, 0.95, 2);
    scene.add(l, l.target);
    return l;
  });
  function lamp(x, y, z, intensity, dist, delay, color = WARM, up = false) {
    const v = {pos: new THREE.Vector3(x, y, z), color: new THREE.Color(color), dist, cur: 0, dir: up ? 1 : -1};
    lamps.push(v);
    powered.push({v, max: intensity, d: delay});
    return v;
  }
  function assignLamps(cam) {
    for (const v of lamps) v.d2 = v.pos.distanceToSquared(cam);
    const near = lamps.slice().sort((a, b) => a.d2 - b.d2);
    pool.forEach((l, i) => {
      const v = near[i];
      if (!v) { l.intensity = 0; return; }
      l.position.copy(v.pos); l.color.copy(v.color); l.distance = v.dist; l.intensity = v.cur;
      l.target.position.set(v.pos.x, v.pos.y + v.dir, v.pos.z);
    });
  }
  function glowMat(color, strength, delay) {
    const m = std({color: "#120d08", emissive: color, emissiveIntensity: 0, roughness: 0.4});
    powered.push({m, max: strength, d: delay});
    return m;
  }
  function addMat(color, opacity, delay, map = GLOW) {
    const m = new THREE.MeshBasicMaterial({map, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false});
    powered.push({b: m, max: opacity, d: delay});
    return m;
  }
  const E = {
    led: glowMat("#ffb85c", 2.6, 0.4),
    ledIn: glowMat("#ffc477", 1.5, 1.0),
    win: glowMat("#ffb766", 0.7, 1.2),
    down: glowMat("#ffd9a0", 4, 0.25),
    downIn: glowMat("#ffe0b0", 2.4, 0.9),
    bulb: glowMat("#ffc06e", 1.7, 1.1),
    tv: (() => { const m = std({map: TV_IMG, emissiveMap: TV_IMG, emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.2}); powered.push({m, max: 1.1, d: 1.3}); return m; })(),
    gateGlow: glowMat("#ff9f45", 0.9, 0.5)
  };
  powered.push({m: M.curtain, max: 0.3, d: 1.0});

  // ---------- Geometry helpers ----------
  const world = new THREE.Group();
  scene.add(world);
  function box(parent, x0, x1, y0, y1, z0, z1, m, cast = true) {
    if (x1 < x0) [x0, x1] = [x1, x0];
    if (z1 < z0) [z0, z1] = [z1, z0];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    worldUV(mesh.geometry, mesh.position);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function worldUV(geo, o) {
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + o.x, y = p.getY(i) + o.y, z = p.getZ(i) + o.z;
      if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, z, y);
      else if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, x, z);
      else uv.setXY(i, x, y);
    }
    uv.needsUpdate = true;
  }
  function rbox(parent, w, h, d, r, m, x, y, z) {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function cyl(parent, rt, rb, h, m, x, y, z, seg = 24) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function sphere(parent, r, m, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  // Walls with rectangular openings. holes: [along0, along1, y0, y1]
  function cutWall(holes, a0, a1, y0, y1, piece) {
    const cuts = [a0, a1];
    holes.forEach(h => cuts.push(h[0], h[1]));
    const xs = [...new Set(cuts)].sort((a, b) => a - b);
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i], b = xs[i + 1], mid = (a + b) / 2;
      const h = holes.find(h => mid > h[0] && mid < h[1]);
      if (!h) piece(a, b, y0, y1);
      else {
        if (h[2] > y0) piece(a, b, y0, h[2]);
        if (h[3] < y1) piece(a, b, h[3], y1);
      }
    }
  }
  const wallX = (p, z, t, x0, x1, y0, y1, m, holes = []) =>
    cutWall(holes, x0, x1, y0, y1, (a, b, c, d) => box(p, a, b, c, d, z - t / 2, z + t / 2, m));
  const wallZ = (p, x, t, z0, z1, y0, y1, m, holes = []) =>
    cutWall(holes, z0, z1, y0, y1, (a, b, c, d) => box(p, x - t / 2, x + t / 2, c, d, a, b, m));

  // Window or door glazing in a wall along X: frame grid plus glass.
  function glazingX(p, z, x0, x1, y0, y1, cols, rows, frameM = M.frame) {
    const f = 0.06;
    const g = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), M.glass);
    g.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
    p.add(g);
    for (let i = 0; i <= cols; i++) { const x = x0 + (x1 - x0) * i / cols; box(p, x - f / 2, x + f / 2, y0, y1, z - 0.04, z + 0.04, frameM, true); }
    for (let j = 0; j <= rows; j++) { const y = y0 + (y1 - y0) * j / rows; box(p, x0, x1, y - f / 2, y + f / 2, z - 0.04, z + 0.04, frameM, true); }
  }
  // Wall washer: a small dark fixture and its soft up and down beam.
  function washer(x, y, z, face = 1, delay = 0.3, h = 2.2, w = 0.95) {
    box(world, x - 0.05, x + 0.05, y - 0.08, y + 0.08, z, z + face * 0.07, M.black, false);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(w, h), addMat("#ffb35c", 0.7, delay, BEAM));
    beam.position.set(x, y, z + face * 0.012);
    if (face < 0) beam.rotation.y = Math.PI;
    world.add(beam);
    return beam;
  }
  function washerZ(x, y, z, face = 1, delay = 0.3, h = 2.2) {
    const beam = washer(0, -50, 0, 1, delay, h);
    beam.position.set(x + face * 0.012, y, z);
    beam.rotation.y = face * Math.PI / 2;
    box(world, x, x + face * 0.07, y - 0.08, y + 0.08, z - 0.05, z + 0.05, M.black, false);
  }
  // Reflection streak on the wet road under a light.
  function streak(x, z, len = 6, w = 0.35, op = 0.4, delay = 0.4) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, len), addMat("#ffb766", op, delay, STREAK));
    s.rotation.x = -Math.PI / 2;
    s.position.set(x, 0.012, z + len / 2);
    world.add(s);
  }
  function downlights(y, list, m = E.down, r = 0.07, halo = 0.5, delay = 0.3) {
    for (const [x, z] of list) {
      const d = new THREE.Mesh(new THREE.CircleGeometry(r, 20), m);
      d.rotation.x = Math.PI / 2;
      d.position.set(x, y - 0.004, z);
      world.add(d);
      if (halo) {
        const h = new THREE.Mesh(new THREE.PlaneGeometry(halo, halo), addMat("#ffcf8f", 0.12, delay));
        h.rotation.x = Math.PI / 2;
        h.position.set(x, y - 0.006, z);
        world.add(h);
      }
    }
  }

  // ---------- Sky and image-based light ----------
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {sun: {value: new THREE.Vector3(0.35, 0.05, -1).normalize()}},
    vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `varying vec3 vDir; uniform vec3 sun;
      void main(){
        float h = vDir.y;
        vec3 zen = vec3(0.05,0.07,0.19), mid = vec3(0.30,0.24,0.42), hor = vec3(0.86,0.46,0.27), low = vec3(0.05,0.05,0.07);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.14, h));
        c = mix(c, zen, smoothstep(0.12, 0.6, h));
        c = mix(c, low, smoothstep(0.0, -0.12, h));
        float s = max(dot(normalize(vDir), sun), 0.0);
        c += vec3(1.0,0.55,0.3) * pow(s, 10.0) * 0.3 * (1.0 - smoothstep(0.0, 0.4, h));
        float cl = sin(vDir.x*9.0+vDir.z*4.0)*sin(vDir.z*7.0-vDir.x*3.0);
        c = mix(c, vec3(0.62,0.42,0.48), smoothstep(0.55,0.95,cl) * smoothstep(0.06,0.2,h) * (1.0-smoothstep(0.3,0.55,h)) * 0.45);
        gl_FragColor = vec4(min(c, vec3(0.9)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), skyMat);
  scene.add(sky);
  {
    const pm = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMat));
    scene.environment = pm.fromScene(envScene, 0.04).texture;
    scene.environmentIntensity = 0.45;
    pm.dispose();
  }
  scene.fog = new THREE.Fog("#2a2638", 90, 330);

  const hemi = new THREE.HemisphereLight("#8f8fc4", "#2a241e", 0.3);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#ff9f78", 0.45);
  sun.position.set(-18, 14, -26);
  sun.target.position.set(0, 2, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(sun.shadow.camera, {left: -20, right: 20, top: 18, bottom: -14, near: 1, far: 90});
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  // ================= EXTERIOR =================
  const ground = new THREE.Mesh(new THREE.CircleGeometry(300, 48), M.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  world.add(ground);
  // Road, kerb, footpath.
  box(world, -80, 80, -0.02, 0.01, 10.9, 60, M.road, false);
  box(world, -80, 80, 0, 0.14, 10.7, 10.9, M.kerb, false);
  box(world, -80, 80, 0, 0.12, 9.3, 10.7, M.porch, false);
  // Driveway and porch floor.
  box(world, -3.6, 2.4, 0, 0.05, 2, 9, M.paver, false);
  box(world, -8, 4.4, 0, 0.27, 2, 4.6, M.porch, false);

  // --- House shell ---
  const H = new THREE.Group();
  world.add(H);
  const GF = 0.3, GC = 3.6, F1 = 3.9, FC = 7.0;
  // Ground floor slab and walls.
  box(H, -8, 8, 0, GF, -10, 2, M.floor);
  wallX(H, 1.875, 0.25, -8, 4.4, GF, GC, M.plaster, [[-6.8, -2.6, 0.9, 3.2], [0, 1.6, GF, 3.3], [1.85, 2.3, GF, 3.3]]);
  wallX(H, -9.875, 0.25, -8, 8, GF, GC, M.plasterIn);
  wallZ(H, -7.875, 0.25, -10, 2, GF, GC, M.plasterIn);
  // Tower: stone clad, full height, front face proud of the facade.
  wallZ(H, 7.875, 0.25, -10, 3.2, 0, 8.4, M.stoneIn);
  wallX(H, 3.075, 0.25, 4.4, 8, 0, 8.4, M.stone);
  wallZ(H, 4.525, 0.25, 1.875, 3.2, 0, 8.4, M.stone);
  // White frame around the stone face, as in the photo.
  box(H, 4.3, 8.1, 8.4, 8.75, 1.7, 3.35, M.trim);
  box(H, 7.85, 8.1, 0, 8.4, 2.9, 3.35, M.trim);
  // First floor slab with the stair void, plus balcony and porch canopy.
  box(H, -8, 5.9, GC, F1, -10, 2, M.plaster);
  box(H, 5.9, 8, GC, F1, -10, -5.0, M.plaster);
  box(H, 5.9, 8, GC, F1, 1.4, 2, M.plaster);
  box(H, -8, 4.4, GC, F1, 2, 4.6, M.plaster);
  box(H, -8, 4.4, 3.45, GC, 4.45, 4.6, M.trim); // fascia lip
  // First floor walls.
  wallX(H, 1.875, 0.25, -8, 4.4, F1, FC, M.plaster, [[-5.2, -0.6, F1, 6.6], [1.0, 3.6, 4.8, 6.6]]);
  wallX(H, -9.875, 0.25, -8, 8, F1, FC, M.plasterIn);
  wallZ(H, -7.875, 0.25, -10, 2, F1, FC, M.plasterIn);
  wallZ(H, 4.4, 0.2, -10, 1.9, F1, FC, M.plasterIn, [[-6.0, -3.8, F1, 6.4]]);
  wallX(H, -6.45, 0.2, -8, 4.3, F1, FC, M.plasterIn);
  // Roof slab and the cantilevered roof frame with a teak soffit.
  box(H, -8, 8, FC, FC + 0.3, -10, 2, M.plaster);
  box(H, -6.6, 4.4, FC, FC + 0.6, 2, 5.15, M.trim);
  box(H, -6.55, 4.35, FC - 0.02, FC - 0.001, 2.05, 5.08, M.teak, false);
  downlights(FC, [[-5, 3.6], [-2.6, 3.6], [-0.2, 3.6], [2.2, 3.6], [-3.8, 4.6], [1, 4.6]]);
  // Balcony: left parapet, frameless glass railing, rail cap.
  box(H, -8, -6, F1, F1 + 1.1, 2, 4.6, M.plaster);
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 1.05), M.glass);
  bg.position.set(-0.8, F1 + 0.53, 4.47);
  H.add(bg);
  box(H, -6, 4.4, F1 + 1.04, F1 + 1.08, 4.44, 4.5, M.rail, false);
  // Roof terrace railing and a small service box.
  for (let x = -7.8; x <= -1; x += 1.7) box(H, x - 0.025, x + 0.025, FC + 0.3, FC + 1.3, 1.55, 1.6, M.rail, false);
  for (const y of [FC + 0.7, FC + 1.0, FC + 1.3]) box(H, -7.8, -1, y - 0.02, y + 0.02, 1.55, 1.6, M.rail, false);
  box(H, -7.6, -6.2, FC + 0.3, FC + 1.0, 0.6, 1.4, M.trim);
  // Vertical teak fins beside the tower, with a warm LED line.
  for (let x = 2.65; x < 4.35; x += 0.17) box(H, x, x + 0.08, F1 - 0.2, FC + 0.55, 2.95, 3.12, M.teak);
  box(H, 4.33, 4.37, 0.3, FC + 0.5, 3.14, 3.18, E.led, false);
  box(H, -6.55, 4.35, FC - 0.05, FC - 0.02, 5.05, 5.1, E.led, false);
  // Porch: columns, cove LED, downlights, ceiling fan.
  box(H, -8, -7.5, 0.27, GC, 4.1, 4.6, M.plaster);
  box(H, -3.25, -2.75, 0.27, GC, 4.1, 4.6, M.plaster);
  box(H, -7.5, 4.4, GC - 0.06, GC - 0.03, 4.35, 4.4, E.led, false);
  downlights(GC, [[-6, 3.2], [-3.8, 3.2], [-1.4, 3.2], [1.2, 3.2], [3.4, 3.2]]);
  const fan = new THREE.Group();
  fan.position.set(-5.2, 3.25, 3.3);
  H.add(fan);
  cyl(fan, 0.02, 0.02, 0.3, M.bronze, 0, 0, 0);
  cyl(fan, 0.12, 0.1, 0.1, M.bronze, 0, -0.08, 0);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.012, 0.13), M.walnut);
    b.position.set(Math.cos(i * 2.094) * 0.4, -0.04, Math.sin(i * 2.094) * 0.4);
    b.rotation.y = -i * 2.094;
    fan.add(b);
  }
  // Front windows and door.
  glazingX(H, 1.9, -6.8, -2.6, 0.9, 3.2, 4, 2);
  // Curtains with soft folds that sway a little.
  const drapes = [];
  function curtain(parent, w, h, m, x, y, z, depth = 0.05) {
    const g = new THREE.PlaneGeometry(w, h, Math.max(8, Math.round(w * 26)), 1);
    const pos = g.attributes.position, base = [];
    for (let i = 0; i < pos.count; i++) { const px = pos.getX(i); base.push(px); pos.setZ(i, Math.sin(px * 19) * depth); }
    g.computeVertexNormals();
    const c = new THREE.Mesh(g, m);
    c.position.set(x, y, z);
    c.castShadow = m !== M.curtain;
    c.receiveShadow = true;
    parent.add(c);
    drapes.push({g, base, depth, ph: rnd() * 6});
    return c;
  }
  const cg = curtain(H, 4.0, 2.2, M.curtain, 0, 0, 0, 0.03);
  cg.position.set(-4.7, 2.05, 1.65);
  H.add(cg);
  glazingX(H, 1.9, 1.0, 3.6, 4.8, 6.6, 3, 1);
  const cg2 = curtain(H, 2.5, 1.75, M.curtain, 0, 0, 0, 0.03);
  cg2.position.set(2.3, 5.7, 1.65);
  H.add(cg2);
  // Balcony sliding door: two glass panels; the right one slides open at the end.
  glazingX(H, 1.93, -5.2, -2.9, F1, 6.6, 1, 1);
  const slider = new THREE.Group();
  H.add(slider);
  glazingX(slider, 1.83, -2.9, -0.6, F1, 6.6, 1, 1);
  // Main door: walnut pivot door with a brass pull.
  const door = new THREE.Group();
  door.position.set(0, GF, 1.9);
  H.add(door);
  // Full-height walnut pivot door: vertical grooves, a brass inlay,
  // a long brass pull on both faces and a smart lock.
  const dm = box(door, 0, 1.6, 0, 3.0, -0.045, 0.045, M.walnutBig);
  dm.castShadow = true;
  for (const side of [1, -1]) {
    const zf = side * 0.045, zo = side * 0.049;
    for (let x = 0.5; x < 1.2; x += 0.14) box(door, x, x + 0.012, 0.12, 2.88, zf, zo, M.black, false);
    box(door, 0.24, 0.27, 0.12, 2.88, zf, zo, M.brass, false);
    box(door, 1.37, 1.41, 0.55, 2.45, side * 0.115, side * 0.14, M.brass, false);
    for (const y of [0.7, 2.3]) box(door, 1.375, 1.405, y - 0.02, y + 0.02, zf, side * 0.115, M.brass, false);
  }
  box(door, 1.18, 1.3, 1.05, 1.32, 0.045, 0.062, M.black, false);
  box(door, 1.225, 1.255, 1.27, 1.29, 0.062, 0.064, E.ledIn, false);
  // Black granite portal around the door and a lit fluted-glass sidelight.
  {
    const gran = std({color: "#17181b", roughness: 0.22, metalness: 0.15});
    box(H, -0.32, -0.02, 0.27, 3.56, 1.99, 2.14, gran);
    box(H, 2.3, 2.6, 0.27, 3.56, 1.99, 2.14, gran);
    box(H, 1.6, 1.85, 0.27, 3.3, 1.99, 2.14, gran);
    box(H, -0.32, 2.6, 3.3, 3.56, 1.99, 2.14, gran);
    box(H, -0.02, 2.3, 3.285, 3.3, 2.0, 2.12, E.led, false);
    box(H, 1.85, 2.3, GF, 3.3, 1.86, 1.89, M.fluted, false);
    box(H, -0.02, 1.6, GF - 0.005, GF + 0.005, 1.75, 2.0, M.brass, false);
  }

  // Facade wall washers (photo-style scallops).
  washer(-0.75, 2.6, 2.0); washer(3.05, 2.6, 2.0);
  washer(-7.75, 2.4, 4.6); washer(-3.0, 2.4, 4.6);
  washer(0.2, 5.7, 2.0); washer(-5.8, 5.7, 2.0, 1, 0.5); washer(3.85, 5.7, 2.0, 1, 0.5);
  washer(6.1, 5.4, 3.2, 1, 0.6, 2.8, 1.2);
  washerZ(-8.0, 2.4, -2, -1, 0.5); washerZ(-8.0, 5.6, -5, -1, 0.6);
  lamp(-2.8, 3.4, 3.4, 22, 9, 0.3);
  lamp(0.8, 6.8, 3.6, 18, 8, 0.5);

  // --- Compound wall, gate pillars, plate, planter ---
  const WZ = 9.0;
  box(world, -13, -4.1, 0, 1.9, WZ - 0.125, WZ + 0.125, M.plaster);
  box(world, 2.9, 13, 0, 1.9, WZ - 0.125, WZ + 0.125, M.plaster);
  box(world, -13, -4.1, 1.9, 1.96, WZ - 0.15, WZ + 0.15, M.trim, false);
  box(world, 2.9, 13, 1.9, 1.96, WZ - 0.15, WZ + 0.15, M.trim, false);
  box(world, -4.1, -3.6, 0, 2.35, WZ - 0.3, WZ + 0.3, M.plaster);
  box(world, 2.4, 2.9, 0, 2.35, WZ - 0.3, WZ + 0.3, M.plaster);
  box(world, -13, -12.6, 0, 2.35, WZ - 0.3, WZ + 0.3, M.plaster);
  box(world, 12.6, 13, 0, 2.35, WZ - 0.3, WZ + 0.3, M.plaster);
  for (const [x, z] of [[-3.85, WZ + 0.3], [2.65, WZ + 0.3], [-12.8, WZ + 0.3], [12.8, WZ + 0.3]]) washer(x, 1.7, z, 1, 0.15, 2.0, 0.75);
  for (const x of [-6.2, -9.6, 5.8, 9.4]) washer(x, 1.45, WZ + 0.125, 1, 0.2, 1.8, 0.85);
  // Granite planter in front of the right wall.
  box(world, 3.0, 12.5, 0, 0.55, WZ + 0.15, 10.15, M.granite);
  // Sliding gate: bronze slats with a warm-lit teak panel behind.
  const gate = new THREE.Group();
  gate.position.set(0, 0, WZ - 0.42);
  world.add(gate);
  box(gate, -3.6, 2.4, 0.12, 1.98, -0.05, -0.01, E.gateGlow, false);
  for (let y = 0.15; y < 2.0; y += 0.13) box(gate, -3.6, 2.4, y, y + 0.08, 0, 0.05, M.bronze);
  for (const x of [-3.6, -0.6, 2.36]) box(gate, x, x + 0.06, 0.1, 2.02, -0.02, 0.06, M.bronze);
  // Road reflections of the lights.
  for (const x of [-12.8, -9.6, -6.2, -3.85, 2.65, 5.8, 9.4, 12.8]) streak(x, 10.9, 7 + rnd() * 3, 0.5, 0.35, 0.3);
  streak(-0.6, 10.9, 9, 2.5, 0.22, 0.5);

  // --- Plants ---
  const bushGeo = new THREE.IcosahedronGeometry(1, 1);
  const bushes = [];
  const bush = (x, y, z, s, dark) => bushes.push({x, y, z, s, dark});

  for (let x = -12.6; x < -4.4; x += 0.6) bush(x, 0.3, 7.7, 0.35 + rnd() * 0.25, rnd() > 0.4);
  for (let z = -8; z < 1.5; z += 0.9) { bush(-9.2, 0.4, z, 0.6 + rnd() * 0.4, true); bush(9.1, 0.4, z, 0.5 + rnd() * 0.4, true); }

  {
    const inst = new THREE.InstancedMesh(bushGeo, std({color: "#ffffff", roughness: 0.85}), bushes.length);
    const o = new THREE.Object3D(), c = new THREE.Color();
    bushes.forEach((b, i) => {
      o.position.set(b.x, b.y, b.z);
      o.scale.set(b.s * 1.2, b.s, b.s * 1.2);
      o.rotation.set(rnd(), rnd() * 6, rnd());
      o.updateMatrix();
      inst.setMatrixAt(i, o.matrix);
      inst.setColorAt(i, c.set(b.dark ? "#2c4424" : "#48692f"));
    });
    inst.castShadow = inst.receiveShadow = true;
    world.add(inst);
  }
  // Palm trees: curved trunk and a crown of drooping fronds.
  const frondGeo = (() => {
    const pos = [], n = 16, L = 2.6;
    for (let i = 0; i < n; i++) {
      const t = i / n, t2 = (i + 1) / n;
      const p = s => [s * L, -s * s * 1.1, 0];
      const a = p(t), b = p(t2);
      const w = Math.sin(Math.PI * Math.min(1, t * 1.1)) * 0.55;
      for (const side of [-1, 1]) {
        const tip = [a[0] + 0.15, a[1] - 0.35, side * w];
        pos.push(...a, ...b, ...tip);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  })();
  const palms = [];
  function palm(x, z, h, lean) {
    const pts = [];
    for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(new THREE.Vector3(x + Math.sin(t * 1.4) * lean, t * h, z + t * t * lean * 0.3)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.17, 8), M.trunk);
    trunk.castShadow = true;
    world.add(trunk);
    const crown = new THREE.Group();
    crown.position.copy(pts[6]);
    world.add(crown);
    for (let i = 0; i < 13; i++) {
      const f = new THREE.Mesh(frondGeo, M.leaf);
      f.rotation.set(0, i / 13 * Math.PI * 2 + rnd() * 0.3, (rnd() - 0.3) * 0.5);
      f.scale.setScalar(0.85 + rnd() * 0.35);
      f.castShadow = true;
      crown.add(f);
    }
    palms.push({crown, ph: rnd() * 6});
  }
  palm(-11.2, 4.5, 9.5, 0.8); palm(11.6, 5.5, 10.5, -0.9); palm(-14.5, -6, 11, 0.6);
  palm(13.8, -4, 9, -0.4); palm(-4.5, -14.5, 12, 0.5); palm(6.5, -15.5, 10.5, -0.6);
  palm(-19, 6, 8.5, 0.3); palm(18.5, 7, 9.5, -0.5);
  // Frangipani-style tree in the planter, lit from below.
  {
    const t = new THREE.Group();
    t.position.set(7.2, 0.5, 9.7);
    world.add(t);
    const branch = (a, b) => {
      const c = new THREE.CatmullRomCurve3([a, a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, 0.3, 0)), b]);
      const m = new THREE.Mesh(new THREE.TubeGeometry(c, 8, 0.05, 6), M.trunk);
      t.add(m);
    };
    const top = new THREE.Vector3(0, 2.2, 0);
    branch(new THREE.Vector3(0, 0, 0), top);
    const leafM = std({color: "#7d9a3a", roughness: 0.8});
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2;
      const end = new THREE.Vector3(Math.cos(a) * 1.4, 3.3 + rnd() * 0.8, Math.sin(a) * 0.9);
      branch(top, end);
      for (let k = 0; k < 4; k++) {
        const s = sphere(t, 0.35 + rnd() * 0.25, leafM, end.x + (rnd() - 0.5) * 0.7, end.y + rnd() * 0.3, end.z + (rnd() - 0.5) * 0.5);
        s.scale.y = 0.55;
        s.castShadow = true;
      }
    }
    lamp(7.2, 0.7, 10.2, 8, 6, 0.4, "#ffc778", true);
  }
  // Neighbouring houses and a far tree line, dim, for context.
  for (const [x0, x1, h, z0] of [[-34, -19, 6.2, -14], [19, 33, 6.6, -15], [-52, -38, 5.6, -10], [37, 52, 6, -12]]) {
    box(world, x0, x1, 0, h, z0, z0 + 11, M.neighbour);
    for (let x = x0 + 1.5; x < x1 - 1; x += 3.2) box(world, x, x + 0.9, h * 0.55, h * 0.75, z0 + 11, z0 + 11.05, rnd() > 0.5 ? E.win : M.black, false);
  }
  {
    const n = 40;
    const inst = new THREE.InstancedMesh(bushGeo, M.leafDark, n);
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      o.position.set(-60 + i * 3 + rnd() * 2, 3 + rnd() * 3, -26 - rnd() * 8);
      o.scale.setScalar(3 + rnd() * 2.5);
      o.updateMatrix();
      inst.setMatrixAt(i, o.matrix);
    }
    world.add(inst);
  }

  // Light-only plane on a ceiling: the soft wash a hidden LED throws up.
  const wash = (p, x, y, z, w, d, op = 0.22, delay = 1.0) => {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(w, d), addMat("#ffc27a", op, delay));
    g.rotation.x = Math.PI / 2;
    g.position.set(x, y, z);
    p.add(g);
  };
  const ringBand = (p, x0, x1, z0, z1, w, y0, y1, m) => {
    box(p, x0, x1, y0, y1, z1 - w, z1, m, false);
    box(p, x0, x1, y0, y1, z0, z0 + w, m, false);
    box(p, x0, x0 + w, y0, y1, z0 + w, z1 - w, m, false);
    box(p, x1 - w, x1, y0, y1, z0 + w, z1 - w, m, false);
  };
  const coveLine = (p, x0, x1, z0, z1, y) => {
    box(p, x0, x1, y - 0.012, y, z1 - 0.03, z1, E.ledIn, false);
    box(p, x0, x1, y - 0.012, y, z0, z0 + 0.03, E.ledIn, false);
    box(p, x0, x0 + 0.03, y - 0.012, y, z0, z1, E.ledIn, false);
    box(p, x1 - 0.03, x1, y - 0.012, y, z0, z1, E.ledIn, false);
  };

  // ================= INTERIOR: GROUND FLOOR =================
  const I = new THREE.Group();
  world.add(I);
  const y0 = GF;
  // Ceiling: downlights and a perimeter cove.
  downlights(GC - 0.17, [[-2.6, 0.35], [-2.6, -2.2], [-2.15, -0.95]], E.downIn, 0.06, 0.4, 0.9);
  downlights(GC, [[2, -0.5], [2, -4], [-1.5, -8.5], [-6.5, -8.5], [-4, -8.5]], E.downIn, 0.06, 0.45, 0.9);
  box(I, -7.74, 4.3, GC - 0.06, GC - 0.03, 1.58, 1.62, E.ledIn, false);
  box(I, -7.76, -7.72, GC - 0.06, GC - 0.03, -9.7, 1.6, E.ledIn, false);
  // Living: TV wall in travertine with walnut flutes, floating console, TV.
  box(I, -7.76, -7.7, y0, GC, -3.4, 1.2, M.trav);
  for (const [a, b] of [[-3.4, -2.55], [0.35, 1.2]]) for (let z = a; z < b - 0.02; z += 0.085) box(I, -7.7, -7.64, y0, GC, z, z + 0.05, M.walnut, false);
  box(I, -7.7, -7.25, 0.62, 0.9, -2.45, 0.25, M.walnutBig);
  box(I, -7.68, -7.27, 0.59, 0.61, -2.4, 0.2, E.ledIn, false);
  // Hero moment: warm LED lines inside the flutes and a halo behind the TV.
  for (const z of [-2.57, 0.37]) box(I, -7.7, -7.67, y0 + 0.05, GC - 0.05, z - 0.012, z + 0.012, E.led, false);
  {
    const tvHalo = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.9), addMat("#ffb666", 0.35, 1.3));
    tvHalo.rotation.y = Math.PI / 2;
    tvHalo.position.set(-7.69, 1.85, -1.1);
    I.add(tvHalo);
  }
  const tv = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.08, 1.92), [E.tv, M.black, M.black, M.black, M.black, M.black]);
  tv.position.set(-7.66, 1.85, -1.1);
  I.add(tv);
  // Rug, sofa, cushions, armchair.
  box(I, -6.9, -2.8, y0, y0 + 0.015, -3.1, 0.9, M.rugEdge, false);
  box(I, -6.75, -2.95, y0, y0 + 0.022, -2.95, 0.75, M.rug, false);
  // Ring chandelier over the coffee table.
  {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.025, 12, 80), E.bulb);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(-5.2, 2.75, -1.1);
    I.add(ring);
    for (let i = 0; i < 3; i++) { const a = i * 2.094; cyl(I, 0.004, 0.004, GC - 2.75, M.rail, -5.2 + Math.cos(a) * 0.65, 2.75, -1.1 + Math.sin(a) * 0.65, 4); }
  }
  // Floor lamp and plants.
  cyl(I, 0.012, 0.012, 1.55, M.brass, -3.4, y0, -3.35, 8);
  cyl(I, 0.2, 0.26, 0.3, M.curtain, -3.4, y0 + 1.45, -3.35);
  cyl(I, 0.14, 0.14, 0.02, M.brass, -3.4, y0, -3.35);
  lamp(-4.8, 3.3, -1.0, 20, 8, 1.0);

  // Dining.
  box(I, -6.7, -3.8, y0 + 0.72, y0 + 0.77, -4.65, -3.75, M.counter);
  for (const x of [-6.2, -4.3]) box(I, x - 0.08, x + 0.08, y0, y0 + 0.72, -4.4, -4.0, M.walnut);
  box(I, -6.3, -4.2, 2.55, 2.6, -4.24, -4.16, E.bulb, false);
  for (const x of [-6.2, -4.3]) cyl(I, 0.004, 0.004, GC - 2.6, M.rail, x, 2.6, -4.2, 4);

  // Kitchen: navy base units, marble top and splash, walnut uppers, tall unit.
  box(I, -7.74, -1.0, y0, 1.15, -9.75, -9.15, M.navyCab);
  box(I, -7.74, -1.0, 1.15, 1.19, -9.75, -9.1, M.counter);
  box(I, -7.74, -1.0, 1.19, 2.1, -9.76, -9.72, M.counter, false);
  powered.push({m: M.fluted, max: 0.3, d: 1.1});
  for (const [a, b] of [[-7.74, -5.15], [-3.85, -1.0]]) {
    box(I, a, b, 2.1, 3.1, -9.75, -9.42, M.walnutBig);
    box(I, a + 0.03, b - 0.03, 2.14, 3.06, -9.42, -9.4, M.fluted, false);
    for (let x = a + 0.6; x < b - 0.1; x += 0.6) box(I, x - 0.015, x + 0.015, 2.1, 3.1, -9.42, -9.38, M.walnutBig, false);
    box(I, a + 0.04, b - 0.04, 2.07, 2.09, -9.68, -9.45, E.ledIn, false);
  }
  // Hood over the hob.
  box(I, -5.15, -3.85, 2.25, 2.5, -9.75, -9.2, M.steel);
  box(I, -4.75, -4.25, 2.5, GC, -9.75, -9.45, M.steel);
  box(I, -5.1, -3.9, 2.24, 2.25, -9.7, -9.25, E.ledIn, false);
  // Tall appliance wall: walnut with built-in ovens and brass pulls.
  box(I, -1.0, 1.6, y0, 3.1, -9.75, -9.1, M.walnutBig);
  for (const y of [0.95, 1.6]) {
    box(I, -0.85, -0.15, y, y + 0.58, -9.1, -9.08, M.black, false);
    box(I, -0.8, -0.2, y + 0.5, y + 0.52, -9.08, -9.04, M.steel, false);
  }
  for (const x of [0.32, 0.95, 1.5]) box(I, x - 0.012, x + 0.012, 0.9, 2.3, -9.1, -9.06, M.brass, false);
  box(I, -7.74, -1.0, y0, y0 + 0.02, -9.16, -9.12, E.ledIn, false);
  box(I, -4.9, -4.1, 1.19, 1.2, -9.6, -9.3, M.black, false);
  for (let x = -7.4; x < -1.2; x += 0.62) box(I, x, x + 0.25, 0.98, 1.0, -9.15, -9.13, M.brass, false);
  // Island with waterfall marble and three stools.
  box(I, -5.5, -2.5, y0, 1.15, -7.7, -6.8, M.navyCab);
  box(I, -5.6, -2.4, 1.15, 1.21, -7.8, -6.7, M.counter);
  for (const x of [-5.6, -2.46]) box(I, x, x + 0.06, y0, 1.15, -7.8, -6.7, M.counter);
  box(I, -5.5, -2.5, 1.12, 1.14, -6.8, -6.76, E.ledIn, false);
  for (const x of [-4.8, -4.0, -3.2]) {
    sphere(I, 0.13, E.bulb, x, 2.35, -7.25);
    cyl(I, 0.004, 0.004, GC - 2.48, M.rail, x, 2.48, -7.25, 4);
  }
  cyl(I, 0.18, 0.12, 0.1, M.pot, -3.6, 1.21, -7.3);
  for (let k = 0; k < 4; k++) sphere(I, 0.05, std({color: k % 2 ? "#e2a43a" : "#b54a2a", roughness: 0.6}), -3.65 + (k % 2) * 0.08, 1.33, -7.32 + (k > 1 ? 0.07 : -0.04));
  lamp(-4.0, 3.3, -7.2, 14, 7, 1.1);
  lamp(-5.2, 3.3, -4.2, 10, 6, 1.0);

  // Staircase in the stone tower: floating walnut treads, glass, brass rail.
  {
    const S = new THREE.Group();
    I.add(S);
    const x0 = 6.3, x1 = 7.75, steps = 18, rise = (F1 - GF) / steps, run = 0.3;
    for (let i = 0; i < steps; i++) {
      const top = GF + (i + 1) * rise, z1 = 0.6 - i * run, z0 = z1 - run;
      box(S, x0, x1, top - 0.06, top, z0, z1 + 0.02, M.walnutBig);
      const g = new THREE.Mesh(new THREE.PlaneGeometry(run, 1.0), M.glass);
      g.rotation.y = Math.PI / 2;
      g.position.set(x0 - 0.02, top + 0.5, (z0 + z1) / 2);
      S.add(g);
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, run * 0.6), E.ledIn);
      step.position.set(x1 - 0.06, top - 0.05, (z0 + z1) / 2);
      S.add(step);
    }
    const a = new THREE.Vector3(x0 - 0.02, GF + 1.15, 0.6), b = new THREE.Vector3(x0 - 0.02, F1 + 1.0, 0.6 - steps * run);
    const railM = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, a.distanceTo(b), 10), M.brass);
    railM.position.copy(a).lerp(b, 0.5);
    railM.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    S.add(railM);
    // Glass guard around the first-floor void.
    const g2 = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.0), M.glass);
    g2.position.set(6.85, F1 + 0.5, 1.4);
    S.add(g2);
    // Tall pendant cluster in the stair void.
    for (let i = 0; i < 5; i++) {
      const y = 4.4 + i * 0.42, z = -0.6 - i * 0.55;
      sphere(S, 0.09, E.bulb, 6.15, y, z);
      cyl(S, 0.003, 0.003, FC - y, M.rail, 6.15, y, z, 4);
    }
    lamp(6.8, 6.8, -2.0, 26, 9, 1.2);
    lamp(6.8, 3.4, 0.6, 18, 6, 1.2);
    lamp(6.5, 6.8, -6.5, 10, 6, 1.2);
  }

  // ================= INTERIOR: FIRST FLOOR BEDROOM =================
  {
    const B = new THREE.Group();
    I.add(B);
    const f = F1;
    box(B, -7.75, 4.3, f, f + 0.01, -6.35, 1.75, M.oakFloor, false);
    downlights(FC, [[-2, -4.8], [1.5, -4.8], [1.5, 0.5], [-4.2, 0.7], [6.5, -6.5], [5.5, -8]], E.downIn, 0.06, 0.45, 1.0);
    box(B, -7.74, 4.28, FC - 0.06, FC - 0.03, -6.32, -6.28, E.ledIn, false);
    const soft = (p, w, h, d, r, m, x, y, z) => {
      const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 5, r), m);
      o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o;
    };
    // Feature wall: full-height walnut flutes, washed by a hidden LED.
    for (let z = -5.2; z < 0.2; z += 0.1) {
      box(B, -7.75, -7.69, f, FC - 0.26, z, z + 0.06, M.walnut, false);
      box(B, -7.75, -4.4, FC - 0.32, FC - 0.26, z, z + 0.06, M.walnut, false);
    }
    box(B, -4.42, -4.38, FC - 0.31, FC - 0.29, -5.2, 0.18, E.led, false);
    wash(B, -6.0, FC - 0.205, -2.5, 4.2, 5.6, 0.3, 1.1);
    {
      const hg = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.6), addMat("#ffb666", 0.35, 1.2));
      hg.rotation.y = Math.PI / 2;
      hg.position.set(-7.68, f + 2.2, -2.5);
      B.add(hg);
    }
    // Wall-to-wall channel-tufted headboard in navy velvet with a brass cap.
    for (let z = -4.7; z < -0.32; z += 0.2) soft(B, 0.13, 1.32, 0.19, 0.06, M.navy, -7.62, f + 0.82, z + 0.1);
    box(B, -7.7, -7.52, f + 1.48, f + 1.51, -4.72, -0.28, M.brass, false);
    box(B, -7.69, -7.65, f + 1.52, f + 1.54, -4.7, -0.3, E.led, false);
    // Upholstered bed on an LED plinth.
    box(B, -7.5, -5.45, f, f + 0.08, -3.45, -1.55, M.walnutBig);
    box(B, -7.48, -5.47, f + 0.005, f + 0.015, -3.43, -1.57, E.ledIn, false);
    soft(B, 2.2, 0.3, 2.06, 0.08, M.velvetIvory, -6.45, f + 0.23, -2.5);
    soft(B, 2.08, 0.24, 1.92, 0.09, M.linen, -6.48, f + 0.48, -2.5);
    // Duvet with the sheet folded back, and a navy knit throw over the foot.
    soft(B, 1.5, 0.12, 2.02, 0.06, M.linen, -6.0, f + 0.62, -2.5);
    soft(B, 0.22, 0.13, 2.03, 0.06, M.ivory, -6.78, f + 0.62, -2.5);
    soft(B, 0.6, 0.05, 2.1, 0.02, M.navy, -5.62, f + 0.7, -2.5);
    soft(B, 0.05, 0.42, 2.1, 0.02, M.navy, -5.33, f + 0.5, -2.5);
    // Layered pillows: euro shams, sleeping pillows, a gold lumbar.
    for (const z of [-3.05, -1.95]) {
      const e = soft(B, 0.16, 0.62, 0.62, 0.08, M.velvetIvory, -7.33, f + 0.92, z); e.rotation.z = -0.18;
      const sp = soft(B, 0.42, 0.18, 0.78, 0.08, M.linen, -7.0, f + 0.72, z); sp.rotation.z = -0.35;
    }
    const lum = soft(B, 0.15, 0.3, 0.68, 0.07, pbr("velour_velvet", 0.3, {color: "#b8862a", noMap: true}), -6.82, f + 0.76, -2.5);
    lum.rotation.z = -0.3;
    // Floating nightstands with brass pulls, globe pendants, books and a vase.
    for (const z of [-4.15, -0.85]) {
      box(B, -7.6, -7.08, f + 0.28, f + 0.58, z - 0.3, z + 0.3, M.walnutBig);
      box(B, -7.58, -7.1, f + 0.26, f + 0.28, z - 0.28, z + 0.28, E.ledIn, false);
      box(B, -7.08, -7.06, f + 0.42, f + 0.44, z - 0.12, z + 0.12, M.brass, false);
      sphere(B, 0.12, E.bulb, -7.3, f + 1.3, z);
      cyl(B, 0.003, 0.003, FC - f - 1.3, M.rail, -7.3, f + 1.3, z, 4);
    }
    box(B, -7.5, -7.18, f + 0.58, f + 0.62, -1.0, -0.72, M.navy, false);
    box(B, -7.46, -7.2, f + 0.62, f + 0.65, -0.98, -0.76, M.ivory, false);
    // Bench at the foot, layered rug.
    box(B, -6.9, -3.1, f + 0.01, f + 0.025, -4.5, -0.5, M.rugEdge, false);
    box(B, -6.78, -3.22, f + 0.01, f + 0.032, -4.38, -0.62, M.rug2, false);
    soft(B, 0.45, 0.14, 1.5, 0.05, M.navy, -4.95, f + 0.4, -2.5);
    for (const z of [-3.15, -1.85]) for (const x of [-5.1, -4.8]) cyl(B, 0.015, 0.015, 0.33, M.brass, x, f, z, 8);
    // Wardrobe: walnut doors alternating with lit fluted glass, brass pulls.
    box(B, -7.7, -1.6, f, FC - 0.1, -6.35, -5.85, M.walnutBig);
    for (let i = 0, x = -7.7; x < -1.65; x += 1.015, i++) {
      const glassDoor = i % 3 === 1;
      box(B, x + 0.01, x + 1.005, f + 0.05, FC - 0.15, -5.85, -5.82, glassDoor ? M.fluted : M.walnutBig, false);
      box(B, x + (glassDoor ? 0.08 : 0.92), x + (glassDoor ? 0.1 : 0.94), f + 0.9, f + 1.9, -5.82, -5.78, M.brass, false);
    }
    box(B, -7.7, -1.6, FC - 0.12, FC - 0.1, -5.82, -5.78, E.ledIn, false);
    // Vanity under the round mirror.
    box(B, 3.8, 4.28, f + 0.72, f + 0.88, -3.2, -1.4, M.walnutBig);
    box(B, 3.82, 4.26, f + 0.7, f + 0.72, -3.18, -1.42, E.ledIn, false);
    soft(B, 0.42, 0.42, 0.42, 0.12, M.velvetIvory, 3.35, f + 0.24, -2.3);
    // Tray ceiling with a cove line and a halo ring over the bed.
    {
      const x0 = -7.75, x1 = 1.0, z0 = -6.35, z1 = 1.75, w = 0.6, d = 0.2;
      box(B, x0, x1, FC - d, FC, z1 - w, z1, M.plasterIn, false);
      box(B, x0, x1, FC - d, FC, z0, z0 + w, M.plasterIn, false);
      box(B, x0, x0 + w, FC - d, FC, z0 + w, z1 - w, M.plasterIn, false);
      box(B, x1 - w, x1, FC - d, FC, z0 + w, z1 - w, M.plasterIn, false);
      box(B, x0 + w, x1 - w, FC - d - 0.01, FC - d, z1 - w - 0.03, z1 - w, E.ledIn, false);
      box(B, x0 + w, x1 - w, FC - d - 0.01, FC - d, z0 + w, z0 + w + 0.03, E.ledIn, false);
      box(B, x0 + w, x0 + w + 0.03, FC - d - 0.01, FC - d, z0 + w, z1 - w, E.ledIn, false);
      box(B, x1 - w - 0.03, x1 - w, FC - d - 0.01, FC - d, z0 + w, z1 - w, E.ledIn, false);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.02, 10, 72), E.bulb);
      halo.rotation.x = Math.PI / 2;
      halo.position.set(-5.6, FC - 0.75, -2.5);
      B.add(halo);
      for (let k = 0; k < 3; k++) { const a = k * 2.094; cyl(B, 0.003, 0.003, 0.43, M.rail, -5.6 + Math.cos(a) * 0.55, FC - 0.75, -2.5 + Math.sin(a) * 0.55, 4); }
    }
    // Reading corner: a brass arc lamp over the armchair.
    {
      cyl(B, 0.16, 0.16, 0.03, M.black, -7.35, f, 0.2, 32);
      const arc = new THREE.CatmullRomCurve3([new THREE.Vector3(-7.35, f, 0.2), new THREE.Vector3(-7.3, f + 1.6, 0.25), new THREE.Vector3(-6.9, f + 2.05, 0.5), new THREE.Vector3(-6.35, f + 1.75, 0.8)]);
      B.add(new THREE.Mesh(new THREE.TubeGeometry(arc, 40, 0.013, 8), M.brass));
      const shade = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.brass);
      shade.position.set(-6.35, f + 1.62, 0.8);
      B.add(shade);
      sphere(B, 0.06, E.bulb, -6.35, f + 1.6, 0.8);
      lamp(-6.35, f + 1.55, 0.8, 7, 4, 1.2);
    }
    const art = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.5, 1.2), [M.art, M.black, M.black, M.black, M.black, M.black]);
    art.rotation.y = Math.PI;
    art.position.set(4.27, f + 1.6, 0.5);
    B.add(art);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.03, 12, 64), M.brass);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(4.27, f + 1.75, -2.3);
    B.add(ring);
    const mir = new THREE.Mesh(new THREE.CircleGeometry(0.55, 48), M.mirror);
    mir.rotation.y = -Math.PI / 2;
    mir.position.set(4.28, f + 1.75, -2.3);
    B.add(mir);
    lamp(-5.6, 6.75, -2.5, 15, 7, 1.1);
    lamp(-1.5, 6.75, -2.0, 16, 8, 1.1);
  }

  // ---------- Ceilings ----------
  // Living: two-step tray with cove light at each step, a walnut centre panel
  // with brass inlay lines, and a black track washing the TV wall.
  {
    const x0 = -7.75, x1 = -0.6, z0 = -3.6, z1 = 1.75;
    ringBand(I, x0, x1, z0, z1, 0.7, GC - 0.34, GC, M.plasterIn);
    coveLine(I, x0 + 0.7, x1 - 0.7, z0 + 0.7, z1 - 0.7, GC - 0.34);
    // Inner plaster panel with a circular dome cut over the ring chandelier.
    const cx = -5.2, cz = -1.1, r = 1.4, py = GC - 0.17;
    const shape = new THREE.Shape();
    shape.moveTo(x0 + 0.7, z0 + 0.7); shape.lineTo(x1 - 0.7, z0 + 0.7); shape.lineTo(x1 - 0.7, z1 - 0.7); shape.lineTo(x0 + 0.7, z1 - 0.7); shape.lineTo(x0 + 0.7, z0 + 0.7);
    const hole = new THREE.Path(); hole.absarc(cx, cz, r, 0, Math.PI * 2, true); shape.holes.push(hole);
    const panel = new THREE.Mesh(new THREE.ShapeGeometry(shape, 64), M.plasterIn);
    panel.rotation.x = Math.PI / 2; panel.position.y = py; panel.receiveShadow = true;
    I.add(panel);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.17, 96, 1, true), pbr("white_plaster_02", 3, {color: "#d3c9bb", noMap: true, side: THREE.DoubleSide}));
    drum.position.set(cx, GC - 0.085, cz);
    I.add(drum);
    const leaf = new THREE.Mesh(new THREE.CircleGeometry(r, 96), std({color: "#b68d4c", metalness: 0.55, roughness: 0.42}));
    leaf.rotation.x = Math.PI / 2; leaf.position.set(cx, GC - 0.004, cz);
    I.add(leaf);
    wash(I, cx, GC - 0.008, cz, r * 2.3, r * 2.3, 0.4);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(r - 0.03, 0.012, 8, 160), E.ledIn);
    lip.rotation.x = Math.PI / 2; lip.position.set(cx, py + 0.02, cz);
    I.add(lip);
    const inlay = new THREE.Mesh(new THREE.TorusGeometry(r + 0.22, 0.008, 6, 160), M.brass);
    inlay.rotation.x = Math.PI / 2; inlay.position.set(cx, py - 0.004, cz);
    I.add(inlay);
    // Track light in the outer band over the TV wall.
    box(I, -7.5, -7.42, GC - 0.38, GC - 0.34, -3.3, 1.45, M.black, false);
    for (const z of [-2.9, -1.9, -0.3, 0.7]) {
      const h = cyl(I, 0.035, 0.045, 0.13, M.black, -7.42, GC - 0.52, z, 16);
      h.rotation.z = 0.55;
      sphere(I, 0.025, E.bulb, -7.48, GC - 0.55, z);
    }
  }
  // Dining: a floating plaster raft with hidden up-light, over the table.
  ringBand(I, -7.2, -3.3, -5.3, -3.1, 0.28, GC - 0.36, GC - 0.28, M.plasterIn);
  box(I, -6.92, -3.58, GC - 0.31, GC - 0.3, -5.02, -3.38, glowMat("#fff0da", 0.9, 1.0), false);
  ringBand(I, -6.94, -3.56, -5.04, -3.36, 0.02, GC - 0.365, GC - 0.355, M.brass);
  coveLine(I, -7.2, -3.3, -5.3, -3.1, GC - 0.27);
  wash(I, -5.25, GC - 0.004, -4.2, 4.6, 2.9, 0.3);
  // Foyer: shallow walnut coffers with a soft glow in each cell.
  {
    const xs = [-0.4, 0.73, 1.87, 3.0], zs = [-1.2, -0.23, 0.73, 1.7];
    for (const z of zs) box(I, xs[0], xs[3], GC - 0.14, GC, z - 0.04, z + 0.04, M.walnutBig, false);
    for (const x of xs) box(I, x - 0.04, x + 0.04, GC - 0.14, GC, zs[0], zs[3], M.walnutBig, false);
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (a !== 1 || b !== 1) wash(I, (xs[a] + xs[a + 1]) / 2, GC - 0.004, (zs[b] + zs[b + 1]) / 2, 1.0, 0.9, 0.14);
    const onyxM = std({map: ONYX, emissiveMap: ONYX, emissive: "#ffd9a6", emissiveIntensity: 0, roughness: 0.2});
    powered.push({m: onyxM, max: 0.9, d: 1.0});
    box(I, xs[1] + 0.04, xs[2] - 0.04, GC - 0.012, GC - 0.004, zs[1] + 0.04, zs[2] - 0.04, onyxM, false);
  }
  // Kitchen: walnut slat ceiling.
  for (let x = -7.65; x < -0.75; x += 0.11) box(I, x, x + 0.05, GC - 0.12, GC - 0.06, -9.7, -5.4, M.walnut, false);
  for (const z of [-8.7, -7.25, -5.95]) {
    box(I, -7.6, -0.8, GC - 0.15, GC - 0.12, z - 0.035, z + 0.035, M.black, false);
    box(I, -7.55, -0.85, GC - 0.152, GC - 0.15, z - 0.02, z + 0.02, E.downIn, false);
  }

  // ---------- Foyer: fluted walnut screen, floating console, round mirror ----------
  {
    box(I, 1.3, 2.9, y0, 2.7, -0.58, -0.5, M.walnutBig);
    for (let x = 1.33; x < 2.88; x += 0.075) box(I, x, x + 0.04, y0, 2.7, -0.5, -0.47, M.walnut, false);
    box(I, 1.5, 2.7, 0.88, 1.0, -0.47, -0.12, M.walnutBig);
    box(I, 1.52, 2.68, 0.86, 0.88, -0.45, -0.15, E.ledIn, false);
    const fr = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 12, 64), M.brass);
    fr.position.set(2.1, 1.8, -0.44);
    I.add(fr);
    const mr = new THREE.Mesh(new THREE.CircleGeometry(0.41, 48), M.mirror);
    mr.position.set(2.1, 1.8, -0.45);
    I.add(mr);
  }

  // ---------- Pooja corner in the dining area ----------
  {
    box(I, -7.74, -7.3, y0, y0 + 0.8, -5.6, -4.5, M.walnutBig);
    box(I, -7.3, -7.29, y0 + 0.05, y0 + 0.75, -5.55, -4.55, E.ledIn, false);
    powered.push({m: M.jaali, max: 0.35, d: 1.4});
    box(I, -7.74, -7.7, y0 + 0.8, y0 + 2.35, -5.6, -4.5, M.jaali, false);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.025, 8, 40, Math.PI), M.brass);
    arch.rotation.y = Math.PI / 2;
    arch.position.set(-7.68, y0 + 2.35, -5.05);
    I.add(arch);
    for (const z of [-5.4, -4.7]) { cyl(I, 0.05, 0.03, 0.04, M.brass, -7.45, y0 + 0.8, z, 16); sphere(I, 0.018, E.bulb, -7.45, y0 + 0.87, z); }
  }

  // ---------- Styling props ----------
  {
    const book = (p, x, y, z, w, h, d, c, ry = 0) => { const b = box(p, x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, std({color: c, roughness: 0.8}), true); b.rotation.y = ry; return b; };
    // Coffee table: books and a brass tray.
    const ct = y0 + 0.45;
    book(I, -5.1, ct, -0.75, 0.32, 0.035, 0.24, "#1f2c4d", 0.2);
    book(I, -5.1, ct + 0.035, -0.75, 0.28, 0.03, 0.21, "#e8dcc6", 0.1);
    book(I, -5.1, ct + 0.065, -0.75, 0.24, 0.028, 0.18, "#a0522d", 0.3);
    cyl(I, 0.2, 0.2, 0.015, M.brass, -5.2, ct, -1.5, 40);
    // Kitchen: coffee machine, walnut board, oil bottles.
    box(I, -2.2, -1.85, 1.19, 1.55, -9.65, -9.35, M.black);
    box(I, -2.16, -1.89, 1.42, 1.5, -9.35, -9.33, M.steel, false);
    box(I, -6.6, -6.2, 1.19, 1.62, -9.7, -9.68, M.walnut);
    for (const [x, c] of [[-6.0, "#5c6b2c"], [-5.92, "#8a6a2a"]]) cyl(I, 0.03, 0.03, 0.26, std({color: c, roughness: 0.15, transparent: true, opacity: 0.85}), x, 1.19, -9.55, 16);
    // Bench in the bedroom: a folded throw.
    box(I, -5.15, -4.75, F1 + 0.42, F1 + 0.46, -3.0, -2.2, M.rug, false);
  }

  // ---------- Dusk light through the windows, and curtains ----------
  function windowLight(x, y, z, tx, ty, tz, intensity, delay) {
    const sl = new THREE.SpotLight("#ffae6b", 0, 16, 0.42, 0.55, 2);
    sl.position.set(x, y, z);
    sl.target.position.set(tx, ty, tz);
    scene.add(sl, sl.target);
    powered.push({l: sl, max: intensity, d: delay});
  }
  windowLight(-4.7, 3.6, 7.5, -5.0, 0.3, -1.2, 70, 0.2);
  windowLight(-2.9, 6.4, 9.0, -3.8, 3.9, -2.2, 60, 0.2);
  for (const [x0, x1] of [[-7.35, -6.55], [-2.85, -2.05]]) curtain(I, x1 - x0, GC - y0 - 0.25, M.drape, (x0 + x1) / 2, (y0 + GC - 0.25) / 2, 1.55, 0.05);
  for (const [x0, x1] of [[-5.95, -5.25], [-0.55, 0.15]]) curtain(I, x1 - x0, FC - F1 - 0.08, M.drape, (x0 + x1) / 2, (F1 + FC - 0.08) / 2, 1.62, 0.05);

  // ---------- Real furniture and plants (Poly Haven glTF, CC0) ----------
  const gltf = new GLTFLoader();
  const models = {};
  const loadModel = id => models[id] || (models[id] = gltf.loadAsync(`${A3}models/${id}/${id}.gltf`).then(g => {
    g.scene.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    return g.scene;
  }));
  // Places a model standing on y, centred on x/z, turned by rotY (models face +z).
  function put(id, parent, x, y, z, rotY = 0, s = 1, o = {}) {
    loadModel(id).then(src => {
      const obj = new THREE.Group();
      if (o.pick) src.children.filter(c => o.pick.includes(c.name)).forEach(c => obj.add(c.clone(true)));
      else obj.add(src.clone(true));
      if (o.tint) obj.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.set(o.tint); } });
      const b = new THREE.Box3().setFromObject(obj), c = b.getCenter(new THREE.Vector3());
      if (o.h) s = o.h / (b.max.y - b.min.y);
      obj.position.set(-c.x, -b.min.y, -c.z);
      const holder = new THREE.Group();
      holder.add(obj);
      holder.position.set(x, y, z);
      holder.rotation.y = rotY;
      holder.scale.setScalar(s);
      parent.add(holder);
      renderer.shadowMap.needsUpdate = true;
    });
  }
  const PACHIRA = {pick: ["pachira_aquatica_01_bark_d", "pachira_aquatica_01_leaves_d"]};
  const planter = (p, x, y, z, r = 0.26, h = 0.42) => cyl(p, r, r * 0.82, h, M.pot, x, y, z, 32);
  // Living room.
  // Low modular sofa in navy velvet on a recessed walnut plinth (faces -x).
  {
    const so = new THREE.Group();
    so.position.set(-3.4, y0, -1.1);
    I.add(so);
    box(so, -0.42, 0.42, 0.0, 0.1, -1.6, 1.6, M.walnutBig);
    const soft = (w, h, d, x, y, z, r = 0.07, rz = 0) => { const m = rbox(so, w, h, d, r, M.navy, x, y, z); m.rotation.z = rz; m.geometry = new RoundedBoxGeometry(w, h, d, 5, r); return m; };
    soft(1.02, 0.26, 3.5, 0.0, 0.24, 0, 0.06);
    for (const z of [-1.05, 0, 1.05]) soft(0.78, 0.17, 1.02, -0.08, 0.45, z, 0.07);
    for (const z of [-1.05, 0, 1.05]) soft(0.2, 0.5, 1.0, 0.34, 0.72, z, 0.09, -0.12);
    for (const z of [-1.82, 1.82]) soft(1.02, 0.52, 0.2, 0.0, 0.37, z, 0.09);
  }
  {
    const gold = pbr("velour_velvet", 0.3, {color: "#b8862a", noMap: true, roughness: 0.9});
    for (const [z, m, ry] of [[-1.5, gold, 0.12], [-1.02, M.velvetIvory, -0.08], [1.2, gold, -0.15], [0.75, M.velvetIvory, 0.1]]) {
      const c = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.44, 0.44, 5, 0.07), m);
      c.position.set(-3.4 + 0.14, y0 + 0.535 + 0.21, -1.1 + z);
      c.rotation.set(0, ry, -0.28);
      c.castShadow = c.receiveShadow = true;
      I.add(c);
    }
  }
  put("mid_century_lounge_chair", I, -5.6, y0, -3.25, 0.45, 0.95);
  put("modern_coffee_table_01", I, -5.15, y0, -1.1, 0, 1.15);
  cyl(I, 0.26, 0.26, 0.5, M.brass, -3.45, y0, 0.95, 40);
  put("brass_vase_01", I, -7.45, 0.9, -2.1, 0, 0.6);
  put("ceramic_vase_01", I, -7.45, 0.9, 0.0, 0, 0.7);
  planter(I, -7.2, y0, 1.35, 0.3, 0.45);
  if (mobile) put("potted_plant_02", I, -7.2, y0 + 0.42, 1.35, 0.5, 1.2);
  else put("pachira_aquatica_01", I, -7.2, y0 + 0.42, 1.35, 0.5, 1.25, PACHIRA);
  put("brass_candleholders", I, -5.2, y0 + 0.465, -1.5, 0, 1, {h: 0.28});
  put("brass_diya_lantern", I, -7.5, y0 + 0.8, -5.05, 0, 1, {h: 0.32});
  put("brass_vase_01", I, 2.45, 1.0, -0.3, 0, 1, {h: 0.34});
  put("potted_plant_02", I, -7.25, y0, -3.95, 0, 1.15);
  put("potted_plant_02", I, 4.9, y0, 1.25, 1.2, 1.4);
  // Dining and kitchen.
  for (const x of [-6.1, -5.25, -4.4]) {
    put("dining_chair_02", I, x, y0, -4.95, 0, 1);
    put("dining_chair_02", I, x, y0, -3.45, Math.PI, 1);
  }
  put("ceramic_vase_01", I, -5.25, y0 + 0.77, -4.2, 0, 0.8);
  for (const x of [-4.8, -4.0, -3.2]) {
    cyl(I, 0.12, 0.12, 0.012, M.brass, x, y0, -6.3, 32);
    cyl(I, 0.022, 0.022, 0.62, M.brass, x, y0, -6.3, 12);
    const st = rbox(I, 0.42, 0.08, 0.42, 0.04, M.velvetIvory, x, y0 + 0.66, -6.3);
    st.geometry = new RoundedBoxGeometry(0.42, 0.08, 0.42, 5, 0.04);
    const fr = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.01, 8, 32), M.brass);
    fr.rotation.x = Math.PI / 2; fr.position.set(x, y0 + 0.28, -6.3); I.add(fr);
  }
  put("ceramic_vase_03", I, -2.9, 1.21, -7.35, 0, 1);
  put("brass_vase_01", I, -7.3, 1.19, -9.45, 0, 0.5);
  // Bedroom and balcony.
  put("modern_arm_chair_01", I, -6.3, F1, 0.85, 0.9, 1);
  put("side_table_01", I, -5.4, F1, 1.4, 0.4, 0.9);
  put("ceramic_vase_03", I, -5.4, F1 + 0.52, 1.4, 0, 0.9);
  put("calathea_orbifolia_01", I, -7.3, F1 + 0.4, 1.45, 0, 1.5, {pick: ["calathea_orbifolia_01_a"]});
  planter(I, -7.3, F1, 1.45, 0.28, 0.4);
  planter(I, 3.8, F1, 1.3, 0.3, 0.45);
  if (!mobile) put("pachira_aquatica_01", I, 3.8, F1 + 0.42, 1.3, 2.0, 1.1, PACHIRA);
  put("potted_plant_02", H, -5.4, F1, 3.8, 0, 1.3);
  put("potted_plant_02", H, 3.3, F1, 3.9, 2, 1.4);
  // Garden: real shrubs in the front planter and beds.
  const SHRUBS = ["shrub_02_a", "shrub_02_b", "shrub_02_c", "shrub_02_d"];
  for (let x = 3.6, i = 0; x < 12.3; x += 1.05, i++) put("shrub_02", world, x, 0.5, 9.65, i * 1.7, 0.32 + rnd() * 0.08, {pick: [SHRUBS[i % 4]]});
  if (!mobile) for (let i = 0; i < 6; i++) put("shrub_02", world, -7 + i * 0.6, 0, 6.2 + (i % 2) * 1.2, i, 0.4 + rnd() * 0.15, {pick: [SHRUBS[i % 4]]});
  if (!mobile) for (let i = 0; i < 5; i++) put("shrub_02", world, 3.9 + i * 0.75, 0, 5.4 + (i % 2) * 1.4, i * 2, 0.38 + rnd() * 0.15, {pick: [SHRUBS[(i + 2) % 4]]});

  // Dusk HDRI for reflections and soft fill light.
  new HDRLoader().load(`${A3}hdri/qwantani_dusk_2_1k.hdr`, hdr => {
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(hdr).texture;
    scene.environmentIntensity = 0.26;
    hdr.dispose();
    pm.dispose();
  });

  // ---------- Merge the static architecture by material (far fewer draw calls) ----------
  {
    const keep = new Set([door, gate, slider, fan]);
    world.updateMatrixWorld(true);
    const groups = new Map(), done = [];
    world.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.material.transparent) return;
      if (drapes.some(d => d.g === o.geometry)) return;
      for (let a = o; a; a = a.parent) if (keep.has(a)) return;
      const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone());
      if (!g.attributes.uv || !g.attributes.normal) return;
      for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
      g.applyMatrix4(o.matrixWorld);
      const key = o.material.uuid + (o.castShadow ? "+" : "-");
      if (!groups.has(key)) groups.set(key, {m: o.material, cast: o.castShadow, list: []});
      groups.get(key).list.push(g);
      done.push(o);
    });
    for (const o of done) { o.parent.remove(o); }
    for (const {m, cast, list} of groups.values()) {
      const merged = mergeGeometries(list, false);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, m);
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      world.add(mesh);
    }
  }

  // ---------- Post-processing: bloom on the lights ----------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null;
  if (!mobile) {
    gtao = new GTAOPass(scene, camera, 512, 512);
    gtao.updateGtaoMaterial({radius: 0.6, distanceExponent: 1.5, thickness: 1.2, scale: 1.2, samples: 12});
    gtao.blendIntensity = 0.9;
    composer.addPass(gtao);
  }
  let bokeh = null;
  if (!mobile) {
    bokeh = new BokehPass(scene, camera, {focus: 8, aperture: 0.0018, maxblur: 0.005});
    composer.addPass(bokeh);
  }
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), mobile ? 0.3 : 0.35, 0.35, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---------- Camera tour ----------
  const KEYS = [
    [0.00, [1.0, 1.7, 25], [0.6, 3.7, 0]],
    [0.10, [0.9, 1.7, 17], [0.6, 2.9, 2]],
    [0.18, [0.8, 1.68, 10.6], [0.8, 2.1, 2]],
    [0.25, [0.8, 1.66, 5.2], [0.8, 1.7, 0]],
    [0.30, [0.8, 1.64, 2.6], [0.6, 1.6, -2]],
    [0.35, [0.2, 1.6, 0.5], [-5, 1.35, -1.0]],
    [0.41, [-0.4, 1.7, 1.25], [-6.6, 1.1, -1.3]],
    [0.47, [-1.3, 1.6, 1.3], [-6.8, 1.0, -1.9]],
    [0.53, [-1.2, 1.6, -2.0], [-4.2, 1.1, -7.5]],
    [0.59, [0.2, 1.8, -3.3], [-4.2, 1.0, -8.2]],
    [0.64, [-0.5, 1.75, -4.1], [-4.8, 1.0, -8.4]],
    [0.70, [3.0, 1.6, -1.4], [7.0, 2.4, -2.0]],
    [0.74, [7.0, 1.7, 1.6], [7.0, 2.6, -3]],
    [0.80, [7.0, 3.6, -2.0], [7.0, 4.4, -6]],
    [0.84, [7.0, 5.5, -5.3], [3.0, 5.4, -5.0]],
    [0.87, [3.0, 5.5, -4.9], [-3.5, 4.8, -2.4]],
    [0.895, [1.4, 5.4, -3.6], [-5.5, 4.6, -1.6]],
    [0.92, [-2.2, 5.45, -2.3], [-7.6, 4.55, -2.5]],
    [0.94, [-2.5, 5.35, -0.4], [-6.0, 4.85, 3.0]],
    [0.957, [-1.9, 5.5, 1.0], [-1.2, 4.9, 12]],
    [0.975, [-1.7, 5.7, 4.2], [-0.6, 4.6, 14]],
    [1.00, [8.5, 12.5, 27], [0.2, 3.4, 0]]
  ];
  if (mobile) { KEYS[0][1] = [1.0, 1.9, 34]; KEYS[1][1] = [0.9, 1.8, 22]; }
  const posCurve = new THREE.CatmullRomCurve3(KEYS.map(k => new THREE.Vector3(...k[1])), false, "centripetal");
  const lookCurve = new THREE.CatmullRomCurve3(KEYS.map(k => new THREE.Vector3(...k[2])), false, "centripetal");
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  const pathAt = (p) => {
    let i = 0;
    while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
    const u = (i + clamp01((p - KEYS[i][0]) / (KEYS[i + 1][0] - KEYS[i][0]))) / (KEYS.length - 1);
    posCurve.getPoint(u, camPos);
    lookCurve.getPoint(u, camLook);
  };

  // ---------- Hero overlay: tour chapters and captions ----------
  const ROOMS = [
    ["Arrival", "An evening welcome", "Warm wall washers, teak and stone at the gate."],
    ["Living", "The living room", "Travertine TV wall, navy lounge, a ring of light."],
    ["Kitchen", "Kitchen & dining", "Navy cabinetry, marble island, brass pendants."],
    ["Upstairs", "The stone stair", "Floating walnut treads lit step by step."],
    ["Bedroom", "Master bedroom", "Fluted walnut, soft linen, the balcony at dusk."],
    ["Home", "Welcome home", "Every room, designed and built by Galaxy Interiors."]
  ];
  const BOUNDS = [0.31, 0.52, 0.68, 0.86, 0.962, 2];
  const steps = document.createElement("ol");
  steps.className = "gx-build";
  steps.setAttribute("aria-label", "Home tour rooms");
  steps.innerHTML = ROOMS.slice(0, 5).map((r, i) => `<li><button type="button" data-room="${i}"><span>0${i + 1}</span>${r[0]}</button></li>`).join("");
  hero.append(steps);
  const ROOM_AT = [0, 0.44, 0.61, 0.8, 0.915];
  const jump = (y) => { if (window.lenis && window.lenis.scrollTo) window.lenis.scrollTo(y, {immediate: true}); else scrollTo({top: y, behavior: "instant"}); };
  steps.addEventListener("click", e => {
    const b = e.target.closest("button[data-room]");
    if (b) jump(ROOM_AT[+b.dataset.room] * TOUR_END * SCROLL_SCREENS * innerHeight + 2);
  });
  const skip = document.createElement("button");
  skip.type = "button";
  skip.className = "gx-tour-skip";
  skip.innerHTML = "Skip tour <span aria-hidden=\"true\">&darr;</span>";
  skip.addEventListener("click", () => { const next = document.querySelector("main > section:nth-child(2)"); jump(next ? next.getBoundingClientRect().top + scrollY : SCROLL_SCREENS * innerHeight); });
  hero.append(skip);
  const pill = document.createElement("p");
  pill.className = "gx-3d-load";
  pill.setAttribute("aria-hidden", "true");
  hero.append(pill);
  const cap = document.createElement("div");
  cap.className = "gx-tour-cap";
  cap.setAttribute("aria-hidden", "true");
  hero.append(cap);
  const hint = document.createElement("p");
  hint.className = "gx-build-hint";
  hint.setAttribute("aria-hidden", "true");
  hint.innerHTML = "<span></span>Scroll to step inside";
  hero.append(hint);
  const titleBox = hero.querySelector(".hero-content > div");
  let shownRoom = -1;

  // ---------- Scroll ----------
  root.style.setProperty("--gx-3d-scroll", `${SCROLL_SCREENS * 100}svh`);
  root.classList.add("gx-hero-3d", "gx-hero-tour");
  requestAnimationFrame(() => dispatchEvent(new Event("resize")));
  const scrollP = () => SCROLL_SCREENS ? clamp01(scrollY / (SCROLL_SCREENS * innerHeight)) : 0;

  let p = 0;
  const startTime = performance.now();
  const mouse = {x: 0, y: 0, tx: 0, ty: 0};
  addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    mouse.tx = e.clientX / innerWidth - 0.5;
    mouse.ty = e.clientY / innerHeight - 0.5;
  }, {passive: true});

  const resize = () => {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    renderer.setSize(w, h, false);
    composer.setPixelRatio(lowRes ? 1 : DPR);
    composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  addEventListener("resize", resize);
  resize();

  let lastShadow = -1, lastYaw = 0, roll = 0;
  // Adaptive quality: drop depth of field, then ambient occlusion and pixel ratio, on slow GPUs.
  const gpu = (() => { try { const gl = renderer.getContext(), e = gl.getExtension("WEBGL_debug_renderer_info"); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ""; } catch (e) { return ""; } })();
  const weakGpu = /intel|hd graphics|uhd|iris|mali|adreno|powervr|swiftshader|llvmpipe/i.test(gpu) && !/arc/i.test(gpu);
  const perf = {n: 0, t0: 0, level: mobile ? 0 : weakGpu ? 1 : 2};
  if (perf.level < 2 && bokeh) bokeh.enabled = false;
  if (perf.level < 1 && gtao) gtao.enabled = false;
  const degrade = () => {
    perf.level--;
    if (perf.level === 1 && bokeh) bokeh.enabled = false;
    if (perf.level === 0) { if (gtao) gtao.enabled = false; lowRes = true; renderer.setPixelRatio(1); resize(); }
  };
  const apply = (p, t) => {
    // Lights switch on, one after another.
    for (const it of powered) {
      const k = smooth(clamp01((t - 0.4 - it.d) / 0.8));
      if (it.v) it.v.cur = it.max * k;
      else if (it.l) it.l.intensity = it.max * k;
      else if (it.m) it.m.emissiveIntensity = it.max * k;
      else it.b.opacity = it.max * k;
    }
    // Gate slides open, front door swings in, balcony door slides at the end.
    const gk = smooth(clamp01((p - 0.04) / 0.12));
    gate.position.x = -6.3 * gk;
    door.rotation.y = 1.45 * smooth(clamp01((p - 0.19) / 0.08));
    slider.position.x = -2.2 * smooth(clamp01((p - 0.92) / 0.035));
    const sk = Math.round(gk * 20) + Math.round(door.rotation.y * 20) * 100;
    if (sk !== lastShadow) { renderer.shadowMap.needsUpdate = true; lastShadow = sk; }
    pathAt(p);
    // Overlay.
    const room = BOUNDS.findIndex(b => p < b);
    [...steps.children].forEach((li, i) => { li.classList.toggle("is-on", i <= room); li.classList.toggle("is-now", i === Math.min(room, 4)); });
    const sp = scrollP();
    const inTour = clamp01((sp - 0.01) / 0.05);
    if (titleBox) { titleBox.style.opacity = String(1 - inTour); titleBox.style.pointerEvents = inTour > 0.5 ? "none" : ""; }
    hint.style.opacity = String(clamp01((t - 2.5) / 1) * (1 - clamp01(sp / 0.03)));
    skip.classList.toggle("is-on", inTour > 0.5 && sp < 0.995);
    const pct = load.total ? Math.round(load.done / load.total * 100) : 0;
    const loading = load.total > 0 && load.done < load.total;
    pill.classList.toggle("is-on", loading && t > 1.5);
    if (loading) pill.textContent = `Furnishing the interiors ${pct}%`;
    const showRoom = inTour > 0.5 ? room : -1;
    if (showRoom !== shownRoom) {
      shownRoom = showRoom;
      cap.classList.remove("is-on");
      if (showRoom >= 0) {
        const r = ROOMS[showRoom];
        setTimeout(() => {
          if (shownRoom !== showRoom) return;
          cap.innerHTML = `<p>${showRoom < 5 ? `0${showRoom + 1} / 05` : "GALAXY INTERIORS"}</p><h2>${r[1]}</h2><p>${r[2]}</p>`;
          cap.classList.add("is-on");
        }, 260);
      }
    }
  };

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(hero);

  const frame = (now) => {
    requestAnimationFrame(frame);
    if (!visible) return;
    const t = still ? 99 : (now - startTime) / 1000;
    const target = clamp01(scrollP() / TOUR_END);
    p += (target - p) * 0.075;
    if (Math.abs(target - p) < 0.0002) p = target;
    apply(p, t);
    // Small life: fan turns, palms sway.
    fan.rotation.y = t * 2.2;
    for (const pl of palms) pl.crown.rotation.z = Math.sin(t * 0.7 + pl.ph) * 0.025;
    if (!still) for (const d of drapes) {
      const pos = d.g.attributes.position;
      for (let i = 0; i < pos.count; i++) { const x = d.base[i]; pos.setZ(i, Math.sin(x * 19) * d.depth + Math.sin(t * 0.9 + d.ph + x * 2.5) * 0.018); }
      pos.needsUpdate = true;
    }
    // A gentle push-in while the lights come on, then mouse parallax.
    const intro = still ? 0 : (1 - smooth(clamp01(t / 4))) * 5;
    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;
    const sway = p < 0.28 || p > 0.97 ? 1 : 0.35;
    camera.position.set(camPos.x + mouse.x * 0.8 * sway, camPos.y - mouse.y * 0.35 * sway, camPos.z + intro);
    const fov = (mobile ? 64 : 46) + smooth(clamp01((p - 0.27) / 0.08)) * (1 - smooth(clamp01((p - 0.95) / 0.05))) * (mobile ? 8 : 14);
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.lookAt(camLook);
    // Cinematic touch: a slight roll into turns.
    const yaw = Math.atan2(camLook.x - camPos.x, camLook.z - camPos.z);
    let dy = yaw - lastYaw; if (dy > Math.PI) dy -= Math.PI * 2; if (dy < -Math.PI) dy += Math.PI * 2;
    lastYaw = yaw;
    roll += (Math.max(-0.035, Math.min(0.035, dy * 3)) - roll) * 0.08;
    camera.rotateZ(roll);
    if (bokeh) {
      bokeh.uniforms.focus.value = camPos.distanceTo(camLook) * (p < 0.27 ? 3 : 1);
      bokeh.uniforms.aperture.value = p < 0.27 || p > 0.97 ? 0.0002 : 0.0018;
    }
    assignLamps(camera.position);
    composer.render();
    if (!canvas.classList.contains("is-ready")) canvas.classList.add("is-ready");
    if (perf.level > 0 && t > 2.5) {
      if (!perf.t0) perf.t0 = now;
      perf.n++;
      if (now - perf.t0 > 1500) {
        const fps = perf.n / ((now - perf.t0) / 1000);
        if (fps < (load.done >= load.total ? 38 : 20)) degrade();
        perf.n = 0; perf.t0 = now;
      }
    }
  };
  renderer.shadowMap.needsUpdate = true;
  requestAnimationFrame(frame);
}
