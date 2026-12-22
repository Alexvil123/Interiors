/* A paused video, addressed by scroll position. No autoplay, inertia or loop. */
(() => {
  const hero = document.querySelector('main > section:first-child');
  if (!hero || hero.querySelector('.hv-stage')) return;
  const root = document.documentElement;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const stage = document.createElement('div');
  stage.className = 'hv-stage';
  stage.setAttribute('role', 'region');
  stage.setAttribute('aria-labelledby', 'hv-title');
  stage.innerHTML = `
    <div class="hv-media">
      <img src="/assets/hero-video/poster.webp" alt="A sunlit room before its interior transformation" width="1280" height="720" fetchpriority="high">
      <video muted playsinline preload="auto" poster="/assets/hero-video/poster.webp" aria-label="An empty room transforms into a finished living room with stone, walnut, furniture and warm lighting"></video>
    </div>
    <div class="hv-shade" aria-hidden="true"></div>
    <div class="hv-copy">
      <p class="hv-kicker">Galaxy Interiors · Designed around you</p>
      <h1 id="hv-title">From a space.<br>To <em>your space.</em></h1>
      <p>Thoughtfully designed.<br>Beautifully brought to life.</p>
    </div>
    <div class="hv-foot" aria-hidden="true">
      <div class="hv-progress">
        <p class="hv-progress-label"><span class="hv-chapter">01 / The possibility</span><span class="hv-percent">0%</span></p>
        <div class="hv-track"><span></span></div>
      </div>
      <p class="hv-cue">Scroll to transform <b>↓</b></p>
    </div>
    <p class="hv-status" role="status" hidden>Preparing your room…</p>
    <p class="hv-native-note" hidden>Use the video controls to explore the transformation.</p>`;
  hero.querySelectorAll(':scope > .hero-content, :scope > .hero-image-wrap').forEach(el => el.setAttribute('aria-hidden', 'true'));
  hero.append(stage);
  root.classList.add('gx-video-hero', 'gx-no-3d');
  const video = stage.querySelector('video');
  const poster = stage.querySelector('img');
  const bar = stage.querySelector('.hv-track span');
  const percent = stage.querySelector('.hv-percent');
  const chapter = stage.querySelector('.hv-chapter');
  const cue = stage.querySelector('.hv-cue');
  const status = stage.querySelector('.hv-status');
  const note = stage.querySelector('.hv-native-note');
  let manual = motion.matches, failed = false, raf = 0, target = 0, queued = false;
  let start = 0, distance = 1, progress = 0;
  const fps = 24;
  const chapters = ['01 / The possibility', '02 / Form & finishes', '03 / Furniture & detail', '04 / Beautifully complete'];
  const clamp = n => Math.max(0, Math.min(1, n));

  function measure() {
    const rect = hero.getBoundingClientRect();
    start = rect.top + scrollY;
    distance = Math.max(1, hero.offsetHeight - stage.offsetHeight);
    schedule();
  }
  function seek() {
    if (manual || failed || !Number.isFinite(video.duration) || video.readyState < 1) return;
    // Coalesce seeks while the decoder works; always finish on the latest scroll position.
    if (video.seeking) { queued = true; return; }
    if (Math.abs(video.currentTime - target) >= 1 / (fps * 2)) {
      queued = false;
      video.currentTime = target;
    }
  }
  function paint() {
    raf = 0;
    if (manual || failed) return;
    // Finish at 94% of the track, leaving the final room visible before unpinning.
    progress = clamp((scrollY - start) / (distance * .94));
    const lastFrame = Math.max(0, (video.duration || 10.025) - 1 / fps);
    target = Math.round(progress * lastFrame * fps) / fps;
    target = Math.min(lastFrame, target);
    bar.style.transform = `scaleX(${progress})`;
    percent.textContent = `${Math.round(progress * 100)}%`;
    chapter.textContent = chapters[progress < .12 ? 0 : progress < .37 ? 1 : progress < .7 ? 2 : 3];
    cue.innerHTML = progress >= 1 ? 'Discover more <b>↓</b>' : 'Scroll to transform <b>↓</b>';
    stage.dataset.progress = progress.toFixed(4);
    seek();
  }
  function schedule() { if (!raf) raf = requestAnimationFrame(paint); }
  function mode() {
    manual = motion.matches;
    root.classList.toggle('hv-manual', manual || failed);
    video.controls = manual;
    note.hidden = !manual;
    video.pause();
    if (!manual) { measure(); seek(); }
    dispatchEvent(new Event('resize'));
  }
  video.addEventListener('loadedmetadata', () => { measure(); seek(); });
  video.addEventListener('loadeddata', () => {
    stage.dataset.ready = '';
    status.hidden = true;
    schedule();
  });
  video.addEventListener('seeked', () => {
    stage.dataset.ready = '';
    status.hidden = true;
    // No follow-on easing: the decoder seeks only to the current scroll target.
    if (queued || Math.abs(video.currentTime - target) >= 1 / fps) seek();
  });
  video.addEventListener('error', () => {
    failed = true;
    root.classList.add('hv-manual', 'hv-error');
    poster.src = '/assets/hero-video/finished.webp';
    poster.alt = 'The finished living room with ivory seating, stone and walnut';
    status.hidden = true;
    note.hidden = false;
    note.innerHTML = 'The video could not load. <a href="/assets/hero-video/room-original.mp4">Open the room transformation</a>';
    dispatchEvent(new Event('resize'));
  });
  // The poster remains visible even on a slow or unavailable connection.
  setTimeout(() => { if (!failed && video.readyState < 2 && !manual) status.hidden = false; }, 1500);
  // Original compressed video packets on every screen, without a second encode.
  video.src = '/assets/hero-video/room-original.mp4';
  video.load();
  addEventListener('scroll', schedule, {passive: true});
  addEventListener('resize', measure, {passive: true});
  addEventListener('pageshow', measure);
  motion.addEventListener('change', mode);
  new ResizeObserver(measure).observe(hero);
  mode();
  measure();
})();
