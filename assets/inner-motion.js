/* Additive inner-page choreography. Existing motion, navigation and viewers retain ownership. */
(() => {
  function init() {
    const main = document.querySelector('main.ed');
    if (!main || main.dataset.innerMotion) return;
    main.dataset.innerMotion = 'ready';
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const compact = matchMedia('(max-width: 780px), (pointer: coarse)');
    const path = location.pathname;
    const mood = path.startsWith('/process') ? 'sequence' : path.startsWith('/planning') ? 'notebook' : path.startsWith('/projects') ? 'portfolio' : path.startsWith('/about') ? 'studio' : path.startsWith('/contact') ? 'quiet' : main.matches('.art-gallery-sanctuary, .art-gallery-arch') ? 'sanctuary' : main.matches('.art-gallery-commerce') ? 'commerce' : 'atelier';
    main.dataset.motionMood = mood;
    const running = new Map();
    const revealed = new WeakSet();
    const targets = main.querySelectorAll('.dg-view, .gx-document, .gx-plan-diagram, .service-panorama-viewer, .art-guide-image');
    const finish = el => { running.get(el)?.finish(); running.delete(el); };
    const reveal = el => {
      if (revealed.has(el) || el.closest('[hidden]')) return;
      revealed.add(el);
      if (reduce.matches || !el.animate) return;
      const phone = compact.matches;
      // No hidden CSS state: interruption, disabled JS and unsupported APIs remain readable.
      const frames = phone ? [{opacity:.65, translate:'0 12px'}, {opacity:1, translate:'0 0'}] :
        mood === 'sanctuary' ? [{clipPath:'inset(9% 7% 9% 7% round 28px)'}, {clipPath:'inset(0% 0% 0% 0% round 0px)'}] :
        mood === 'notebook' || el.matches('.gx-document, .art-guide-image') ? [{opacity:.55, translate:'0 24px'}, {opacity:1, translate:'0 0'}] :
        mood === 'commerce' ? [{clipPath:'inset(0% 18% 0% 0%)'}, {clipPath:'inset(0% 0% 0% 0%)'}] :
        mood === 'portfolio' ? [{clipPath:'inset(7% 0% 7% 0%)'}, {clipPath:'inset(0% 0% 0% 0%)'}] :
        [{clipPath:'inset(0% 0% 14% 0%)'}, {clipPath:'inset(0% 0% 0% 0%)'}];
      const animation = el.animate(frames, {duration:phone ? 560 : mood === 'sanctuary' ? 1200 : 950, easing:'cubic-bezier(.22,1,.36,1)'});
      running.set(el, animation);
      animation.finished.then(() => running.delete(el)).catch(() => running.delete(el));
    };
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting || entry.target.closest('[hidden]')) return;
        // Reveal enters at the viewport edge; don't hold content waiting for a tall threshold.
        reveal(entry.target);
        observer.unobserve(entry.target);
      });
    }, {threshold:0, rootMargin:'0px 0px -4% 0px'});
    targets.forEach(el => observer.observe(el));

    const chapters = [...main.querySelectorAll('.dg-heading, .gx-upgrade-head, .category-chapters > article, .gx-stage-list > article, .expansion-room-scope, .closing')];
    chapters.forEach(el => el.classList.add('im-chapter'));
    const active = new Set();
    const followingGalleries = new Set();
    const followDesktop = matchMedia('(min-width: 1000px) and (min-height: 651px) and (pointer: fine)');
    let frame = 0;
    const update = () => {
      frame = 0;
      if (reduce.matches) return;
      active.forEach(el => {
        const box = el.getBoundingClientRect();
        const value = Math.max(0, Math.min(1, (innerHeight * .9 - box.top) / Math.min(innerHeight * .6, box.height + 100)));
        el.style.setProperty('--im-progress', value.toFixed(3));
      });
      followingGalleries.forEach(gallery => {
        const heading=gallery.querySelector('.dg-heading'), grid=gallery.querySelector('.dg-grid');
        if(!heading||!grid)return;
        if(!followDesktop.matches){heading.style.setProperty('--gallery-follow','0px');return;}
        const box=gallery.getBoundingClientRect();
        const padding=parseFloat(getComputedStyle(gallery).paddingTop)||0;
        const naturalTop=box.top+padding;
        const navHeight=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--navigation-height'))||90;
        const available=Math.max(0,grid.offsetHeight-heading.offsetHeight);
        const progress=Math.max(0,Math.min(1,(navHeight-naturalTop)/Math.max(1,grid.offsetHeight-innerHeight)));
        // A gently changing reading position follows the demos, then exits with the gallery.
        const readingTop=navHeight+36+Math.sin(progress*Math.PI)*Math.min(80,innerHeight*.09);
        heading.style.setProperty('--gallery-follow',Math.min(available,Math.max(0,readingTop-naturalTop)).toFixed(2)+'px');
      });
    };
    const schedule = () => { if (!frame && !reduce.matches) frame = requestAnimationFrame(update); };
    addEventListener('scroll', schedule, {passive:true});
    addEventListener('resize', schedule, {passive:true});
    // Register after callbacks and scheduling are ready.
    const visibleChapters = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) active.add(entry.target); else active.delete(entry.target); });
      schedule();
    }, {rootMargin:'15% 0px 15% 0px'});
    chapters.forEach(el => visibleChapters.observe(el));
    const galleryObserver=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{if(entry.isIntersecting)followingGalleries.add(entry.target);else followingGalleries.delete(entry.target);});schedule();
    },{rootMargin:'25% 0px'});
    main.querySelectorAll('.art-gallery-sequence .dg-gallery').forEach(el=>galleryObserver.observe(el));
    main.addEventListener('focusin', event => {
      const target = event.target.closest('.dg-view, .gx-document, .service-panorama-viewer');
      if (target) { reveal(target); finish(target); }
    });
    // Hidden demo panels must animate when selected, not while hidden at startup.
    main.querySelectorAll('.dg-card').forEach(card => new MutationObserver(() => {
      if (!card.hidden) card.querySelectorAll('.dg-view').forEach(reveal);
    }).observe(card, {attributes:true, attributeFilter:['hidden']}));
    reduce.addEventListener('change', () => {
      running.forEach(animation => animation.cancel()); running.clear();
      if (reduce.matches) { if (frame) cancelAnimationFrame(frame); frame = 0; }
      else schedule();
    });
    addEventListener('pageshow', event => { if (event.persisted) { running.forEach(animation => animation.finish()); running.clear(); } schedule(); });
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true}); else init();
})();
