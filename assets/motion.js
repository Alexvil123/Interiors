/* Galaxy Interiors — motion layer for the static pages.
   Loaded in <head> without defer so the loader / curtain cover the page
   before it paints; everything else runs once the DOM is ready. */
(() => {
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;
  root.classList.add("m-on");

  // ---------- Loader on first page of a visit, curtain afterwards ----------
  const firstVisit = !sessionStorage.getItem("galaxy-visited");
  const cameFromLink = sessionStorage.getItem("galaxy-nav") === "1";
  sessionStorage.setItem("galaxy-visited", "1");
  sessionStorage.removeItem("galaxy-nav");

  const curtain = document.createElement("div");
  curtain.id = "m-curtain";
  curtain.setAttribute("aria-hidden", "true");
  curtain.innerHTML = "<span>Galaxy Interiors</span>";
  root.appendChild(curtain);

  let loader = null;
  if (firstVisit) {
    loader = document.createElement("div");
    loader.id = "m-loader";
    loader.setAttribute("aria-hidden", "true");
    loader.innerHTML =
      '<div class="m-orbit"><svg viewBox="0 0 120 120"><circle class="m-track" cx="60" cy="60" r="54"/><circle class="m-prog" cx="60" cy="60" r="54"/><circle class="m-spin" cx="60" cy="60" r="54"/></svg>' +
      '<svg class="m-star" viewBox="0 0 24 24"><path d="M12 1.5l2.3 7.2 7.2 2.3-7.2 2.3L12 20.5l-2.3-7.2L2.5 11l7.2-2.3z"/></svg></div>' +
      '<div class="m-word">' + "GALAXY".split("").map(c => "<span>" + c + "</span>").join("") + '</div>' +
      '<div class="m-sub">Interiors</div>' +
      '<div class="m-label">Loading <b>0</b>%</div>';
    root.appendChild(loader);
  } else if (cameFromLink) {
    root.classList.add("m-enter");
  }

  let introDone;
  const intro = new Promise(resolve => { introDone = resolve; });

  function runLoader() {
    if (!loader) { setTimeout(introDone, cameFromLink ? 450 : 0); return; }
    const letters = [...loader.querySelectorAll(".m-word span")];
    const prog = loader.querySelector(".m-prog");
    const num = loader.querySelector(".m-label b");
    const C = 2 * Math.PI * 54;
    prog.style.strokeDasharray = C;
    let loaded = document.readyState === "complete";
    addEventListener("load", () => { loaded = true; }, {once: true});
    const start = performance.now();
    const MIN = 1700, MAX = 4000;
    let shown = 0;
    const tick = now => {
      const el = now - start;
      // Time sets the pace; until the page has loaded, hold short of the end.
      let target = Math.min(1, el / MIN);
      if (!loaded && el < MAX) target = Math.min(target, 0.9);
      shown += (target - shown) * 0.12;
      if (target === 1 && 1 - shown < 0.004) shown = 1;
      const e = shown;
      num.textContent = Math.round(e * 100);
      prog.style.strokeDashoffset = C * (1 - e);
      letters.forEach((l, i) => l.style.setProperty("--f", Math.max(0, Math.min(1, e * letters.length - i)).toFixed(3)));
      if (shown < 1) requestAnimationFrame(tick);
      else {
        loader.classList.add("m-full");
        setTimeout(() => loader.classList.add("m-done"), 450);
        setTimeout(introDone, 800);
        setTimeout(() => loader.remove(), 1600);
      }
    };
    requestAnimationFrame(tick);
  }

  // Leave transition on internal links
  document.addEventListener("click", event => {
    const link = event.target.closest("a[href]");
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.target && link.target !== "_self") return;
    if (link.hasAttribute("download")) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.hash) return;
    if (/\.(jpg|png|webp|pdf|txt|glb)$/i.test(url.pathname)) return;
    event.preventDefault();
    sessionStorage.setItem("galaxy-nav", "1");
    root.classList.remove("m-enter");
    root.classList.add("m-leave");
    setTimeout(() => { location.href = url.href; }, 520);
  });
  addEventListener("pageshow", event => {
    if (event.persisted) root.classList.remove("m-leave", "m-enter");
  });

  // ---------- Helpers ----------
  const io = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      entry.target.classList.add("m-in");
      io.unobserve(entry.target);
    }
  }, {rootMargin: "0px 0px -10% 0px", threshold: 0.01});

  function splitWords(element) {
    if (element.dataset.mSplit) return;
    element.dataset.mSplit = "1";
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) if (walker.currentNode.nodeValue.trim()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const fragment = document.createDocumentFragment();
      for (const part of node.nodeValue.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) { fragment.append(part); continue; }
        const outer = document.createElement("span");
        outer.className = "m-w";
        const inner = document.createElement("span");
        inner.className = "m-wi";
        inner.textContent = part;
        outer.append(inner);
        fragment.append(outer);
      }
      node.replaceWith(fragment);
    }
    element.setAttribute("aria-label", element.textContent.replace(/\s+/g, " ").trim());
    for (const word of element.querySelectorAll(".m-w")) word.setAttribute("aria-hidden", "true");
    assignLines(element);
  }
  function assignLines(element) {
    let line = -1, lastTop = null;
    for (const word of element.querySelectorAll(".m-w")) {
      const top = Math.round(word.offsetTop);
      if (lastTop === null || Math.abs(top - lastTop) > 4) { line++; lastTop = top; }
      word.style.setProperty("--l", line);
    }
  }
  function revealText(element, base = 0, observe = true) {
    splitWords(element);
    if (base) element.style.setProperty("--base", base + "ms");
    if (observe) io.observe(element);
  }
  function fade(element, index = 0, base = 0) {
    element.classList.add("m-fade");
    element.style.setProperty("--i", index);
    if (base) element.style.setProperty("--base", base + "ms");
    io.observe(element);
  }
  function imageReveal(holder, index = 0, flat = false) {
    if (!holder || holder.classList.contains("m-img")) return;
    holder.classList.add("m-img");
    if (flat) holder.classList.add("m-flat");
    holder.style.setProperty("--i", index);
    // A fully clipped element never reports as intersecting, so watch its parent.
    const watch = holder.parentElement;
    if (!imageGroups.has(watch)) { imageGroups.set(watch, []); imageIo.observe(watch); }
    imageGroups.get(watch).push(holder);
  }
  const imageGroups = new Map();
  const imageIo = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      for (const holder of imageGroups.get(entry.target) || []) holder.classList.add("m-in");
      imageIo.unobserve(entry.target);
    }
  }, {rootMargin: "0px 0px -12% 0px", threshold: 0.01});
  function rollText(link) {
    if (link.querySelector(".m-roll")) return;
    const textNode = Array.from(link.childNodes).find(node => node.nodeType === 3 && node.nodeValue.trim());
    if (!textNode) return;
    const label = textNode.nodeValue.trim();
    const roll = document.createElement("span");
    roll.className = "m-roll";
    roll.innerHTML = "<span></span><span aria-hidden=\"true\"></span>";
    roll.children[0].textContent = label;
    roll.children[1].textContent = label;
    textNode.replaceWith(roll, " ");
  }

  // ---------- Page-specific words for the marquee ----------
  const path = location.pathname;
  const marqueeWords =
    path.startsWith("/projects/city-loft") ? ["The City Apartment", "Fitted storage", "Marble-look finishes", "Everyday living"] :
    path.startsWith("/projects/garden-apartment") ? ["The Garden Apartment", "Daylight", "Balcony views", "Timber and upholstery"] :
    path.startsWith("/projects/private-suite") ? ["The Private Suite", "Soft upholstery", "Fitted wardrobes", "Restful lighting"] :
    path.startsWith("/projects") ? ["The City Apartment", "The Garden Apartment", "The Private Suite"] :
    path.startsWith("/services/kitchen") ? ["Modular kitchen", "Storage planning", "Worktop lighting", "Made for cooking"] :
    path.startsWith("/services/wardrobes") ? ["Wardrobes", "Joinery", "Walnut", "Bronze glass"] :
    path.startsWith("/services/bathrooms") ? ["Bathrooms", "Lighting", "Stone", "Warm metal"] :
    path.startsWith("/services/whole-home") ? ["Full home interiors", "Connected spaces", "Coordinated details"] :
    path.startsWith("/services") ? ["Whole homes", "Kitchens", "Wardrobes", "Bathrooms", "Lighting"] :
    path.startsWith("/process") ? ["Listen", "Arrange", "Resolve", "Coordinate", "Settle in"] :
    path.startsWith("/about") ? ["Stone", "Timber", "Textiles", "Light"] :
    path.startsWith("/contact") ? ["Make room", "for what’s next"] :
    ["Luxury lives here"];

  function buildMarquee() {
    const footer = document.querySelector(".studio-footer");
    if (!footer) return;
    const band = document.createElement("div");
    band.className = "m-marquee";
    band.setAttribute("aria-hidden", "true");
    const track = document.createElement("div");
    track.className = "m-track";
    const unit = marqueeWords.map(word => "<span>" + word.replace(/</g, "&lt;") + "<b>✦</b></span>").join("");
    track.innerHTML = unit.repeat(4);
    band.append(track);
    footer.before(band);
    let offset = 0, velocity = 0, lastY = scrollY, width = 0;
    const measure = () => { width = track.scrollWidth / 4; };
    measure();
    addEventListener("resize", measure);
    const loop = () => {
      const delta = scrollY - lastY;
      lastY = scrollY;
      velocity += (delta * 0.25 - velocity) * 0.1;
      offset -= 0.6 + Math.abs(velocity);
      if (width && -offset > width) offset += width;
      track.style.transform = "translate3d(" + offset + "px,0,0)";
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  function buildFooterTag() {
    const footer = document.querySelector(".studio-footer");
    if (!footer || footer.querySelector(".m-foot-tag")) return;
    const tag = document.createElement("p");
    tag.className = "m-foot-tag";
    tag.innerHTML = "Luxury lives <i>here.</i>";
    footer.prepend(tag);
    revealText(tag);
  }

  // ---------- Parallax ----------
  const parallax = [];
  function addParallax(img, speed = 0.12) {
    if (!img) return;
    img.classList.add("m-px");
    parallax.push({img, speed, box: img.parentElement});
  }
  function updateParallax() {
    const vh = innerHeight;
    for (const item of parallax) {
      const rect = item.box.getBoundingClientRect();
      if (rect.bottom < -100 || rect.top > vh + 100) continue;
      const progress = (rect.top + rect.height / 2 - vh / 2) / vh;
      item.img.style.setProperty("--py", (progress * item.speed * -100).toFixed(2) + "px");
    }
  }

  // ---------- Smooth scroll (desktop pointer only) ----------
  function smoothScroll() {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    root.style.scrollBehavior = "auto";
    let target = scrollY, current = scrollY, frame = null;
    const max = () => document.documentElement.scrollHeight - innerHeight;
    const step = () => {
      current += (target - current) * 0.1;
      if (Math.abs(target - current) < 0.5) { current = target; scrollTo(0, current); frame = null; return; }
      scrollTo(0, current);
      frame = requestAnimationFrame(step);
    };
    addEventListener("wheel", event => {
      if (event.ctrlKey || event.defaultPrevented) return;
      if (event.target.closest("textarea, select, .nav-panel, [data-native-scroll]")) return;
      if (root.classList.contains("menu-open")) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? innerHeight : 1;
      if (!frame) { target = current = scrollY; }
      target = Math.max(0, Math.min(max(), target + event.deltaY * unit));
      if (!frame) frame = requestAnimationFrame(step);
    }, {passive: false});
    addEventListener("scroll", () => { if (!frame) target = current = scrollY; }, {passive: true});
    // Smooth in-page anchors
    document.addEventListener("click", event => {
      const link = event.target.closest('a[href^="#"]');
      if (!link || link.getAttribute("href").length < 2) return;
      const destination = document.getElementById(decodeURIComponent(link.getAttribute("href").slice(1)));
      if (!destination) return;
      event.preventDefault();
      const offset = parseFloat(getComputedStyle(root).getPropertyValue("--navigation-height")) || 70;
      if (!frame) { target = current = scrollY; }
      target = Math.max(0, Math.min(max(), destination.getBoundingClientRect().top + scrollY - offset - 12));
      history.pushState(null, "", link.getAttribute("href"));
      if (!frame) frame = requestAnimationFrame(step);
      destination.dispatchEvent(new Event("m-anchor"));
    });
  }

  // ---------- Accordions (services, FAQ) ----------
  function animateDetails(details) {
    const summary = details.querySelector("summary");
    const body = details.querySelector(":scope > .servicebody, :scope > p");
    if (!summary || !body) return;
    details.classList.add("m-anim");
    summary.addEventListener("click", event => {
      event.preventDefault();
      if (details.open) {
        body.style.height = body.scrollHeight + "px";
        requestAnimationFrame(() => { body.style.height = "0px"; body.style.opacity = "0"; });
        setTimeout(() => { details.open = false; body.style.height = ""; body.style.opacity = ""; }, 650);
      } else {
        details.open = true;
        const full = body.scrollHeight;
        body.style.height = "0px";
        body.style.opacity = "0";
        requestAnimationFrame(() => { body.style.height = full + "px"; body.style.opacity = "1"; });
        setTimeout(() => { body.style.height = ""; }, 750);
      }
    });
  }

  // ---------- Process timeline ----------
  function processTimeline() {
    const timeline = document.querySelector(".timeline");
    if (!timeline) return;
    const aside = timeline.querySelector("aside");
    const stages = Array.from(timeline.querySelectorAll(".stage"));
    const links = Array.from(aside.querySelectorAll("nav a"));
    const bar = document.createElement("div");
    bar.className = "m-prog";
    bar.innerHTML = "<i></i>";
    aside.prepend(bar);
    const update = () => {
      const rect = timeline.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, (innerHeight * 0.5 - rect.top) / rect.height));
      bar.style.setProperty("--p", progress.toFixed(3));
      let active = 0;
      stages.forEach((stage, index) => { if (stage.getBoundingClientRect().top < innerHeight * 0.55) active = index; });
      stages.forEach((stage, index) => stage.classList.toggle("m-current", index === active));
      links.forEach((link, index) => link.classList.toggle("m-active", index === active));
    };
    addEventListener("scroll", update, {passive: true});
    update();
  }

  // ---------- Wire up each page ----------
  function init() {
    const main = document.querySelector("main.ed");
    if (!main) { runLoader(); return; }

    // Hero blocks: animate after the loader / curtain
    const hero = main.querySelector(":scope > section, :scope > .contactgrid") || main.firstElementChild;
    const heroHeading = hero && hero.querySelector("h1");
    if (heroHeading) { splitWords(heroHeading); heroHeading.style.setProperty("--base", "100ms"); }
    const heroBits = hero ? Array.from(hero.querySelectorAll(".kicker, h1 ~ p, .action, .indexlinks")).filter(el => !el.closest(".worksheet")) : [];
    heroBits.forEach((el, index) => { el.classList.add("m-fade"); el.style.setProperty("--i", index); el.style.setProperty("--base", "350ms"); });
    const heroImage = hero && hero.querySelector(":scope > img, .contactlead > img");
    addParallax(heroImage, 0.14);

    intro.then(() => {
      heroHeading?.classList.add("m-in");
      heroBits.forEach(el => el.classList.add("m-in"));
    });

    // Headings and copy outside the hero
    for (const heading of main.querySelectorAll("h2, h3")) {
      if (hero && hero.contains(heading) && !heading.closest(".worksheet")) continue;
      if (heading.closest("summary")) continue;
      revealText(heading);
    }
    let group = new Map();
    for (const el of main.querySelectorAll(".kicker, p:not(.kicker), dl > div, .action, figcaption, .indexlinks a, fieldset, .fold, .service")) {
      if (hero && hero.contains(el) && !el.closest(".worksheet")) continue;
      if (el.closest("summary") || el.closest(".m-fade")) continue;
      const parent = el.parentElement;
      const index = group.get(parent) || 0;
      group.set(parent, index + 1);
      fade(el, Math.min(index, 6));
    }

    // Imagery
    // Reveal and round the picture only, so the caption below it is never clipped.
    main.querySelectorAll(".plate, .feature-pair figure").forEach((figure, index) => {
      const img = figure.querySelector("img");
      if (!img) return;
      const frame = document.createElement("div");
      frame.className = "m-frame";
      img.before(frame);
      frame.append(img);
      imageReveal(frame, index % 2);
    });
    main.querySelectorAll(".servicebody img").forEach(img => imageReveal(img));
    main.querySelectorAll(".casepic").forEach(box => { addParallax(box.querySelector("img"), 0.18); imageReveal(box, 0, true); });
    main.querySelectorAll(".split > img").forEach(img => { if (img !== heroImage) addParallax(img, 0.1); });
    main.querySelectorAll(".cinema > img").forEach(img => { if (img !== heroImage) addParallax(img, 0.14); });

    // Project case numbers on the overview
    const cases = main.querySelectorAll(".case .casepic");
    cases.forEach((box, index) => {
      const num = document.createElement("span");
      num.className = "m-num";
      num.setAttribute("aria-hidden", "true");
      num.textContent = String(index + 1).padStart(2, "0") + " / " + String(cases.length).padStart(2, "0");
      box.append(num);
    });

    // Principles and stage cards stagger
    main.querySelectorAll(".principles article").forEach((card, index) => { card.classList.remove("m-fade"); fade(card, index); });

    // Links roll on hover
    document.querySelectorAll(".ed .action, .studio-footer nav a").forEach(rollText);

    main.querySelectorAll("details.service, details.fold").forEach(animateDetails);
    processTimeline();
    // Footer marquee and oversized tagline removed across the static pages.
    smoothScroll();

    addEventListener("scroll", updateParallax, {passive: true});
    addEventListener("resize", () => { updateParallax(); document.querySelectorAll("[data-m-split]").forEach(assignLines); });
    updateParallax();
    runLoader();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
  // Re-measure lines once web fonts arrive
  document.fonts?.ready.then(() => document.querySelectorAll("[data-m-split]").forEach(assignLines));
})();
