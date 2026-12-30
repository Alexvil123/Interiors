/* Galaxy Interiors: page loader for the home page.
   Same design as the inner pages' loader in motion.js: a gold orbit ring
   with a star, GALAXY filling letter by letter, and LOADING with a count.
   Loaded in <head> without defer so it covers the page before it paints.
   It also hides the app's own boot loader and ends when that one does. */
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const root = document.documentElement;

  const css = `
[class*="z-[200]"][class*="bg-[#2A2725]"]{visibility:hidden!important}
html{scrollbar-gutter:stable}
html:not(.gx-no-3d) main>section:first-child{background:#12171f!important}
html:not(.gx-no-3d){--gx-villa:url(/assets/3d/villa/poster.webp?v=35);--gx-dim:linear-gradient(#0000,#0000)}
@media(max-aspect-ratio:1/1){html:not(.gx-no-3d){--gx-villa:url(/assets/3d/villa/poster-tall.webp?v=35)}}
html.gx-3d-still{--gx-dim:radial-gradient(ellipse 42% 54% at 0 19%,#040609c2 0%,#04060985 42%,#04060900 100%)}
html:not(.gx-no-3d) main>section:first-child .hero-image-wrap{background:var(--gx-dim),#12171f var(--gx-villa) center/cover!important}
html:not(.gx-no-3d) main>section:first-child .hero-image-wrap>:not(.gx-3d-canvas):not(.gx-3d-shade),html:not(.gx-no-3d) main>section:first-child :is(.hero-meta,.hero-bottom){opacity:0!important;transition:none!important}
#g-loader{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;background:#12171f;color:#f5f0e7;font-family:"Familjen Grotesk",Arial,sans-serif;transition:transform .95s cubic-bezier(.76,0,.24,1)}
#g-loader .m-orbit{position:relative;width:clamp(96px,11vw,132px);aspect-ratio:1;margin-bottom:clamp(26px,4vh,44px)}
#g-loader .m-orbit svg:first-child{width:100%;height:100%;transform:rotate(-90deg);overflow:visible}
#g-loader circle{fill:none;stroke-width:2.2}
#g-loader .m-track{stroke:#f5f0e714}
#g-loader .m-prog{stroke:#fdd22459;stroke-linecap:round;transition:stroke-dashoffset .1s linear}
#g-loader .m-spin{stroke:#fdd224;stroke-linecap:round;stroke-dasharray:60 280;transform-origin:60px 60px;animation:g-spin 1.1s cubic-bezier(.5,.1,.5,.9) infinite;filter:drop-shadow(0 0 6px #fdd22499)}
#g-loader .m-star{position:absolute;left:50%;top:50%;width:30%;height:30%;transform:translate(-50%,-50%);fill:#fdd224;animation:g-twinkle 1.6s ease-in-out infinite}
#g-loader .m-word{display:flex;gap:clamp(.18em,1.6vw,.42em);font:700 clamp(2.9rem,9vw,6.4rem)/1 "Familjen Grotesk",Arial,sans-serif}
#g-loader .m-word span{--f:0;color:transparent;background:linear-gradient(to top,#fdd224 calc(var(--f) * 100%),#1d2532 calc(var(--f) * 100%));-webkit-background-clip:text;background-clip:text;-webkit-text-stroke:1px #fdd22430;transition:text-shadow .5s}
#g-loader.m-full .m-word span{text-shadow:0 0 28px #fdd22455}
#g-loader .m-sub{margin-top:clamp(10px,1.6vh,16px);color:#f5f0e7a6;font:500 clamp(.72rem,1.2vw,.85rem)/1 "Familjen Grotesk",Arial,sans-serif;letter-spacing:.62em;text-transform:uppercase;padding-left:.62em}
#g-loader .m-label{margin-top:clamp(22px,3.6vh,36px);color:#fdd224;font:600 .72rem/1 "Familjen Grotesk",Arial,sans-serif;letter-spacing:.5em;text-transform:uppercase;padding-left:.5em}
#g-loader .m-label b{font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:.08em;margin-left:.4em}
#g-loader.m-done{transform:translateY(-100%)}
@keyframes g-spin{to{transform:rotate(360deg)}}
@keyframes g-twinkle{0%,100%{opacity:.55;transform:translate(-50%,-50%) scale(.85)}50%{opacity:1;transform:translate(-50%,-50%) scale(1.05)}}`;
  const style = document.createElement("style");
  style.id = "g-loader-style";
  style.textContent = css;
  root.appendChild(style);

  const loader = document.createElement("div");
  loader.id = "g-loader";
  loader.setAttribute("aria-hidden", "true");
  loader.innerHTML =
    '<div class="m-orbit"><svg viewBox="0 0 120 120"><circle class="m-track" cx="60" cy="60" r="54"/><circle class="m-prog" cx="60" cy="60" r="54"/><circle class="m-spin" cx="60" cy="60" r="54"/></svg>' +
    '<svg class="m-star" viewBox="0 0 24 24"><path d="M12 1.5l2.3 7.2 7.2 2.3-7.2 2.3L12 20.5l-2.3-7.2L2.5 11l7.2-2.3z"/></svg></div>' +
    '<div class="m-word">' + "GALAXY".split("").map(c => "<span>" + c + "</span>").join("") + "</div>" +
    '<div class="m-sub">Interiors</div>' +
    '<div class="m-label">Loading <b>0</b>%</div>';
  root.appendChild(loader);
  // React may draw the whole page afresh while it starts up and takes the loader away with it: it stays until its work is done.
  const guard = new MutationObserver(() => { if (!loader.isConnected) root.appendChild(loader); });
  guard.observe(root, {childList: true});

  const letters = [...loader.querySelectorAll(".m-word span")];
  const prog = loader.querySelector(".m-prog");
  const num = loader.querySelector(".m-label b");
  const C = 2 * Math.PI * 54;
  prog.style.strokeDasharray = C;

  // Ready once the page has loaded and the app's boot loader has finished.
  let pageLoaded = false, appReady = false;
  addEventListener("load", () => { pageLoaded = true; }, {once: true});
  addEventListener("bootloader:complete", () => { appReady = true; }, {once: true});
  // The villa tour fills the screen and has a long way to go before the rest of the page is needed: once its first picture
  // stands there, this loader may leave. On a slow line a still picture of the villa (poster.webp) stands in for it.
  const heroStill = () => root.classList.contains("gx-3d-still") || root.classList.contains("gx-no-3d");
  const ready = () => !!document.querySelector(".gx-3d-canvas.is-ready") || heroStill() && pageLoaded && (appReady || (document.body && document.body.dataset.bootLoaderComplete === "true"));

  // The villa film in the hero starts loading at once, behind this loader. Phones get the upright one. Browsers that
  // cannot play it, and visitors who save data, get finished pictures instead.
  const film = `/assets/3d/villa/film/${innerWidth / innerHeight < 0.95 ? "tall" : "wide"}`;
  const plays = "VideoDecoder" in window && !(navigator.connection && navigator.connection.saveData);
  for (const file of ["/assets/villa-cine.js", ...(plays ? [`${film}.json`, `${film}-00.bin`] : [])]) {
    const link = document.createElement("link");
    link.rel = file.endsWith(".js") ? "modulepreload" : "preload";
    if (link.rel === "preload") {
      link.as = "fetch";
      link.crossOrigin = "anonymous";
    }
    link.href = `${file}?v=35`;
    document.head.append(link);
  }
  // A request can get lost: ask for the tour again, a little later each time. If it never comes, the still picture stays.
  const villa = (n, before) => {
    const script = document.createElement("script");
    script.type = "module";
    script.src = `/assets/hero-house.js?v=35${n ? "&n=" + n : ""}`;
    script.onerror = () => { if (n < 6) setTimeout(villa, 300 * 2 ** n, n + 1, script); else root.classList.add("gx-3d-still"); };
    before ? before.replaceWith(script) : document.head.append(script);
  };
  villa(0);

  const start = performance.now();
  const MIN = 1800, MAX = 8000;
  let shown = 0, last = 0, calm = 0, since = 0;
  const tick = now => {
    const el = now - start;
    let target = Math.min(1, el / MIN);
    // The page's own start keeps the browser busy for a moment longer. The house lights up once that has passed, without stumbling.
    if (!since && ready()) since = now;
    calm = since && now - last < 60 ? calm + 1 : 0;
    last = now;
    if (!(since && (calm > 4 || now - since > 900)) && el < MAX) target = Math.min(target, 0.9);
    shown += (target - shown) * (target === 1 ? 0.2 : 0.12);
    if (target === 1 && 1 - shown < 0.004) shown = 1;
    num.textContent = Math.round(shown * 100);
    prog.style.strokeDashoffset = C * (1 - shown);
    letters.forEach((l, i) => l.style.setProperty("--f", Math.max(0, Math.min(1, shown * letters.length - i)).toFixed(3)));
    if (shown < 1) requestAnimationFrame(tick);
    else {
      loader.classList.add("m-full");
      setTimeout(() => loader.classList.add("m-done"), 260);
      setTimeout(() => { guard.disconnect(); loader.remove(); }, 1310);
    }
  };
  requestAnimationFrame(tick);
})();
