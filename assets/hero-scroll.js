/* Galaxy Interiors: scroll-driven walkthrough in the home hero.
   A 30-second camera move (350 frames at 12 fps): entrance, then living room plays as the visitor scrolls.
   The hero stays on screen for an extra stretch of scroll while the frames
   play, then the next section rises over it as before. */
(() => {
 const run = () => {
  const hero = document.querySelector("main > section:first-child");
  const wrap = hero && hero.querySelector(".hero-image-wrap");
  if (!wrap || wrap.querySelector(".gx-hero-canvas")) return;
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  if (motionPreference.matches) {
    document.documentElement.classList.add('gx-reduced-home');
    return;
  }
  const mobile = innerWidth < 768;

  // Play order of the frame files. The clip opens on the entrance with the
  // camera pulling back (f000-f024), then fades through black (f025-f034).
  // The entrance plays reversed so the visitor walks in, and BLEND empty slots
  // crossfade it straight into the living room (f035 onwards).
  const BLEND = 8;
  const FILES = [];
  if (!mobile) {
    for (let n = 24; n >= 0; n--) FILES.push(n);
    for (let k = 0; k < BLEND; k++) FILES.push(null);
  }
  // On a phone, start inside the living room instead of cropping the entrance ceiling.
  for (let n = mobile ? 80 : 35; n < 360; n++) FILES.push(n);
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
  if (!ctx) {
    canvas.remove();shade.remove();root.classList.remove('gx-hero-video');
    root.style.removeProperty('--gx-hero-scroll');return;
  }

  // Request a small coarse scaffold, then only the current scroll window.
  // Bound decoded images as well as requests; never retain the entire movie.
  let cancelled = false;
  const frames = new Array(COUNT);
  const anchors = new Set([0, COUNT - 1]);
  for (let i=0;i<COUNT;i+=48) if(FILES[i]!==null) anchors.add(i);
  const pending = new Set(), failed = new Set();
  const maxFrames = mobile ? 24 : 72;
  const radius = mobile ? 18 : 30;
  let queue = [], loading = 0, requested = -1, wanted = 0;
  const trim = () => {
    const loaded=frames.map((image,i)=>image?i:-1).filter(i=>i>=0&&!anchors.has(i));
    loaded.sort((a,b)=>Math.abs(a-wanted)-Math.abs(b-wanted));
    for(const i of loaded.slice(maxFrames-anchors.size))frames[i]=null;
  };
  const pump = () => {
    if(cancelled)return;
    while(loading<4&&queue.length){
      const i=queue.shift();
      if(frames[i]||pending.has(i)||failed.has(i)||FILES[i]===null)continue;
      pending.add(i);loading++;
      const img=new Image();img.decoding='async';
      const done=ok=>{pending.delete(i);loading--;if(ok){frames[i]=img;needsDraw=true;canvas.classList.add('is-ready');trim();}else failed.add(i);pump();};
      img.onload=()=>done(true);img.onerror=()=>done(false);img.src=src(i);
    }
  };
  const requestWindow = pos => {
    const center=Math.round(pos);if(center===requested)return;
    requested=wanted=center;const window=[];
    for(let d=0;d<=radius;d+=mobile?2:1){if(center+d<COUNT)window.push(center+d);if(d&&center-d>=0)window.push(center-d);}
    const scaffold=[...anchors].sort((a,b)=>Math.abs(a-center)-Math.abs(b-center));
    queue=[...new Set([center,...scaffold.slice(0,2),...window,...scaffold])];trim();pump();
  };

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
    {from: .43, to: .62, title: "A connected home", text: "Open routes connect the seating, display shelving and gallery corridor."},
    {from: .66, to: .83, title: "A closer look", text: "Soft upholstery, stone surfaces and considered lighting bring the details together."},
    {from: .87, to: 1.01, title: "A considered finish", text: "A connected material story, from the gathering spaces to the working areas."}
  ];
  const layer = document.createElement("div");
  layer.className = "gx-walk";
  layer.innerHTML = SCENES.map((scene, k) => `
    <div class="gx-walk-scene">
      <p class="gx-walk-kicker"><span>${String(k + 1).padStart(2, "0")}</span> Inside the apartment</p>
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
    if(cancelled)return;
    requestAnimationFrame(tick);
    if (document.hidden || (hero.getBoundingClientRect().bottom < -50 && shown >= 0)) return;
    size();
    const goal = target();
    requestWindow(goal);
    // A sharp editorial opening on phones blends into the same camera sequence.
    if (mobile) canvas.style.opacity = String(Math.min(1, goal / (COUNT - 1) * 20));
    current += (goal - current) * 0.12;
    if (Math.abs(goal - current) < 0.05) current = goal;
    if (Math.abs(current - shown) > 0.004 || needsDraw) { draw(current); shown = current; needsDraw = false; }
    caption(current / (COUNT - 1));
  };
  current = target();
  requestAnimationFrame(tick);
  // Pinned scenes further down measured the page before the hero grew.
  requestAnimationFrame(() => dispatchEvent(new Event("resize")));
  return () => {cancelled=true;queue=[];canvas.remove();shade.remove();layer.remove();};
 };
 let phone=innerWidth<768;
 let stop=run();
 addEventListener('resize',()=>{
   const next=innerWidth<768;
   if(next!==phone){phone=next;stop?.();stop=run();}
 });
})();
