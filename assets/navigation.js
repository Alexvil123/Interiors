/* Galaxy Interiors — site navigation.
   Turns each <details class="nav-disclosure"> into a full-width dropdown on
   desktop and the link row into a slide-in drawer on small screens. Without
   JavaScript the plain <details> dropdowns still work. */
(() => {
  const nav = document.querySelector(".galaxy-nav");

  function revealService() {
    const service = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (service?.matches("details.service")) {
      service.open = true;
      service.scrollIntoView({block: "start"});
    }
  }
  addEventListener("hashchange", revealService);
  addEventListener("load", revealService);

  if (!nav) return;
  const root = document.documentElement;
  const desktop = matchMedia("(min-width: 901px)");

  // ---------- Content for each menu ----------
  const MENUS = {
    "/projects/": {
      heading: "Selected interiors",
      text: "Residential design concepts exploring layout, daylight and fitted storage.",
      all: "View all projects"
    },
    "/services/": {
      heading: "Every space. A considered approach.",
      text: "Residential, commercial, renovation and execution. Start with the service your space needs.",
      all: "View all services"
    },
    "/process/": {
      heading: "From sketch to handover",
      text: "Five stages, from the first conversation to the final walkthrough.",
      all: "See the full process"
    }
  };
  const ITEMS = {
    "/services/living-room-interiors/": "TV walls, fitted storage, partitions and layered lighting.",
    "/services/bedroom-interiors/": "Headboards, bedside units, dressing and study corners.",
    "/services/dining-room-interiors/": "Crockery units, wall treatments and dining lights.",
    "/services/pooja-room-and-units/": "Compact niches, wall-mounted units and dedicated rooms.",
    "/services/kids-room-interiors/": "Study, play, sleeping and storage planned for growth.",
    "/services/home-office-interiors/": "Desks, shelving and practical workstation lighting.",
    "/projects/city-loft/": "A city apartment planned around seating, storage and daylight.",
    "/projects/garden-apartment/": "Daylight, balcony views and fitted living-room storage.",
    "/projects/private-suite/": "A bedroom study in quiet proportion and warm wood.",
    "/services/whole-home-interiors/": "One coordinated plan, from the front door to the last bedroom.",
    "/services/kitchen-design/": "Planned around your ingredients, appliances and routines.",
    "/services/wardrobes-and-joinery/": "Fitted storage drawn around what you own.",
    "/services/bathroom-interiors/": "Wet and dry zones, vanity storage and practical lighting.",
    "/process/discovery-and-brief/": "Turn a collection of wishes into a clear brief.",
    "/process/layout-and-concept/": "Compare arrangements before choosing a direction.",
    "/process/detailed-design/": "Drawings, finishes and lighting, resolved in detail.",
    "/process/site-and-installation/": "Keep the agreed design legible on site.",
    "/process/final-walkthrough/": "Walk the finished rooms together before handover."
  };

  const make = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text != null) element.textContent = text;
    return element;
  };
  const pathOf = href => { try { return new URL(href, location.href).pathname; } catch { return ""; } };

  let active = null;

  function enhance(nav) {
  const links = nav.querySelector(".galaxy-links");
  if (!links || nav.dataset.enhanced) return;
  // React supplies the original home header; expand it only after hydration.
  const servicePanel = Array.from(nav.querySelectorAll(".nav-disclosure")).find(group => group.querySelector("summary")?.textContent.trim() === "Services")?.querySelector(".nav-panel");
  if (servicePanel && !servicePanel.querySelector(".mega")) {
    const additions = [
      ["/services/office-interiors/", "Office & Workspace Interiors"],
      ["/services/retail-showroom-interiors/", "Retail & Showroom Interiors"],
      ["/services/restaurant-cafe-interiors/", "Restaurant & Café Interiors"],
      ["/services/home-renovation/", "Home Renovation"],
      ["/services/bathroom-interiors/", "Bathroom Interiors"],
      ["/services/design-and-3d-visualisation/", "Design & 3D Visualisation"],
      ["/services/turnkey-interiors/", "Turnkey Interior Execution"],
      ["/planning/project-planning/", "Budget & Project Planning"],
      ["/planning/materials-and-finishes/", "Materials & Finishes"],
      ["/planning/warranty-and-aftercare/", "Warranty & Aftercare"]
    ];
    for (const [href, label] of additions) {
      if (Array.from(servicePanel.querySelectorAll("a")).some(a => pathOf(a.href) === href)) continue;
      const anchor = make("a", "", label); anchor.href = href; servicePanel.append(anchor);
    }
  }
  nav.dataset.enhanced = "true";
  root.classList.add("nav-js");
  // Let the menus scroll natively where the page uses Lenis smooth scrolling.
  links.setAttribute("data-lenis-prevent", "");

  // Header height drives page offsets and where the mega panel sits.
  const syncHeaderHeight = () => root.style.setProperty("--navigation-height", nav.offsetHeight + "px");
  syncHeaderHeight();
  new ResizeObserver(syncHeaderHeight).observe(nav);

  const groups = Array.from(nav.querySelectorAll(".nav-disclosure"));

  for (const details of groups) {
    const panel = details.querySelector(".nav-panel");
    const summary = details.querySelector("summary");
    const anchors = panel ? Array.from(panel.querySelectorAll(":scope > a")) : [];
    if (!panel || !summary || anchors.length < 2) continue;
    const overview = anchors[0];
    const info = MENUS[pathOf(overview.href)];
    if (!info) continue;

    // Livspace-style panel: plain text columns, a heading over each.
    const mega = make("div", "mega");
    const column = (heading, anchors) => {
      const col = make("div", "mega-col");
      col.append(make("p", "mega-head", heading));
      const list = make("ul", "mega-list");
      anchors.forEach((anchor, index) => {
        const item = make("li");
        item.style.setProperty("--i", index);
        item.append(anchor);
        list.append(item);
      });
      col.append(list);
      return col;
    };
    anchors.slice(1).forEach(anchor => {
      const desc = ITEMS[pathOf(anchor.href)];
      if (desc) anchor.title = desc;
    });
    overview.textContent = info.all;
    const brief = make("a", "", "Start your project brief");
    brief.href = "/contact/#brief";
    if (pathOf(overview.href) === "/services/") {
      mega.classList.add("mega-services");
      const commercial = new Set(["office-interiors", "retail-showroom-interiors", "restaurant-cafe-interiors"]);
      const execution = new Set(["home-renovation", "bathroom-interiors", "design-and-3d-visualisation", "turnkey-interiors"]);
      const buckets = [[], [], [], []];
      for (const anchor of anchors.slice(1)) {
        const path = pathOf(anchor.href);
        const slug = path.split("/").filter(Boolean).pop();
        const group = path.startsWith("/planning/") ? 3 : commercial.has(slug) ? 1 : execution.has(slug) ? 2 : 0;
        buckets[group].push(anchor);
      }
      mega.append(column("Residential interiors", buckets[0]), column("Commercial interiors", buckets[1]), column("Renovation & execution", buckets[2]), column("Plan your project", [...buckets[3], overview, brief]));
    } else {
      mega.append(column(summary.textContent.trim(), anchors.slice(1)), column("Explore", [overview, brief]));
    }
    const note = make("div", "mega-note");
    note.append(make("p", "mega-note-title", info.heading), make("p", "", info.text));
    if (!mega.classList.contains("mega-services")) mega.append(note);
    panel.replaceChildren(mega);
  }

  // ---------- Open and close ----------
  const backdrop = make("div", "nav-backdrop");
  backdrop.setAttribute("aria-hidden", "true");
  nav.append(backdrop);

  const isOpen = details => details.open && !details.classList.contains("is-closing");
  const syncFlag = () => root.classList.toggle("mega-open", desktop.matches && groups.some(isOpen));

  function openMenu(details) {
    if (isOpen(details)) return;
    clearTimeout(details._closeTimer);
    const other = groups.find(group => group !== details && group.open);
    if (other) closeMenu(other, true);
    details.classList.remove("is-closing");
    details.classList.toggle("no-slide", Boolean(other) && desktop.matches);
    details.open = true;
        syncFlag();
    scrollStart = scrollY;
  }
  function closeMenu(details, instant = false) {
    if (!details.open) return;
    clearTimeout(details._closeTimer);
    const finish = () => {
      details.open = false;
      details.classList.remove("is-closing", "no-slide");
      syncFlag();
    };
    if (instant || !desktop.matches || matchMedia("(prefers-reduced-motion: reduce)").matches) { finish(); return; }
    details.classList.add("is-closing");
    syncFlag();
    details._closeTimer = setTimeout(finish, 300);
  }
  const closeAll = (instant = false) => groups.forEach(group => closeMenu(group, instant));
  let scrollStart = 0;

  for (const details of groups) {
    const summary = details.querySelector("summary");
    summary.addEventListener("click", event => {
      event.preventDefault();
      if (isOpen(details)) closeMenu(details); else openMenu(details);
    });


  }

  backdrop.addEventListener("click", () => { closeAll(); closeMobile(); });

  // ---------- Full-screen menu for small screens ----------
  if (!links.id) links.id = "galaxy-links";
  const toggle = make("button", "nav-toggle");
  toggle.type = "button";
  toggle.setAttribute("aria-controls", links.id);
  toggle.setAttribute("aria-expanded", "false");
  const toggleLabel = make("span", "", "Menu");
  const bars = make("span", "nav-bars");
  bars.setAttribute("aria-hidden", "true");
  toggle.append(toggleLabel, bars);
  links.before(toggle);

  const note = make("p", "nav-menu-note");
  note.innerHTML = "<b>Galaxy Interiors</b>Residential · Commercial · Renovation";
  links.append(note);
  Array.from(links.children).forEach((child, index) => child.style.setProperty("--i", index));

  function openMobile() {
    root.classList.add("menu-open");
    toggle.setAttribute("aria-expanded", "true");
    toggleLabel.textContent = "Close";
  }
  function closeMobile() {
    if (!root.classList.contains("menu-open")) return;
    root.classList.remove("menu-open");
    toggle.setAttribute("aria-expanded", "false");
    toggleLabel.textContent = "Menu";
  }
  toggle.addEventListener("click", () => {
    if (root.classList.contains("menu-open")) closeMobile(); else openMobile();
  });
  links.addEventListener("click", event => {
    if (event.target.closest("a")) closeMobile();
  });

  active = {
    nav,
    click(event) {
      if (!nav.contains(event.target)) closeAll();
      else if (event.target.closest(".nav-panel a")) { closeAll(true); closeMobile(); }
    },
    focusin(event) {
      for (const details of groups) if (details.open && !details.contains(event.target)) closeMenu(details);
    },
    scroll() {
      if (desktop.matches && groups.some(isOpen) && Math.abs(scrollY - scrollStart) > 80) closeAll();
    },
    reset() { closeMobile(); closeAll(true); },
    escape() {
      const open = groups.find(group => group.open);
      if (open) {
        closeMenu(open);
        open.querySelector("summary").focus();
      } else if (root.classList.contains("menu-open")) {
        closeMobile();
        toggle.focus();
      }
    }
  };
  }

  document.addEventListener("click", event => active?.click(event));
  document.addEventListener("focusin", event => active?.focusin(event));
  addEventListener("scroll", () => active?.scroll(), {passive: true});
  // Deepen the header and add its shadow once the page has scrolled.
  const markScrolled = () => root.classList.toggle("nav-scrolled", scrollY > 8);
  addEventListener("scroll", markScrolled, {passive: true});
  markScrolled();
  desktop.addEventListener("change", () => active?.reset());
  document.addEventListener("keydown", event => { if (event.key === "Escape") active?.escape(); });

  // On the home page the header is rendered by React. Changing
  // it before React has hydrated makes React throw the markup away, so wait
  // until hydration has finished there. React may also re-create the header,
  // so enhance any new copy that appears.
  const upgrade = () => {
    const current = document.querySelector(".galaxy-nav");
    if (current && !current.dataset.enhanced) enhance(current);
    if (active?.nav.isConnected) root.classList.add("nav-js");
  };
  const hydrated = element => element && Object.keys(element).some(key => key.startsWith("__reactFiber"));
  // ---------- Home page: soft fade and galaxy stars ----------
  // Where the mist used to be (hero to About, cards to the residential collection), the next
  // section now rises out of a soft dark fade with a few twinkling stars in
  // the logo's yellow and Orbit Blue. They drift up gently as the page scrolls.
  function decorateHome() {
    const hosts = [
      document.querySelector(".about-stage")?.closest("section"),
      document.querySelector(".ap-transition")
    ].filter(host => host && !host.querySelector(":scope > .gx-fade"));
    if (!hosts.length) return;
    const STAR = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 0q1 8 10 10-9 2-10 10-1-8-10-10 9-2 10-10Z" fill="currentColor"/></svg>';
    let seed = 7;
    const rand = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const layers = [];
    for (const host of hosts) {
      host.classList.add("gx-host");
      const fade = make("div", "gx-fade");
      fade.setAttribute("aria-hidden", "true");
      const stars = make("div", "gx-stars");
      stars.setAttribute("aria-hidden", "true");
      for (let i = 0; i < 14; i++) {
        const star = make("span", "gx-star" + (rand() < .45 ? " gx-spark" : ""));
        if (star.classList.contains("gx-spark")) star.innerHTML = STAR;
        star.style.cssText = `left:${(4 + rand() * 92).toFixed(1)}%;top:${(8 + rand() * 80).toFixed(1)}%;--s:${(star.classList.contains("gx-spark") ? 8 + rand() * 9 : 2 + rand() * 3).toFixed(1)}px;--d:${(2.8 + rand() * 3.4).toFixed(2)}s;--w:${(rand() * -6).toFixed(2)}s;--depth:${(0.4 + rand() * 0.9).toFixed(2)}`;
        if (rand() < .4) star.classList.add("gx-blue");
        stars.append(star);
      }
      host.prepend(fade, stars);
      layers.push([host, stars]);
    }
    // Nothing shows while the page sits at the top: the fade and stars come in
    // only as the visitor scrolls towards the next section.
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ticking = false;
    const drift = () => {
      ticking = false;
      for (const [host, stars] of layers) {
        const top = host.getBoundingClientRect().top;
        const start = Math.max(0, top + scrollY - innerHeight);
        const shown = Math.min(1, Math.max(0, (scrollY - start) / (innerHeight * 0.35)));
        host.style.setProperty("--gx-o", shown.toFixed(3));
        if (still || top > innerHeight * 1.6 || top < -innerHeight * 1.2) continue;
        stars.style.setProperty("--p", ((innerHeight - top) / innerHeight).toFixed(3));
      }
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(drift); } }, {passive: true});
    drift();
  }

  // ---------- Home page: calmer gold card and a mid-page call to action ----------
  function refineHome() {
    const stage = document.querySelector(".rs-stage");
    if (!stage) return;
    // A consultation band between the studio gallery and the residences, so
    // visitors can start a brief without scrolling to the footer.
    const before = stage.closest("section");
    if (!before || document.querySelector(".gx-cta")) return;
    const band = make("section", "gx-cta");
    band.setAttribute("aria-label", "Prepare your project brief");
    band.innerHTML = '<div class="gx-cta-inner">'
      + '<p class="gx-cta-kicker">Begin your project</p>'
      + '<h2 class="gx-cta-title font-serif">A home designed around <em>how you live.</em></h2>'
      + '<p class="gx-cta-text">Tell us about your rooms, routines and timeline. Prepare a brief you can download and share with the studio.</p>'
      + '<div class="gx-cta-actions"><a class="gx-cta-main" href="/contact/#brief">Prepare your project brief</a>'
      + '<a class="gx-cta-link" href="/projects/">View our projects</a></div></div>';
    before.before(band);
    // Reveal only this CTA; leave the existing scroll timelines untouched.
    if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      band.classList.add("gx-cta-reveal");
      const reveal = () => {
        band.classList.add("is-revealed");
        observer.disconnect();
      };
      const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) reveal();
      }, {threshold: 0, rootMargin: "0px 0px -12% 0px"});
      observer.observe(band.querySelector(".gx-cta-inner"));
      band.addEventListener("focusin", reveal, {once: true});
    }
    // "Behind the TV wall": a rule and a line of copy under the heading, so
    // the screen before the apartment slider is not left empty.
    const tvHeading = document.querySelector(".ap-transition-heading");
    if (tvHeading && !document.querySelector(".gx-tv-sub")) {
      const sub = make("div", "gx-tv-sub");
      sub.innerHTML = '<span class="gx-tv-line" aria-hidden="true"></span>'
        + '<p class="gx-tv-text">Stone, walnut and soft linen, carried from the living area into two bedrooms and the kitchen.</p>'
        + '<p class="gx-tv-meta">Living area <span>·</span> Bedrooms <span>·</span> Kitchen</p>';
      tvHeading.after(sub);
    }
    // Slide cards: the large slide number and a rule fill the middle of the card.
    stage.querySelectorAll(".rs-text").forEach(card => {
      const title = card.querySelector("h2");
      if (!title || card.querySelector(".gx-rs-mid")) return;
      const num = card.querySelector(".rs-counter span")?.textContent.trim() || "";
      const mid = make("div", "gx-rs-mid");
      mid.setAttribute("aria-hidden", "true");
      mid.innerHTML = `<span class="gx-rs-num font-serif">${num}</span><span class="gx-rs-rule"></span>`;
      title.after(mid);
    });
    // 360° walkthrough before the footer (pano.js) and the scroll-driven
    // walkthrough in the hero (hero-scroll.js).
    for (const file of ["/assets/pano.js", "/assets/hero-scroll.js?v=content-cleanup-1", "/assets/ap-steps.js"]) {
      if (document.querySelector(`script[src="${file}"]`)) continue;
      const script = document.createElement("script");
      script.src = file;
      script.defer = true;
      document.body.append(script);
    }
    // Pinned scenes measured the page before the band existed.
    requestAnimationFrame(() => dispatchEvent(new Event("resize")));
  }

  const watch = () => {
    upgrade();
    decorateHome();
    refineHome();
    new MutationObserver(upgrade).observe(document.body, {childList: true});
    new MutationObserver(() => {
      if (active?.nav.isConnected && !root.classList.contains("nav-js")) root.classList.add("nav-js");
    }).observe(root, {attributes: true, attributeFilter: ["class"]});
  };
  const usesReact = Boolean(document.querySelector('script[src*="/_next/"]'));
  if (!usesReact) { watch(); return; }
  const started = performance.now();
  const idle = window.requestIdleCallback || (callback => setTimeout(callback, 200));
  (function waitForHydration() {
    const current = document.querySelector(".galaxy-nav");
    const anchors = current ? current.querySelectorAll("a") : [];
    const last = anchors[anchors.length - 1];
    if ((hydrated(current) && hydrated(last)) || performance.now() - started > 8000) {
      idle(watch, {timeout: 1200});
    } else {
      setTimeout(waitForHydration, 80);
    }
  })();
})();
