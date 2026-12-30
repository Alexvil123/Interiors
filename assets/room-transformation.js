(function () {
  var stages = [
    {
      num: "00",
      title: "An empty hall.",
      desc: "Natural daylight across bare timber floors—every transformation starts with spatial potential.",
      label: "Empty hall",
      img: "/assets/images/transformation/stage-01-empty.jpg",
      width: 1672,
      alt: "Empty living room with bare walls and timber flooring"
    },
    {
      num: "01",
      title: "Walls with character.",
      desc: "Honed travertine stone paneling framed by warm walnut timber pilasters.",
      label: "Wall finishes",
      img: "/assets/images/transformation/stage-02-walls.jpg",
      width: 2000,
      alt: "Travertine stone wall paneling and walnut trim"
    },
    {
      num: "02",
      title: "Let the light in.",
      desc: "Architectural cove false ceiling with warm indirect LED strips and recessed downlights.",
      label: "Ceiling & light",
      img: "/assets/images/transformation/stage-03-ceiling.jpg",
      width: 2000,
      alt: "Architectural cove false ceiling with warm LED lighting"
    },
    {
      num: "03",
      title: "Joinery & softness.",
      desc: "Sheer and linen drapery, a hand-woven wool rug, and a floating walnut media console.",
      label: "Joinery & drapes",
      img: "/assets/images/transformation/stage-04-joinery.jpg",
      width: 2000,
      alt: "Sheer drapery, woven rug, floating walnut TV console and media wall"
    },
    {
      num: "04",
      title: "A room to come home to.",
      desc: "Curved bouclé seating, travertine coffee table, brushed brass arc lamp, and curated art.",
      label: "Finished room",
      img: "/assets/images/transformation/stage-05-complete.jpg",
      width: 1672,
      alt: "Completed luxury living room with curved sofa, coffee table, brass arc lamp and decor"
    }
  ];

  function createSectionEl() {
    var sec = document.createElement("section");
    sec.className = "at-room-build";
    sec.id = "transformation";
    sec.setAttribute("data-scroll", "on");
    sec.setAttribute("aria-label", "Watch an empty hall become a finished interior");

    var imgsHtml = stages
      .map(function (s, i) {
        return (
          '<img src="' +
          s.img +
          // phones get a lighter copy with the same number of pixels (scripts/phone_pictures.py)
          '" srcset="' +
          s.img.replace("transformation/", "phone/").replace(".jpg", ".webp") +
          " " +
          s.width +
          "w, " +
          s.img +
          ' 3000w" sizes="(max-width:600px) ' +
          Math.floor(s.width / 3) +
          'px, 3000px" alt="' +
          s.alt +
          '" loading="eager" decoding="async" style="opacity:' +
          (i === 0 ? "1" : "0") +
          '"/>'
        );
      })
      .join("");

    var btnsHtml = stages
      .map(function (s, i) {
        return (
          '<button type="button"' +
          (i === 0 ? ' aria-current="step"' : "") +
          ' aria-label="Show ' +
          s.title +
          '"><span class="at-room-step-track"><i style="transform:scaleX(' +
          (i === 0 ? "1" : "0") +
          ')"></i></span><span>' +
          s.label +
          "</span></button>"
        );
      })
      .join("");

    sec.innerHTML =
      '<div class="at-room-stage">' +
      '<div class="at-room-top"><span><b>GALAXY INTERIORS <i>/</i> </b>THE MAKING OF A ROOM</span><a href="#residence-slides">Skip to collection <span aria-hidden="true">↓</span></a></div>' +
      '<div class="at-room-scene" role="img" aria-label="' +
      stages[0].title +
      " " +
      stages[0].desc +
      '">' +
      imgsHtml +
      '<span class="at-room-concept">5-STAGE SPATIAL TRANSFORMATION</span></div>' +
      '<div class="at-room-bottom">' +
      '<div class="at-room-caption"><span class="at-room-number">00</span><div><h2>' +
      stages[0].title +
      "</h2><p>" +
      stages[0].desc +
      '</p></div><a class="at-room-enquire" href="/contact/">Plan your space</a></div>' +
      '<nav class="at-room-steps" aria-label="Room transformation stages">' +
      btnsHtml +
      "</nav>" +
      '<p class="at-room-scroll-hint">Scroll to watch the room come together.</p>' +
      "</div></div>";

    return sec;
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function bindSection(section) {
    if (!section || section.dataset.rtBound === "1") return;
    section.dataset.rtBound = "1";

    // Ensure scroll-hint exists even if section came from static HTML
    var bottom = section.querySelector(".at-room-bottom");
    if (bottom && !bottom.querySelector(".at-room-scroll-hint")) {
      var hint = document.createElement("p");
      hint.className = "at-room-scroll-hint";
      hint.textContent = "Scroll to watch the room come together.";
      bottom.appendChild(hint);
    }

    var imgs = Array.prototype.slice.call(section.querySelectorAll(".at-room-scene > img"));
    var numEl = section.querySelector(".at-room-number");
    var titleEl = section.querySelector(".at-room-caption h2");
    var descEl = section.querySelector(".at-room-caption p");
    var hintEl = section.querySelector(".at-room-scroll-hint");
    var sceneEl = section.querySelector(".at-room-scene");
    var buttons = Array.prototype.slice.call(section.querySelectorAll(".at-room-steps button"));
    var tracks = buttons.map(function (b) {
      return b.querySelector(".at-room-step-track > i");
    });

    var currentIndex = -1;

    function applyProgress(progress) {
      var p = clamp01(progress);
      // Continuous frame-by-frame layer blend (matches 4dinteriors.in)
      var layers = [
        1,
        clamp01(p * 4 - 0),
        clamp01(p * 4 - 1),
        clamp01(p * 4 - 2),
        clamp01(p * 4 - 3)
      ];

      imgs.forEach(function (img, i) {
        img.style.opacity = layers[i].toFixed(3);
      });

      tracks.forEach(function (bar, i) {
        if (!bar) return;
        bar.style.transform = "scaleX(" + (i === 0 ? 1 : layers[i]).toFixed(3) + ")";
      });

      var stageIdx = Math.min(stages.length - 1, Math.floor(p * 4 + 0.5));
      if (stageIdx !== currentIndex) {
        currentIndex = stageIdx;
        var s = stages[stageIdx];
        if (numEl) numEl.textContent = s.num;
        if (titleEl) titleEl.textContent = s.title;
        if (descEl) descEl.textContent = s.desc;
        if (sceneEl) sceneEl.setAttribute("aria-label", s.title + " " + s.desc);

        buttons.forEach(function (btn, i) {
          if (i === stageIdx) {
            btn.setAttribute("aria-current", "step");
          } else {
            btn.removeAttribute("aria-current");
          }
        });
      }

      if (hintEl) {
        hintEl.textContent =
          p >= 0.99
            ? "Your room is ready. Keep scrolling to explore."
            : "Scroll to watch the room come together.";
      }
    }

    function updateFromScroll() {
      if (!section.isConnected) return;
      var rect = section.getBoundingClientRect();
      var stageEl = section.querySelector(".at-room-stage");
      var stageH = stageEl ? stageEl.offsetHeight : window.innerHeight;
      var travel = section.offsetHeight - stageH;
      if (travel <= 0) return;

      var headerTop = parseFloat(getComputedStyle(stageEl).top) || 0;
      var scrolled = Math.max(0, Math.min(travel, headerTop - rect.top));
      applyProgress(scrolled / travel);
    }

    buttons.forEach(function (btn, idx) {
      btn.addEventListener("click", function () {
        var stageEl = section.querySelector(".at-room-stage");
        var stageH = stageEl ? stageEl.offsetHeight : window.innerHeight;
        var headerTop = parseFloat(getComputedStyle(stageEl).top) || 0;
        var travel = section.offsetHeight - stageH;
        var sectionTop = window.scrollY + section.getBoundingClientRect().top - headerTop;
        var p = idx / 4;
        if (travel > 0) {
          var dest = sectionTop + travel * p;
          if (window.lenis && window.lenis.scrollTo) {
            window.lenis.scrollTo(dest, { immediate: true });
          } else {
            window.scrollTo({ top: dest, behavior: "instant" });
          }
        }
        applyProgress(p);
      });
    });

    var ticking = false;
    window.addEventListener(
      "scroll",
      function () {
        if (!ticking) {
          window.requestAnimationFrame(function () {
            updateFromScroll();
            ticking = false;
          });
          ticking = true;
        }
      },
      { passive: true }
    );

    window.addEventListener("resize", updateFromScroll, { passive: true });
    applyProgress(0);
    updateFromScroll();
  }

  function ensureMounted() {
    var existing = document.getElementById("transformation");
    if (existing) {
      bindSection(existing);
      return existing;
    }
    var about = document.getElementById("about");
    var main = document.querySelector("main");
    if (!about && !main) return null;

    var sec = createSectionEl();
    if (about && about.parentNode) {
      about.parentNode.insertBefore(sec, about.nextSibling);
    } else if (main) {
      main.appendChild(sec);
    }
    bindSection(sec);
    return sec;
  }

  ensureMounted();

  if (typeof MutationObserver !== "undefined") {
    var observer = new MutationObserver(function () {
      if (!document.getElementById("transformation")) {
        ensureMounted();
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  window.addEventListener("load", function () {
    var sec = ensureMounted();
    if (sec && window.location.hash === "#transformation") {
      setTimeout(function () {
        var headerOffset = window.innerWidth <= 760 ? 68 : 82;
        var top = window.scrollY + sec.getBoundingClientRect().top - headerOffset;
        if (window.lenis && window.lenis.scrollTo) {
          window.lenis.scrollTo(top, { immediate: true });
        } else {
          window.scrollTo({ top: top, behavior: "instant" });
        }
      }, 450);
    }
  });
})();
