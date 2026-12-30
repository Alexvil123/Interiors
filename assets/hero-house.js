/* Galaxy Interiors: the villa tour in the home hero.
   A villa at dusk. Its lights come on when the page opens; scrolling walks the camera from the street
   through the gate and the front door, around the living room, past the kitchen, up the stone stair,
   into the bedroom and out over the garden. The tour is a film that was calculated ahead of time with
   real light (scripts/villa-studio); villa-cine.js plays it, bound to the scroll. */
import {createFilm} from "/assets/villa-cine.js?v=35";

const VER = "35", FILES = "/assets/3d/villa/film/", root = document.documentElement; let hero = null, wrap = null;
const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x, smooth = x => x * x * (3 - 2 * x);

const ROOMS = [
  ["Arrival", "An evening welcome", "Lit stone, glowing brass and a street still wet with rain."],
  ["Living", "The living room", "Book-matched marble, ivory boucl\u00e9 and a crown of crystal."],
  ["Kitchen", "Kitchen & dining", "Gold-veined marble, walnut slats, brass and glass."],
  ["Upstairs", "The stone stair", "Floating walnut treads beside a fall of crystal."],
  ["Bedroom", "Master bedroom", "Navy velvet, soft linen, the balcony at dusk."],
  ["Home", "Welcome home", "Every room, designed and built by Galaxy Interiors."]
];
const TOUR_END = .88;                            // the rest of the scroll holds the last view
const OPENING = 5.2;                             // seconds until the house is lit

const CSS = `.gx-build-hint.is-off span::after{animation:none}
.gx-3d-canvas{background:#12171f}
/* The page would enlarge this box by an eighth on the way down: that blurs the film. The photo behind it is never seen. */
.gx-hero-3d main>section:first-child .hero-image-wrap{transform:none!important}
.gx-hero-3d main>section:first-child .hero-image-wrap>:not(.gx-3d-canvas):not(.gx-3d-shade){display:none!important}
.gx-3d-slides{overflow:hidden}.gx-3d-slides i{position:absolute;inset:0;background:center/cover no-repeat;opacity:0;will-change:transform,opacity}
.gx-3d-shade{background:radial-gradient(ellipse 42% 54% at 0 19%,#040609c2 0%,#04060985 42%,#04060900 100%),linear-gradient(0deg,#04060973 0%,#04060900 24%)}
.gx-3d-bar{position:absolute;z-index:8;left:0;right:0;top:0;height:7svh;background:#05070a;pointer-events:none;transform:scaleY(0);transform-origin:50% 0;transition:transform 2.2s cubic-bezier(.65,0,.2,1)}.gx-3d-bar+.gx-3d-bar{top:auto;bottom:0;transform-origin:50% 100%}.gx-3d-bar.is-on{transform:none;transition:none}
.gx-3d-foot{position:absolute;z-index:9;inset:auto 0 0;height:min(56svh,460px);pointer-events:none;opacity:0;transition:opacity .7s;background:radial-gradient(ellipse 74% 100% at 0 100%,#040609c7 0%,#0406096e 38%,#04060900 70%),linear-gradient(0deg,#040609a6 0%,#04060961 70px,#04060900 160px)}
.gx-3d-foot.is-on{opacity:1}
.gx-tour-cap{text-shadow:0 1px 18px #0d1118b3;transform:none}
.gx-tour-cap p:first-child::after{content:"";display:inline-block;vertical-align:middle;width:72px;height:1px;margin-left:14px;background:linear-gradient(90deg,#fdd224,#fdd22400);transform:scaleX(0);transform-origin:0 50%;transition:transform 1.1s .1s cubic-bezier(.2,.7,.1,1)}
.gx-tour-cap h2{overflow:hidden;padding-bottom:.14em}.gx-tour-cap h2 span{display:inline-block;transform:translateY(112%);transition:transform 1s calc(.07s*var(--i)) cubic-bezier(.2,.7,.1,1)}
.gx-tour-cap p:last-child{margin-top:4px;opacity:0;transition:opacity .9s .4s}
.gx-tour-cap.is-on p:first-child::after,.gx-tour-cap.is-on h2 span{transform:none}.gx-tour-cap.is-on p:last-child{opacity:1}
.gx-build li{color:#f5f0e7d9;text-shadow:0 1px 10px #0d1118cc}
@media(max-width:767px){.gx-3d-shade{background:linear-gradient(180deg,#04060994 0%,#04060942 34%,#04060900 56%),linear-gradient(0deg,#04060994 0%,#04060900 24%)}.gx-3d-foot{height:44svh;background:linear-gradient(0deg,#040609cf 0%,#04060985 45%,#04060900 100%)}}`;

