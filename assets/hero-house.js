/* Galaxy Interiors: the 3D villa tour in the home hero.
   A modern villa at dusk. Its lights come on when the page opens; scrolling walks
   the camera from the street through the gate and the front door, around the living
   room, past the kitchen, up the stone stair, into the bedroom and out over the garden.
   villa-engine.js draws it, villa-film.js directs the camera. The villa itself was
   modelled and lit ahead of time in scripts/villa-studio. */
import {createVilla} from "/assets/villa-engine.js?v=21";
import {shotAt, clamp01, smooth} from "/assets/villa-film.js?v=21";

const VER = "21", root = document.documentElement; let hero = null, wrap = null;

const ROOMS = [
  ["Arrival", "An evening welcome", "Lit stone, teak and still water at the gate."],
  ["Living", "The living room", "Travertine, navy velvet and a ring of light."],
  ["Kitchen", "Kitchen & dining", "Calacatta marble, walnut slats, brass and glass."],
  ["Upstairs", "The stone stair", "Floating walnut treads, lit step by step."],
  ["Bedroom", "Master bedroom", "Fluted walnut, soft linen, the balcony at dusk."],
  ["Home", "Welcome home", "Every room, designed and built by Galaxy Interiors."]
];
const BOUNDS = [.232, .508, .655, .812, .95, 2]; // where each room ends along the tour
const ROOM_AT = [0, .47, .6, .75, .905];         // where the room buttons lead
const TOUR_END = .88;                            // the rest of the scroll holds the last view
const DOOR = .168;                               // the camera waits at the closed door until the rooms have loaded

const CSS = `
.gx-3d-canvas{background:#12171f}
.gx-3d-shade{background:linear-gradient(90deg,#12171fb8 0%,#12171f59 26%,#12171f00 52%),linear-gradient(0deg,#12171f8c 0%,#12171f00 26%)}
.gx-3d-foot{position:absolute;z-index:9;inset:auto 0 0;height:min(56svh,460px);pointer-events:none;opacity:0;transition:opacity .7s;background:radial-gradient(ellipse 74% 100% at 0 100%,#0d1118d9 0%,#0d111880 38%,#0d111800 72%),linear-gradient(0deg,#0d1118b8 0%,#0d111870 70px,#0d111800 170px)}
.gx-3d-foot.is-on{opacity:1}
.gx-tour-cap{text-shadow:0 1px 18px #0d1118b3}
.gx-build li{color:#f5f0e7d9;text-shadow:0 1px 10px #0d1118cc}
@media(max-width:767px){.gx-3d-shade{background:linear-gradient(180deg,#12171fa6 0%,#12171f4d 34%,#12171f00 56%),linear-gradient(0deg,#12171fa6 0%,#12171f00 24%)}.gx-3d-foot{height:44svh;background:linear-gradient(0deg,#0d1118e0 0%,#0d111899 45%,#0d111800 100%)}}`;

// No WebGL 2, or the files cannot be had at all: the still picture of the villa stays (galaxy-loader.js shows it).
const parts = [];
function giveUp() {
  parts.splice(0).forEach(el => el.remove()); root.classList.remove("gx-hero-3d", "gx-hero-tour"); root.style.removeProperty("--gx-3d-scroll");
  // React may reset the classes of <html> while it starts up: set this one again.
  const mark = () => { if (!root.classList.contains("gx-3d-still")) root.classList.add("gx-3d-still"); }; mark(); new MutationObserver(mark).observe(root, {attributes: true, attributeFilter: ["class"]});
  const t = hero && hero.querySelector(".hero-content > div"); if (t) t.style.opacity = t.style.pointerEvents = ""; dispatchEvent(new Event("resize"));
}

// The page belongs to React until it has hydrated; navigation.js says when the hero may be changed.
const free = window.gxHero || root.dataset.gxHero ? Promise.resolve() : new Promise(r => addEventListener("gx:hero", r, {once: true}));

