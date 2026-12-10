/* Galaxy Interiors: scroll-driven walkthrough in the home hero.
   A 30-second camera move (350 frames at 12 fps): entrance, then living room plays as the visitor scrolls.
   The hero stays on screen for an extra stretch of scroll while the frames
   play, then the next section rises over it as before. */
(() => {
  const hero = document.querySelector("main > section:first-child");
  const wrap = hero && hero.querySelector(".hero-image-wrap");
  if (!wrap || wrap.querySelector(".gx-hero-canvas")) return;

  // Play order of the frame files. The clip opens on the entrance with the
  // camera pulling back (f000-f024), then fades through black (f025-f034).
  // The entrance plays reversed so the visitor walks in, and BLEND empty slots
  // crossfade it straight into the living room (f035 onwards).
  const BLEND = 8;
  const FILES = [];
  for (let n = 24; n >= 0; n--) FILES.push(n);
  for (let k = 0; k < BLEND; k++) FILES.push(null);
  for (let n = 35; n < 360; n++) FILES.push(n);
  const COUNT = FILES.length;
  const SCROLL_SCREENS = 6; // extra screen heights of scroll the walkthrough takes
  const src = i => `/assets/hero-walkthrough/f${String(FILES[i]).padStart(3, "0")}.webp`;

  const root = document.documentElement;
  root.style.setProperty("--gx-hero-scroll", `${SCROLL_SCREENS * 100}svh`);
  root.classList.add("gx-hero-video");

  const canvas = document.createElement("canvas");
  canvas.className = "gx-hero-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const shade = document.createElement("div");
  shade.className = "gx-hero-shade";
  wrap.append(canvas, shade);
  const ctx = canvas.getContext("2d");

  // Load frame 0 first, then a coarse pass, then fill in, so scrolling works
  // early and gets smoother as more frames arrive.
  const frames = new Array(COUNT);
  const order = [];
  const seen = new Set();
  // Phones load every second frame (6 fps, half the data); the scroll still
  // covers the full 30 seconds.
  const finest = innerWidth < 768 ? 2 : 1;
  for (const step of [24, 8, 4, 2, 1]) {
    if (step < finest) break;
    for (let i = 0; i < COUNT; i += step) if (!seen.has(i) && FILES[i] !== null) { seen.add(i); order.push(i); }
    if (FILES[COUNT - 1] !== null && !seen.has(COUNT - 1)) { seen.add(COUNT - 1); order.push(COUNT - 1); }
  }
  let cursor = 0;
  const loadNext = () => {
    if (cursor >= order.length) return;
    const i = order[cursor++];
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      frames[i] = img;
      if (i === 0) { needsDraw = true; canvas.classList.add("is-ready"); }
      else if (Math.abs(i - shown) < 6) needsDraw = true;
      loadNext();
    };
    img.onerror = loadNext;
    img.src = src(i);
  };
  for (let k = 0; k < 6; k++) loadNext();

  const nearest = i => {
    if (frames[i]) return frames[i];
    for (let d = 1; d < COUNT; d++) {
      if (frames[i - d]) return frames[i - d];
      if (frames[i + d]) return frames[i + d];
    }
    return null;
  };

  let shown = -1, current = 0, needsDraw = true;
  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.round(wrap.clientWidth * dpr), h = Math.round(wrap.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; needsDraw = true; }
  };
  // Draw the scroll position between two loaded frames as a crossfade, so
  // slow scrolling glides instead of stepping frame by frame.
  const below = i => { for (let k = Math.floor(i); k >= 0; k--) if (frames[k]) return k; return -1; };
  const above = i => { for (let k = Math.ceil(i); k < COUNT; k++) if (frames[k]) return k; return -1; };
  const paint = (img, alpha) => {
    const cw = canvas.width, ch = canvas.height;
    const scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
    const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
    ctx.globalAlpha = 1;
  };
  const draw = pos => {
    let a = below(pos), b = above(pos);
    if (a < 0 && b < 0) { const img = nearest(Math.round(pos)); if (img) paint(img, 1); return; }
    if (a < 0) a = b;
    if (b < 0) b = a;
    paint(frames[a], 1);
    if (b !== a) {
      const t = (pos - a) / (b - a);
      if (t > 0.01) paint(frames[b], Math.min(1, t));
    }
  };
  const target = () => {
    const span = innerHeight * SCROLL_SCREENS;
    return Math.min(1, Math.max(0, scrollY / span)) * (COUNT - 1);
  };
  // Scene captions timed to the camera move (share of the 30 seconds).
  const SCENES = [
    {from: .15, to: .39, title: "The living room", text: "Sculpted sofas, a marble table and daylight from the terrace."},
    {from: .43, to: .62, title: "The feature wall", text: "A stone TV wall, lit shelving and fluted panels in quiet tones."},
    {from: .66, to: .83, title: "The gallery corridor", text: "Cove lighting leads the eye from one room to the next."},
    {from: .87, to: 1.01, title: "The kitchen", text: "A dark island under a single line of light."}
  ];
  const layer = document.createElement("div");
  layer.className = "gx-walk";
  layer.innerHTML = SCENES.map((scene, k) => `
    <div class="gx-walk-scene">
      <p class="gx-walk-kicker"><span>${String(k + 1).padStart(2, "0")}</span> Inside the residence</p>
      <h2 class="gx-walk-title font-serif">${scene.title}</h2>
      <p class="gx-walk-text">${scene.text}</p>
    </div>`).join("") + `
    <div class="gx-walk-rail" aria-hidden="true">
      <span class="gx-walk-count">01 / ${String(SCENES.length).padStart(2, "0")}</span>
      <span class="gx-walk-track"><i></i></span>
      <span class="gx-walk-label">Walkthrough</span>
    </div>
    <p class="gx-walk-hint" aria-hidden="true"><span></span>Scroll to walk through</p>`;
  hero.append(layer);
  const sceneEls = [...layer.querySelectorAll(".gx-walk-scene")];
  const fill = layer.querySelector(".gx-walk-track i");
  const count = layer.querySelector(".gx-walk-count");
  const hint = layer.querySelector(".gx-walk-hint");
  const rail = layer.querySelector(".gx-walk-rail");
  const ramp = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
  let lastP = -1;
  const caption = p => {
    if (Math.abs(p - lastP) < 0.0005) return;
    lastP = p;
    let active = 0;
    sceneEls.forEach((el, k) => {
      const {from, to} = SCENES[k];
      const o = Math.min(ramp(p, from, from + .04), 1 - ramp(p, to - .04, to));
      if (p >= from) active = k;
      el.style.opacity = o.toFixed(3);
      el.style.transform = `translate3d(0,${((1 - o) * (p < from + .04 ? 28 : -20)).toFixed(1)}px,0)`;
      el.style.visibility = o > 0.01 ? "visible" : "hidden";
    });
    fill.style.transform = `scaleY(${p.toFixed(4)})`;
    count.textContent = `${String(active + 1).padStart(2, "0")} / ${String(SCENES.length).padStart(2, "0")}`;
    rail.style.opacity = ramp(p, .08, .14).toFixed(3);
    hint.style.opacity = (1 - ramp(p, .02, .08)).toFixed(3);
  };

  const tick = () => {
    requestAnimationFrame(tick);
    if (hero.getBoundingClientRect().bottom < -50 && shown >= 0) return;
    size();
    const goal = target();
    current += (goal - current) * 0.12;
    if (Math.abs(goal - current) < 0.05) current = goal;
    if (Math.abs(current - shown) > 0.004 || needsDraw) { draw(current); shown = current; needsDraw = false; }
    caption(current / (COUNT - 1));
  };
  current = target();
  requestAnimationFrame(tick);
  // Pinned scenes further down measured the page before the hero grew.
  requestAnimationFrame(() => dispatchEvent(new Event("resize")));
})();
