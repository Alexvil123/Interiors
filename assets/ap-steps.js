/* "Inside the apartment" slider: one wheel gesture moves one slide.
   The pinned slider runs over 380% of the screen height (see the
   ScrollTrigger in the home page chunk). A fast flick used to carry the
   smooth scroller past a slide, or out of the section. Here each wheel
   gesture inside the section glides to the next or previous slide and
   waits for the gesture to end before the next step. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // Rest points, in % of the screen height from the top of the pin:
  // intro, then slides 1-3 (the slide index is (i - 130) / 70).
  const STOPS = [125, 200, 270, 340];
  const GAP = 180;      // ms of no wheel input that ends a gesture
  const MAX_HOLD = 1300; // ms a long trackpad glide may be held
  let busy = false, heldSince = 0, lastWheel = 0;

  const stops = () => {
    const stage = document.querySelector("#residence-02 .ap-stage");
    const spacer = stage?.parentElement;
    if (!spacer || !spacer.classList.contains("pin-spacer")) return null;
    const top = spacer.getBoundingClientRect().top + scrollY;
    return STOPS.map(i => Math.round(top + i / 100 * innerHeight));
  };

  const install = lenis => {
    lenis.options.virtualScroll = ({deltaY, event}) => {
      if (!event.type.includes("wheel") || event.ctrlKey || !deltaY) return true;
      const now = performance.now();
      const gap = now - lastWheel;
      lastWheel = now;
      const s = stops();
      if (!s) return true;
      const cur = lenis.animatedScroll, goal = lenis.targetScroll + deltaY;
      const first = s[0], last = s[s.length - 1];
      let to = null;
      if (deltaY > 0) {
        const next = s.find(p => p > cur + 4);
        // Inside the slider, or a flick from above that would pass a slide.
        if (next !== undefined && (cur >= first - 4 || goal >= next)) to = next;
      } else {
        const prev = [...s].reverse().find(p => p < cur - 4);
        if (prev !== undefined && (cur <= last + 4 || goal <= prev)) to = prev;
      }
      if (to === null) return true;
      if (event.cancelable) event.preventDefault();
      // Hold while gliding, and until this gesture ends.
      if (busy || (heldSince && gap < GAP && now - heldSince < MAX_HOLD)) return false;
      busy = true;
      heldSince = now;
      lenis.scrollTo(to, {
        duration: 1.1,
        easing: t => 1 - Math.pow(1 - t, 3),
        lock: true,
        onComplete: () => { busy = false; heldSince = performance.now(); },
      });
      return false;
    };
  };

  const wait = (tries = 0) => {
    if (window.__gxLenis) install(window.__gxLenis);
    else if (tries < 100) setTimeout(() => wait(tries + 1), 100);
  };
  wait();
})();
