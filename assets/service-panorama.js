/* Galaxy Interiors: 360° room viewer for service pages. Existing home viewer remains unchanged.
   A small WebGL equirectangular viewer with no library. It builds its own
   section before the footer, rotates slowly until the visitor drags, and
   shows gold hotspots with finish notes. */
(() => {
  if (document.querySelector(".gx-pano")) return;
  const options = document.currentScript?.dataset || {};
  const mount = document.getElementById("service-panorama");
  if (!mount || !options.image) return;

  const IMAGE = options.image;
  const ALT = options.alt || "Interactive 360 degree interior design concept";
  // No hotspots: the view is shown clean.
  const SPOTS = [];

  const section = document.createElement("section");
  section.className = "gx-pano";
  section.setAttribute("aria-label", "360 degree walkthrough");
  section.innerHTML = `
    <div class="gx-pano-view" tabindex="0" role="application" aria-label="${ALT}. Use the arrow keys to look around, plus and minus to zoom.">
      <canvas class="gx-pano-canvas" aria-hidden="true"></canvas>
      <div class="gx-pano-spots"></div>
      <div class="gx-pano-card" role="status" hidden><p class="gx-pano-card-title"></p><p class="gx-pano-card-text"></p></div>
      <div class="gx-pano-hint" aria-hidden="true"><span class="gx-pano-hand"></span>Drag to explore</div>
      <p class="gx-pano-label">Living &amp; dining <span>· 360°</span></p>
      <p class="gx-pano-keyboard">Drag to look around · Arrow keys to move · + / − to zoom</p>

      <div class="gx-pano-loading" aria-hidden="true"><span></span></div>
    </div>`;
  const label = section.querySelector('.gx-pano-label');
  label.replaceChildren(document.createTextNode((options.label || 'Interior concept')+' '));
  const degrees=document.createElement('span');degrees.textContent='· 360°';label.append(degrees);
  mount.querySelector('.service-panorama-viewer').append(section);
  requestAnimationFrame(() => dispatchEvent(new Event("resize")));
  // The demo tabs settle their layout after the initial HTML is parsed.
  // Resolve a direct panorama link against that final layout.
  const alignPanoramaLink = () => {
    if (location.hash === '#service-panorama') requestAnimationFrame(() => mount.scrollIntoView({block:'start'}));
  };
  if (document.readyState === 'complete') alignPanoramaLink();
  else addEventListener('load', alignPanoramaLink, {once:true});

  const view = section.querySelector(".gx-pano-view");
  const canvas = section.querySelector("canvas");
  const spotsLayer = section.querySelector(".gx-pano-spots");
  const card = section.querySelector(".gx-pano-card");
  const hint = section.querySelector(".gx-pano-hint");

  const gl = canvas.getContext("webgl", {antialias: false, alpha: false});
  if (!gl) {
    view.classList.add("gx-pano-static");
    view.style.backgroundImage = `url(${IMAGE})`;
    view.classList.add('is-ready');
    hint.hidden=true;
    section.querySelector('.gx-pano-keyboard').hidden=true;
    return;
  }

  const shader = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, "attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}"));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `
    precision highp float;
    varying vec2 v;
    uniform sampler2D img;
    uniform vec2 tanHalf;
    uniform float yaw, pitch;
    void main(){
      vec3 d = normalize(vec3(v.x * tanHalf.x, v.y * tanHalf.y, 1.0));
      float cp = cos(pitch), sp = sin(pitch);
      d = vec3(d.x, d.y * cp + d.z * sp, -d.y * sp + d.z * cp);
      float cy = cos(yaw), sy = sin(yaw);
      d = vec3(d.x * cy + d.z * sy, d.y, -d.x * sy + d.z * cy);
      float u = fract(atan(d.x, d.z) / 6.2831853 + 0.5);
      float t = clamp(0.5 - asin(clamp(d.y, -1.0, 1.0)) / 3.1415927, 0.001, 0.999);
      gl_FragColor = texture2D(img, vec2(u, t));
    }`));
  gl.linkProgram(program);
  gl.useProgram(program);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = name => gl.getUniformLocation(program, name);
  const uTan = U("tanHalf"), uYaw = U("yaw"), uPitch = U("pitch");

  const state = {yaw: 0, pitch: -0.05, fov: 78, vYaw: 0, vPitch: 0, ready: false, auto: true, idleAt: 0, visible: false};
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still) state.auto = false;
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',event=>{if(event.matches)state.auto=false;});
  const PITCH_MAX = 1.2;

  // Hotspot buttons.
  const spotEls = SPOTS.map((spot, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "gx-pano-spot";
    b.setAttribute("aria-label", spot.title);
    b.addEventListener("click", e => { e.stopPropagation(); openCard(i); });
    spotsLayer.append(b);
    const lon = (spot.u - 0.5) * Math.PI * 2, lat = (0.5 - spot.v) * Math.PI;
    return {el: b, x: Math.cos(lat) * Math.sin(lon), y: Math.sin(lat), z: Math.cos(lat) * Math.cos(lon)};
  });
  let openIndex = -1;
  function openCard(i) {
    if (openIndex === i) return closeCard();
    openIndex = i;
    card.querySelector(".gx-pano-card-title").textContent = SPOTS[i].title;
    card.querySelector(".gx-pano-card-text").textContent = SPOTS[i].text;
    card.hidden = false;
    spotEls.forEach((s, k) => s.el.classList.toggle("is-open", k === i));
    pauseAuto();
  }
  function closeCard() {
    openIndex = -1;
    card.hidden = true;
    spotEls.forEach(s => s.el.classList.remove("is-open"));
  }

  // Texture.
  const tex = gl.createTexture();
  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    state.ready = true;
    view.classList.add("is-ready");
  };

  img.onerror=()=>{
    const loading=section.querySelector('.gx-pano-loading');
    loading.classList.add('gx-pano-error');loading.setAttribute('aria-hidden','false');
    loading.replaceChildren(document.createTextNode('The room preview could not load.'));
    const retry=document.createElement('button');retry.type='button';retry.textContent='Try again';
    retry.addEventListener('click',()=>{loading.classList.remove('gx-pano-error');loading.setAttribute('aria-hidden','true');loading.innerHTML='<span></span>';img.src=IMAGE;});
    loading.append(retry);
  };

  // Load the image only when the section comes near the screen.
  new IntersectionObserver(entries => {
    for (const entry of entries) {
      state.visible = entry.isIntersecting;
      if (entry.isIntersecting && !img.src) img.src = IMAGE;
    }
  }, {rootMargin: "600px 0px"}).observe(view);

  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(view.clientWidth * dpr), h = Math.round(view.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
  };

  function pauseAuto() { state.idleAt = performance.now(); }

  function frame(now) {
    requestAnimationFrame(frame);
    if (!state.ready || !state.visible) return;
    size();
    const dragging = pointers.size > 0;
    if (!dragging) {
      state.yaw += state.vYaw; state.pitch += state.vPitch;
      state.vYaw *= 0.92; state.vPitch *= 0.92;
      if (state.auto && openIndex < 0 && now - state.idleAt > 3500) state.yaw += 0.0011;
    }
    state.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, state.pitch));
    const aspect = canvas.width / canvas.height;
    const tY = Math.tan(state.fov * Math.PI / 360), tX = tY * aspect;
    gl.uniform2f(uTan, tX, tY);
    gl.uniform1f(uYaw, state.yaw);
    gl.uniform1f(uPitch, state.pitch);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // Place the hotspots.
    const W = view.clientWidth, H = view.clientHeight;
    const cy = Math.cos(state.yaw), sy = Math.sin(state.yaw), cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
    for (const s of spotEls) {
      const x1 = s.x * cy - s.z * sy, z1 = s.x * sy + s.z * cy;
      const y2 = s.y * cp - z1 * sp, z2 = s.y * sp + z1 * cp;
      if (z2 <= 0.05) { s.el.style.visibility = "hidden"; continue; }
      const px = (x1 / z2 / tX + 1) / 2 * W, py = (1 - y2 / z2 / tY) / 2 * H;
      const out = px < -20 || px > W + 20 || py < -20 || py > H + 20;
      s.el.style.visibility = out ? "hidden" : "visible";
      s.el.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0)`;
    }
  }
  requestAnimationFrame(frame);

  // Drag, pinch and wheel.
  const pointers = new Map();
  let pinchStart = 0, fovStart = 0, moved = 0;
  const radPerPx = () => (state.fov * Math.PI / 180) / view.clientHeight;
  view.addEventListener("pointerdown", e => {
    if (e.target.closest("button")) return;
    try { view.setPointerCapture(e.pointerId); } catch {}
    pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
    moved = 0;
    state.vYaw = state.vPitch = 0;
    view.classList.add("is-dragging");
    hint.classList.add("is-gone");
    pauseAuto();
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchStart = Math.hypot(a.x - b.x, a.y - b.y); fovStart = state.fov;
    }
  });
  view.addEventListener("pointermove", e => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchStart) state.fov = Math.max(45, Math.min(95, fovStart * pinchStart / dist));
      return;
    }
    moved += Math.abs(dx) + Math.abs(dy);
    const k = radPerPx();
    state.yaw -= dx * k; state.pitch += dy * k;
    // Gentle glide after release, capped so a fast flick never spins the room.
    const cap = v => Math.max(-0.02, Math.min(0.02, v));
    state.vYaw = cap(-dx * k * 0.25); state.vPitch = cap(dy * k * 0.25);
    pauseAuto();
  });
  const release = e => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchStart = 0;
    if (!pointers.size) {
      view.classList.remove("is-dragging");
      if (moved < 6 && !e.target.closest(".gx-pano-card")) closeCard();
    }
  };
  view.addEventListener("pointerup", release);
  view.addEventListener("pointercancel", release);
  view.addEventListener("wheel", e => {
    // Zoom only with a pinch gesture or ctrl/cmd, so normal scrolling still moves the page.
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    state.fov = Math.max(45, Math.min(95, state.fov + e.deltaY * 0.05));
    pauseAuto();
  }, {passive: false});
  view.addEventListener("keydown", e => {
    const step = 0.08;
    const keys = {ArrowLeft: () => state.yaw -= step, ArrowRight: () => state.yaw += step, ArrowUp: () => state.pitch += step, ArrowDown: () => state.pitch -= step,
      "+": () => state.fov = Math.max(45, state.fov - 5), "=": () => state.fov = Math.max(45, state.fov - 5), "-": () => state.fov = Math.min(95, state.fov + 5),
      Escape: closeCard};
    if (!keys[e.key]) return;
    e.preventDefault();
    keys[e.key]();
    hint.classList.add("is-gone");
    pauseAuto();
  });
})();
