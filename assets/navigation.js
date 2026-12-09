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
  const hoverPointer = matchMedia("(hover: hover) and (pointer: fine)");

  // ---------- Content for each menu ----------
  const MENUS = {
    "/projects/": {
      heading: "Selected interiors",
      text: "Three residential design studies in scale, light and material.",
      all: "View all projects"
    },
    "/services/": {
      heading: "Design, down to the drawer",
      text: "From a complete home to a single fitted room, choose the scope that fits.",
      all: "View all services"
    },
    "/process/": {
      heading: "From sketch to handover",
      text: "Five stages, from the first conversation to the final walkthrough.",
      all: "See the full process"
    }
  };
  const ITEMS = {
    "/projects/city-loft/": "A tall, open living room brought down to conversation scale.",
    "/projects/garden-apartment/": "A living room designed around the view to the courtyard.",
    "/projects/private-suite/": "A bedroom study in quiet proportion and warm wood.",
    "/services/whole-home-interiors/": "One coordinated plan, from the front door to the last bedroom.",
    "/services/kitchen-design/": "Planned around your ingredients, appliances and routines.",
    "/services/wardrobes-and-joinery/": "Fitted storage drawn around what you own.",
    "/services/bathrooms-and-lighting/": "Stone, water and light, resolved at close range.",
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
    mega.append(column(summary.textContent.trim(), anchors.slice(1)), column("Explore", [overview, brief]));
    const note = make("div", "mega-note");
    note.append(make("p", "mega-note-title", info.heading), make("p", "", info.text));
    mega.append(note);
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

    // Hover intent on desktop with a mouse
    const group = details.closest(".nav-group") || details;
    let openTimer, leaveTimer;
    group.addEventListener("mouseenter", () => {
      if (!desktop.matches || !hoverPointer.matches) return;
      clearTimeout(leaveTimer);
      openTimer = setTimeout(() => openMenu(details), groups.some(isOpen) ? 0 : 110);
    });
    group.addEventListener("mouseleave", () => {
      if (!desktop.matches || !hoverPointer.matches) return;
      clearTimeout(openTimer);
      leaveTimer = setTimeout(() => closeMenu(details), 240);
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
  note.innerHTML = "<b>Galaxy Interiors</b>Residential interiors in timber, stone and linen.";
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
  const watch = () => {
    upgrade();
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
