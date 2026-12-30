/* Reusable scroll-to-video section: no wheel capture, autoplay or trailing easing. */
(() => {
  document.querySelectorAll('[data-scroll-film]').forEach(section => {
    const video = section.querySelector('video');
    const stage = section.querySelector('.sf-stage');
    const steps = [...section.querySelectorAll('.sf-steps li')];
    const bar = section.querySelector('.sf-line span');
    const count = section.querySelector('.sf-percent');
    const instruction = section.querySelector('.sf-instruction');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let manual = motion.matches, visible = false, loaded = false, failed = false;
    let frame = 0, target = 0, pending = false, start = 0, distance = 1;
    const clamp = n => Math.max(0, Math.min(1, n));
    function load() {
      if (loaded) return;
      loaded = true;
      // The same picture as the image behind the film: phones got a lighter copy there.
      const still = section.querySelector('.sf-picture img');
      if (still) video.poster = still.currentSrc || still.src;
      // Prefer the attached original 1080p WebM, with no resize or re-encoding.
      video.src = video.canPlayType('video/webm') ? section.dataset.webm : section.dataset.mp4;
      video.load();
    }
    function seek() {
      if (manual || failed || video.readyState < 1 || !Number.isFinite(video.duration)) return;
      if (video.seeking) { pending = true; return; }
      if (Math.abs(video.currentTime - target) > 1 / 48) {
        pending = false;
        video.currentTime = target;
      }
    }
    function paint() {
      frame = 0;
      if (manual || failed) return;
      const progress = clamp((scrollY - start) / (distance * .94));
      const last = Math.max(0, (video.duration || 10) - 1 / 24);
      target = Math.min(last, Math.round(progress * last * 24) / 24);
      bar.style.transform = `scaleX(${progress})`;
      count.textContent = `${Math.round(progress * 100)}%`;
      const current = progress < .12 ? 0 : progress < .38 ? 1 : progress < .7 ? 2 : 3;
      steps.forEach((step, index) => index === current ? step.setAttribute('aria-current','step') : step.removeAttribute('aria-current'));
      section.dataset.progress = progress.toFixed(4);
      seek();
    }
    function schedule() { if (!frame && visible) frame = requestAnimationFrame(paint); }
    function measure() {
      const top = parseFloat(getComputedStyle(stage).top) || 0;
      start = section.getBoundingClientRect().top + scrollY - top;
      distance = Math.max(1, section.offsetHeight - stage.offsetHeight);
      schedule();
    }
    function mode() {
      manual = motion.matches;
      section.toggleAttribute('data-manual', manual);
      video.controls = manual;
      video.pause();
      instruction.textContent = manual ? 'Use the video controls to explore the room transformation.' : 'Scroll to bring the room to life. Scroll up to revisit each stage.';
      measure();
    }
    video.addEventListener('loadedmetadata', measure);
    video.addEventListener('loadeddata', () => { section.dataset.ready = ''; schedule(); });
    video.addEventListener('seeked', () => {
      section.dataset.ready = '';
      if (pending || Math.abs(video.currentTime-target) > 1/24) seek();
    });
    video.addEventListener('error', () => {
      if (video.src.endsWith('.webm')) { video.src = section.dataset.mp4; video.load(); return; }
      failed = true;
      section.dataset.error = '';
      instruction.innerHTML = `The film could not load. <a href="${section.dataset.webm}">Open the transformation film</a>`;
    });
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) { load(); measure(); }
    }, {rootMargin:'600px 0px'}).observe(section);
    addEventListener('scroll', schedule, {passive:true});
    addEventListener('resize', measure, {passive:true});
    addEventListener('pageshow', measure);
    new ResizeObserver(measure).observe(stage);
    motion.addEventListener('change', mode);
    mode();
  });
})();