async function start() {
  const el = (tag, cls, html) => { const n = document.createElement(tag); n.className = cls; if (html) n.innerHTML = html; parts.push(n); return n; };
  const phone = innerWidth < 768 || matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 700;
  let still = matchMedia("(prefers-reduced-motion: reduce)").matches, weak = phone;
  const canvas = document.createElement("canvas"); canvas.className = "gx-3d-canvas"; canvas.setAttribute("aria-hidden", "true"); parts.push(canvas);

  // Quality follows the graphics card; the frame rate fine-tunes it later.
  const tune = card => { const soft = /swiftshader|llvmpipe|basic render|softpipe/i.test(card); if (soft) still = true; if (/intel|uhd|iris|hd graphics|mali|adreno|powervr/i.test(card) && !/\barc\b/i.test(card)) weak = true; return soft ? {taa: false, msaa: 1, aniso: 1, mirror: .34} : phone ? {msaa: 4, aniso: 3, mirror: .34} : weak ? {msaa: 1, aniso: 2, mirror: .4} : {msaa: 4, aniso: 8, mirror: .5}; };
  const open = () => createVilla(canvas, {ver: VER, phone, tune, onLost: () => { ready = inside = false; }});
  let ready = false, inside = false, villa = await open(); await free;
  if (document.querySelector(".gx-3d-canvas")) return;
  const SCREENS = still ? 0 : 10;

  // ---------- Page ----------
  const css = document.createElement("style"); css.textContent = CSS; parts.push(css);
  const shade = el("div", "gx-3d-shade"), foot = el("div", "gx-3d-foot");
  const steps = el("ol", "gx-build", ROOMS.slice(0, 5).map((r, i) => `<li><button type="button" data-room="${i}"><span>0${i + 1}</span>${r[0]}</button></li>`).join("")); steps.setAttribute("aria-label", "Home tour rooms");
  let later = 0; const jump = y => { clearTimeout(later); if ([root, document.body].some(e => getComputedStyle(e).overflowY === "hidden")) { later = setTimeout(jump, 200, y); return; } // the page is still starting up
    if (window.lenis && window.lenis.scrollTo) window.lenis.scrollTo(y, {immediate: true}); else scrollTo({top: y, behavior: "instant"}); };
  steps.addEventListener("click", e => { const b = e.target.closest("button[data-room]"); if (b) jump(ROOM_AT[+b.dataset.room] * TOUR_END * SCREENS * innerHeight + 2); });
  const skip = el("button", "gx-tour-skip", "Skip tour <span aria-hidden=\"true\">&darr;</span>"); skip.type = "button";
  skip.addEventListener("click", () => { const next = document.querySelector("main > section:nth-child(2)"); jump(next ? next.getBoundingClientRect().top + scrollY : SCREENS * innerHeight); });
  const pill = el("p", "gx-3d-load"), cap = el("div", "gx-tour-cap"), hint = el("p", "gx-build-hint", "<span></span>Scroll to step inside"); for (const n of [pill, cap, hint]) n.setAttribute("aria-hidden", "true");
  if (still) steps.style.display = hint.style.display = "none";
  // React sometimes draws the whole page afresh while it starts up. The tour then moves into the new hero.
  let title = null, old = "";
  const mount = () => {
    const h = document.querySelector("main > section:first-child"), w = h && h.querySelector(".hero-image-wrap"); if (!w) return false;
    hero = h; wrap = w; title = h.querySelector(".hero-content > div"); old = ""; if (!css.isConnected) document.head.append(css);
    wrap.prepend(canvas); wrap.append(shade); hero.append(foot, steps, skip, pill, cap, hint);
    root.style.setProperty("--gx-3d-scroll", `${SCREENS * 100}svh`); root.classList.remove("gx-no-3d"); root.classList.add("gx-hero-3d", "gx-hero-tour"); requestAnimationFrame(() => dispatchEvent(new Event("resize"))); return true;
  };
  if (!mount()) return;

  // ---------- Size and quality ----------
  let scale = weak ? .75 : 1, dirty = true, left = 0;
  const fit = () => { const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return; const max = !weak ? 3.8e6 : phone ? 1e6 : 1.35e6, k = Math.min(devicePixelRatio || 1, weak ? phone ? 1.6 : 1.25 : 2, Math.sqrt(max / (w * h))); villa.resize(Math.round(w * k), Math.round(h * k)); dirty = true; };
  addEventListener("resize", fit); fit();
  // Sixty pictures a second where the graphics card can do it: the picture gets sharper when there is
  // time to spare and softer when it is late. Where even that is too much, a steady thirty.
  const low = phone ? .64 : .55; let top = 1, slow = false, hold = 1.2, mean = 16, strikes = 0;
  const adapt = dt => {
    if (dt > .2) return; mean += (dt * 1000 - mean) * .1; if ((hold -= dt) > 0) return; hold = .25;
    const g = villa.gpu, late = g ? g / (slow ? 25 : 11.2) : mean / (slow ? 37 : 19.5), spare = g ? g < (slow ? 20 : 9.4) : mean < (slow ? 34.5 : 17.6);
    if (late > 1.1) { if (scale > low) { if (!g) top = scale - .03; scale = Math.max(low, scale - (late > 1.5 ? .1 : .05)); } else if (!slow && ++strikes > 5) { slow = true; strikes = 0; hold = 1; } }
    else if (spare) { strikes = 0; if (scale < top) { scale = Math.min(top, scale + .04); hold = .5; } else if (slow) { slow = false; hold = 1; } else if (top < 1) { top = Math.min(1, top + .02); hold = 2; } }
  };

  // ---------- Film ----------
  const scrollP = () => SCREENS ? clamp01(scrollY / (SCREENS * innerHeight)) : 0, onScreen = () => scrollY < (SCREENS + 1) * innerHeight && !document.hidden;
  const mouse = {x: 0, y: 0, tx: 0, ty: 0}; addEventListener("pointermove", e => { if (e.pointerType === "mouse") { mouse.tx = e.clientX / innerWidth - .5; mouse.ty = e.clientY / innerHeight - .5; } }, {passive: true});
  let p = 0, v = 0, fade = 1, cut = false, rooms = 0, lit = still ? 0 : -1, last = 0, clock = 0, roll = 0, yaw = null, rest = 0, room = -2, shown = -2, warmAt = 0;
  const covered = () => { const g = document.getElementById("g-loader"); return !!g && !g.classList.contains("m-done"); };
  const WARM = [.25, .3, .36, .45, .5, .56, .62, .68, .73, .79, .84, .9, .93, .97];

  const overlay = () => {
    const sp = scrollP(), t = clamp01((sp - .01) / .05), key = [t.toFixed(2), room, inside, ready, lit > 2.5, sp < .03, sp > .995, inside ? 0 : Math.round(villa.progress * 100)].join(); if (key === old) return; old = key;
    if (title) { title.style.opacity = String(1 - t); title.style.pointerEvents = t > .5 ? "none" : ""; } shade.style.opacity = String(1 - .92 * t); foot.classList.toggle("is-on", t > .5);
    [...steps.children].forEach((li, i) => { li.classList.toggle("is-on", i <= room); li.classList.toggle("is-now", i === Math.min(room, 4)); });
    hint.style.opacity = lit > 2.5 && sp < .03 ? "1" : "0"; skip.classList.toggle("is-on", t > .5 && sp < .995);
    const loading = !inside && sp > .02; pill.classList.toggle("is-on", loading); if (loading) pill.textContent = `Furnishing the rooms ${Math.round(villa.progress * 100)}%`;
    const want = t > .5 ? room : -1; if (want === shown) return; shown = want; cap.classList.remove("is-on"); if (want < 0) return;
    setTimeout(() => { if (shown !== want) return; const r = ROOMS[want]; cap.innerHTML = `<p>${want < 5 ? `0${want + 1} / 05` : "GALAXY INTERIORS"}</p><h2>${r[1]}</h2><p>${r[2]}</p>`; cap.classList.add("is-on"); }, 260);
  };

  const frame = now => {
    requestAnimationFrame(frame); if (parts.length && !(canvas.isConnected && root.classList.contains("gx-hero-3d"))) mount(); if (!ready || villa.lost || !onScreen()) { last = 0; return; }
    const gap = last ? (now - last) / 1000 : 1 / 60, W = canvas.width / canvas.height;
    const goal = clamp01(scrollP() / TOUR_END), target = inside ? goal : Math.min(goal, DOOR), busy = Math.abs(target - p) > 2e-4 || cut || fade < 1 || lit >= 0 && lit < 6 || inside && rooms < 1 || Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) > .004;
    if (still) { if (dirty) left = 20; if (!left) return; left--; } else { rest = busy ? 0 : rest + gap; if (last && gap < (rest > 2.5 ? weak ? .046 : .03 : slow ? .0285 : 0)) return; } // an even rhythm, and a calmer one while nothing moves
    const dt = Math.min(.1, gap); last = now; clock += dt; if (busy && !cut) adapt(gap);

    // Lights come on once the page loader has gone.
    const shown3d = canvas.classList.contains("is-ready"); if (lit < 0 && !covered()) lit = shown3d ? 0 : 60; if (lit >= 0) lit += dt; const it = still ? 9 : Math.max(0, lit - .25), on = still ? 60 : lit < 0 ? -12 : -12 + 44 * smooth(clamp01(it / 3.6));
    // Long jumps are a film cut; everything else is one smooth move.
    if (!cut && Math.abs(target - p) > .16) cut = true;
    if (cut) { fade = Math.max(0, fade - dt / .2); if (fade === 0) { p = target; v = 0; yaw = null; cut = false; } } else { fade = Math.min(1, fade + dt / .45); const w = 2 / .34, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), d = Math.max(-.1, Math.min(.1, p - target)), k = (v + w * d) * dt; v = (v - w * k) * e; p = p - d + (d + k) * e; if (Math.abs(target - p) < 1e-5) { p = target; v = 0; } }
    const m = 1 - Math.exp(-dt * 3); mouse.x += (mouse.tx - mouse.x) * m; mouse.y += (mouse.ty - mouse.y) * m;

    const s = shotAt(p, W, still ? 9 : clock, {x: mouse.x, y: mouse.y, roll, calm: still}), dx = s.at[0] - s.eye[0], dz = s.at[2] - s.eye[2], a = Math.atan2(dx, dz); if (yaw === null) yaw = a; let turn = a - yaw; turn -= Math.round(turn / 6.2832) * 6.2832; yaw = a; roll += (Math.max(-.028, Math.min(.028, -turn / dt * .035)) - roll) * (1 - Math.exp(-dt * 3.2));
    // While the lights come on the camera drifts in from the side, low over the wet road.
    if (!still && p < .06) { const k = (1 - smooth(clamp01(it / 6))) * (1 - p / .06), l = Math.hypot(dx, dz); s.eye[0] += k * (W < 1 ? .9 : 2.1) - dx / l * .6 * k; s.eye[1] -= .36 * k; s.eye[2] -= dz / l * .6 * k; }
    // The windows stay dark until the rooms behind them are there, then the house lights up.
    if (inside && rooms < 1) rooms = still || !shown3d ? 1 : Math.min(1, rooms + dt / 1.3); s.rooms = smooth(rooms);
    s.on = on; s.fade = fade * fade; s.scale = still ? 1 : rest > .6 ? Math.max(scale, weak ? .92 : 1) : scale; villa.render(s); dirty = false;
    // Behind the loader the tour shows itself at once. A visitor who already looks at the still picture of the
    // villa gets the tour when its rooms are there, or with the first scroll, and with the lights already on.
    if (!shown3d && (covered() || inside || scrollP() > .003)) canvas.classList.add("is-ready"); canvas.dataset.scale = s.scale.toFixed(2); canvas.dataset.p = p.toFixed(4);
    // The rooms are drawn once out of sight, so nothing stutters on the first visit.
    if (inside && warmAt < WARM.length && !(clock * 12 % 3 | 0)) villa.warm(shotAt(WARM[warmAt++], W, clock));
    room = BOUNDS.findIndex(b => p < b); overlay();
  };

  const load = async () => { const mine = villa; await mine.outside; ready = dirty = true; mine.inside.then(() => { if (mine === villa) { inside = dirty = true; warmAt = 0; } }, () => {}); };
  canvas.addEventListener("webglcontextrestored", async () => { try { villa = await open(); fit(); await load(); } catch (e) { giveUp(); } });
  requestAnimationFrame(frame); await load();
}

start().catch(err => { console.warn("3D tour unavailable:", err && err.message || err); giveUp(); });