// The files cannot be had at all: the still picture of the villa stays (galaxy-loader.js shows it).
const parts = [];
function giveUp() {
  parts.splice(0).forEach(el => el.remove()); root.classList.remove("gx-hero-3d", "gx-hero-tour"); root.style.removeProperty("--gx-3d-scroll");
  // React may reset the classes of <html> while it starts up: set this one again.
  const mark = () => { if (!root.classList.contains("gx-3d-still")) root.classList.add("gx-3d-still"); }; mark(); new MutationObserver(mark).observe(root, {attributes: true, attributeFilter: ["class"]});
  const t = hero && hero.querySelector(".hero-content > div"); if (t) t.style.opacity = t.style.pointerEvents = t.style.transform = ""; dispatchEvent(new Event("resize"));
}

// The page belongs to React until it has hydrated; navigation.js says when the hero may be changed.
const free = window.gxHero || root.dataset.gxHero ? Promise.resolve() : new Promise(r => addEventListener("gx:hero", r, {once: true}));

async function start() {
  const el = (tag, cls, html) => { const n = document.createElement(tag); n.className = cls; if (html) n.innerHTML = html; parts.push(n); return n; };
  const phone = innerWidth < 768 || matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 700, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas"); canvas.className = "gx-3d-canvas"; canvas.setAttribute("aria-hidden", "true"); parts.push(canvas);

  // The film comes in two shapes: wide, and upright for phones.
  const shape = () => (wrap ? wrap.clientWidth / wrap.clientHeight : innerWidth / innerHeight) < .95 ? "tall" : "wide";
  let name = shape(), film = null, slides = null, view = canvas, marks = null, tries = 0;
  const open = async () => { const f = await createFilm(canvas, {name, ver: VER, base: FILES, slots: phone ? 14 : 18, still, onLost: lost, onFail: e => pictures(e).catch(giveUp)}); film = f; marks = f.M.marks; };
  // No film here: one finished picture for each room instead, changed by the scroll.
  const pictures = async why => {
    console.info("Villa tour as pictures:", why && why.message || why); if (film) film.close(); film = null; const r = await fetch(`${FILES}rooms.json?v=${VER}`); if (!r.ok) throw new Error("no pictures of the rooms"); marks = (await r.json())[name];
    slides = document.createElement("div"); slides.className = "gx-3d-canvas gx-3d-slides"; slides.setAttribute("aria-hidden", "true"); slides.innerHTML = ROOMS.map(() => "<i></i>").join(""); parts.push(slides); if (canvas.isConnected) canvas.replaceWith(slides); view = slides; intro = 1;
  };
  // The card or the decoder was taken away (sleep, driver update): build the film again.
  const lost = () => { if (film) film.close(); film = null; const again = () => { if (++tries > 8) return pictures("the film cannot be played").catch(giveUp); open().then(fit, () => setTimeout(again, 2500)); }; const gl = canvas.getContext("webgl2"); if (gl && gl.isContextLost()) canvas.addEventListener("webglcontextrestored", again, {once: true}); else setTimeout(again, 400); };
  let intro = still ? 1 : -1;
  try { if (navigator.connection && navigator.connection.saveData) throw new Error("the visitor saves data"); await open(); } catch (e) { await pictures(e); }
  let early = true; const warm = () => { if (early && film) { film.aim(covered() ? 0 : film.M.open, 1, 0, true); requestAnimationFrame(warm); } }; warm(); // the first pictures are made ready meanwhile
  await free; early = false;
  if (document.querySelector(".gx-3d-canvas")) { if (film) film.close(); return; } // another copy of this script was quicker
  const SCREENS = still ? 0 : 10, mid = (a, b, t = .5) => marks[a] + (marks[b] - marks[a]) * t;
  const BOUNDS = [mid("door", "living", .5), mid("sofa", "dining"), mid("kitchen", "hall", .6), mid("stair", "bedroom", .6), mid("bed", "home", .42), 2]; // where each room ends along the tour
  const ROOM_AT = [0, mid("door", "living", .85), marks.kitchen, marks.stair, marks.bed];                                                              // where the room buttons lead

  // ---------- Page ----------
  const css = document.createElement("style"); css.textContent = CSS; parts.push(css);
  const shade = el("div", "gx-3d-shade"), foot = el("div", "gx-3d-foot"), bars = [0, 1].map(() => el("div", "gx-3d-bar")); // like in the cinema: the bars open while the house lights up
  const steps = el("ol", "gx-build", ROOMS.slice(0, 5).map((r, i) => `<li><button type="button" data-room="${i}"><span>0${i + 1}</span>${r[0]}</button></li>`).join("")); steps.setAttribute("aria-label", "Home tour rooms");
  let later = 0; const jump = y => { clearTimeout(later); if ([root, document.body].some(e => getComputedStyle(e).overflowY === "hidden")) { later = setTimeout(jump, 200, y); return; } // the page is still starting up
    if (window.lenis && window.lenis.scrollTo) window.lenis.scrollTo(y, {immediate: true}); else scrollTo({top: y, behavior: "instant"}); };
  steps.addEventListener("click", e => { const b = e.target.closest("button[data-room]"); if (b) jump(ROOM_AT[+b.dataset.room] * TOUR_END * SCREENS * innerHeight + 2); });
  const skip = el("button", "gx-tour-skip", "Skip tour <span aria-hidden=\"true\">&darr;</span>"); skip.type = "button";
  skip.addEventListener("click", () => { const next = document.querySelector("main > section:nth-child(2)"); jump(next ? next.getBoundingClientRect().top + scrollY : SCREENS * innerHeight); });
  const pill = el("p", "gx-3d-load"), cap = el("div", "gx-tour-cap"), hint = el("p", "gx-build-hint", "<span></span>Scroll to step inside"); for (const n of [pill, cap, hint]) n.setAttribute("aria-hidden", "true");
  if (still) steps.style.display = hint.style.display = "none";
  // React sometimes draws the whole page afresh while it starts up. The tour then moves into the new hero.
  let title = null, old = "", sized = false; const size = new ResizeObserver(() => { sized = dirty = true; });
  const mount = () => {
    const h = document.querySelector("main > section:first-child"), w = h && h.querySelector(".hero-image-wrap"); if (!w) return false;
    hero = h; wrap = w; title = h.querySelector(".hero-content > div"); old = ""; if (!css.isConnected) document.head.append(css);
    size.disconnect(); size.observe(wrap); wrap.prepend(view); wrap.append(shade); hero.append(...bars, foot, steps, skip, pill, cap, hint);
    root.style.setProperty("--gx-3d-scroll", `${SCREENS * 100}svh`); root.classList.remove("gx-no-3d"); root.classList.add("gx-hero-3d", "gx-hero-tour"); requestAnimationFrame(() => dispatchEvent(new Event("resize"))); return true;
  };
  if (!mount()) return;

  // ---------- Size ----------
  // As many pixels as the screen has, but not many more than the film holds.
  let quality = 1, dirty = true, turned = 0, seen = 0, slow = 0, before = 0;
  function fit() { const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h || !film) return; const M = film.M, r = 1 / Math.max(w / M.w, h / M.h), k = Math.min(Math.max(devicePixelRatio || 1, Math.min(1.5, r * .85)), Math.max(1, r * 1.3), Math.sqrt((phone ? 2.6e6 : 4.6e6) / (w * h))) * quality, W = Math.round(w * k), H = Math.round(h * k); if (film.w !== W || film.h !== H) film.resize(W, H); dirty = true; }
  // A phone turned on its side gets the other film.
  const turn = async () => { if (shape() === name || !film && !slides) return; name = shape(); if (slides) return [...slides.children].forEach(el => { delete el.dataset.on; el.style.backgroundImage = ""; }); film.close(); film = null; try { await open(); fit(); } catch (e) { pictures(e).catch(giveUp); } };
  addEventListener("resize", () => { fit(); clearTimeout(turned); turned = setTimeout(turn, 500); }); fit();

  // Further down there is a section the site keeps hidden, and its ink picture is still drawn at full size, sixty times a second.
  // Unseen, it makes do with one pixel: the graphics card is needed for the villa.
  const inks = new Map(), hush = () => { for (const c of document.querySelectorAll(".marquee-canvas canvas")) { const seen = c.getBoundingClientRect().height > 0; if (!seen && c.width > 1) { inks.set(c, [c.width, c.height]); c.width = c.height = 1; } else if (seen && inks.has(c)) { [c.width, c.height] = inks.get(c); inks.delete(c); } } };
  hush(); setInterval(hush, 1000);

  // On a slow line the page's own start comes late and puts everything back to the top: whoever is on his way by then stays
  // where he is. Only while the page is starting, and never against a click or a key.
  let was = 0, moved = false, asked = -1e4, until = Infinity; for (const e of ["wheel", "touchmove", "pointerdown", "keydown"]) addEventListener(e, () => { moved = true; if (e === "pointerdown" || e === "keydown") asked = performance.now(); }, {passive: true, capture: true});
  const started = () => { until = performance.now() + 4000; }; if (document.readyState === "complete") started(); else addEventListener("load", started, {once: true});
  const stay = () => { const y = scrollY, t = performance.now(), smooth = window.__gxLenis; if (!moved || t > until || t - asked < 700 || y > 2 || was < innerHeight * .4) was = y; else if (smooth) smooth.scrollTo(was, {immediate: true, force: true}); else scrollTo({top: was, behavior: "instant"}); };

  // ---------- Film ----------
  const scrollP = () => SCREENS ? clamp01(scrollY / (SCREENS * innerHeight)) : 0, onScreen = () => scrollY < (SCREENS + 1) * innerHeight && !document.hidden;
  const mouse = {x: 0, y: 0, tx: 0, ty: 0, rx: 0, ry: 0}; addEventListener("pointermove", e => { if (e.pointerType === "mouse") { mouse.tx = e.clientX / innerWidth - .5; mouse.ty = e.clientY / innerHeight - .5; } }, {passive: true});
  let p = 0, v = 0, fade = 1, cut = false, clock = 0, last = 0, even = 1 / 60, rest = 0, room = -2, shown = -2, wait = false;
  function covered() { const g = document.getElementById("g-loader"); return !!g && !g.classList.contains("m-done"); } // once the page loader has gone, the lit house is there and the opening has been missed
  const place = t => film.M.open + t * (film.M.n - 1); // picture of the film at place t of the tour

  const overlay = () => {
    const sp = scrollP(), t = clamp01((sp - .01) / .05), load = film ? Math.round(film.progress * 100) : 100, lit = intro < 1 ? smooth(clamp01((intro - .5) / .4)) : 1, key = [t.toFixed(2), lit.toFixed(2), room, intro > .6, sp < .03, sp > .995, wait ? load : -1].join(); if (key === old) return; old = key;
    if (title) { title.style.opacity = String((1 - t) * lit); title.style.transform = lit < 1 ? `translateY(${((1 - lit) * 22).toFixed(1)}px)` : ""; title.style.pointerEvents = t > .5 ? "none" : ""; } shade.style.opacity = String((1 - .92 * t) * (.2 + .8 * lit)); steps.style.opacity = lit < 1 ? String(lit) : ""; steps.style.pointerEvents = lit > .5 ? "" : "none"; foot.classList.toggle("is-on", t > .5); // title and buttons come once the house is lit
    [...steps.children].forEach((li, i) => { li.classList.toggle("is-on", i <= room); li.classList.toggle("is-now", i === Math.min(room, 4)); });
    const tip = intro > .6 && sp < .03; hint.style.opacity = tip ? "1" : "0"; hint.classList.toggle("is-off", !tip); skip.classList.toggle("is-on", t > .5 && sp < .995);
    pill.classList.toggle("is-on", wait && load < 100); if (wait) pill.textContent = `Furnishing the rooms ${load}%`;
    const want = t > .5 ? room : -1; if (want === shown) return; shown = want; cap.classList.remove("is-on"); if (want < 0) return;
    setTimeout(() => { if (shown !== want) return; const r = ROOMS[want]; cap.innerHTML = `<p>${want < 5 ? `0${want + 1} / 05` : "GALAXY INTERIORS"}</p><h2>${r[1].split(" ").map((w, i) => `<span style="--i:${i}">${w}</span>`).join(" ")}</h2><p>${r[2]}</p>`; void cap.offsetWidth; cap.classList.add("is-on"); }, 320);
  };

  const showSlide = i => { const el = slides.children[i]; if (!el || el.dataset.on) return; el.dataset.on = 1; const im = new Image(); im.onload = () => { if (!im.src.includes(name)) return; el.style.backgroundImage = `url(${im.src})`; el.dataset.on = 2; dirty = true; }; im.onerror = () => setTimeout(() => { delete el.dataset.on; dirty = true; }, 1500); im.src = `${FILES}${name}-room-${i}.webp?v=${VER}`; };
  const visible = () => view.classList.contains("is-ready");
  const frame = now => {
    requestAnimationFrame(frame); stay(); if (parts.length && !(view.isConnected && root.classList.contains("gx-hero-3d"))) mount(); if (!film && !slides || !onScreen()) { last = 0; return; }
    const gap = last ? (now - last) / 1000 : 1 / 60, goal = clamp01(scrollP() / TOUR_END), calm = Math.abs(goal - p) < 2e-3 && v === 0 && !cut && fade === 1 && intro >= 1;
    if (still) { if (!dirty && visible()) return; } else { rest = calm ? rest + gap : 0; if (last && rest > 1.5 && gap < .03) return; } // while nothing moves, thirty pictures a second are plenty
    even += (Math.min(.1, gap) - even) * .12; const dt = Math.min(.1, gap, even * 1.5 + .004); last = now; clock += dt; // a frame that comes late is a short hesitation, not a jump
    if (sized) { sized = false; fit(); }
    // Too slow for a while: fewer pixels. If that does not help, the card was not the reason, and the picture gets its sharpness back.
    if (!calm && film && gap < .2 && before < 2) { seen++; if (gap > .03) slow++; if (seen >= 100) { const share = slow / seen; seen = slow = 0;
      if (before && share > before * .7) { quality += .12; before = 2; fit(); } else if (share > .6 && quality > .75) { quality -= .12; before = share; fit(); } } }

    // The house lights up once the page loader has gone. Whoever scrolls on at once sees it happen faster.
    if (intro < 0) { if (scrollP() > .003) intro = 1; else if (!covered()) intro = visible() ? 0 : 1; }
    if (intro >= 0 && intro < 1) intro = Math.min(1, intro + dt / OPENING * (scrollP() > .004 ? 3.2 : 1));

    if (bars[0].classList.contains("is-on") !== (intro < .5 && !!film)) for (const b of bars) b.classList.toggle("is-on", intro < .5 && !!film);

    // Long jumps are a film cut; everything else is one smooth move. Where the film is still on its way, the camera waits.
    let target = intro < 1 ? 0 : goal; if (!cut && Math.abs(target - p) > .16) cut = true;
    if (cut && fade === 1 && Math.abs(target - p) < .1) cut = false;
    if (cut) { const there = !film || film.ready(place(target)); wait = !there; if (there || fade < 1) fade = Math.max(0, fade - dt / .22); if (fade === 0 && there) { p = target; v = 0; cut = false; } } // the old view stays until the new one can be shown
    else {
      if (film) { const far = (film.reach(place(p), place(target)) - film.M.open) / (film.M.n - 1); wait = Math.abs(far - target) > 1e-3; target = (Math.round(place(clamp01(far))) - film.M.open) / (film.M.n - 1); } // rests on a whole picture
      fade = Math.min(1, fade + dt / .5); const w = 2 / .34, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), d = Math.max(-.1, Math.min(.1, p - target)), k = (v + w * d) * dt; v = (v - w * k) * e; p = p - d + (d + k) * e; if (Math.abs(target - p) < 1e-5) { p = target; v = 0; }
    }
    const m = 1 - Math.exp(-dt * 2.6); mouse.x += (mouse.tx - mouse.x) * m; mouse.y += (mouse.ty - mouse.y) * m; const r = 1 - Math.exp(-dt * .7); mouse.rx += (mouse.x - mouse.rx) * r; mouse.ry += (mouse.y - mouse.ry) * r;

    if (film) {
      const f = intro < 1 ? Math.max(0, intro) * film.M.open : place(p); film.aim(cut ? place(target) : f, intro < 1 ? 1 : cut ? 0 : Math.abs(v) > 1e-4 ? v : 0, f);
      // The camera leans after the mouse, the further the view, the wider, and comes back when the mouse rests: only then is
      // every edge as sharp as it was rendered. What stays is a slow turn to and fro, as if somebody held it.
      const live = still ? 0 : 1, near = live * film.M.near[Math.min(film.N - 1, Math.floor(f))], far = Math.max(3, Math.min(15, near * 5)), lean = v => Math.max(-.5, Math.min(.5, v)) * near, off = [lean(mouse.x - mouse.rx) * .042, lean(mouse.ry - mouse.y) * .021];
      const pan = [live * (mouse.x * .006 + Math.sin(clock * .43) * .0034 + Math.sin(clock * .91 + 2) * .0011), live * (-mouse.y * .006 + Math.sin(clock * .57 + 1) * .0036 + Math.sin(clock * 1.13) * .0012)];
      const M = marks, indoors = clamp01((p - M.door) / (M.living - M.door)) * (1 - clamp01((p - M.bed) / (M.home - M.bed) * 6));
      if (film.draw({f, off, pan, fade: smooth(fade), grain: still ? 0 : Math.floor(clock * 24) % 97, far, time: still ? -1 : clock, indoors}) && film.ready(f)) { dirty = false; if (!visible()) view.classList.add("is-ready"); }
      canvas.dataset.f = f.toFixed(2); canvas.dataset.fade = fade.toFixed(2); canvas.dataset.holds = film.holds;
    } else {
      const at = BOUNDS.findIndex(b => p < b), a = at ? BOUNDS[at - 1] : 0, b = Math.min(1, BOUNDS[at]), t = clamp01((p - a) / (b - a)); showSlide(at); showSlide(at + 1); if (at) showSlide(at - 1);
      [...slides.children].forEach((el, i) => { const s = i === at ? 1 : i === at + 1 ? smooth(clamp01((t - .8) / .2)) : 0; el.style.zIndex = i; el.style.opacity = el.dataset.on === "2" ? s : 0; if (s) el.style.transform = `scale(${(1.02 + (i === at ? .06 * t : 0)).toFixed(4)})`; });
      if (slides.children[at].dataset.on === "2") { dirty = false; if (!visible()) view.classList.add("is-ready"); }
    }
    view.dataset.p = p.toFixed(4); room = BOUNDS.findIndex(b => p < b); overlay();
  };
  // Reloaded further down the page: start right there. The page loader has gone already (a slow line): the house is lit.
  if (scrollP() > .003) { p = clamp01(scrollP() / TOUR_END); intro = 1; } else if (!covered()) intro = 1;
  if (film) film.aim(intro < 1 ? 0 : place(p), 1); requestAnimationFrame(frame);
}

start().catch(err => { console.warn("Villa tour unavailable:", err && err.message || err); giveUp(); });
