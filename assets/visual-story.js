/* Scroll-directed visual chapters. No wheel/touch interception or animation loop at rest. */
(() => {
  function init() {
    const source = document.getElementById('gx-visual-story-data');
    const main = document.querySelector('main.ed');
    if (!source || !main || main.querySelector('.vs-story')) return;
    let data;
    try { data = JSON.parse(source.textContent); } catch { return; }
    // Leave the original page content intact if a future story has no complete visual set.
    if (!data.frames?.length || data.frames.some(item => !item.image)) return;
    const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text) el.textContent = text; return el; };
    const story = make('section', 'vs-story');
    story.id = 'visual-story'; story.dataset.kind = data.kind;
    const route = location.pathname;
    story.dataset.composition = data.kind === 'process' ? 'sequence' : data.kind === 'planning' ? 'notebook' : data.kind === 'about' ? 'studio' : /bedroom|pooja|private-suite/.test(route) ? 'retreat' : /office-interiors|retail|restaurant/.test(route) ? 'commerce' : 'cinema';
    story.setAttribute('aria-labelledby', 'vs-title');
    const intro = make('div', 'vs-intro');
    intro.append(make('p', 'vs-eyebrow', 'A closer look / ' + (data.kind === 'contact' ? 'Your project' : 'The visual story')));
    const title = make('h2', '', data.title); title.id = 'vs-title';
    intro.append(title);
    const track = make('div', 'vs-track');
    const stage = make('div', 'vs-stage');
    const scenes = data.frames.map((item, index) => {
      const scene = make('article', 'vs-scene'); scene.id = 'vs-scene-' + index;
      if (item.image) {
        const img = make('img', 'vs-image'); if (item.srcset) { img.sizes = item.sizes; img.srcset = item.srcset; } img.src = item.image; img.alt = item.alt;
        img.loading = 'lazy'; img.decoding = 'async'; img.width = item.width || 1600; img.height = item.height || 1000;
        if(item.position)img.style.objectPosition=item.position;
        scene.append(img);
      }
      const copy = make('div', 'vs-copy');
      copy.append(make('span', 'vs-chapter', 'Chapter ' + String(index + 1).padStart(2,'0')));
      copy.append(make('h3', '', item.title), make('p', '', item.copy));
      scene.append(copy); stage.append(scene); return scene;
    });
    const nav = make('nav', 'vs-nav'); nav.setAttribute('aria-label', 'Visual story chapters');
    const buttons = data.frames.map((item, i) => {
      const button = make('button', 'vs-stop'); button.type = 'button';
      button.setAttribute('aria-controls', scenes[i].id);
      button.append(make('span', 'vs-stop-index', String(i+1).padStart(2,'0')),make('span', 'vs-stop-label',item.title));
      nav.append(button); return button;
    });
    const hint = make('span', 'vs-scroll-hint', 'Scroll to discover ↓'); hint.setAttribute('aria-hidden','true');
    stage.append(nav,hint); track.append(stage); story.append(intro,track);
    const anchor = main.querySelector(':scope > .manifest, :scope > .art-focus') || main.firstElementChild;
    anchor.after(story);
    const next = story.nextElementSibling;
    if (next && next.tagName !== 'SCRIPT') {
      if (!next.id) next.id = 'after-visual-story';
      const skip = make('a','vs-skip','Continue to the details ↗'); skip.href = '#' + next.id; intro.append(skip);
    }

    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const mobile = matchMedia('(max-width: 780px), (max-height: 650px), (pointer: coarse)');
    let pinned = false, near = false, frame = 0, current = -1;
    const update = () => {
      frame = 0;
      if (!pinned || !near) return;
      const box = track.getBoundingClientRect();
      const top = parseFloat(getComputedStyle(stage).top) || 0;
      const span = track.offsetHeight - stage.offsetHeight;
      const p = Math.max(0, Math.min(1, (top - box.top) / Math.max(1, span)));
      const position = p * (scenes.length - 1);
      const selected = Math.round(position);
      scenes.forEach((scene,i) => {
        const distance = position - i;
        const opacity = Math.max(0, 1-Math.abs(distance));
        scene.style.setProperty('--vs-opacity', opacity.toFixed(4));
        scene.style.setProperty('--vs-scale', (1.025 + .035 * Math.min(1,Math.abs(distance))).toFixed(4));
        scene.style.setProperty('--vs-pan', (distance * -1.5).toFixed(3)+'%');
      });
      story.style.setProperty('--vs-progress', p.toFixed(4));
      if (selected !== current) {
        current = selected;
        scenes.forEach((scene,i) => { scene.classList.toggle('vs-current',i===selected); scene.setAttribute('aria-hidden',String(i!==selected)); });
        buttons.forEach((button,i) => button.setAttribute('aria-pressed',String(i===selected)));
      }
    };
    const schedule = () => { if (!frame && pinned && near) frame=requestAnimationFrame(update); };
    const observer = new IntersectionObserver(entries => { near=entries[0].isIntersecting; schedule(); }, {rootMargin:'100% 0px'});
    const sceneObserver = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting && !pinned) { entry.target.classList.add('vs-seen'); sceneObserver.unobserve(entry.target); }
    }), {threshold:.06});
    const configure = () => {
      pinned = !reduce.matches && !mobile.matches;
      story.classList.toggle('vs-pinned', pinned);
      scenes.forEach(scene => { scene.removeAttribute('aria-hidden'); scene.classList.remove('vs-current'); });
      current=-1;
      if (!pinned) {
        if (frame) cancelAnimationFrame(frame); frame=0;
        buttons.forEach(button => button.removeAttribute('aria-pressed'));
        scenes.forEach(scene => sceneObserver.observe(scene));
      } else schedule();
    };
    observer.observe(track);
    buttons.forEach((button,i) => button.addEventListener('click', () => {
      if (!pinned) { scenes[i].scrollIntoView({block:'start',behavior:reduce.matches?'instant':'smooth'}); return; }
      const top=parseFloat(getComputedStyle(stage).top)||0;
      const y=scrollY+track.getBoundingClientRect().top-top+(track.offsetHeight-stage.offsetHeight)*i/(scenes.length-1);
      scrollTo({top:y,behavior:'smooth'});
    }));
    addEventListener('scroll',schedule,{passive:true});
    addEventListener('resize',schedule,{passive:true});
    addEventListener('pageshow',schedule);
    reduce.addEventListener('change',configure); mobile.addEventListener('change',configure);
    configure();
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
})();
