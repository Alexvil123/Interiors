/* Galaxy Interiors — site navigation.
   Turns each <details class="nav-disclosure"> into a full-width dropdown on
   desktop and a two-panel explorer on small screens. Without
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
    const links=nav.querySelector('.galaxy-links');
    if(!links||nav.dataset.enhanced)return;
    if(active?.nav!==nav)active?.reset();
    const servicePanel=[...nav.querySelectorAll('.nav-disclosure')].find(d=>d.querySelector('summary')?.textContent.trim()==='Services')?.querySelector('.nav-panel');
    const planning=[['/planning/project-planning/','Budget & Project Planning'],['/planning/materials-and-finishes/','Materials & Finishes'],['/planning/warranty-and-aftercare/','Warranty & Aftercare']];
    if(servicePanel){
      for(const[href,label]of [...[['/services/office-interiors/','Office & Workspace Interiors'],['/services/retail-showroom-interiors/','Retail & Showroom Interiors'],['/services/restaurant-cafe-interiors/','Restaurant & Café Interiors'],['/services/home-renovation/','Home Renovation'],['/services/bathroom-interiors/','Bathroom Interiors'],['/services/design-and-3d-visualisation/','Design & 3D Visualisation'],['/services/turnkey-interiors/','Turnkey Interior Execution']],...planning]){
        if([...servicePanel.querySelectorAll('a')].some(a=>pathOf(a.href)===href))continue;
        const a=make('a','',label);a.href=href;servicePanel.append(a);
      }
    }
    nav.dataset.enhanced='true';root.classList.add('nav-js');
    links.setAttribute('data-lenis-prevent','');
    const syncHeight=()=>root.style.setProperty('--navigation-height',nav.offsetHeight+'px');
    syncHeight();new ResizeObserver(syncHeight).observe(nav);
    const groups=[...nav.querySelectorAll('.nav-disclosure')],records=[];
    const currentPath=location.pathname.replace(/\/+$/,'')+'/';
    // Shared guide links appear in several menus; only one section owns the page.
    const currentSection=currentPath.startsWith('/planning/')?'/process/':Object.keys(MENUS).find(url=>currentPath.startsWith(url))||null;
    links.querySelectorAll(':scope>a').forEach(a=>{
      if(pathOf(a.href)===currentPath)a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    const createLink=(label,href)=>{const a=make('a','',label);a.href=href;if(pathOf(href)===currentPath)a.setAttribute('aria-current','page');return a;};
    groups.forEach((details,index)=>{
      const summary=details.querySelector('summary'),panel=details.querySelector('.nav-panel');
      if(!summary||!panel)return;
      const anchors=[...panel.querySelectorAll(':scope>a')];if(anchors.length<2)return;
      const overview=anchors[0],url=pathOf(overview.href),info=MENUS[url];if(!info)return;
      details.classList.toggle('is-current-parent',url===currentSection);
      const label=summary.textContent.trim();
      let columns;
      if(url==='/services/'){
        const commercial=new Set(['office-interiors','retail-showroom-interiors','restaurant-cafe-interiors']);
        const execution=new Set(['home-renovation','bathroom-interiors','design-and-3d-visualisation','turnkey-interiors']);
        const buckets=[[],[],[],[]];
        anchors.slice(1).forEach(a=>{const path=pathOf(a.href),slug=path.split('/').filter(Boolean).pop();buckets[path.startsWith('/planning/')?3:commercial.has(slug)?1:execution.has(slug)?2:0].push(a);});
        columns=[['Residential interiors',buckets[0]],['Commercial interiors',buckets[1]],['Renovation & execution',buckets[2]],['Plan your project',buckets[3]]];
      }else if(url==='/process/'){
        columns=[['The design stages',anchors.slice(1)],['Planning library',planning.map(([href,text])=>createLink(text,href))]];
      }else{
        columns=[['Residential concepts',anchors.slice(1)],['Project guidance',planning.map(([href,text])=>createLink(text,href))]];
      }
      const mega=make('div','mega'+(url==='/services/'?' mega-services':''));
      const categoryRow=make('div','mega-category-row');
      categoryRow.setAttribute('aria-label',label+' categories');
      columns.forEach(([heading,items],columnIndex)=>{
        const trigger=make('button','mega-category',heading);trigger.type='button';
        trigger.setAttribute('aria-controls','galaxy-submenu-'+index+'-'+columnIndex);
        trigger.setAttribute('aria-expanded','false');
        const col=make('div','mega-col'),list=make('ul','mega-list');
        col.hidden=true;
        list.id='galaxy-submenu-'+index+'-'+columnIndex;
        col.append(make('p','mega-head',heading));
        items.forEach(a=>{const li=make('li');if(ITEMS[pathOf(a.href)])a.title=ITEMS[pathOf(a.href)];li.append(a);list.append(li);});
        const highlight=()=>{
          mega.classList.add('has-active-category');
          categoryRow.querySelectorAll('button').forEach(b=>{b.classList.toggle('is-active',b===trigger);b.setAttribute('aria-expanded',String(b===trigger));});
          [...mega.querySelectorAll('.mega-col')].forEach(c=>{c.hidden=c!==col;c.classList.toggle('is-highlighted',c===col);});
        };
        trigger.addEventListener('pointerenter',highlight);trigger.addEventListener('focus',highlight);
        trigger.addEventListener('click',()=>{highlight();list.querySelector('a')?.focus();});
        categoryRow.append(trigger);col.append(list);mega.append(col);
      });
      const resetCategory=()=>{
        mega.classList.remove('has-active-category');
        categoryRow.querySelectorAll('button').forEach(b=>{b.classList.remove('is-active');b.setAttribute('aria-expanded','false');});
        mega.querySelectorAll('.mega-col').forEach(c=>{c.hidden=true;c.classList.remove('is-highlighted');});
      };
      mega.prepend(categoryRow);
      panel.replaceChildren(mega);
      panel.id='galaxy-mega-'+index;panel.setAttribute('aria-label',label+' navigation');
      panel.setAttribute('data-lenis-prevent','');summary.setAttribute('aria-controls',panel.id);summary.setAttribute('aria-expanded','false');
      records.push({details,summary,panel,label,url,info,resetCategory,columns:columns.map(([title,items])=>({title,items:items.map(a=>({label:a.textContent,href:a.getAttribute('href'),description:a.title||''}))}))});
    });

    // Desktop: hover opens a preview; clicking keeps it open until dismissed.
    let hoverTimer=0,leaveTimer=0,scrollStart=0;
    const isOpen=d=>d.open&&!d.classList.contains('is-closing');
    const syncFlag=()=>root.classList.toggle('mega-open',desktop.matches&&groups.some(isOpen));
    const cancelHover=()=>{clearTimeout(hoverTimer);clearTimeout(leaveTimer);};
    function closeMenu(details,instant=false){
      clearTimeout(details._closeTimer);details._latched=false;
      const record=records.find(r=>r.details===details);if(!record)return;
      record.summary.setAttribute('aria-expanded','false');record.panel.inert=true;
      if(!details.open)return;
      const finish=()=>{details.open=false;details.classList.remove('is-closing','no-slide');syncFlag();};
      if(instant||!desktop.matches||matchMedia('(prefers-reduced-motion: reduce)').matches){finish();return;}
      details.classList.add('is-closing');syncFlag();details._closeTimer=setTimeout(finish,220);
    }
    const closeAll=(instant=false)=>{cancelHover();groups.forEach(d=>closeMenu(d,instant));};
    function openMenu(record,reason='click'){
      if(!isOpen(record.details))record.resetCategory();
      cancelHover();clearTimeout(record.details._closeTimer);
      const other=groups.find(d=>d!==record.details&&d.open);if(other)closeMenu(other,true);
      record.details._latched=reason!=='hover';record.details.classList.remove('is-closing');
      record.details.classList.toggle('no-slide',Boolean(other));record.details.open=true;
      record.panel.inert=false;record.summary.setAttribute('aria-expanded','true');scrollStart=scrollY;syncFlag();
    }
    for(const record of records){
      record.summary.addEventListener('click',event=>{
        event.preventDefault();cancelHover();
        if(!desktop.matches){showCategory(record);return;}
        if(isOpen(record.details)&&record.details._latched)closeMenu(record.details);
        else openMenu(record,'click');
      });
      record.details.addEventListener('pointerenter',event=>{
        if(!desktop.matches||event.pointerType!=='mouse')return;
        cancelHover();if(isOpen(record.details))return;
        hoverTimer=setTimeout(()=>openMenu(record,'hover'),90);
      });
      record.details.addEventListener('pointerleave',event=>{
        if(!desktop.matches||event.pointerType!=='mouse')return;
        clearTimeout(hoverTimer);
        leaveTimer=setTimeout(()=>{if(!record.details._latched&&!record.details.contains(document.activeElement))closeMenu(record.details);},250);
      });
      record.summary.addEventListener('keydown',event=>{
        if(!desktop.matches||!['ArrowDown','ArrowUp'].includes(event.key))return;
        event.preventDefault();openMenu(record,'keyboard');const items=[...record.panel.querySelectorAll('.mega-category')];
        (event.key==='ArrowUp'?items.at(-1):items[0])?.focus();
      });
      record.panel.addEventListener('pointerenter',cancelHover);
    }
    links.querySelectorAll(':scope>a').forEach(a=>a.addEventListener('pointerenter',()=>{if(desktop.matches)closeAll();}));
    const backdrop=make('div','nav-backdrop');backdrop.setAttribute('aria-hidden','true');nav.append(backdrop);

    // A separate accessible mobile surface leaves the desktop/no-JS links intact.
    const toggle=make('button','nav-toggle');toggle.type='button';
    toggle.setAttribute('aria-controls','galaxy-mobile-menu');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Open navigation');
    const toggleLabel=make('span','','Menu'),bars=make('span','nav-bars');bars.setAttribute('aria-hidden','true');toggle.append(toggleLabel,bars);links.before(toggle);
    const mobile=make('div','gx-mobile-menu');mobile.id='galaxy-mobile-menu';mobile.hidden=true;
    mobile.setAttribute('role','dialog');mobile.setAttribute('aria-modal','true');mobile.setAttribute('aria-label','Galaxy Interiors navigation');mobile.setAttribute('data-lenis-prevent','');
    const toolbar=make('div','gx-mobile-toolbar'),back=make('button','gx-mobile-back','← Back'),title=make('p','gx-mobile-title','Explore Galaxy'),dismiss=make('button','gx-mobile-dismiss','×');
    back.type=dismiss.type='button';dismiss.setAttribute('aria-label','Close navigation');back.hidden=true;toolbar.append(back,title,dismiss);
    const menuRoot=make('nav','gx-mobile-root');menuRoot.setAttribute('aria-label','Main navigation');
    for(const child of links.children){
      if(child.matches('a')){
        const a=createLink(child.textContent,child.getAttribute('href'));if(pathOf(child.href)==='/contact/')a.classList.add('gx-mobile-contact');menuRoot.append(a);
      }else{
        const record=records.find(r=>child.contains(r.details));if(!record)continue;
        const button=make('button','gx-mobile-category');button.type='button';button.append(make('span','',record.label),make('span','gx-mobile-arrow','↗'));
        if(record.url===currentSection)button.setAttribute('aria-current','location');
        button.addEventListener('click',()=>showCategory(record));menuRoot.append(button);
      }
    }
    const note=make('div','gx-mobile-note');note.append(make('p','','Luxury lives here.'),make('span','','Residential · Commercial · Renovation'));menuRoot.append(note);
    const category=make('div','gx-mobile-category-view');category.hidden=true;
    const columns=make('div','gx-mobile-columns'),rail=make('div','gx-mobile-rail'),content=make('div','gx-mobile-results');
    rail.setAttribute('role','tablist');rail.setAttribute('aria-label','Choose a service group');rail.setAttribute('aria-orientation','vertical');
    content.id='galaxy-mobile-results';content.setAttribute('role','tabpanel');content.tabIndex=0;
    columns.append(rail,content);const all=createLink('','/');all.className='gx-mobile-view-all';category.append(columns,all);
    mobile.append(toolbar,menuRoot,category);nav.append(mobile);
    let selected=null,mobileOpen=false,mobileCloseTimer=0,restoreInert=[],resumeScroll=false;
    const brand=nav.querySelector('.galaxy-brand'),brandTab=brand?.getAttribute('tabindex');
    function selectColumn(index,focus=false){
      const column=selected.columns[index],buttons=[...rail.children];
      buttons.forEach((b,i)=>{b.setAttribute('aria-selected',String(i===index));b.tabIndex=i===index?0:-1;});
      content.setAttribute('aria-labelledby',buttons[index].id);content.replaceChildren(make('p','gx-mobile-result-heading',column.title));
      const list=make('ul','gx-mobile-link-list');
      for(const item of column.items){
        const li=make('li'),a=createLink(item.label,item.href);a.append(make('span','gx-mobile-link-arrow','↗'));
        if(item.description)a.title=item.description;li.append(a);list.append(li);
      }
      content.append(list);content.scrollTop=0;if(focus)buttons[index].focus();
    }
    function showCategory(record){
      if(!mobileOpen)openMobile();selected=record;
      menuRoot.hidden=true;category.hidden=false;back.hidden=false;title.textContent=record.label;
      all.href=record.url;all.textContent=record.info.all+' ↗';rail.replaceChildren();
      rail.setAttribute('aria-label','Choose a '+record.label.toLowerCase()+' group');
      record.columns.forEach((column,index)=>{
        const b=make('button','gx-mobile-tab');b.type='button';b.id='galaxy-mobile-tab-'+index;b.setAttribute('role','tab');b.setAttribute('aria-controls',content.id);
        b.append(make('span','',column.title),make('small','',String(column.items.length).padStart(2,'0')));
        b.addEventListener('click',()=>selectColumn(index));
        b.addEventListener('keydown',event=>{
          let next=index;
          if(event.key==='ArrowDown')next=(index+1)%record.columns.length;
          else if(event.key==='ArrowUp')next=(index+record.columns.length-1)%record.columns.length;
          else if(event.key==='Home')next=0;else if(event.key==='End')next=record.columns.length-1;
          else return;event.preventDefault();selectColumn(next,true);
        });rail.append(b);
      });
      const current=record.columns.findIndex(c=>c.items.some(a=>pathOf(a.href)===currentPath));selectColumn(Math.max(0,current));back.focus();
    }
    function showRoot(){selected=null;category.hidden=true;menuRoot.hidden=false;back.hidden=true;title.textContent='Explore Galaxy';menuRoot.querySelector('a,button')?.focus();}
    function openMobile(){
      clearTimeout(mobileCloseTimer);closeAll(true);mobileOpen=true;mobile.hidden=false;mobile.inert=false;mobile.classList.remove('is-closing');
      root.classList.add('menu-open');toggle.setAttribute('aria-expanded','true');toggle.setAttribute('aria-label','Close navigation');toggleLabel.textContent='Close';toggle.tabIndex=-1;
      if(brand)brand.tabIndex=-1;
      restoreInert=[...document.querySelectorAll('main,body>footer')].filter(el=>!el.contains(nav)).map(el=>[el,el.inert]);restoreInert.forEach(([el])=>el.inert=true);
      resumeScroll=Boolean(window.__gxLenis&&!window.__gxLenis.isStopped);if(resumeScroll)window.__gxLenis.stop();
      selected=null;category.hidden=true;menuRoot.hidden=false;back.hidden=true;title.textContent='Explore Galaxy';dismiss.focus();
    }
    function closeMobile(instant=false,focus=true){
      if(!mobileOpen&&mobile.hidden)return;mobileOpen=false;clearTimeout(mobileCloseTimer);root.classList.remove('menu-open');mobile.inert=true;
      toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Open navigation');toggleLabel.textContent='Menu';toggle.tabIndex=0;
      if(brand){if(brandTab===null)brand.removeAttribute('tabindex');else brand.setAttribute('tabindex',brandTab);}
      restoreInert.forEach(([el,value])=>el.inert=value);restoreInert=[];
      if(resumeScroll)window.__gxLenis?.start();resumeScroll=false;
      const finish=()=>{mobile.hidden=true;mobile.classList.remove('is-closing');};
      if(instant||matchMedia('(prefers-reduced-motion: reduce)').matches)finish();else{mobile.classList.add('is-closing');mobileCloseTimer=setTimeout(finish,220);}
      if(focus)toggle.focus();
    }
    toggle.addEventListener('click',()=>mobileOpen?closeMobile():openMobile());dismiss.addEventListener('click',()=>closeMobile());back.addEventListener('click',showRoot);
    backdrop.addEventListener('click',()=>{closeAll();closeMobile();});
    mobile.addEventListener('click',event=>{if(event.target.closest('a'))closeMobile(true,false);});
    active={
      nav,
      click(event){if(!nav.contains(event.target))closeAll();else if(event.target.closest('.nav-panel a'))closeAll(true);},
      focusin(event){if(!desktop.matches)return;records.forEach(r=>{if(r.details.open&&!r.details.contains(event.target))closeMenu(r.details);});},
      scroll(){if(desktop.matches&&groups.some(isOpen)&&Math.abs(scrollY-scrollStart)>80)closeAll();},
      reset(){closeAll(true);closeMobile(true,false);},
      escape(){
        if(mobileOpen){if(selected)showRoot();else closeMobile();return;}
        const record=records.find(r=>isOpen(r.details));if(record){closeAll();record.summary.focus();}
      },
      keydown(event){
        if(event.key!=='Tab'||!mobileOpen)return;
        const focusable=[...mobile.querySelectorAll('a[href],button,[tabindex="0"]')].filter(el=>!el.hidden&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
        const first=focusable[0],last=focusable.at(-1);
        if(event.shiftKey&&(document.activeElement===first||!mobile.contains(document.activeElement))){event.preventDefault();last?.focus();}
        else if(!event.shiftKey&&(document.activeElement===last||!mobile.contains(document.activeElement))){event.preventDefault();first?.focus();}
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
  document.addEventListener("keydown", event => { if (event.key === "Escape") active?.escape(); else active?.keydown(event); });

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
  // React marks the header long before it is through with the page. On a slow
  // phone line it then draws the whole page once more, 10 to 20 seconds later,
  // and everything added before that is gone. So ask React's root: once it is
  // no longer waiting ("dehydrated"), the page stays as it is.
  const reactIsDone = () => {
    const header = document.querySelector(".galaxy-nav");
    const key = header && Object.keys(header).find(name => name.startsWith("__reactFiber"));
    let fiber = key && header[key];
    while (fiber?.return) fiber = fiber.return;
    const current = fiber?.stateNode?.current;
    return Boolean(current?.child && current.memoizedState?.isDehydrated === false);
  };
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
        // While nothing of them shows, the stars stand still: twinkling out of sight costs time in every frame.
        if (shown !== host.gxShown) { host.gxShown = shown; host.style.setProperty("--gx-o", shown.toFixed(3)); stars.style.display = shown ? "" : "none"; }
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
    // 3D villa tour in the hero, walked on scroll (hero-house.js). The page loader
    // starts it early; from here on it may change the hero.
    window.gxHero = root.dataset.gxHero = "1";
    dispatchEvent(new Event("gx:hero"));
    if (!document.querySelector('script[src^="/assets/hero-house.js"]')) {
      const villa = document.createElement("script");
      villa.type = "module";
      villa.src = "/assets/hero-house.js?v=35";
      document.body.append(villa);
    }
    // 360° walkthrough before the footer (pano.js).
    for (const file of ["/assets/pano.js?v=clean-controls-1", "/assets/ap-steps.js"]) {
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
    new MutationObserver(upgrade).observe(document.body, {childList: true});
    new MutationObserver(() => {
      if (active?.nav.isConnected && !root.classList.contains("nav-js")) root.classList.add("nav-js");
    }).observe(root, {attributes: true, attributeFilter: ["class"]});
  };
  const usesReact = Boolean(document.querySelector('script[src*="/_next/"]'));
  if (!usesReact) { watch(); return; }
  const started = performance.now();
  const idle = window.requestIdleCallback || (callback => setTimeout(callback, 200));
  // The header: its menu is needed early, and upgrade() repeats if React replaces it.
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
  // The sections: only once React is done with the page.
  let complete = 0;
  (function waitForReact() {
    if (!complete && document.readyState === "complete") complete = performance.now();
    // Eight seconds after everything has loaded, React is not coming any more.
    if (reactIsDone() || (complete && performance.now() - complete > 8000)) {
      idle(() => { upgrade(); decorateHome(); refineHome(); }, {timeout: 1200});
    } else {
      setTimeout(waitForReact, 80);
    }
  })();
})();
