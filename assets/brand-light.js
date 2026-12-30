/* Two-layer gold spotlight: text-clipped fill + a softer footer-wide glow. */
(() => {
  const home = Boolean(document.querySelector('script[src*="/_next/"]'));
  function mount() {
    const footer = document.querySelector('.studio-footer, main > footer#contact');
    // On the home page React may still replace the footer until navigation.js has added its sections.
    if (!footer || (home && !document.documentElement.dataset.gxHero)) return false;
    if (footer.querySelector('.gx-brand-light')) return true;
    const band = document.createElement('div');
    band.className = 'gx-brand-light';
    band.id = 'footer-wordmark';
    const mark = document.createElement('div');
    mark.className = 'gx-footer-mark gx-brand-light-surface';
    mark.setAttribute('aria-hidden', 'true');
    ['Design', 'Craft', 'Transform'].forEach((word, i) => {
      if (i) { const dot = document.createElement('span'); dot.className = 'gx-phrase-dot'; dot.textContent = ' · '; mark.append(dot); }
      const span = document.createElement('span'); span.className = 'gx-phrase-word'; span.textContent = word; mark.append(span);
    });
    band.append(mark);
    (footer.querySelector('.footer-frame') || footer).prepend(band);
    footer.classList.add('gx-footer-light');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    if (!reduced.matches && 'IntersectionObserver' in window) {
      band.classList.add('has-reveal');
      const reveal = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) { band.classList.add('is-revealed'); reveal.disconnect(); }
      }, {threshold:.1});
      reveal.observe(band);
      reduced.addEventListener('change', () => { if (reduced.matches) { band.classList.add('is-revealed'); reveal.disconnect(); } });
    } else band.classList.add('is-revealed');
    const mouse = matchMedia('(hover: hover) and (pointer: fine)');
    let frame = 0, point = null;
    const paint = () => {
      frame = 0;
      if (!point || !mouse.matches) return;
      const f = footer.getBoundingClientRect(), m = mark.getBoundingClientRect();
      footer.style.setProperty('--fx', (point.x - f.left) + 'px');
      footer.style.setProperty('--fy', (point.y - f.top) + 'px');
      mark.style.setProperty('--mx', (point.x - m.left) + 'px');
      mark.style.setProperty('--my', (point.y - m.top) + 'px');
    };
    const move = event => {
      if (!mouse.matches || event.pointerType !== 'mouse') return;
      point = {x:event.clientX, y:event.clientY};
      if (!footer.classList.contains('is-lit')) { paint(); footer.classList.add('is-lit'); }
      else if (!frame) frame = requestAnimationFrame(paint);
    };
    const dim = () => { footer.classList.remove('is-lit'); point = null; if (frame) cancelAnimationFrame(frame); frame = 0; };
    footer.addEventListener('pointerenter', move, {passive:true});
    footer.addEventListener('pointermove', move, {passive:true});
    footer.addEventListener('pointerleave', dim);
    footer.addEventListener('pointercancel', dim);
    const remap = () => { if (point && !frame) frame = requestAnimationFrame(paint); };
    addEventListener('scroll', remap, {passive:true});
    addEventListener('resize', remap, {passive:true});
    mouse.addEventListener('change', dim);
    addEventListener('blur', dim);
    document.fonts?.ready.then(() => { remap(); dispatchEvent(new Event('resize')); });
    requestAnimationFrame(() => dispatchEvent(new Event('resize')));
    return true;
  }
  if (mount()) return;
  const observer = new MutationObserver(() => { if (mount()) observer.disconnect(); });
  observer.observe(document.body, {childList:true, subtree:true, attributes:true, attributeFilter:['data-enhanced']});
})();
